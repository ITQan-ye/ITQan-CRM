import React from "react";
import { Loader2 } from "lucide-react";

/**
 * Reusable Circular Loader Component.
 * Supports full-page overlay mode and inline spinner mode.
 */
export default function Loader({ fullPage = false, size = 32, message = "جاري تحميل البيانات..." }) {
  if (fullPage) {
    return (
      <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex flex-col items-center justify-center space-y-3">
        <div className="bg-white border border-slate-200 p-6 flex flex-col items-center justify-center space-y-4 shadow-xl select-none min-w-[200px]">
          <Loader2 
            size={size} 
            className="text-corporate-blue animate-spin stroke-[2.5]" 
          />
          <p className="text-xs font-bold text-slate-800 text-center animate-pulse">{message}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-6 space-y-2 select-none">
      <Loader2 
        size={size} 
        className="text-corporate-blue animate-spin stroke-[2.5]" 
      />
      {message && <p className="text-[11px] font-bold text-slate-500 text-center">{message}</p>}
    </div>
  );
}
