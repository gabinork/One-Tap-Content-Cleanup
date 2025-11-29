import React from 'react';

export const ScanningOverlay: React.FC = () => {
  return (
    <div className="absolute inset-0 z-30 pointer-events-none overflow-hidden rounded-xl">
      <div className="absolute inset-0 bg-indigo-900/10 backdrop-blur-[1px]"></div>
      <div className="absolute top-0 left-0 w-full h-1 scan-line animate-[scan_2s_ease-in-out_infinite]"></div>
      
      <div className="absolute inset-0 flex items-center justify-center">
         <div className="flex flex-col items-center gap-3">
             <div className="relative w-16 h-16">
                <div className="absolute inset-0 rounded-full border-4 border-indigo-200 opacity-20"></div>
                <div className="absolute inset-0 rounded-full border-4 border-t-indigo-500 animate-spin"></div>
             </div>
             <div className="bg-white/90 backdrop-blur px-4 py-2 rounded-full shadow-xl">
                 <p className="text-sm font-medium text-indigo-900 animate-pulse">
                    AI is polishing...
                 </p>
             </div>
         </div>
      </div>
      
      <style>{`
        @keyframes scan {
          0% { top: 0%; opacity: 0; }
          10% { opacity: 1; }
          90% { opacity: 1; }
          100% { top: 100%; opacity: 0; }
        }
      `}</style>
    </div>
  );
};