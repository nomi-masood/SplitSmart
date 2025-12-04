import React from 'react';
import { ReceiptData, ReceiptItem } from '../types';
import { Receipt, DollarSign, User, Users } from 'lucide-react';

interface ReceiptViewProps {
  data: ReceiptData;
}

const ReceiptView: React.FC<ReceiptViewProps> = ({ data }) => {
  return (
    <div className="h-full flex flex-col bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
        <div className="flex items-center gap-2 text-slate-700">
          <Receipt className="w-5 h-5" />
          <h2 className="font-semibold">Receipt Details</h2>
        </div>
        <div className="text-sm font-medium text-slate-500">
          {data.items.length} Items
        </div>
      </div>

      {/* Scrollable List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {data.items.map((item) => (
          <div 
            key={item.id} 
            className={`p-3 rounded-lg border transition-colors ${
              item.assignments.length > 0 ? 'bg-indigo-50/50 border-indigo-100' : 'bg-white border-slate-100'
            }`}
          >
            <div className="flex justify-between items-start mb-2">
              <span className="text-slate-800 font-medium leading-tight w-2/3">{item.name}</span>
              <span className="text-slate-900 font-bold whitespace-nowrap">
                {data.currency}{item.price.toFixed(2)}
              </span>
            </div>
            
            <div className="flex flex-wrap gap-2 items-center min-h-[1.5rem]">
              {item.assignments.length === 0 ? (
                <span className="text-xs text-slate-400 italic flex items-center gap-1">
                  <User className="w-3 h-3" />
                  Unassigned
                </span>
              ) : (
                item.assignments.map((assign, idx) => (
                  <span 
                    key={idx} 
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-xs font-medium"
                  >
                    <div className="w-4 h-4 rounded-full bg-indigo-200 flex items-center justify-center text-[10px]">
                      {assign.person[0].toUpperCase()}
                    </div>
                    {assign.person}
                    {assign.share < 1 && <span className="opacity-75 text-[10px]">({Math.round(assign.share * 100)}%)</span>}
                  </span>
                ))
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Footer Totals */}
      <div className="p-4 bg-slate-50 border-t border-slate-200 space-y-1 text-sm">
        <div className="flex justify-between text-slate-500">
          <span>Subtotal</span>
          <span>{data.currency}{data.subtotal.toFixed(2)}</span>
        </div>
        <div className="flex justify-between text-slate-500">
          <span>Tax</span>
          <span>{data.currency}{data.tax.toFixed(2)}</span>
        </div>
         <div className="flex justify-between text-slate-500">
          <span>Tip</span>
          <span>{data.currency}{data.tip.toFixed(2)}</span>
        </div>
        <div className="flex justify-between text-slate-900 font-bold text-lg pt-2 border-t border-slate-200 mt-2">
          <span>Total</span>
          <span>{data.currency}{data.total.toFixed(2)}</span>
        </div>
      </div>
    </div>
  );
};

export default ReceiptView;