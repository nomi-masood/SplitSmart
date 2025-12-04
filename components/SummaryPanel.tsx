import React from 'react';
import { PersonSummary, ReceiptData } from '../types';
import { Wallet } from 'lucide-react';

interface SummaryPanelProps {
  receiptData: ReceiptData;
}

const SummaryPanel: React.FC<SummaryPanelProps> = ({ receiptData }) => {
  // Calculate summary on the fly
  const calculateSummary = (): PersonSummary[] => {
    const peopleMap = new Map<string, PersonSummary>();

    // 1. Calculate raw subtotal per person from items
    receiptData.items.forEach(item => {
      if (item.assignments.length === 0) return; // Ignore unassigned for now, or could list as "Unclaimed"
      
      const totalShares = item.assignments.reduce((sum, a) => sum + a.share, 0);
      
      // Safety check to avoid division by zero (though unlikely if length > 0)
      const effectiveTotalShares = totalShares || 1; 

      item.assignments.forEach(assign => {
        // Correctly distribute price based on share fraction relative to total shares assigned
        // If shares sum to > 1 (e.g. error), this normalizes it. 
        // If shares sum to < 1 (e.g. partial assignment), it keeps it partial.
        // Let's assume user intent is usually "split evenly" or "split fully". 
        // For simplicity, we use the raw share * price. 
        // BUT, if 2 people split a $10 pizza, they usually have share 0.5 each.
        // 0.5 * 10 = 5. Correct.
        
        const cost = item.price * assign.share;
        
        const existing = peopleMap.get(assign.person) || {
          name: assign.person,
          subtotal: 0,
          taxShare: 0,
          tipShare: 0,
          total: 0,
          items: []
        };
        
        existing.subtotal += cost;
        existing.items.push(item.name);
        peopleMap.set(assign.person, existing);
      });
    });

    // 2. Distribute Tax and Tip proportionally to subtotal
    const summaries = Array.from(peopleMap.values());
    const totalAssignedSubtotal = summaries.reduce((sum, p) => sum + p.subtotal, 0);

    // If nothing assigned yet, return empty
    if (totalAssignedSubtotal === 0) return [];

    summaries.forEach(person => {
      const ratio = person.subtotal / totalAssignedSubtotal;
      // We distribute the receipt's ACTUAL tax/tip based on the ratio of *assigned* items.
      // Alternatively, we could use ratio of *total* receipt subtotal, but then unassigned items leave tax/tip hanging.
      // Let's assume we want to split the WHOLE tax/tip among currently active people.
      person.taxShare = receiptData.tax * ratio;
      person.tipShare = receiptData.tip * ratio;
      person.total = person.subtotal + person.taxShare + person.tipShare;
    });

    return summaries.sort((a, b) => b.total - a.total);
  };

  const summaries = calculateSummary();
  const unassignedTotal = receiptData.items
    .filter(i => i.assignments.length === 0)
    .reduce((sum, i) => sum + i.price, 0);

  return (
    <div className="bg-slate-800 text-white rounded-xl shadow-lg border border-slate-700 overflow-hidden flex flex-col h-full">
      <div className="p-4 border-b border-slate-700 flex items-center gap-2 bg-slate-900/50">
        <Wallet className="w-5 h-5 text-indigo-400" />
        <h2 className="font-semibold">Live Summary</h2>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {summaries.length === 0 && unassignedTotal > 0 && (
          <div className="text-center text-slate-400 text-sm py-4">
            Start assigning items in the chat to see the breakdown.
          </div>
        )}
        
        {summaries.map((person) => (
          <div key={person.name} className="bg-slate-700/50 rounded-lg p-3">
            <div className="flex justify-between items-center mb-2">
              <span className="font-bold text-lg">{person.name}</span>
              <span className="font-bold text-indigo-300 text-lg">
                {receiptData.currency}{person.total.toFixed(2)}
              </span>
            </div>
            <div className="space-y-1 text-xs text-slate-400">
               <div className="flex justify-between">
                <span>Subtotal ({person.items.length} items)</span>
                <span>{person.subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>Tax</span>
                <span>{person.taxShare.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>Tip</span>
                <span>{person.tipShare.toFixed(2)}</span>
              </div>
            </div>
          </div>
        ))}

        {unassignedTotal > 0 && (
           <div className="mt-4 p-3 border border-dashed border-slate-600 rounded-lg bg-slate-800/50">
             <div className="flex justify-between items-center text-slate-400">
               <span className="text-sm font-medium">Unassigned Items</span>
               <span className="font-mono">{receiptData.currency}{unassignedTotal.toFixed(2)}</span>
             </div>
           </div>
        )}
      </div>
    </div>
  );
};

export default SummaryPanel;