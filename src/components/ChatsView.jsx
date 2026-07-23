import React, { useState } from "react";
import { MessageSquare, Shield, User, Wrench, Search, CheckCircle, Clock } from "lucide-react";
import ChatPanel from "./ChatPanel";

export default function ChatsView({ 
  tickets = [], 
  chats = {}, 
  onSendMessage, 
  role = "admin", 
  userName = "" 
}) {
  // Filter tickets that current user has strict access to chat in
  const authorizedTickets = tickets.filter(t => {
    if (role === "admin") return true;
    if (role === "technician") return t.assignedTechnician === userName;
    if (role === "customer") return t.customerName === userName || t.customerName?.includes(userName);
    return false;
  });

  const [selectedTicketId, setSelectedTicketId] = useState(authorizedTickets[0]?.id || null);
  const [searchQuery, setSearchQuery] = useState("");

  const filteredTickets = authorizedTickets.filter(t => {
    const q = searchQuery.toLowerCase();
    return (
      t.id.toLowerCase().includes(q) ||
      (t.customerName && t.customerName.toLowerCase().includes(q)) ||
      (t.equipmentName && t.equipmentName.toLowerCase().includes(q)) ||
      (t.assignedTechnician && t.assignedTechnician.toLowerCase().includes(q))
    );
  });

  const activeTicket = tickets.find(t => t.id === selectedTicketId) || authorizedTickets[0] || null;

  return (
    <div className="space-y-6">
      {/* Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b-[1px] border-slate-200 pb-4">
        <div>
          <h2 className="text-lg font-black text-slate-900">مركز المحادثات والدردشة المباشرة</h2>
          <p className="text-xs text-slate-500 mt-1">
            {role === "admin" && "محادثات الدعم الفني والمتابعة المباشرة مع جميع العملاء والفنيين الميدانيين"}
            {role === "technician" && "المحادثات المباشرة الفنية المتاحة فقط مع العملاء أصحاب البلاغات المسندة وإدارة التوكيل"}
            {role === "customer" && "تواصل مباشر مع الإدارة والفني الميداني المسند على بلاغاتك"}
          </p>
        </div>
        <div className="bg-slate-900 text-white text-xs font-bold px-3 py-2 border-[1px] border-slate-800 rounded-none flex items-center gap-2">
          <MessageSquare size={14} className="text-corporate-blue" />
          <span>{authorizedTickets.length} محادثة مسموحة</span>
        </div>
      </div>

      {/* Main 2-Column Chat Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[650px]">
        {/* Right Panel: Conversations List */}
        <div className="lg:col-span-4 bg-white border-[1px] border-slate-200 flex flex-col h-full rounded-none overflow-hidden">
          {/* Search Bar */}
          <div className="p-3 border-b-[1px] border-slate-200 bg-slate-50">
            <div className="relative">
              <span className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-slate-400">
                <Search size={14} />
              </span>
              <input
                type="text"
                placeholder="ابحث برقم البلاغ، العميل، أو الفني..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-white border-[1px] border-slate-300 rounded-none py-1.5 pr-8 pl-3 text-xs text-slate-900 focus:outline-none focus:border-corporate-blue"
              />
            </div>
          </div>

          {/* Conversations List */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {filteredTickets.length === 0 ? (
              <div className="p-8 text-center text-slate-400 font-bold text-xs">
                لا توجد غرف محادثة مسموحة مطابقة للبحث.
              </div>
            ) : (
              filteredTickets.map((t) => {
                const isSelected = t.id === (activeTicket?.id);
                const ticketMsgs = chats[t.id] || [];
                const lastMsg = ticketMsgs[ticketMsgs.length - 1];

                return (
                  <div
                    key={t.id}
                    onClick={() => setSelectedTicketId(t.id)}
                    className={`p-3.5 cursor-pointer transition-all ${
                      isSelected
                        ? "bg-slate-900 text-white font-bold"
                        : "hover:bg-slate-50 text-slate-800"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className={`font-mono text-xs font-black ${isSelected ? "text-corporate-gold" : "text-corporate-blue"}`}>
                        {t.id}
                      </span>
                      <span className={`text-[9px] px-1.5 py-0.5 font-bold ${
                        isSelected ? "bg-slate-800 text-slate-300" : "bg-slate-100 text-slate-600"
                      }`}>
                        {t.status}
                      </span>
                    </div>

                    <div className="space-y-0.5 text-xs">
                      <p className={`font-bold truncate ${isSelected ? "text-white" : "text-slate-900"}`}>
                        {t.equipmentName} ({t.serial || "S/N"})
                      </p>
                      <p className={`text-[10px] truncate ${isSelected ? "text-slate-300" : "text-slate-500"}`}>
                        العميل: {t.customerName} | الفني: {t.assignedTechnician}
                      </p>
                    </div>

                    {lastMsg && (
                      <p className={`text-[10px] truncate mt-2 italic ${isSelected ? "text-slate-400" : "text-slate-400"}`}>
                        آخر رسالة: {lastMsg.text}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Left Panel: Active Conversation Window */}
        <div className="lg:col-span-8 h-full">
          {activeTicket ? (
            <ChatPanel
              ticketId={activeTicket.id}
              currentUserRole={role}
              currentUserName={userName}
              chats={chats}
              onSendMessage={onSendMessage}
            />
          ) : (
            <div className="bg-white border-[1px] border-slate-200 h-full flex flex-col items-center justify-center p-8 text-slate-400 space-y-2">
              <MessageSquare size={36} />
              <p className="font-bold text-xs">اختر محادثة من القائمة للبدء في التواصل الفني</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
