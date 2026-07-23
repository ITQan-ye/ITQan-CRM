import React, { useState, useRef, useEffect } from "react";
import { Send, MessageSquare, Users, Shield, User, Wrench } from "lucide-react";

export default function ChatPanel({ ticketId, currentUserRole, currentUserName, chats = {}, onSendMessage }) {
  const [inputText, setInputText] = useState("");
  const messagesEndRef = useRef(null);

  const ticketMessages = chats[ticketId] || [
    { senderName: "النظام", senderRole: "system", text: `تم إنشاء غرفة الدردشة الفنية للبلاغ ${ticketId}.`, time: "09:00 ص" }
  ];

  // Auto scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [ticketMessages]);

  const handleSend = (e) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    const newMessage = {
      senderName: currentUserName,
      senderRole: currentUserRole,
      text: inputText.trim(),
      time: new Date().toLocaleTimeString("ar-SA", { hour: "2-digit", minute: "2-digit" })
    };

    onSendMessage(ticketId, newMessage);
    setInputText("");
  };

  const getRoleBadge = (role) => {
    switch (role) {
      case "admin":
        return (
          <span className="bg-slate-900 text-white border-[1px] border-slate-800 text-[9px] font-bold px-1.5 py-0.5 rounded-none flex items-center gap-1">
            <Shield size={10} className="text-corporate-blue" />
            <span>الإدارة</span>
          </span>
        );
      case "customer":
        return (
          <span className="bg-blue-50 text-corporate-blue border-[1px] border-blue-200 text-[9px] font-bold px-1.5 py-0.5 rounded-none flex items-center gap-1">
            <User size={10} />
            <span>العميل</span>
          </span>
        );
      case "technician":
        return (
          <span className="bg-amber-50 text-amber-700 border-[1px] border-amber-200 text-[9px] font-bold px-1.5 py-0.5 rounded-none flex items-center gap-1">
            <Wrench size={10} />
            <span>الفني</span>
          </span>
        );
      default:
        return (
          <span className="bg-slate-100 text-slate-500 text-[9px] font-bold px-1.5 py-0.5 rounded-none">
            النظام
          </span>
        );
    }
  };

  const getBubbleClass = (role) => {
    switch (role) {
      case currentUserRole:
        return "bg-slate-900 text-white border-slate-800 text-right mr-auto";
      case "system":
        return "bg-slate-50 text-slate-500 border-slate-200 text-center mx-auto max-w-[90%] font-medium italic";
      default:
        return "bg-white text-slate-800 border-slate-200 text-right ml-auto";
    }
  };

  return (
    <div className="flex flex-col h-full bg-white border-[1px] border-slate-200 rounded-none overflow-hidden">
      {/* Chat Header */}
      <div className="p-4 border-b-[1px] border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquare size={16} className="text-corporate-blue" />
          <h4 className="font-black text-slate-900 text-xs">غرفة المحادثة والتواصل الفني البلاغ: <span className="font-mono text-corporate-blue">{ticketId}</span></h4>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-600 bg-white px-2.5 py-1 border border-slate-200">
          <Users size={12} className="text-corporate-blue" />
          <span>
            {currentUserRole === "admin" && "المشاركون: الإدارة + العميل + الفني المكلف"}
            {currentUserRole === "technician" && "التواصل مسموح مع: الإدارة + العميل صاحب البلاغ فقط"}
            {currentUserRole === "customer" && "التواصل مسموح مع: الإدارة + الفني المسند فقط"}
          </span>
        </div>
      </div>

      {/* Messages List Area */}
      <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50/50">
        {ticketMessages.map((msg, index) => {
          const isSystem = msg.senderRole === "system";
          const isOwn = msg.senderRole === currentUserRole;

          return (
            <div
              key={index}
              className={`flex flex-col max-w-[85%] space-y-1 ${
                isOwn ? "items-end ml-auto" : isSystem ? "items-center mx-auto" : "items-start mr-auto"
              }`}
            >
              {!isSystem && (
                <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 px-1">
                  <span>{msg.senderName}</span>
                  {getRoleBadge(msg.senderRole)}
                </div>
              )}
              <div
                className={`p-3 border-[1px] text-xs leading-relaxed rounded-none shadow-none ${getBubbleClass(
                  msg.senderRole
                )}`}
              >
                <p>{msg.text}</p>
                {!isSystem && (
                  <span
                    className={`text-[9px] block mt-1.5 font-medium ${
                      isOwn ? "text-slate-400 text-left" : "text-slate-400 text-right"
                    }`}
                  >
                    {msg.time}
                  </span>
                )}
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Message Input Box */}
      <form onSubmit={handleSend} className="p-3 border-t-[1px] border-slate-200 bg-white flex gap-2">
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder={`اكتب رسالة بصفتك (${currentUserRole === "admin" ? "المدير" : currentUserRole === "customer" ? "العميل" : "الفني"})...`}
          className="flex-1 bg-slate-50 border-[1px] border-slate-300 rounded-none py-2 px-3 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-corporate-blue focus:ring-0 placeholder-slate-400"
        />
        <button
          type="submit"
          className="bg-slate-900 hover:bg-corporate-blue text-white p-2 border-[1px] border-slate-800 transition-colors rounded-none flex items-center justify-center shrink-0"
        >
          <Send size={14} className="rotate-180" />
        </button>
      </form>
    </div>
  );
}
