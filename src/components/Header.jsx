import React, { useState, useEffect } from "react";
import { Search, Bell, ShieldCheck, User, LogOut, Menu, Mail } from "lucide-react";
import { useNavigate } from "react-router-dom";
import EmailLogsModal from "./EmailLogsModal";
import { useNotifications } from "./NotificationProvider";

export default function Header({ onLogout, onToggleSidebar, role, pageTitle = "الرئيسية", notifications = [], onMarkAllAsRead, userName, userEmail, customerCompany = "", basePath = "" }) {
  const navigate = useNavigate();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const notifContext = useNotifications();
  const getRoleNotifications = notifContext?.getRoleNotifications;

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const activeNotifications = getRoleNotifications ? getRoleNotifications(role, userName) : notifications;
  const unreadCount = activeNotifications.filter(n => n.unread).length;

  const timeString = currentTime.toLocaleTimeString("ar-SA-u-nu-latn", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const dateString = currentTime.toLocaleDateString("ar-SA-u-nu-latn", { weekday: "long", year: "numeric", month: "long", day: "numeric" });

  return (
    <header className="h-16 bg-white border-b-[1px] border-slate-200 flex items-center justify-between px-6 shrink-0 rounded-none shadow-none z-10">
      
      {/* Title & Brand */}
      <div className="flex items-center gap-3">
        {/* Hamburger Menu Toggle for Mobile */}
        <button
          onClick={onToggleSidebar}
          className="p-1 hover:bg-slate-100 text-slate-500 hover:text-slate-800 md:hidden rounded-none cursor-pointer flex items-center justify-center shrink-0"
        >
          <Menu size={20} />
        </button>

        <h3 className="text-sm sm:text-base font-bold text-slate-800 tracking-tight flex items-center gap-2">
          <span>{pageTitle}</span>
        </h3>
      </div>

      {/* Digital Clock & Date */}
      <div className="hidden lg:flex flex-col items-center justify-center text-slate-500 font-semibold text-[10px] leading-none bg-slate-50 px-3 py-1.5 border-[1px] border-slate-200 rounded-lg">
        <span className="mt-1 text-slate-800">{dateString} - <span className="text-slate-800 text-[11px] font-bold">{timeString} </span></span>
        
      </div>

      {/* Center/Right Actions */}
      <div className="flex items-center gap-6">
        
        {/* Search Bar */}
        <div className="relative w-90 hidden md:block">
          <span className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-slate-400">
            <Search size={16} />
          </span>
          <input
            type="text"
            placeholder="بحث عن بلاغ، عميل، معدة..."
            className="w-full bg-slate-50 border-[1px] border-slate-300 rounded py-1.5 pr-9 pl-3 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-corporate-blue focus:ring-0 placeholder-slate-400"
          />
        </div>

        {/* Notifications Icon with Red Badge */}
        <div className="relative flex items-center gap-2">
          <button
            onClick={() => setShowEmailModal(true)}
            className="p-1.5 hover:bg-slate-100 text-slate-700 transition-colors border-[1px] border-slate-300 hover:border-slate-400 rounded text-xs font-bold flex items-center gap-1 cursor-pointer"
            title="سجل الإرسال البريدي والتحقق"
          >
            <Mail size={15} className="text-corporate-blue" />
            <span className="hidden sm:inline text-[11px]">سجل البريد</span>
          </button>

          <button
            onClick={() => {
              navigate(`${basePath}/notifications`);
            }}
            className="p-1.5 hover:bg-slate-100 text-slate-600 transition-colors border-[1px] border-transparent hover:border-slate-200 rounded-full relative cursor-pointer"
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 bg-red-600 text-white text-[8px] font-bold w-4 h-4 flex items-center justify-center border-[1px] border-white rounded-full notification-badge-circle">
                {unreadCount}
              </span>
            )}
          </button>
        </div>

        {/* Admin Profile */}
        <div className="relative">
          <button
            onClick={() => {
              setShowProfileMenu(!showProfileMenu);
            }}
            className="flex items-center gap-3 p-1 hover:bg-slate-100 transition-colors border-[1px] border-transparent hover:border-slate-200 rounded-none cursor-pointer"
          >
            <div className="w-8 h-8 bg-slate-900 text-white font-bold text-xs flex items-center justify-center border-[1px] border-slate-700 rounded-full">
              {userName ? userName.split(" ").slice(0, 2).map(x => x[0]).join("") : "أ ق"}
            </div>
            <div className="text-right hidden sm:block">
              <p className="text-xs font-bold text-slate-800 leading-none">{userName || "م. أمين قحطان"}</p>
              <span className="text-[9px] text-slate-500 font-semibold mt-0.5 block">
                {role === "admin" ? "مدير النظام العام" : role === "technician" ? "فني صيانة" : "عميل "}
              </span>
            </div>
          </button>

          {showProfileMenu && (
            <div className="absolute left-0 mt-2 w-48 bg-white border-[1px] border-slate-300 rounded-none shadow-none z-50">
              <div className="p-3 border-b-[1px] border-slate-200 text-right bg-slate-50">
                <p className="text-xs font-bold text-slate-900">{userName || "مستخدم للنظام"}</p>
                <p className="text-[10px] text-slate-500 mt-0.5 dir-ltr text-right truncate">
                  {userEmail || (role === "admin" ? "admin@jumla.sa" : role === "technician" ? "tech@jumla.sa" : "customer@jumla.sa")}
                </p>
              </div>
              <button
                onClick={() => {
                  setShowProfileMenu(false);
                  navigate(`${basePath}/profile`);
                }}
                className="w-full flex items-center justify-between px-3 py-2 text-xs text-slate-800 hover:bg-slate-100 text-right font-bold transition-colors border-b border-slate-100 cursor-pointer"
              >
                <span>الملف الشخصي والبيانات</span>
                <User size={14} className="text-corporate-blue" />
              </button>
              <button
                onClick={onLogout}
                className="w-full flex items-center justify-between px-3 py-2.5 text-xs text-red-600 hover:bg-red-50 text-right font-bold transition-colors rounded-none cursor-pointer"
              >
                <span>تسجيل خروج</span>
                <LogOut size={14} />
              </button>
            </div>
          )}
        </div>

      </div>

      <EmailLogsModal isOpen={showEmailModal} onClose={() => setShowEmailModal(false)} />
    </header>
  );
}
