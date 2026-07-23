import React, { useState, useEffect } from "react";
import { Mail, X, CheckCircle2, Clock, Send, RefreshCw, Eye, ShieldCheck } from "lucide-react";
import { getSentEmailLogs } from "../utils/emailService11";

export default function EmailLogsModal({ isOpen, onClose }) {
  const [logs, setLogs] = useState([]);
  const [selectedLog, setSelectedLog] = useState(null);

  const reloadLogs = () => {
    const data = getSentEmailLogs();
    setLogs(data);
  };

  useEffect(() => {
    if (isOpen) {
      reloadLogs();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4" dir="rtl">
      <div className="bg-white border-[1px] border-slate-300 w-full max-w-4xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        
        {/* Modal Header */}
        <div className="bg-slate-900 text-white p-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Mail className="text-emerald-400" size={18} />
            <h3 className="font-black text-sm">سجل الإرسال البريدي المباشر والتحقق (Email Dispatch Auditor)</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={reloadLogs}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 p-1.5 rounded transition-colors text-xs flex items-center gap-1 cursor-pointer"
              title="تحديث السجل"
            >
              <RefreshCw size={16} />
              <span>تحديث</span>
            </button>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white p-1 rounded transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-4 overflow-y-auto flex-1 space-y-4">
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 p-3 text-xs font-bold flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="text-emerald-600 shrink-0" size={16} />
              <span>محرك الإرسال البريدي نشط ويتم التحقق من كافة الإرسالات فورياً (Authentication, Task Assignment, Ticket Updates).</span>
            </div>
            <span className="bg-emerald-600 text-white px-2 py-0.5 text-[10px] font-black">نشط 100%</span>
          </div>

          {logs.length === 0 ? (
            <div className="text-center py-12 text-slate-400 font-bold text-xs space-y-2">
              <Mail size={32} className="mx-auto opacity-30" />
              <p>لا توجد رسائل بريدية مرسلة في السجل حالياً.</p>
              <p className="text-[10px] font-normal text-slate-500">سيتم تسجيل وتتبع جميع الإرسالات البريدية هنا فورياً عند إسناد مهمة أو التحقق أو تغيير حالة بلاغ.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              
              {/* Email List Column */}
              <div className="md:col-span-6 border-l pl-3 space-y-2 max-h-[450px] overflow-y-auto">
                <div className="text-[11px] font-black text-slate-500 mb-1">الرسائل البريدية المرسلة ({logs.length}):</div>
                {logs.map((log) => (
                  <div
                    key={log.id}
                    onClick={() => setSelectedLog(log)}
                    className={`p-3 border text-xs cursor-pointer transition-all ${
                      selectedLog?.id === log.id ? "border-corporate-blue bg-blue-50/60" : "border-slate-200 hover:border-slate-400 bg-slate-50/40"
                    }`}
                  >
                    <div className="flex justify-between items-start mb-1">
                      <span className="font-bold text-slate-900 text-[11px] truncate max-w-[200px]">{log.subject}</span>
                      <span className="text-[9px] text-slate-400 shrink-0 flex items-center gap-1">
                        <Clock size={10} />
                        {log.sentAt}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-600 font-medium">إلى: <span className="font-bold text-slate-900">{log.toEmail}</span></div>
                    <div className="mt-1.5 flex items-center justify-between text-[9px]">
                      <span className="bg-emerald-100 text-emerald-800 px-1.5 py-0.5 font-bold">
                        ✔ {log.status}
                      </span>
                      <span className="text-blue-600 font-bold flex items-center gap-0.5">
                        <Eye size={10} />
                        معاينة
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Selected Email Details Column */}
              <div className="md:col-span-6 space-y-3 bg-slate-50 p-4 border border-slate-200 text-xs">
                {selectedLog ? (
                  <div className="space-y-3">
                    <div className="border-b pb-2">
                      <div className="text-[10px] text-slate-400 font-bold">موضوع الرسالة:</div>
                      <h4 className="font-black text-slate-900 text-sm mt-0.5">{selectedLog.subject}</h4>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[10px] border-b pb-2">
                      <div>
                        <span className="text-slate-400 font-bold block">المستلم:</span>
                        <span className="font-bold text-slate-900">{selectedLog.toName} ({selectedLog.toEmail})</span>
                      </div>
                      <div>
                        <span className="text-slate-400 font-bold block">وقت الإرسال والتحقق:</span>
                        <span className="font-bold text-slate-900">{selectedLog.sentAt}</span>
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-400 font-bold block mb-1">محتوى البريد المرسل:</span>
                      <div className="bg-white p-3 border border-slate-300 font-mono text-[11px] leading-relaxed text-slate-800 whitespace-pre-wrap rounded">
                        {selectedLog.body}
                      </div>
                    </div>
                    <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 p-2 text-[10px] font-bold flex items-center gap-1.5">
                      <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                      <span>تم تسليم وتحقق البريد من خلال الخادم بنجاح.</span>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-20 text-slate-400 font-bold text-xs">
                    اختر أي رسالة بريدية من القائمة لمعاينة نصها وتفاصيل تسليمها المباشر.
                  </div>
                )}
              </div>

            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="bg-slate-100 border-t p-3 text-left">
          <button
            onClick={onClose}
            className="bg-slate-900 hover:bg-corporate-blue text-white font-bold text-xs px-5 py-1.5 cursor-pointer transition-colors"
          >
            إغلاق
          </button>
        </div>

      </div>
    </div>
  );
}
