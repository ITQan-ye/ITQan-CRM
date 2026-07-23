import React, { useState, useEffect, useRef } from "react";
import { Routes, Route, Navigate, useNavigate, useLocation } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import DashboardHomeView from "../components/DashboardHomeView";
import TicketsView from "../components/TicketsView";
import EquipmentView from "../components/EquipmentView";
import CustomersView from "../components/CustomersView";
import TechniciansView from "../components/TechniciansView";
import WarehouseView from "../components/WarehouseView";
import ReportsView from "../components/ReportsView";
import SettingsView from "../components/SettingsView";
import CustomerHomeView from "../components/CustomerHomeView";
import TechnicianHomeView from "../components/TechnicianHomeView";
import NotificationsView from "../components/NotificationsView";
import EquipmentReportView from "../components/EquipmentReportView";
import CustomerReportView from "../components/CustomerReportView";
import PartReportView from "../components/PartReportView";
import TechnicianTrackingView from "../components/TechnicianTrackingView";
import ChatsView from "../components/ChatsView";
import ProfileView from "../components/ProfileView";
import { supabase } from "../supabaseClient";
import { useNotifications } from "../components/NotificationProvider";
import { useToast } from "../components/Toast";
import Loader from "../components/Loader";
import { ShieldAlert, ShieldCheck } from "lucide-react";

import { 
  initialTickets, 
  initialTechnicians, 
  initialEquipment, 
  initialCustomers, 
  initialWarehouse, 
  initialWarehouseRequests 
} from "../data/mockData";

export default function Dashboard({ onLogout, role, userName, user }) {
  const navigate = useNavigate();
  const location = useLocation();
  const notifContext = useNotifications();
  const toast = useToast();
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  // Shared tickets chat state
  const [chats, setChats] = useState({
    "Ticket #123456": [
      { senderName: "النظام", senderRole: "system", text: "تم إنشاء غرفة الدردشة الفنية لبلاغ الصيانة الدوري #123456.", time: "09:00 ص" },
      { senderName: "محمد", senderRole: "technician", text: "أنا متوجه حالياً للموقع للبدء في الفحص الدوري وتغيير الزيت وفلاتر الهيدروليك.", time: "10:15 ص" },
      { senderName: "م. أمين قحطان", senderRole: "admin", text: "ممتاز يا محمد. يرجى فحص ضغط الزيوت وإبلاغنا إذا كانت هناك قطع مستهلكة تحتاج استبدال.", time: "10:30 ص" }
    ],
    "Ticket #123458": [
      { senderName: "النظام", senderRole: "system", text: "تم إنشاء غرفة الدردشة لبلاغ ذراع ناقل الحركة #123458.", time: "08:15 ص" },
      { senderName: "أحمد", senderRole: "technician", text: "تأكدت من الخلل، نحتاج ذراع ناقل حركة جديد من المستودع لتجهيز التذكرة.", time: "09:10 ص" },
      { senderName: "العميل الفهد", senderRole: "customer", text: "يرجى الإسراع بالطلب وتجهيز المعدة، فلدينا التزامات تسليم مشاريع.", time: "09:45 ص" }
    ]
  });

  // Notifications from Provider
  const { notifications, markAllAsRead, fetchNotifications } = useNotifications();

  // Core unified state initialized to empty arrays under the Zero Mock Data Policy
  const [tickets, setTickets] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [warehouseParts, setWarehouseParts] = useState([]);
  const [warehouseRequests, setWarehouseRequests] = useState([]);
  const [cities, setCities] = useState(["الرياض", "جدة", "الدمام", "مكة المكرمة", "المدينة المنورة"]);

  const handleAddCity = async (cityName) => {
    if (!cityName || !cityName.trim()) return;
    const name = cityName.trim();
    if (cities.includes(name)) return;
    setCities(prev => [...prev, name]);
    if (supabase) {
      try {
        await supabase.from('cities').insert({ name });
      } catch (err) {
        console.error("Error inserting city to Supabase:", err);
      }
    }
  };

  const handleDeleteCity = async (cityName) => {
    setCities(prev => prev.filter(c => c !== cityName));
    if (supabase) {
      try {
        await supabase.from('cities').delete().eq('name', cityName);
      } catch (err) {
        console.error("Error deleting city from Supabase:", err);
      }
    }
  };

  // Keep refs of all states to prevent stale closures in async sync functions
  const stateRef = useRef({ tickets, technicians, equipment, customers, warehouseParts, warehouseRequests, notifications });
  useEffect(() => {
    stateRef.current = { tickets, technicians, equipment, customers, warehouseParts, warehouseRequests, notifications };
  }, [tickets, technicians, equipment, customers, warehouseParts, warehouseRequests, notifications]);

  // Top-level UUID validator
  const isValidUUID = (str) => typeof str === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);

  // DB Mapping Helper Functions
  const mapCustomerToDb = (c) => {
    const obj = {
      name: c.name || c.company || "عميل",
      company: c.company || c.name || "شركة",
      phone: c.phone || `+9665${Math.floor(10000000 + Math.random() * 90000000)}`,
      email: c.email || null,
      location: c.location || "السعودية",
      active_contracts: c.activeContracts || "بدون عقد - دفع فردي (منتهٍ)",
      status: c.status || "نشط"
    };
    if (c.id && isValidUUID(c.id)) {
      obj.id = c.id;
    }
    return obj;
  };

  const mapTechnicianToDb = (t) => ({
    id: t.id,
    name: t.name,
    specialization: t.specialization,
    city: t.city,
    rating: parseFloat(t.rating) || 5.0,
    status: t.status || 'متاح',
    experience: t.experience || '5 سنوات خبرة',
    qualifications: t.qualifications || 'شهادة اعتماد فني معتمد من XCMG'
  });

  const mapEquipmentToDb = (e) => {
    const cust = stateRef.current.customers.find(c => c.company === e.customerName || c.name === e.customerName);
    const tech = stateRef.current.technicians.find(t => t.name === e.technicianAssigned);
    const dbObj = {
      name: e.name,
      serial: e.serial,
      customer_id: cust && isValidUUID(cust.id) ? cust.id : null,
      purchase_date: e.purchaseDate || new Date().toISOString().split("T")[0],
      warranty_months: e.warrantyMonths ? parseInt(e.warrantyMonths) : 24,
      warranty_status: e.warrantyStatus || "سارٍ",
      failures_count: e.failuresCount || 0,
      maintenance_count: e.maintenanceCount || 0,
      last_visit: e.lastVisit || null,
      assigned_technician_id: tech && isValidUUID(tech.id) ? tech.id : null,
      status: e.status || (e.isApproved ? 'نشط' : 'في انتظار الموافقة'),
      is_approved: e.isApproved !== undefined ? e.isApproved : true
    };

    if (e.id && isValidUUID(e.id)) {
      dbObj.id = e.id;
    }

    return dbObj;
  };

  const mapTicketToDb = (t) => {
    const allCustomers = stateRef.current.customers || [];
    const cust = allCustomers.find(c => 
      c.company === t.customerName || 
      c.name === t.customerName || 
      (c.id && t.customer_id && String(c.id) === String(t.customer_id))
    );

    const tech = (stateRef.current.technicians || []).find(tech => 
      tech.name === t.assignedTechnician || 
      (tech.id && t.assigned_technician_id && String(tech.id) === String(t.assigned_technician_id))
    );

    const dbObj = {
      id: String(t.id),
      customer_name: t.customerName || cust?.company || cust?.name || "عميل مسجل",
      equipment_name: t.equipmentName || "معدة صيانة",
      serial: t.serial || "S/N-DEFAULT",
      problem_type: t.problemType || t.serviceType || "صيانة عامة",
      urgency: t.urgency || "عادي",
      description: t.description || "بلاغ صيانة جديد",
      creation_date: t.creationDate || new Date().toISOString().split("T")[0],
      warranty_status: t.warrantyStatus || "سارٍ",
      service_type: t.serviceType || (t.warrantyStatus === "سارٍ" ? "إصلاح مجاني" : "خدمة مدفوعة"),
      status: t.status || 'جديد',
      assigned_technician: t.assignedTechnician || tech?.name || "غير مسند",
      location: t.location || "الموقع الميداني"
    };

    if (cust && cust.id && isValidUUID(cust.id)) {
      dbObj.customer_id = cust.id;
    } else if (t.customer_id && isValidUUID(t.customer_id)) {
      dbObj.customer_id = t.customer_id;
    } else {
      dbObj.customer_id = null;
    }

    if (tech && tech.id && isValidUUID(tech.id)) {
      dbObj.assigned_technician_id = tech.id;
    } else if (t.assigned_technician_id && isValidUUID(t.assigned_technician_id)) {
      dbObj.assigned_technician_id = t.assigned_technician_id;
    } else {
      dbObj.assigned_technician_id = null;
    }

    return dbObj;
  };

  const mapWarehousePartToDb = (p) => ({
    id: p.id,
    part_no: p.partNo,
    name: p.name,
    category: p.category,
    stock: p.stock,
    price: p.price,
    status: p.status || 'متوفر'
  });

  const mapWarehouseRequestToDb = (r) => {
    const tech = stateRef.current.technicians.find(t => t.name === r.technicianName);
    return {
      id: r.id,
      ticket_id: r.ticketId,
      part_no: r.partNo,
      qty: r.qty,
      priority: r.priority,
      technician_id: tech && isValidUUID(tech.id) ? tech.id : null,
      status: r.status,
      warranty: r.warranty,
      date: r.date
    };
  };

  // Notification actions are delegated to NotificationProvider

  // Delta Sync Function
  const syncTableDelta = async (oldItems, newItems, tableName, mapToDb, primaryKey = 'id') => {
    if (!supabase) return;

    try {
      const oldMap = new Map(oldItems.map(item => [item[primaryKey], item]));
      const newMap = new Map(newItems.map(item => [item[primaryKey], item]));

      // 1. Find Deletions
      const deletedIds = [];
      for (const [id, item] of oldMap.entries()) {
        if (!newMap.has(id)) {
          deletedIds.push(id);
        }
      }

      // 2. Find Insertions and Updates
      const inserts = [];
      const updates = [];
      for (const [id, newItem] of newMap.entries()) {
        const oldItem = oldMap.get(id);
        if (!oldItem) {
          const dbPayload = mapToDb(newItem);
          if (dbPayload) inserts.push(dbPayload);
        } else {
          // Compare objects excluding sub-arrays to avoid redundant triggers
          const cleanOld = { ...oldItem, requestParts: undefined, purchasedEquipment: undefined };
          const cleanNew = { ...newItem, requestParts: undefined, purchasedEquipment: undefined };
          if (JSON.stringify(cleanOld) !== JSON.stringify(cleanNew)) {
            const dbPayload = mapToDb(newItem);
            if (dbPayload) updates.push(dbPayload);
          }
        }
      }

      // Run Queries
      if (deletedIds.length > 0) {
        try {
          const { error } = await supabase.from(tableName).delete().in(primaryKey, deletedIds);
          if (error) console.warn(`[Supabase Delete Warning on ${tableName}]:`, error);
        } catch (delErr) {
          console.warn(`[Supabase Delete Catch on ${tableName}]:`, delErr);
        }
      }

      if (inserts.length > 0) {
        try {
          const { error } = await supabase.from(tableName).upsert(inserts, { onConflict: primaryKey });
          if (error) {
            console.warn(`[Supabase Upsert Notice on ${tableName}]:`, error.message || error);
            for (const item of inserts) {
              try {
                await supabase.from(tableName).upsert([item], { onConflict: primaryKey });
              } catch (singleErr) {
                console.warn(`[Single Upsert Notice on ${tableName}]:`, singleErr);
              }
            }
          }
        } catch (insErr) {
          console.warn(`[Supabase Upsert Catch on ${tableName}]:`, insErr);
        }

        // Trigger notification insert for new tickets
        if (tableName === 'tickets') {
          for (const item of inserts) {
            const notifText = `تم رفع بلاغ صيانة جديد ${item.id || ''} للمعدة: ${item.equipment_name || ''}`;
            try {
              await supabase.from('notifications').insert([{
                title: 'بلاغ جديد',
                message: notifText
              }]);
            } catch (nErr) {
              console.warn("[Notification Insert Notice]:", nErr);
            }
          }
          if (fetchNotifications) fetchNotifications();
        }
      }

      if (updates.length > 0) {
        for (const updateObj of updates) {
          try {
            await supabase.from(tableName).update(updateObj).eq(primaryKey, updateObj[primaryKey]);
          } catch (updErr) {
            console.warn(`[Supabase Update Catch on ${tableName}]:`, updErr);
          }

          // Trigger notification insert for ticket updates
          if (tableName === 'tickets') {
            const oldItem = oldMap.get(updateObj.id);
            if (oldItem && oldItem.status !== updateObj.status) {
              const notifText = `تم تحديث حالة البلاغ ${updateObj.id} إلى '${updateObj.status}'`;
              try {
                await supabase.from('notifications').insert([{
                  title: 'تحديث حالة البلاغ',
                  message: notifText
                }]);
              } catch (nErr) {
                console.warn("[Notification Update Notice]:", nErr);
              }
            }
          }
        }
        if (tableName === 'tickets') {
          if (fetchNotifications) fetchNotifications();
        }
      }
    } catch (err) {
      console.warn(`[Error syncing table ${tableName} with Supabase]:`, err);
    }
  };

  // State setters wrappers
  const setTicketsWithSupabase = (valOrFunc) => {
    setTickets(prev => {
      const next = typeof valOrFunc === 'function' ? valOrFunc(prev) : valOrFunc;
      syncTableDelta(prev, next, 'tickets', mapTicketToDb, 'id');
      return next;
    });
  };

  const setTechniciansWithSupabase = (valOrFunc) => {
    setTechnicians(prev => {
      const next = typeof valOrFunc === 'function' ? valOrFunc(prev) : valOrFunc;
      syncTableDelta(prev, next, 'technicians', mapTechnicianToDb, 'id');
      return next;
    });
  };

  const setEquipmentWithSupabase = (valOrFunc) => {
    setEquipment(prev => {
      const next = typeof valOrFunc === 'function' ? valOrFunc(prev) : valOrFunc;
      syncTableDelta(prev, next, 'equipment', mapEquipmentToDb, 'id');
      return next;
    });
  };

  const setCustomersWithSupabase = (valOrFunc) => {
    setCustomers(prev => {
      const next = typeof valOrFunc === 'function' ? valOrFunc(prev) : valOrFunc;
      syncTableDelta(prev, next, 'customers', mapCustomerToDb, 'id');
      return next;
    });
  };

  const setWarehousePartsWithSupabase = (valOrFunc) => {
    setWarehouseParts(prev => {
      const next = typeof valOrFunc === 'function' ? valOrFunc(prev) : valOrFunc;
      syncTableDelta(prev, next, 'warehouse_parts', mapWarehousePartToDb, 'id');
      return next;
    });
  };

  const setWarehouseRequestsWithSupabase = (valOrFunc) => {
    setWarehouseRequests(prev => {
      const next = typeof valOrFunc === 'function' ? valOrFunc(prev) : valOrFunc;
      syncTableDelta(prev, next, 'warehouse_requests', mapWarehouseRequestToDb, 'id');
      return next;
    });
  };

  const handleSendMessage = async (ticketId, newMessage) => {
    setChats(prev => ({
      ...prev,
      [ticketId]: [...(prev[ticketId] || []), newMessage]
    }));

    const targetTicket = tickets.find(t => t.id === ticketId);

    // Send targeted chat notifications according to sender role
    if (notifContext && notifContext.addSystemNotification && targetTicket) {
      if (newMessage.senderRole === "customer") {
        notifContext.addSystemNotification(
          "رسالة محادثة جديدة من عميل",
          `رسالة جديدة من العميل (${newMessage.senderName}) في البلاغ رقم (${ticketId}).`,
          "message",
          "admin"
        );
        if (targetTicket.assignedTechnician && targetTicket.assignedTechnician !== "غير مسند") {
          notifContext.addSystemNotification(
            "رسالة محادثة جديدة من العميل",
            `رسالة جديدة من العميل (${newMessage.senderName}) في البلاغ رقم (${ticketId}).`,
            "message",
            "technician",
            targetTicket.assignedTechnician
          );
        }
      } else if (newMessage.senderRole === "technician") {
        notifContext.addSystemNotification(
          "رسالة محادثة جديدة من فني",
          `رسالة جديدة من الفني (${newMessage.senderName}) في البلاغ رقم (${ticketId}).`,
          "message",
          "admin"
        );
        if (targetTicket.customerName) {
          notifContext.addSystemNotification(
            "رسالة محادثة جديدة من الفني",
            `رسالة جديدة من الفني الميداني (${newMessage.senderName}) في البلاغ رقم (${ticketId}).`,
            "message",
            "customer",
            targetTicket.customerName
          );
        }
      } else if (newMessage.senderRole === "admin") {
        if (targetTicket.customerName) {
          notifContext.addSystemNotification(
            "رسالة جديدة من الإدارة",
            `ردت الإدارة على محادثة البلاغ رقم (${ticketId}).`,
            "message",
            "customer",
            targetTicket.customerName
          );
        }
        if (targetTicket.assignedTechnician && targetTicket.assignedTechnician !== "غير مسند") {
          notifContext.addSystemNotification(
            "تعليمات جديدة من الإدارة",
            `أرسلت الإدارة تعليمات جديدة بخصوص البلاغ رقم (${ticketId}).`,
            "message",
            "technician",
            targetTicket.assignedTechnician
          );
        }
      }
    }

    if (supabase) {
      try {
        await supabase.from('chats').insert({
          ticket_id: ticketId,
          sender_name: newMessage.senderName,
          sender_role: newMessage.senderRole,
          text: newMessage.text
        });
      } catch (err) {
        console.error("Error saving chat message to Supabase:", err);
      }
    }
  };

  const basePath = role === "admin" ? "/admin/dashboard" : role === "technician" ? "/tech/dashboard" : "/customer/dashboard";

  // Compute current logged-in user email
  const currentUserObj = React.useMemo(() => {
    if (role === "customer") {
      return (customers || []).find(c => c.name === userName || c.company === userName || (user?.email && c.email?.toLowerCase() === user.email.toLowerCase()));
    }
    if (role === "technician") {
      return (technicians || []).find(t => t.name === userName || (user?.email && t.email?.toLowerCase() === user.email.toLowerCase()));
    }
    return { email: user?.email || "admin@jumla.sa" };
  }, [role, userName, user, customers, technicians]);

  const userEmail = currentUserObj?.email || user?.email || (role === "admin" ? "admin@jumla.sa" : role === "technician" ? "tech@jumla.sa" : "customer@jumla.sa");

  // Route Guard / Auto-Routing Redirects based on role
  useEffect(() => {
    const path = location.pathname;
    if (path === basePath || path === `${basePath}/`) {
      navigate(`${basePath}/home`, { replace: true });
      return;
    }
  }, [location.pathname, basePath]);

  // Load Data on Mount from Supabase
  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    const loadDataFromSupabase = async () => {
      try {
        setLoading(true);
        const [
          { data: dbCustomers, error: errCust },
          { data: dbTechnicians, error: errTech },
          { data: dbEquipment, error: errEq },
          { data: dbWarehouseParts, error: errParts },
          { data: dbWarehouseRequests, error: errReqs },
          { data: dbTickets, error: errTickets },
          { data: dbChats, error: errChats },
          { data: dbNotifications, error: errNotif }
        ] = await Promise.all([
          supabase.from('customers').select('*'),
          supabase.from('technicians').select('*'),
          supabase.from('equipment').select('*'),
          supabase.from('warehouse_parts').select('*'),
          supabase.from('warehouse_requests').select('*'),
          supabase.from('tickets').select('*'),
          supabase.from('chats').select('*'),
          supabase.from('notifications').select('*').order('created_at', { ascending: false })
        ]);

        const errors = { errCust, errTech, errEq, errParts, errReqs, errTickets, errChats, errNotif };

        if (Object.values(errors).some(Boolean)) {
          console.warn("Supabase integration error; tables may not be loaded properly.", errors);
        }


        const mergeCreatedCustomers = (baseCustomers = []) => {
          const createdUsers = JSON.parse(localStorage.getItem("created_users") || "[]");
          const selfCustomers = createdUsers.filter(u => u.role === "customer" || !u.role);
          
          const merged = [...baseCustomers];
          selfCustomers.forEach(sc => {
            const exists = merged.some(bc => 
              (bc.email && sc.email && bc.email.toLowerCase() === sc.email.toLowerCase()) ||
              (bc.company && sc.company && bc.company === sc.company)
            );
            if (!exists) {
              merged.push({
                id: sc.id || `created-${Date.now()}`,
                name: sc.name || sc.company || "عميل مسجل",
                company: sc.company || sc.name || "شركة مسجلة",
                phone: sc.phone || "غير محدد",
                email: sc.email,
                location: sc.location || "السعودية",
                activeContracts: "بدون عقد - دفع فردي (منتهٍ)",
                purchasedEquipment: []
              });
            }
          });
          return merged;
        };

        const mappedCustomers = (dbCustomers || []).map(c => {
          const customerEq = (dbEquipment || [])
            .filter(e => e.customer_id === c.id || (e.customer_name && (e.customer_name === c.company || e.customer_name === c.name)))
            .map(e => `${e.name} (${e.serial})`);
          return {
            id: c.id,
            name: c.contact_name || c.name || "",
            company: c.company_name || c.company || "",
            phone: c.phone,
            email: c.email,
            location: c.location,
            activeContracts: c.active_contracts || 'لا يوجد عقد نشط',
            purchasedEquipment: customerEq
          };
        });
        setCustomers(mergeCreatedCustomers(mappedCustomers));

        if (dbTechnicians && dbTechnicians.length > 0) {
          const mappedTechnicians = dbTechnicians.map(t => ({
            id: t.id,
            name: t.name,
            specialization: t.specialization,
            city: t.city,
            rating: String(t.rating),
            status: t.status || 'متاح',
            experience: t.experience || '5 سنوات خبرة',
            qualifications: t.qualifications || 'شهادة اعتماد فني معتمد من XCMG'
          }));
          setTechnicians(mappedTechnicians);
        }

        const mergeCreatedEquipment = (baseEquipment = []) => {
          const storedEq = JSON.parse(localStorage.getItem("created_equipment") || "[]");
          const merged = [...baseEquipment];
          storedEq.forEach(se => {
            const exists = merged.some(be => be.id === se.id || be.serial === se.serial);
            if (!exists) {
              merged.unshift(se);
            }
          });
          return merged;
        };

        const mappedEquipment = (dbEquipment || []).map(e => {
          const cust = (dbCustomers || []).find(c => c.id === e.customer_id) || (dbCustomers || []).find(c => c.company === e.customer_name || c.name === e.customer_name);
          const tech = (dbTechnicians || []).find(t => t.id === e.assigned_technician_id);
          
          let warrantyRemaining = "منتهٍ";
          if (e.warranty_status === "سارٍ" && e.purchase_date && e.warranty_months) {
            const pDate = new Date(e.purchase_date);
            const expireDate = new Date(pDate.setMonth(pDate.getMonth() + e.warranty_months));
            const now = new Date();
            const diffMonths = Math.max(0, (expireDate.getFullYear() - now.getFullYear()) * 12 + expireDate.getMonth() - now.getMonth());
            warrantyRemaining = diffMonths > 0 ? `${diffMonths} أشهر` : "منتهٍ";
          }

          return {
            id: e.id,
            name: e.name,
            serial: e.serial,
            customerName: cust ? cust.company : (e.customer_name || 'غير محدد (معدة بالمستودع)'),
            purchaseDate: e.purchase_date,
            warrantyMonths: e.warranty_months,
            warrantyRemaining,
            warrantyStatus: e.warranty_status,
            failuresCount: e.failures_count,
            maintenanceCount: e.maintenance_count,
            lastVisit: e.last_visit,
            technicianAssigned: tech ? tech.name : 'غير مسند',
            status: e.status || (e.is_approved === false ? 'في انتظار الموافقة' : 'نشط'),
            isApproved: e.is_approved !== undefined ? e.is_approved : true,
            price: e.price || '0 ر.س'
          };
        });
        setEquipment(mergeCreatedEquipment(mappedEquipment));

        if (dbWarehouseParts && dbWarehouseParts.length > 0) {
          const mappedWarehouseParts = dbWarehouseParts.map(p => ({
            id: p.id,
            partNo: p.part_no,
            name: p.name,
            category: p.category,
            stock: p.stock,
            price: p.price,
            status: p.status || 'متوفر'
          }));
          setWarehouseParts(mappedWarehouseParts);
        }

        if (dbWarehouseRequests && dbWarehouseRequests.length > 0 && dbTechnicians && dbWarehouseParts) {
          const mappedWarehouseRequests = dbWarehouseRequests.map(r => {
            const tech = dbTechnicians.find(t => t.id === r.technician_id);
            const part = dbWarehouseParts.find(p => p.part_no === r.part_no);
            return {
              id: r.id,
              ticketId: r.ticket_id,
              partNo: r.part_no,
              name: part ? part.name : r.part_no,
              qty: r.qty,
              priority: r.priority,
              technicianName: tech ? tech.name : 'غير مسند',
              status: r.status,
              warranty: r.warranty,
              date: r.date
            };
          });
          setWarehouseRequests(mappedWarehouseRequests);
        }

        if (dbTickets && dbTickets.length > 0 && dbCustomers && dbTechnicians && dbWarehouseRequests) {
          const mappedTickets = dbTickets.map(t => {
            const cust = dbCustomers.find(c => c.id === t.customer_id);
            const tech = dbTechnicians.find(tech => tech.id === t.assigned_technician_id);
            const ticketRequests = (dbWarehouseRequests || [])
              .filter(r => r.ticket_id === t.id)
              .map(r => ({
                partNo: r.part_no,
                name: r.part_no, 
                qty: r.qty,
                priority: r.priority,
                status: r.status
              }));

            return {
              id: t.id,
              customerName: cust ? cust.company : 'غير محدد',
              equipmentName: t.equipment_name,
              serial: t.serial,
              problemType: t.problem_type,
              urgency: t.urgency,
              description: t.description,
              creationDate: t.creation_date,
              warrantyStatus: t.warranty_status,
              status: t.status,
              assignedTechnician: tech ? tech.name : 'غير مسند',
              location: t.location,
              requestParts: ticketRequests
            };
          });
          setTickets(mappedTickets);
        }

        if (dbChats && dbChats.length > 0) {
          const mappedChats = {};
          dbChats.forEach(c => {
            if (!mappedChats[c.ticket_id]) {
              mappedChats[c.ticket_id] = [];
            }
            const timeStr = new Date(c.created_at).toLocaleTimeString("ar-SA", { hour: "2-digit", minute: "2-digit" });
            mappedChats[c.ticket_id].push({
              senderName: c.sender_name,
              senderRole: c.sender_role,
              text: c.text,
              time: timeStr
            });
          });
          setChats(mappedChats);
        }

        // Notifications & maintenance contract warnings are handled in NotificationProvider.jsx
      } catch (err) {
        console.error("Hydration failed, using mock fallbacks:", err);
      } finally {
        setLoading(false);
      }
    };

    loadDataFromSupabase();

    // Realtime: subscribe to tickets changes for live notifications
    if (!supabase) return;

    let channel;
    let chatChannel;

    try {
      channel = supabase
        .channel('realtime-tickets')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'tickets' }, (payload) => {
          if (fetchNotifications) fetchNotifications();
        })
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'tickets' }, (payload) => {
          if (fetchNotifications) fetchNotifications();
        })
        .subscribe((status) => {
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            console.warn('Realtime tickets subscription notice:', status);
          }
        });

      // Realtime: subscribe to chats for live message notifications
      chatChannel = supabase
        .channel('realtime-chats')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chats' }, (payload) => {
          if (fetchNotifications) fetchNotifications();
        })
        .subscribe((status) => {
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            console.warn('Realtime chats subscription notice:', status);
          }
        });
    } catch (err) {
      console.warn('Realtime subscription unavailable; continuing with local data.', err);
    }

    return () => {
      if (channel) supabase.removeChannel(channel);
      if (chatChannel) supabase.removeChannel(chatChannel);
    };
  }, []);

  // Helper to resolve current customer's registered company name
  const getCustomerCompany = () => {
    const emailToMatch = user?.email?.toLowerCase();
    const createdUsers = JSON.parse(localStorage.getItem("created_users") || "[]");
    const createdMatch = createdUsers.find(u => 
      (emailToMatch && u.email?.toLowerCase() === emailToMatch) ||
      u.name === userName ||
      u.company === userName
    );

    const currentCust = (customers || []).find(c => 
      (emailToMatch && c.email?.toLowerCase() === emailToMatch) ||
      c.name === userName || 
      c.company === userName
    );

    return createdMatch?.company || currentCust?.company || user?.user_metadata?.company || (role === "customer" && createdMatch?.name ? createdMatch.name : userName);
  };

  // Role-based equipment isolation helper
  const getRoleFilteredEquipment = () => {
    if (role === "admin") return equipment;
    if (role === "customer") {
      const companyName = getCustomerCompany();
      return equipment.filter(e => {
        const isOwner = e.customerName === companyName || 
                        e.customerName === userName || 
                        (companyName && e.customerName && e.customerName.includes(companyName)) ||
                        e.customerName === "غير محدد (معدة بالمستودع)" ||
                        !e.customerName;
        return isOwner;
      });
    }
    return equipment;
  };

  // Helper to fetch customer pending equipment (awaiting admin approval)
  const getCustomerPendingEquipment = () => {
    if (role !== "customer") return [];
    const companyName = getCustomerCompany();
    return equipment.filter(e => {
      const isOwner = e.customerName === companyName || 
                      e.customerName === userName || 
                      (companyName && e.customerName.includes(companyName));
      return e.isApproved === false;
    });
  };

  // First Login Password Change State for Admin-Created Users Only
  const [showFirstLoginPasswordModal, setShowFirstLoginPasswordModal] = useState(false);
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [passLoading, setPassLoading] = useState(false);

  useEffect(() => {
    if (role === "customer" && userName) {
      const changed = localStorage.getItem(`pass_changed_${userName}`);
      const createdUsers = JSON.parse(localStorage.getItem("created_users") || "[]");
      const matchedUser = createdUsers.find(u => 
        (u.email && user?.email && u.email.toLowerCase() === user.email.toLowerCase()) || 
        u.name === userName || 
        u.company === userName
      );

      // ONLY show password change modal if explicitly created by Admin or flagged as mustChangePassword === true
      const isCreatedByAdmin = matchedUser?.createdByAdmin === true || matchedUser?.mustChangePassword === true || user?.user_metadata?.must_change_password === true;
      
      if (!changed && isCreatedByAdmin) {
        setShowFirstLoginPasswordModal(true);
      }
    }
  }, [role, userName, user]);

  const handleFirstLoginPasswordChange = async (e) => {
    e.preventDefault();
    if (!newPass || newPass.length < 6) {
      alert("كلمة المرور يجب أن لا تقل عن 6 أحرف أو أرقام.");
      return;
    }
    if (newPass !== confirmPass) {
      alert("كلمة المرور وتأكيدها غير متطابقين.");
      return;
    }
    setPassLoading(true);
    try {
      if (supabase) {
        await supabase.auth.updateUser({
          password: newPass,
          data: { must_change_password: false }
        });
      }
      localStorage.setItem(`pass_changed_${userName}`, "true");
      setShowFirstLoginPasswordModal(false);
      toast("تم تحديث كلمة المرور الخاصة بك بنجاح! تم تأمين حسابك ويمكنك الآن استخدام المنصة بأمان.");
    } catch (err) {
      console.error(err);
      alert("فشل تحديث كلمة المرور: " + (err.message || err));
    } finally {
      setPassLoading(false);
    }
  };

  // Role-based tickets isolation helper
  const getRoleFilteredTickets = () => {
    if (role === "admin") return tickets;
    if (role === "customer") {
      const companyName = getCustomerCompany();
      return tickets.filter(t => 
        t.customerName === companyName || 
        t.customerName === userName || 
        (companyName && t.customerName.includes(companyName))
      );
    }
    if (role === "technician") {
      return tickets.filter(t => t.assignedTechnician === userName);
    }
    return tickets;
  };

  // Derived dynamic state for technicians
  const techniciansWithDynamicData = technicians.map(tech => {
    const activeCount = tickets.filter(
      t => t.assignedTechnician === tech.name && t.status !== "مغلق"
    ).length;

    // Compute dynamic rating based on customer evaluations on tickets
    const ratedTickets = tickets.filter(
      t => t.assignedTechnician === tech.name && (t.rating || t.customerRating)
    );

    let calculatedRating = "لم يُقيّم بعد";
    if (ratedTickets.length > 0) {
      const sum = ratedTickets.reduce((acc, curr) => acc + Number(curr.rating || curr.customerRating || 5), 0);
      calculatedRating = (sum / ratedTickets.length).toFixed(1);
    } else if (tech.rating && tech.rating !== "5.0" && tech.rating !== "لم يُقيّم بعد") {
      calculatedRating = tech.rating;
    }

    let pressure = "منخفض";
    if (activeCount >= 3) {
      pressure = "عالٍ";
    } else if (activeCount === 2) {
      pressure = "متوسط";
    } else {
      pressure = "منخفض";
    }

    return {
      ...tech,
      currentTasks: activeCount,
      pressure: pressure,
      rating: calculatedRating,
      ratingsCount: ratedTickets.length
    };
  });

  const getActiveTabFromPath = () => {
    const path = location.pathname;
    if (path.includes("/tickets")) return "tickets";
    if (path.includes("/equipment")) return "equipment";
    if (path.includes("/customers")) return "customers";
    if (path.includes("/technicians")) return "technicians";
    if (path.includes("/warehouse")) return "warehouse";
    if (path.includes("/reports")) return "reports";
    if (path.includes("/settings")) return "settings";
    if (path.includes("/notifications")) return "notifications";
    return "home";
  };

  const activeTab = getActiveTabFromPath();

  const renderHomeView = () => {
    if (role === "customer") {
      const customerCompany = getCustomerCompany();
      const customerFilteredTickets = getRoleFilteredTickets();
      const customerFilteredEquipment = getRoleFilteredEquipment();
      return (
        <CustomerHomeView 
          tickets={customerFilteredTickets} 
          setTickets={setTicketsWithSupabase}
          equipment={customerFilteredEquipment}
          customerName={customerCompany}
          onSelectTicket={(ticket) => {
            setSelectedTicket(ticket);
            navigate(`${basePath}/tickets/${encodeURIComponent(ticket.id)}`);
          }}
          onOpenChat={(ticketId) => {
            const t = tickets.find(x => x.id === ticketId);
            if (t) setSelectedTicket(t);
            navigate(`${basePath}/tickets/${encodeURIComponent(ticketId)}`);
          }}
        />
      );
    }
    if (role === "technician") {
      const currentTech = technicians.find(t => t.name === userName);
      const techSpec = currentTech ? currentTech.specialization : "ميكانيك ثقيل - حفارات";
      return (
        <TechnicianHomeView
          tickets={tickets}
          setTickets={setTicketsWithSupabase}
          warehouseParts={warehouseParts}
          setWarehouseRequests={setWarehouseRequestsWithSupabase}
          technicianName={userName}
          specialization={techSpec}
          onSelectTicket={(ticket) => {
            setSelectedTicket(ticket);
            navigate(`${basePath}/tickets/${encodeURIComponent(ticket.id)}`);
          }}
          onOpenChat={(ticketId) => {
            const t = tickets.find(x => x.id === ticketId);
            if (t) setSelectedTicket(t);
            navigate(`${basePath}/tickets/${encodeURIComponent(ticketId)}`);
          }}
        />
      );
    }
    return (
      <DashboardHomeView 
        tickets={tickets} 
        technicians={techniciansWithDynamicData}
        warehouseParts={warehouseParts}
        equipment={equipment}
        customers={customers}
        onSelectTicket={(ticket) => {
          setSelectedTicket(ticket);
          navigate(`${basePath}/tickets/${encodeURIComponent(ticket.id)}`);
        }}
        navigateToTab={(tab) => navigate(`${basePath}/${tab}`)}
      />
    );
  };

  const getPageTitle = (tab) => {
    switch (tab) {
      case "home":
        return "الرئيسية";
      case "tickets":
        return "إدارة البلاغات";
      case "equipment":
        return "إدارة المعدات";
      case "customers":
        return "بيانات العملاء";
      case "technicians":
        return "الفنيين والمساعدين";
      case "warehouse":
        return "المستودع وقطع الغيار";
      case "reports":
        return "التقارير والإحصائيات";
      case "settings":
        return "الإعدادات والنظام";
      case "notifications":
        return "مركز الإشعارات والتنبيهات";
      default:
        return "لوحة التحكم";
    }
  };

  const customerCompany = role === "customer" ? getCustomerCompany() : "";

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 font-tajawal select-none">
      {/* Right Sidebar (RTL layout) */}
      <Sidebar 
        activeTab={activeTab} 
        onLogout={onLogout} 
        tickets={tickets} 
        role={role} 
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        userName={userName}
        customerCompany={customerCompany}
        basePath={basePath}
      />

      {/* Main Container */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Top Header */}
        <Header 
          onLogout={onLogout} 
          onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
          role={role} 
          pageTitle={getPageTitle(activeTab)}
          notifications={notifications}
          onMarkAllAsRead={markAllAsRead}
          userName={userName}
          userEmail={userEmail}
          customerCompany={customerCompany}
          basePath={basePath}
        />

        {/* Dynamic Main Workspace Content */}
        <main className="flex-1 overflow-y-auto p-6 md:p-8 bg-slate-50/50">
          <div className="max-w-7xl mx-auto">
            <Routes>
              <Route path="/" element={<Navigate to="home" replace />} />
              <Route path="/home" element={renderHomeView()} />
              <Route path="/tickets" element={
                <TicketsView 
                  tickets={getRoleFilteredTickets()} 
                  setTickets={setTicketsWithSupabase} 
                  technicians={techniciansWithDynamicData} 
                  setTechnicians={setTechniciansWithSupabase} 
                  warehouseParts={warehouseParts}
                  warehouseRequests={warehouseRequests}
                  setWarehouseRequests={setWarehouseRequestsWithSupabase}
                  selectedTicketFromHome={selectedTicket}
                  clearSelectedTicketFromHome={() => setSelectedTicket(null)}
                  role={role}
                  userName={userName}
                  chats={chats}
                  onSendMessage={handleSendMessage}
                  customers={customers}
                  equipment={getRoleFilteredEquipment()}
                  cities={cities}
                  basePath={basePath}
                />
              } />
              <Route path="/tickets/:ticketId" element={
                <TicketsView 
                  tickets={getRoleFilteredTickets()} 
                  setTickets={setTicketsWithSupabase} 
                  technicians={techniciansWithDynamicData} 
                  setTechnicians={setTechniciansWithSupabase} 
                  warehouseParts={warehouseParts}
                  warehouseRequests={warehouseRequests}
                  setWarehouseRequests={setWarehouseRequestsWithSupabase}
                  selectedTicketFromHome={selectedTicket}
                  clearSelectedTicketFromHome={() => setSelectedTicket(null)}
                  role={role}
                  userName={userName}
                  chats={chats}
                  onSendMessage={handleSendMessage}
                  customers={customers}
                  equipment={getRoleFilteredEquipment()}
                  cities={cities}
                />
              } />
              <Route path="/tickets/:ticketId/track" element={
                <TechnicianTrackingView 
                  tickets={getRoleFilteredTickets()}
                  setTickets={setTicketsWithSupabase}
                  technicians={techniciansWithDynamicData}
                  chats={chats}
                  onSendMessage={handleSendMessage}
                  role={role}
                  userName={userName}
                />
              } />
              <Route path="/tracking" element={
                <TechnicianTrackingView 
                  tickets={getRoleFilteredTickets()}
                  setTickets={setTicketsWithSupabase}
                  technicians={techniciansWithDynamicData}
                  chats={chats}
                  onSendMessage={handleSendMessage}
                  role={role}
                  userName={userName}
                />
              } />
              <Route path="/equipment" element={
                <EquipmentView 
                  equipment={getRoleFilteredEquipment()} 
                  setEquipment={setEquipmentWithSupabase}
                  customers={customers}
                  technicians={techniciansWithDynamicData}
                  tickets={tickets}
                  role={role}
                  userName={userName}
                  basePath={basePath}
                  pendingEquipment={getCustomerPendingEquipment()}
                  onSendNotification={(notif) => setNotifications(prev => [notif, ...prev])}
                  onCreateTicket={(serial) => navigate(`${basePath}/tickets?new=true&serial=${encodeURIComponent(serial)}`)}
                />
              } />
              <Route path="/equipment/:equipmentId" element={
                <EquipmentView 
                  equipment={getRoleFilteredEquipment()} 
                  setEquipment={setEquipmentWithSupabase}
                  customers={customers}
                  technicians={techniciansWithDynamicData}
                  tickets={tickets}
                  role={role}
                  userName={userName}
                  basePath={basePath}
                  pendingEquipment={getCustomerPendingEquipment()}
                  onSendNotification={(notif) => setNotifications(prev => [notif, ...prev])}
                  onCreateTicket={(serial) => navigate(`${basePath}/tickets?new=true&serial=${encodeURIComponent(serial)}`)}
                />
              } />
              <Route path="/customers" element={
                <CustomersView 
                  customers={customers} 
                  setCustomers={setCustomersWithSupabase}
                  equipment={equipment}
                  setEquipment={setEquipmentWithSupabase}
                  onCreateTicket={(customerName) => navigate(`${basePath}/tickets?new=true&customerName=${encodeURIComponent(customerName)}`)}
                />
              } />
              <Route path="/customers/:customerId" element={
                <CustomersView 
                  customers={customers} 
                  setCustomers={setCustomersWithSupabase}
                  equipment={equipment}
                  setEquipment={setEquipmentWithSupabase}
                  onCreateTicket={(customerName) => navigate(`${basePath}/tickets?new=true&customerName=${encodeURIComponent(customerName)}`)}
                />
              } />
              <Route path="/technicians" element={
                <TechniciansView 
                  technicians={techniciansWithDynamicData} 
                  setTechnicians={setTechniciansWithSupabase}
                  tickets={tickets} 
                  cities={cities}
                  onAddCity={handleAddCity}
                  onDeleteCity={handleDeleteCity}
                  onAssignTask={(techName) => navigate(`${basePath}/tickets?assign=true&techName=${encodeURIComponent(techName)}`)}
                />
              } />
              <Route path="/technicians/:technicianId" element={
                <TechniciansView 
                  technicians={techniciansWithDynamicData} 
                  setTechnicians={setTechniciansWithSupabase}
                  tickets={tickets} 
                  cities={cities}
                  onAddCity={handleAddCity}
                  onDeleteCity={handleDeleteCity}
                  onAssignTask={(techName) => navigate(`${basePath}/tickets?assign=true&techName=${encodeURIComponent(techName)}`)}
                />
              } />
              <Route path="/warehouse" element={
                <WarehouseView 
                  warehouseParts={warehouseParts} 
                  setWarehouseParts={setWarehousePartsWithSupabase}
                  warehouseRequests={warehouseRequests} 
                  setWarehouseRequests={setWarehouseRequestsWithSupabase}
                  tickets={tickets}
                  setTickets={setTicketsWithSupabase}
                  role={role}
                  userName={userName}
                />
              } />
              <Route path="/chats" element={
                <ChatsView
                  tickets={getRoleFilteredTickets()}
                  chats={chats}
                  onSendMessage={handleSendMessage}
                  role={role}
                  userName={userName}
                />
              } />
              <Route path="/equipment/:equipmentId/report" element={
                <EquipmentReportView 
                  equipment={equipment} 
                  tickets={tickets} 
                  customers={customers} 
                  technicians={techniciansWithDynamicData} 
                  role={role}
                />
              } />
              <Route path="/customers/:customerId/report" element={
                <CustomerReportView 
                  customers={customers} 
                  equipment={equipment} 
                  tickets={tickets} 
                />
              } />
              <Route path="/warehouse/:partId/report" element={
                <PartReportView 
                  warehouseParts={warehouseParts} 
                  warehouseRequests={warehouseRequests} 
                  tickets={tickets} 
                />
              } />
              <Route path="/reports" element={<ReportsView tickets={tickets} technicians={techniciansWithDynamicData} warehouseRequests={warehouseRequests} />} />
              <Route path="/profile" element={
                <ProfileView 
                  role={role} 
                  userName={userName} 
                  userEmail={user?.email} 
                  customers={customers} 
                  setCustomers={setCustomers} 
                  technicians={technicians} 
                  setTechnicians={setTechnicians} 
                />
              } />
              <Route path="/settings" element={<SettingsView />} />
              <Route path="/notifications" element={<NotificationsView />} />
              <Route path="*" element={<Navigate to={`${basePath}/home`} replace />} />
            </Routes>
          </div>
        </main>
      </div>

      {/* FIRST-LOGIN PASSWORD CHANGE SECURITY WARNING MODAL */}
      {role === "customer" && showFirstLoginPasswordModal && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-white border-[2px] border-amber-400 w-full max-w-md rounded-none shadow-2xl p-6 text-right space-y-5">
            <div className="flex items-center gap-3 border-b-[1px] border-amber-200 pb-3">
              <div className="p-2.5 bg-amber-100 text-amber-700 rounded-full border border-amber-300 shrink-0">
                <ShieldAlert size={24} />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900">تنبيه أمني هام: تغيير كلمة المرور الافتراضية</h3>
                <p className="text-[11px] text-amber-800 font-semibold mt-0.5">أنت تسجل الدخول للمرة الأولى بكلمة المرور المؤقتة</p>
              </div>
            </div>

            <div className="bg-amber-50 border-[1px] border-amber-200 p-3 text-xs text-amber-900 leading-relaxed font-semibold">
              أهلاً بك! تم إعداد حسابك من قبل إدارة الصيانة والدعم الفني. لحماية أصولك ومعداتك وضمان خصوصية بياناتك، <b>يلزمك تعيين كلمة مرور سريّة جديدة خاصة بك الآن</b> للبدء في تصفح النظام.
            </div>

            <form onSubmit={handleFirstLoginPasswordChange} className="space-y-4 text-xs font-semibold text-slate-700">
              <div>
                <label className="block text-slate-800 mb-1.5 font-bold">كلمة المرور الجديدة: <span className="text-red-500">*</span></label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="أدخل كلمة مرور جديدة قوية (6 خانات على الأقل)"
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-2 px-3 focus:outline-none focus:bg-white focus:border-corporate-blue text-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-800 mb-1.5 font-bold">تأكيد كلمة المرور الجديدة: <span className="text-red-500">*</span></label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="أعد إدخال كلمة المرور الجديدة لتأكيدها"
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-2 px-3 focus:outline-none focus:bg-white focus:border-corporate-blue text-slate-900 font-mono"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={passLoading}
                  className="w-full bg-slate-900 hover:bg-corporate-blue text-white font-bold py-2.5 px-4 rounded-none transition-colors border-[1px] border-slate-800 flex items-center justify-center gap-2 text-xs cursor-pointer"
                >
                  <ShieldCheck size={16} />
                  <span>{passLoading ? "جاري التحديث..." : "حفظ كلمة المرور الجديدة والدخول للنظام"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
