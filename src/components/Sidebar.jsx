import React from "react";
import { Link } from "react-router-dom";
import { 
  Home, 
  FileText, 
  Wrench, 
  Users, 
  UserCheck, 
  Boxes, 
  Settings as SettingsIcon,
  LogOut,
  X,
  ShieldCheck,
  Bell,
  Navigation,
  MessageSquare
} from "lucide-react";
import { useToast } from "./Toast";
import { useSettings } from "./SettingsContext";

export default function Sidebar({ activeTab, onLogout, tickets = [], role = "admin", isOpen = false, onClose, userName, customerCompany = "", basePath = "" }) {
  const toast = useToast();
  const { settings } = useSettings();

  const renderAdminMenu = () => {
    const newTicketsCount = tickets.filter(t => t.status === "جديد").length;

    const items = [
      { id: "home", label: "الرئيسية", icon: Home, path: `${basePath}/home` },
      { id: "tickets", label: "البلاغات", icon: FileText, path: `${basePath}/tickets`, counter: newTicketsCount },
      { id: "customers", label: "العملاء", icon: Users, path: `${basePath}/customers` },
      { id: "equipment", label: "المعدات", icon: Wrench, path: `${basePath}/equipment` },
      { id: "warehouse", label: "المخزون", icon: Boxes, path: `${basePath}/warehouse` },
      { id: "technicians", label: "الفنيين", icon: UserCheck, path: `${basePath}/technicians` },
      { id: "chats", label: "المحادثات المباشرة", icon: MessageSquare, path: `${basePath}/chats` },
      { id: "tracking", label: "تتبع المندوب والفنيين", icon: Navigation, path: `${basePath}/tickets/live/track` },
      { id: "contracts", label: "عقود الصيانة", icon: ShieldCheck, path: `${basePath}/contracts` },
      { id: "notifications", label: "الإشعارات", icon: Bell, path: `${basePath}/notifications` },
      { id: "profile", label: "الملف الشخصي والبيانات", icon: UserCheck, path: `${basePath}/profile` },
      { id: "settings", label: "الإعدادات", icon: SettingsIcon, path: `${basePath}/settings` }
    ];

    return (
      <div className="space-y-1 font-medium">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <Link
              key={item.id}
              to={item.path}
              onClick={() => onClose && onClose()}
              className={`flex items-center justify-between px-3.5 py-2.5 text-xs font-bold transition-all duration-150 rounded-lg cursor-pointer ${
                isActive
                  ? "bg-blue-800 text-white shadow-sm font-extrabold"
                  : "text-slate-700 hover:bg-slate-100 hover:text-blue-900"
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon
                  size={17}
                  className={isActive ? "text-white" : "text-slate-500"}
                />
                <span className="text-right">{item.label}</span>
              </div>
              {item.counter > 0 && (
                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full flex items-center justify-center shrink-0 border ${
                  isActive ? "bg-white text-blue-900 border-white" : "bg-red-500 text-white border-red-500"
                }`}>
                  {item.counter}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    );
  };

  const renderNonAdminMenu = () => {
    let roleNewCount = 0;
    if (role === "customer") {
      roleNewCount = tickets.filter(t => t.status === "جديد" && t.customerName === userName).length;
    } else if (role === "technician") {
      roleNewCount = tickets.filter(t => t.status === "جديد" && t.assignedTechnician === userName).length;
    }

    const items = role === "customer"
      ? [
          { id: "home", label: "الرئيسية", icon: Home, path: `${basePath}/home` },
          { id: "tickets", label: "بلاغاتي المفتوحة", icon: FileText, path: `${basePath}/tickets`, counter: roleNewCount },
          { id: "equipment", label: "أسطول معداتي", icon: Wrench, path: `${basePath}/equipment` },
          { id: "chats", label: "المحادثات المباشرة", icon: MessageSquare, path: `${basePath}/chats` },
          { id: "contracts", label: "عقود الصيانة", icon: ShieldCheck, path: `${basePath}/contracts` },
          { id: "notifications", label: "الإشعارات", icon: Bell, path: `${basePath}/notifications` },
          { id: "profile", label: "الملف الشخصي والبيانات", icon: UserCheck, path: `${basePath}/profile` }
        ]
      : [
          { id: "home", label: "لوحة المهام والعمل", icon: Home, path: `${basePath}/home` },
          { id: "tickets", label: "مهامي الميدانية", icon: FileText, path: `${basePath}/tickets`, counter: roleNewCount },
          { id: "warehouse", label: "المستودع والمخزون", icon: Boxes, path: `${basePath}/warehouse` },
          { id: "chats", label: "المحادثات المباشرة", icon: MessageSquare, path: `${basePath}/chats` },
          { id: "notifications", label: "الإشعارات", icon: Bell, path: `${basePath}/notifications` },
          { id: "profile", label: "الملف الشخصي والبيانات", icon: UserCheck, path: `${basePath}/profile` }
        ];

    return (
      <div className="space-y-1 font-medium">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <Link
              key={item.id}
              to={item.path}
              onClick={() => onClose && onClose()}
              className={`flex items-center justify-between px-3.5 py-2.5 text-xs font-bold transition-all duration-150 rounded-lg cursor-pointer ${
                isActive
                  ? "bg-blue-800 text-white shadow-sm font-extrabold"
                  : "text-slate-700 hover:bg-slate-100 hover:text-blue-900"
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon
                  size={17}
                  className={isActive ? "text-white" : "text-slate-500"}
                />
                <span className="text-right">{item.label}</span>
              </div>
              {item.counter > 0 && (
                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full flex items-center justify-center shrink-0 border ${
                  isActive ? "bg-white text-blue-900 border-white" : "bg-red-500 text-white border-red-500"
                }`}>
                  {item.counter}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    );
  };

  return (
    <>
      {/* Mobile Sidebar Overlay Backdrop */}
      {isOpen && (
        <div 
          onClick={onClose} 
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px] z-30 md:hidden cursor-pointer"
        />
      )}

      <div className={`w-[250px] bg-white border-l border-slate-200 text-slate-800 flex flex-col h-screen shrink-0 rounded-none fixed md:relative right-0 top-0 z-40 transition-transform duration-300 shadow-sm ${
        isOpen ? "translate-x-0" : "translate-x-full md:translate-x-0"
      }`}>
        {/* Brand Section */}
        <div className="p-4 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 w-full justify-start text-right">
            {settings?.logoUrl ? (
              <img 
                src={settings.logoUrl} 
                alt={settings.companyName || "شعار الشركة"} 
                className="w-9 h-9 object-contain rounded border border-slate-200 bg-white p-1"
              />
            ) : (
              <div className="w-9 h-9 bg-blue-800 rounded flex items-center justify-center shrink-0 border border-blue-900 shadow-xs">
                <svg width="22" height="22" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <rect width="40" height="40" rx="8" fill="#1e40af" />
                  <circle cx="20" cy="20" r="10" stroke="#ffffff" strokeWidth="2.5" />
                  <circle cx="27" cy="15" r="4.5" fill="#facc15" />
                  <path d="M14 22 L20 16 L26 22" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            )}
            <div>
              <h2 className="font-black text-sm text-slate-900 tracking-wider leading-none">{settings?.companyName || "جملة السعودية"}</h2>
              <span className="text-[10px] text-blue-700 font-bold mt-1 block truncate max-w-[140px]">
                {role === "admin" ? "الإدارة العامة" : role === "technician" ? "الفريق الفني" : (customerCompany || "بوابة العميل")}
              </span>
            </div>
          </div>
          {/* Mobile Close X Button */}
          <button
            onClick={onClose}
            className="p-1 hover:bg-slate-200 text-slate-500 border border-transparent md:hidden rounded cursor-pointer flex items-center justify-center shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* Navigation Menu */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto select-none">
          {role === "admin" ? renderAdminMenu() : renderNonAdminMenu()}
        </nav>

        {/* Bottom Section */}
        <div className="p-3.5 border-t border-slate-200 space-y-2 bg-slate-50/50">
          {/* Logout button */}
          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-bold text-red-600 bg-red-50 hover:bg-red-600 hover:text-white border border-red-200 rounded-lg transition-all cursor-pointer shadow-2xs"
          >
            <LogOut size={14} />
            <span>تسجيل الخروج من النظام</span>
          </button>
        </div>
      </div>
    </>
  );
}
