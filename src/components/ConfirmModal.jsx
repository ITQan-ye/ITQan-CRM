import React from "react";
import { AlertTriangle, Trash2, X } from "lucide-react";

export default function ConfirmModal({ isOpen, title, message, onConfirm, onCancel, confirmText = "تأكيد الحذف", cancelText = "إلغاء" }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-[2px] z-50 flex items-center justify-center p-4">
      <div className="bg-white border-[1px] border-slate-200 w-full max-w-sm rounded-xl shadow-lg p-6 text-right space-y-6 animate-scaleIn">
        
        {/* Header */}
        <div className="flex items-center gap-3 border-b-[1px] border-slate-100 pb-3">
          <div className="w-10 h-10 rounded-full bg-red-50 border-[1px] border-red-200 flex items-center justify-center text-red-600 shrink-0">
            <AlertTriangle size={20} />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900">{title || "تأكيد الإجراء"}</h4>
            <p className="text-[10px] text-slate-400 font-semibold mt-0.5">إجراء حرج غير قابل للتراجع</p>
          </div>
        </div>

        {/* Message */}
        <p className="text-xs text-slate-650 leading-relaxed font-medium">
          {message}
        </p>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            onClick={onCancel}
            className="px-4 py-2 bg-slate-50 hover:bg-slate-100 border-[1px] border-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-colors cursor-pointer"
          >
            {cancelText}
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-2 bg-red-650 bg-red-700 hover:bg-red-600 text-white text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            <Trash2 size={14} />
            <span>{confirmText}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
