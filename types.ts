export interface ReceiptItem {
  id: number;
  name: string;
  price: number;
  quantity: number;
  assignments: Assignment[]; 
}

export interface Assignment {
  person: string;
  share: number; // 1.0 for full, 0.5 for half, etc.
}

export interface ReceiptData {
  items: ReceiptItem[];
  subtotal: number;
  tax: number;
  tip: number;
  total: number;
  currency: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: Date;
}

export interface PersonSummary {
  name: string;
  subtotal: number;
  taxShare: number;
  tipShare: number;
  total: number;
  items: string[];
}

export interface ChatActionResponse {
  reply: string;
  assignments?: {
    itemIndex: number;
    person: string;
    share: number; // 0 to 1
    action: 'add' | 'remove';
  }[];
}