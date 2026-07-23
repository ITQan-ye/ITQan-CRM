import React, { createContext, useContext, useState, useEffect } from "react";
import { supabase } from "../supabaseClient";
import { useToast } from "./Toast";

const NotificationContext = createContext(null);

export function useNotifications() {
  return useContext(NotificationContext);
}

export function NotificationProvider({ children }) {
  const [notifications, setNotifications] = useState([]);
  const addToast = useToast();

  const fetchNotifications = async () => {
    if (!supabase) return;
    try {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .order("created_at", { ascending: false });
      if (!error && data) {
        setNotifications(
          data.map(n => ({
            id: n.id,
            title: n.title,
            message: n.message,
            text: `${n.title}: ${n.message}`,
            type: n.type || "general",
            targetRole: n.target_role || n.targetRole,
            targetUser: n.target_user || n.targetUser,
            time: new Date(n.created_at || Date.now()).toLocaleTimeString("ar-SA", {
              hour: "2-digit",
              minute: "2-digit"
            }),
            unread: !n.read
          }))
        );
      }
    } catch (err) {
      console.error("Error fetching notifications:", err);
    }
  };

  const addSystemNotification = async (title, message, type = "general", targetRole = null, targetUser = null) => {
    const newNotifObj = {
      id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      title,
      message,
      text: `${title}: ${message}`,
      type,
      targetRole,
      targetUser,
      time: new Date().toLocaleTimeString("ar-SA", { hour: "2-digit", minute: "2-digit" }),
      unread: true
    };

    setNotifications(prev => [newNotifObj, ...prev]);

    if (!supabase) {
      if (addToast) addToast(`${title}: ${message}`, "info");
      return;
    }
    try {
      await supabase.from("notifications").insert([{
        title,
        message
      }]);
    } catch (err) {
      console.warn("Could not insert DB notification, preserved locally:", err);
    }
  };

  const getRoleNotifications = (role, userName) => {
    return notifications.filter(n => {
      // Direct targetRole match requirement
      if (n.targetRole && n.targetRole !== role) {
        return false;
      }
      // Direct targetUser match requirement if specified
      if (n.targetUser && userName && n.targetUser !== userName && n.targetUser !== "الكل") {
        return false;
      }

      const type = n.type || "general";

      if (role === "admin") {
        // Admin strictly receives: new_ticket, new_equipment_request, part_request, status_change, message
        return ["new_ticket", "new_equipment_request", "part_request", "status_change", "message", "admin", "general"].includes(type) && n.targetRole !== "technician" && n.targetRole !== "customer";
      }

      if (role === "technician") {
        // Technician strictly receives: task_assigned, message
        return ["task_assigned", "message", "technician", "general"].includes(type);
      }

      if (role === "customer") {
        // Customer strictly receives: warranty_expiration, task_assigned, status_change, message
        return ["warranty_expiration", "task_assigned", "status_change", "message", "customer", "general"].includes(type);
      }

      return true;
    });
  };

  const markAllAsRead = async () => {
    setNotifications(prev => prev.map(n => ({ ...n, unread: false })));
    if (!supabase) return;
    try {
      await supabase.from("notifications").update({ read: true }).eq("read", false);
    } catch (err) {
      console.error("Error marking notifications as read:", err);
    }
  };

  const deleteNotification = async (id) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
    if (!supabase) return;
    try {
      await supabase.from("notifications").delete().eq("id", id);
    } catch (err) {
      console.error("Error deleting notification:", err);
    }
  };

  const clearAllNotifications = async () => {
    setNotifications([]);
    if (!supabase) return;
    try {
      await supabase.from("notifications").delete().not("id", "is", "null");
    } catch (err) {
      console.error("Error clearing all notifications:", err);
    }
  };

  const notifyTechnicianAssigned = async (techName, ticketId, equipmentName, locationName, customerName) => {
    // 1. Notification to Technician ONLY
    await addSystemNotification(
      `إسناد مهمة صيانة جديدة`,
      `تم إسناد البلاغ رقم (${ticketId}) لك للمعدة (${equipmentName}) في موقع (${locationName || 'الميدان'}).`,
      "task_assigned",
      "technician",
      techName
    );

    // 2. Notification to Customer ONLY
    if (customerName) {
      await addSystemNotification(
        `إسناد بلاغ الصيانة لفني`,
        `تم إسناد بلاغك رقم (${ticketId}) للمعدة (${equipmentName}) إلى الفني الميداني (${techName}).`,
        "task_assigned",
        "customer",
        customerName
      );
    }

    if (addToast) {
      setTimeout(() => {
        addToast(`📧 [إشعار فوري]: تم إرسال تنبيه مباشر للفني (${techName}) وللعميل (${customerName || 'صاحب البلاغ'}) بنجاح.`, "success");
      }, 300);
    }
  };

  return (
    <NotificationContext.Provider value={{ 
      notifications, 
      fetchNotifications, 
      markAllAsRead, 
      addSystemNotification,
      getRoleNotifications,
      notifyTechnicianAssigned,
      deleteNotification,
      clearAllNotifications
    }}>
      {children}
    </NotificationContext.Provider>
  );
}
