import React, { useState, useCallback } from 'react';
import { Upload, Loader2, Split } from 'lucide-react';
import ReceiptView from './components/ReceiptView';
import ChatInterface from './components/ChatInterface';
import SummaryPanel from './components/SummaryPanel';
import { parseReceiptImage, processChatCommand } from './services/geminiService';
import { ReceiptData, ChatMessage } from './types';

const INITIAL_MESSAGE: ChatMessage = {
  id: 'init',
  role: 'model',
  text: "Hello! Upload a receipt image to get started. I'll help you split the bill.",
  timestamp: new Date()
};

function App() {
  const [receiptData, setReceiptData] = useState<ReceiptData | null>(null);
  const [isProcessingReceipt, setIsProcessingReceipt] = useState(false);
  const [isProcessingChat, setIsProcessingChat] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [error, setError] = useState<string | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessingReceipt(true);
    setError(null);

    try {
      // Convert to Base64
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64String = reader.result as string;
        // Remove data URL prefix for API
        const base64Data = base64String.split(',')[1];
        
        try {
          const parsedData = await parseReceiptImage(base64Data);
          setReceiptData(parsedData);
          setMessages(prev => [
            ...prev, 
            {
              id: Date.now().toString(),
              role: 'model',
              text: `I've analyzed the receipt! Found ${parsedData.items.length} items totaling ${parsedData.currency}${parsedData.total}. Who ate what?`,
              timestamp: new Date()
            }
          ]);
        } catch (err) {
          setError("Failed to analyze receipt. Please try a clearer image.");
        } finally {
          setIsProcessingReceipt(false);
        }
      };
      reader.readAsDataURL(file);
    } catch (err) {
      setError("Error reading file.");
      setIsProcessingReceipt(false);
    }
  };

  const handleSendMessage = useCallback(async (text: string) => {
    // Add user message immediately
    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      text,
      timestamp: new Date()
    };
    setMessages(prev => [...prev, userMsg]);

    if (!receiptData) {
      // Fallback if no receipt yet
      setTimeout(() => {
        setMessages(prev => [...prev, {
          id: (Date.now() + 1).toString(),
          role: 'model',
          text: "Please upload a receipt first so I know what we are splitting!",
          timestamp: new Date()
        }]);
      }, 500);
      return;
    }

    setIsProcessingChat(true);

    try {
      const actionResponse = await processChatCommand(text, receiptData);
      
      // Update receipt state based on assignments
      if (actionResponse.assignments && actionResponse.assignments.length > 0) {
        setReceiptData(current => {
          if (!current) return null;
          const newItems = [...current.items];
          
          actionResponse.assignments!.forEach(assign => {
            if (newItems[assign.itemIndex]) {
              const item = newItems[assign.itemIndex];
              const existingAssignIndex = item.assignments.findIndex(a => a.person === assign.person);

              if (assign.action === 'remove') {
                if (existingAssignIndex > -1) {
                  item.assignments.splice(existingAssignIndex, 1);
                }
              } else {
                // Add or update
                if (existingAssignIndex > -1) {
                  item.assignments[existingAssignIndex].share = assign.share;
                } else {
                  item.assignments.push({ person: assign.person, share: assign.share });
                }
              }
            }
          });
          
          return { ...current, items: newItems };
        });
      }

      // Add AI Response
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: actionResponse.reply,
        timestamp: new Date()
      }]);

    } catch (err) {
      console.error(err);
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: "I encountered an error processing that request.",
        timestamp: new Date()
      }]);
    } finally {
      setIsProcessingChat(false);
    }
  }, [receiptData]);

  // If no receipt, show upload hero
  if (!receiptData && !isProcessingReceipt) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full text-center space-y-6">
          <div className="mx-auto w-20 h-20 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-lg transform rotate-3">
            <Split className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-4xl font-bold text-slate-900 tracking-tight">SplitSmart AI</h1>
          <p className="text-slate-600 text-lg">
            Upload a receipt. Chat to split it. <br/>
            Let AI handle the math.
          </p>
          
          <div className="pt-4">
            <label className="cursor-pointer inline-flex items-center gap-2 px-8 py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-xl shadow-lg transition-all hover:-translate-y-0.5 active:translate-y-0">
              <Upload className="w-5 h-5" />
              <span>Upload Receipt</span>
              <input 
                type="file" 
                accept="image/*" 
                className="hidden" 
                onChange={handleFileUpload}
              />
            </label>
          </div>
          
          {error && (
            <div className="p-3 bg-red-50 text-red-600 rounded-lg text-sm border border-red-100">
              {error}
            </div>
          )}

          <div className="text-xs text-slate-400 mt-12">
            Powered by Gemini 3 Pro
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-slate-100 flex flex-col md:flex-row overflow-hidden">
      {/* Loading Overlay */}
      {isProcessingReceipt && (
        <div className="fixed inset-0 bg-white/80 backdrop-blur-sm z-50 flex flex-col items-center justify-center">
          <Loader2 className="w-12 h-12 text-indigo-600 animate-spin mb-4" />
          <p className="text-lg font-medium text-slate-700">Analyzing Receipt...</p>
        </div>
      )}

      {/* Main Content Grid */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-12 gap-4 p-4 h-full max-w-7xl mx-auto w-full">
        
        {/* Left Col: Receipt (4/12) */}
        <div className="md:col-span-4 h-[40vh] md:h-full order-2 md:order-1">
          {receiptData && <ReceiptView data={receiptData} />}
        </div>

        {/* Middle Col: Chat (5/12) */}
        <div className="md:col-span-5 h-[40vh] md:h-full order-3 md:order-2">
          <ChatInterface 
            messages={messages} 
            onSendMessage={handleSendMessage} 
            isProcessing={isProcessingChat} 
          />
        </div>

        {/* Right Col: Summary (3/12) - Sticky on mobile/desktop appropriately */}
        <div className="md:col-span-3 h-auto md:h-full order-1 md:order-3">
          {receiptData && <SummaryPanel receiptData={receiptData} />}
        </div>
        
      </div>
    </div>
  );
}

export default App;