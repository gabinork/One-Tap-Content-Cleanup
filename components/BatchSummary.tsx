import React from 'react';
import { CheckCircle2, XCircle, X } from 'lucide-react';

interface BatchSummaryProps {
  summary: {
    processed: number;
    success: number;
    failures: { fileName: string; reason: string }[];
  };
  onClose: () => void;
}

export const BatchSummary: React.FC<BatchSummaryProps> = ({ summary, onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden scale-100 transition-all">
        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
          <h2 className="text-xl font-bold text-slate-900">Batch Complete</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors">
            <X size={20} />
          </button>
        </div>
        
        <div className="p-6 space-y-6">
          <div className="flex gap-4">
             <div className="flex-1 bg-green-50 p-4 rounded-xl border border-green-100 flex flex-col items-center justify-center">
                <CheckCircle2 className="text-green-600 mb-2" size={28} />
                <span className="text-3xl font-bold text-green-700">{summary.success}</span>
                <span className="text-xs font-bold text-green-600 uppercase tracking-wide">Successful</span>
             </div>
             <div className={`flex-1 p-4 rounded-xl border flex flex-col items-center justify-center ${summary.failures.length > 0 ? 'bg-red-50 border-red-100' : 'bg-slate-50 border-slate-100'}`}>
                <XCircle className={`${summary.failures.length > 0 ? 'text-red-600' : 'text-slate-300'} mb-2`} size={28} />
                <span className={`text-3xl font-bold ${summary.failures.length > 0 ? 'text-red-700' : 'text-slate-400'}`}>{summary.failures.length}</span>
                <span className={`text-xs font-bold uppercase tracking-wide ${summary.failures.length > 0 ? 'text-red-600' : 'text-slate-400'}`}>Failed</span>
             </div>
          </div>

          {summary.failures.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
                <XCircle size={14} className="text-red-500" />
                Error Report
              </h3>
              <div className="max-h-48 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                {summary.failures.map((fail, idx) => (
                  <div key={idx} className="text-sm p-3 rounded-lg bg-slate-50 border border-slate-100">
                    <div className="font-medium text-slate-700 truncate mb-1" title={fail.fileName}>{fail.fileName}</div>
                    <div className="text-red-600 text-xs leading-relaxed">{fail.reason}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
        
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end">
          <button 
            onClick={onClose}
            className="px-6 py-2.5 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 transition-colors shadow-sm"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};