import React, { useState } from "react";
import { Bell, Trash2, Check, X, AlertCircle } from "lucide-react";
import { useNotifications } from "./NotificationProvider";
import { useToast } from "./Toast";
import ConfirmModal from "./ConfirmModal";

import { useAuth } from "./AuthContext";

export default function NotificationsView() {
  const { 
    notifications, 
    getRoleNotifications,
    markAllAsRead, 
    deleteNotification, 
    clearAllNotifications 
  } = useNotifications();
  const { role, userName } = useAuth();
  const toast = useToast();
  const [showConfirmClear, setShowConfirmClear] = useState(false);

  const handleMarkAllRead = async () => {
    await markAllAsRead();
    toast("تم تحديد كافة التنبيهات كمقروءة بنجاح.", "success");
  };

  const handleClearAll = () => {
    setShowConfirmClear(true);
  };

  const executeClearAll = async () => {
    setShowConfirmClear(false);
    await clearAllNotifications();
    toast("تم تفريغ سجل التنبيهات بالكامل.", "info");
  };

  const handleDelete = async (id) => {
    await deleteNotification(id);
    toast("تم حذف التنبيه بنجاح.", "info");
  };

  const displayNotifications = getRoleNotifications ? getRoleNotifications(role, userName) : notifications;
  const unreadCount = displayNotifications.filter(n => n.unread).length;

  return (
    <div className="space-y-6">
      {/* Page Title & Main Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b-[1px] border-slate-200 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">مركز التنبيهات وإشعارات النظام</h2>
          <p className="text-xs text-slate-500 mt-1">تتبع التنبيهات التلقائية للنظام، تحديثات بلاغات الصيانة، ومواعيد عقود الخدمات</p>
        </div>
        <div className="flex items-center gap-3">
          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllRead}
              className="bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-bold py-2.5 px-4 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Check size={16} />
              <span>تحديد الكل كمقروء</span>
            </button>
          )}
          {notifications.length > 0 && (
            <button
              onClick={handleClearAll}
              className="bg-red-50 text-red-600 hover:bg-red-100 text-xs font-bold py-2.5 px-4 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 size={16} />
              <span>مسح السجل بالكامل</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Alert List */}
      <div className="bg-white border-[1px] border-slate-200 p-6 rounded-xl shadow-sm">
        {displayNotifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 space-y-4 text-center">
            <div className="w-16 h-16 bg-slate-50 border-[1px] border-slate-200 rounded-full flex items-center justify-center text-slate-400">
              <Bell size={28} />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-800">صندوق التنبيهات فارغ تماماً</p>
              <p className="text-xs text-slate-400 mt-1">لا توجد أي إشعارات أو تنبيهات متعلقة بحسابك حالياً.</p>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {displayNotifications.map((notif) => (
              <div 
                key={notif.id}
                className={`py-4 flex items-start justify-between gap-4 transition-colors first:pt-0 last:pb-0 ${
                  notif.unread ? "bg-blue-50/10 px-3 -mx-3 rounded-lg" : ""
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className={`mt-0.5 w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                    notif.unread 
                      ? "bg-blue-50 border-[1px] border-blue-200 text-blue-600 animate-pulse" 
                      : "bg-slate-50 border-[1px] border-slate-200 text-slate-400"
                  }`}>
                    <Bell size={14} />
                  </div>
                  <div className="space-y-1">
                    <p className={`text-xs text-slate-800 ${notif.unread ? "font-bold text-blue-900" : "font-semibold"}`}>
                      {notif.text}
                    </p>
                    <span className="text-[10px] text-slate-400  block">{notif.time}</span>
                  </div>
                </div>

                <button
                  onClick={() => handleDelete(notif.id)}
                  title="حذف التنبيه"
                  className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 border-[1px] border-transparent hover:border-red-100 rounded-lg transition-colors cursor-pointer shrink-0"
                >
                  <X size={15} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={showConfirmClear}
        title="تفريغ سجل التنبيهات"
        message="هل أنت متأكد من حذف كافة التنبيهات من السجل نهائياً؟"
        onConfirm={executeClearAll}
        onCancel={() => setShowConfirmClear(false)}
        confirmText="تأكيد الحذف الكامل"
      />
    </div>
  );
}
