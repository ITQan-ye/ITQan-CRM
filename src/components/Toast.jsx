import React, { useState, useCallback, useEffect, useRef } from "react";
import { CheckCircle, AlertTriangle, Info, XCircle, X } from "lucide-react";

// --- Toast Context ---
import { createContext, useContext } from "react";

const ToastContext = createContext(null);

export function useToast() {
  return useContext(ToastContext);
}

// --- Individual Toast Item ---
function ToastItem({ id, type = "success", message, onRemove }) {
  const icons = {
    success: <CheckCircle size={16} className="text-emerald-500 shrink-0" />,
    warning: <AlertTriangle size={16} className="text-amber-500 shrink-0" />,
    error: <XCircle size={16} className="text-red-500 shrink-0" />,
    info: <Info size={16} className="text-blue-500 shrink-0" />,
  };

  const borders = {
    success: "border-emerald-200 bg-emerald-50",
    warning: "border-amber-200 bg-amber-50",
    error: "border-red-200 bg-red-50",
    info: "border-blue-200 bg-blue-50",
  };

  useEffect(() => {
    const timer = setTimeout(() => onRemove(id), 3500);
    return () => clearTimeout(timer);
  }, [id, onRemove]);

  return (
    <div
      className={`flex items-start gap-3 w-80 max-w-full p-3 border-[1px] rounded-none shadow-lg text-xs font-semibold text-slate-800 animate-slideInRight ${borders[type]}`}
      style={{ direction: "rtl" }}
    >
      {icons[type]}
      <span className="flex-1 leading-relaxed">{message}</span>
      <button
        onClick={() => onRemove(id)}
        className="text-slate-400 hover:text-slate-600 shrink-0 cursor-pointer"
      >
        <X size={14} />
      </button>
    </div>
  );
}

// --- Toast Provider ---
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const addToast = useCallback((message, type = "success") => {
    const id = ++idRef.current;
    setToasts(prev => [...prev, { id, message, type }]);
  }, []);

  const removeToast = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={addToast}>
      {children}
      {/* Toast Container - fixed bottom-right */}
      <div
        className="fixed bottom-4 right-4 z-[9999] flex flex-col gap-2 pointer-events-none"
        style={{ direction: "rtl" }}
      >
        {toasts.map(t => (
          <div key={t.id} className="pointer-events-auto">
            <ToastItem
              id={t.id}
              type={t.type}
              message={t.message}
              onRemove={removeToast}
            />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
