import { GoogleGenAI, Type, Schema } from "@google/genai";
import { ChatActionResponse, ReceiptData } from "../types";

const apiKey = process.env.API_KEY || '';
const ai = new GoogleGenAI({ apiKey });

// Helper to clean JSON string if necessary (Gemini usually returns valid JSON with responseSchema, but being safe)
const cleanJson = (text: string) => {
  return text.replace(/```json/g, '').replace(/```/g, '').trim();
};

export const parseReceiptImage = async (base64Image: string): Promise<ReceiptData> => {
  try {
    const model = "gemini-3-pro-preview";
    
    const schema: Schema = {
      type: Type.OBJECT,
      properties: {
        items: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              price: { type: Type.NUMBER },
              quantity: { type: Type.NUMBER },
            },
            required: ["name", "price", "quantity"]
          }
        },
        subtotal: { type: Type.NUMBER },
        tax: { type: Type.NUMBER },
        tip: { type: Type.NUMBER },
        total: { type: Type.NUMBER },
        currency: { type: Type.STRING },
      },
      required: ["items", "subtotal", "tax", "total"]
    };

    const response = await ai.models.generateContent({
      model,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: "image/jpeg",
              data: base64Image
            }
          },
          {
            text: "Analyze this receipt. Extract all line items with their prices and quantities. Also extract the tax, tip (if written), and total. If tip is not present, set it to 0. Ensure prices are numbers."
          }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: schema,
        systemInstruction: "You are an expert receipt parser AI. Accuracy is paramount."
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from Gemini");

    const data = JSON.parse(cleanJson(text));
    
    // Post-process to add IDs
    const itemsWithIds = data.items.map((item: any, index: number) => ({
      ...item,
      id: index,
      assignments: []
    }));

    return {
      ...data,
      items: itemsWithIds,
      // Ensure specific fields exist if model missed them
      tip: data.tip || 0,
      currency: data.currency || '$'
    };

  } catch (error) {
    console.error("Error parsing receipt:", error);
    throw error;
  }
};

export const processChatCommand = async (
  message: string,
  receiptData: ReceiptData
): Promise<ChatActionResponse> => {
  try {
    const model = "gemini-3-pro-preview";

    // Minimized context to send to LLM to save tokens/latency
    const contextItems = receiptData.items.map(item => ({
      index: item.id,
      name: item.name,
      price: item.price,
      assignments: item.assignments.map(a => `${a.person} (${a.share * 100}%)`).join(', ')
    }));

    const schema: Schema = {
      type: Type.OBJECT,
      properties: {
        reply: { type: Type.STRING, description: "A natural language response to the user." },
        assignments: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              itemIndex: { type: Type.INTEGER, description: "The index of the item from the provided list." },
              person: { type: Type.STRING, description: "Capitalized name of the person." },
              share: { type: Type.NUMBER, description: "1.0 for full, 0.5 for half, 0.33 for third, etc." },
              action: { type: Type.STRING, enum: ["add", "remove"] }
            },
            required: ["itemIndex", "person", "share", "action"]
          },
          description: "List of assignment changes based on the user's message."
        }
      },
      required: ["reply"]
    };

    const prompt = `
      Current Receipt Items: ${JSON.stringify(contextItems)}
      
      User Message: "${message}"
      
      Instructions:
      1. Interpret the user's message to assign costs or answer questions.
      2. If the user says "John had the burger", assign the burger (find best match) to John with share 1.0.
      3. If "John and Mary shared the pizza", assign pizza to John (0.5) and Mary (0.5).
      4. If "Remove John from the salad", use action "remove".
      5. Fuzzy match item names if the user abbreviates (e.g., "fries" for "Large French Fries").
      6. If the message is general chat ("What is the total?"), just provide a 'reply' and empty assignments.
      7. Be friendly in your 'reply'.
    `;

    const response = await ai.models.generateContent({
      model,
      contents: { parts: [{ text: prompt }] },
      config: {
        responseMimeType: "application/json",
        responseSchema: schema
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from Gemini");

    return JSON.parse(cleanJson(text)) as ChatActionResponse;

  } catch (error) {
    console.error("Error processing chat:", error);
    return {
      reply: "Sorry, I had trouble understanding that. Could you try again?",
      assignments: []
    };
  }
};
