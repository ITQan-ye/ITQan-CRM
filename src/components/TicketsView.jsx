import React, { useState } from "react";
import { 
  FileText, User, Wrench, Shield, ShieldAlert, ShieldCheck, CheckCircle, 
  Clock, AlertTriangle, AlertCircle, Play, Package, 
  Send, Users, MapPin, Sparkles, Plus, X, Eye, Edit2, Trash2, MessageSquare,
  RefreshCw, Navigation
} from "lucide-react";
import { useParams, useNavigate, useLocation, Link } from "react-router-dom";
import ChatPanel from "./ChatPanel";
import SearchableSelect from "./SearchableSelect";
import { useToast } from "./Toast";
import { useNotifications } from "./NotificationProvider";
import ConfirmModal from "./ConfirmModal";
import { sortTicketsByPriority } from "../utils";
import { sendRealEmail } from "../utils/emailService11";
import { supabase } from "../supabaseClient";

export default function TicketsView({ 
  tickets, 
  setTickets, 
  technicians, 
  setTechnicians, 
  warehouseParts, 
  warehouseRequests, 
  setWarehouseRequests,
  selectedTicketFromHome,
  clearSelectedTicketFromHome,
  role = "admin",
  userName,
  chats = {},
  onSendMessage,
  customers = [],
  equipment = [],
  cities = [],
  basePath
}) {
  const { ticketId } = useParams();
  const decodedTicketId = ticketId ? decodeURIComponent(ticketId) : null;
  const navigate = useNavigate();
  const base = basePath || (role === "admin" ? "/admin/dashboard" : role === "technician" ? "/tech/dashboard" : "/customer/dashboard");
  const toast = useToast();
  const notifContext = useNotifications();
  const notifyTechnicianAssigned = notifContext?.notifyTechnicianAssigned;
  const location = useLocation();
  const [clickedTicket, setClickedTicket] = useState(null);

  React.useEffect(() => {
    if (!ticketId) {
      setClickedTicket(null);
    }
  }, [ticketId]);

  const selectedTicket = clickedTicket 
    || tickets.find(t => String(t.id).trim() === String(decodedTicketId).trim())
    || (decodedTicketId ? tickets.find(t => String(t.id).toLowerCase().includes(String(decodedTicketId).toLowerCase()) || String(decodedTicketId).toLowerCase().includes(String(t.id).toLowerCase())) : null)
    || selectedTicketFromHome 
    || null;

  const foundEq = selectedTicket ? equipment.find(e => e.serial === selectedTicket.serial) : null;
  
  const calculateTicketWarrantyInfo = () => {
    if (!foundEq || !foundEq.purchaseDate || !foundEq.warrantyMonths) {
      const isTicketWarrantyActive = selectedTicket?.warrantyStatus === "سارٍ";
      return { 
        status: isTicketWarrantyActive ? "سارٍ" : "منتهٍ", 
        remaining: isTicketWarrantyActive ? "تحت الضمان" : "منتهٍ", 
        free: isTicketWarrantyActive, 
        percentage: isTicketWarrantyActive ? 50 : 100, 
        purchaseDate: foundEq?.purchaseDate || "غير مسجل", 
        expireDate: "غير مسجل" 
      };
    }
    const pDate = new Date(foundEq.purchaseDate);
    const expireDate = new Date(new Date(foundEq.purchaseDate).setMonth(pDate.getMonth() + parseInt(foundEq.warrantyMonths)));
    const now = new Date();
    const isUnder = expireDate > now;
    
    const totalTime = expireDate.getTime() - new Date(foundEq.purchaseDate).getTime();
    const elapsed = now.getTime() - new Date(foundEq.purchaseDate).getTime();
    const percentage = Math.min(100, Math.max(0, (elapsed / totalTime) * 100));

    return {
      status: isUnder ? "سارٍ" : "منتهٍ",
      remaining: isUnder 
        ? `${Math.max(0, (expireDate.getFullYear() - now.getFullYear()) * 12 + expireDate.getMonth() - now.getMonth())} أشهر`
        : "منتهٍ",
      free: isUnder,
      percentage,
      purchaseDate: foundEq.purchaseDate,
      expireDate: expireDate.toISOString().split("T")[0]
    };
  };

  const warrantyInfo = calculateTicketWarrantyInfo();

  const [filterStatus, setFilterStatus] = useState("الكل");
  const [filterUrgency, setFilterUrgency] = useState("الكل");
  const [searchQuery, setSearchQuery] = useState("");
  const [editingTicket, setEditingTicket] = useState(null);
  const [assigningTicket, setAssigningTicket] = useState(null);
  const showAssignModal = assigningTicket !== null;
  const setShowAssignModal = (val) => { if (!val) setAssigningTicket(null); };
  const [activeChatTicket, setActiveChatTicket] = useState(null);
  const [showChatModal, setShowChatModal] = useState(false); // تمت الإضافة لتجنب خطأ التشغيل
  const [assignCityFilter, setAssignCityFilter] = useState("");
  const [assignSpecFilter, setAssignSpecFilter] = useState("");

  React.useEffect(() => {
    if (selectedTicket) {
      const loc = selectedTicket.location || "";
      const city = loc.includes("جدة") ? "جدة" : loc.includes("الدمام") ? "الدمام" : "الرياض";
      setAssignCityFilter(city);
      
      const prob = (selectedTicket.problemType || selectedTicket.serviceType || "").toLowerCase();
      if (prob.includes("هيدروليك") || prob.includes("كهربائية") || prob.includes("أنظمة")) {
        setAssignSpecFilter("أنظمة هيدروليك كهربائية");
      } else if (prob.includes("ميكانيك") || prob.includes("عطل") || prob.includes("حفار")) {
        setAssignSpecFilter("ميكانيك ثقيل - حفارات");
      } else if (prob.includes("تحكم") || prob.includes("إلكترون") || prob.includes("محرك")) {
        setAssignSpecFilter("إلكترونيات التحكم والمحركات");
      } else {
        setAssignSpecFilter("");
      }
    }
  }, [selectedTicket, showAssignModal]);

  const getAvailableActions = () => {
    if (!selectedTicket) return [];
    if (role === "technician") {
      const actions = [
        "تحديث الحالة: في الطريق للموقع",
        "تحديث الحالة: وصلت للموقع",
        "تحديث الحالة: بدأت العمل وفحص العطل",
        "تحديث الحالة: تم إصلاح العطل",
        "تحديث الحالة: إنهاء وإغلاق المهمة",
        "اتصال هاتف بالعميل",
        "واتساب مع العميل",
        "خرائط جوجل لموقع العميل"
      ];
      if (selectedTicket.status !== "مغلق") {
        actions.splice(5, 0, "طلب قطعة غيار من المستودع");
      }
      return actions;
    } else if (role === "admin") {
      const basic = [
        "إسناد البلاغ لفني الصيانة",
        "تحويل البلاغ للإدارة العليا"
      ];
      if (selectedTicket.status === "مغلق") {
        basic.push("إعادة فتح البلاغ المغلق");
      } else {
        basic.push("إغلاق البلاغ وإنهاء التذكرة");
      }
      return basic;
    }
    return [];
  };

  const [ticketToDelete, setTicketToDelete] = useState(null);

  const handleDeleteTicket = (ticket, e) => {
    e.stopPropagation();
    setTicketToDelete(ticket);
  };

  const handleSaveTicketEdit = (e) => {
    e.preventDefault();
    setTickets(prev => prev.map(x => x.id === editingTicket.id ? editingTicket : x));
    setEditingTicket(null);
    alert("تم تحديث بيانات البلاغ بنجاح.");
  };

  const [showPartRequestForm, setShowPartRequestForm] = useState(false);
  const [showNewTicketForm, setShowNewTicketForm] = useState(false);
  const [newTicket, setNewTicket] = useState({
    customerName: "",
    equipmentName: "",
    serial: "",
    problemType: "",
    urgency: "",
    description: "",
    location: "",
    warrantyStatus: "",
  });

  const [partNo, setPartNo] = useState("");
  const [qty, setQty] = useState(1);
  const [priority, setPriority] = useState("عادية");
  const [partNotes, setPartNotes] = useState("");

  React.useEffect(() => {
    if (selectedTicketFromHome) {
      navigate(`/tickets/${selectedTicketFromHome.id}`);
      clearSelectedTicketFromHome();
      return;
    }

    const params = new URLSearchParams(location.search);
    const isNew = params.get("new") === "true";
    const isAssign = params.get("assign") === "true";

    if (isNew) {
      const custParam = params.get("customerName");
      const serialParam = params.get("serial");

      let prefilledName = "{16}";
      let prefilledSerial = "";
      let prefilledCust = "";
      let prefilledWarranty = "سارٍ";
      let prefilledLocation = "";

      if (custParam) {
        prefilledCust = decodeURIComponent(custParam);
        const foundCust = customers.find(c => c.company === prefilledCust);
        if (foundCust) {
          prefilledLocation = foundCust.location || "";
        }
      }

      if (serialParam) {
        prefilledSerial = decodeURIComponent(serialParam);
        const eq = equipment.find(e => e.serial === prefilledSerial);
        if (eq) {
          prefilledName = eq.name;
          prefilledCust = eq.customerName;
          prefilledWarranty = eq.warrantyStatus || "سارٍ";
          const foundCust = customers.find(c => c.company === prefilledCust);
          if (foundCust) {
            prefilledLocation = foundCust.location || "";
          }
        }
      }

      setNewTicket({
        customerName: prefilledCust,
        equipmentName: prefilledName,
        serial: prefilledSerial,
        problemType: "بلاغ عطل",
        urgency: "عادي",
        description: "",
        location: prefilledLocation,
        warrantyStatus: prefilledWarranty
      });
      setShowNewTicketForm(true);
      navigate(location.pathname, { replace: true });
    }

    if (isAssign) {
      const techParam = params.get("techName");
      if (techParam) {
        const decodedTechName = decodeURIComponent(techParam);
        const targetTicket = tickets.find(t => t.assignedTechnician === "غير مسند") || tickets[0];
        if (targetTicket) {
          setAssigningTicket({
            ...targetTicket,
            assignedTechnician: decodedTechName
          });
        }
      }
      navigate(location.pathname, { replace: true });
    }
  }, [selectedTicketFromHome, location, equipment, customers, tickets]);

  React.useEffect(() => {
    const params = new URLSearchParams(location.search);
    const filterParam = params.get("filter");
    if (filterParam === "urgent") {
      setFilterUrgency("عاجل");
      setFilterStatus("الكل");
    } else if (filterParam === "pending") {
      setFilterStatus("جديد");
      setFilterUrgency("الكل");
    } else if (filterParam === "all") {
      setFilterStatus("الكل");
      setFilterUrgency("الكل");
    }
  }, [location.search]);

  const roleFilteredTickets = tickets.filter(ticket => {
    if (role === "admin") return true;
    if (role === "technician") {
      return ticket.assignedTechnician === userName;
    }
    if (role === "customer") {
      const currentCust = (customers || []).find(c => c.name === userName || c.email === userName);
      const companyName = currentCust ? currentCust.company : userName;
      return (
        ticket.customerName === companyName ||
        ticket.customerName === userName ||
        (companyName && ticket.customerName.includes(companyName))
      );
    }
    return true;
  });

  const rawFilteredTickets = roleFilteredTickets.filter(ticket => {
    const matchesStatus = filterStatus === "الكل" || ticket.status === filterStatus;
    const matchesUrgency = filterUrgency === "الكل" || ticket.urgency === filterUrgency;
    const matchesSearch = 
      ticket.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ticket.customerName.includes(searchQuery) ||
      ticket.equipmentName.includes(searchQuery) ||
      ticket.serial.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesUrgency && matchesSearch;
  });

  const filteredTickets = sortTicketsByPriority(rawFilteredTickets);

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case "جديد": return "text-blue-700";
      case "قيد المراجعة": return "text-purple-700";
      case "تم الإسناد": return "text-amber-700";
      case "الفني في الطريق": return "text-cyan-700";
      case "بانتظار قطعة": return "text-orange-700";
      case "تم الإصلاح": return "text-emerald-700";
      case "مغلق": return "text-slate-600";
      default: return "text-slate-700";
    }
  };

  const getUrgencyClass = (urgency) => {
    switch (urgency) {
      case "طارئ": return "text-red-700";
      case "عاجل": return "text-orange-700";
      default: return "text-slate-600";
    }
  };

  const handleAssignTechnician = (techName) => {
    const targetTicket = assigningTicket || selectedTicket;
    if (!targetTicket) return;

    const updatedTickets = tickets.map(t => {
      if (t.id === targetTicket.id) {
        return { ...t, status: "تم الإسناد", assignedTechnician: techName };
      }
      return t;
    });
    setTickets(updatedTickets);

    const updatedTechs = technicians.map(tech => {
      if (tech.name === techName) {
        return { ...tech, currentTasks: tech.currentTasks + 1, pressure: tech.currentTasks + 1 > 3 ? "عالٍ" : "متوسط" };
      }
      return tech;
    });
    setTechnicians(updatedTechs);
    setShowAssignModal(false);
    setAssigningTicket(null);

    // Send notifications ONLY to Technician and Customer (NOT Admin)
    if (notifyTechnicianAssigned) {
      notifyTechnicianAssigned(techName, targetTicket.id, targetTicket.equipmentName, targetTicket.location, targetTicket.customerName);
    }

    // 📧 Dispatch Real Email to Technician
    const targetTechObj = (technicians || []).find(t => t.name === techName);
    const techEmailAddr = targetTechObj?.email || `${techName.replace(/\s+/g, ".")}@jumla.sa`;
    sendRealEmail({
      toEmail: techEmailAddr,
      toName: techName,
      subject: `📧 إشعار مهمة صيانة جديدة رقم (${targetTicket.id})`,
      body: `عزيزي المهندس/الفني ${techName}،\n\nتم إسناد مهمة صيانة جديدة لك برقم (${targetTicket.id}) للمعدة (${targetTicket.equipmentName}) الخاضعة للعميل (${targetTicket.customerName}).\nموقع العمل: ${targetTicket.location || "الرياض"}.\nنوع الطلب: ${targetTicket.problemType || "عطل"}.\n\nيرجى فتح التطبيق لتأكيد الوصول وتحديد موقعك الجغرافي الفعلي.`,
      type: "task_assigned"
    });

    // 📧 Dispatch Real Email to Customer
    const targetCustomerObj = (customers || []).find(c => c.company === targetTicket.customerName || c.name === targetTicket.customerName);
    const customerEmailAddr = targetCustomerObj?.email || `${targetTicket.customerName.replace(/\s+/g, ".")}@client.sa`;
    sendRealEmail({
      toEmail: customerEmailAddr,
      toName: targetTicket.customerName,
      subject: `📧 إشعار إسناد الفني لبلاغك رقم (${targetTicket.id})`,
      body: `عزيزي العميل ${targetTicket.customerName}،\n\nتم إسناد بلاغ الصيانة الخاص بك رقم (${targetTicket.id}) للفني الميداني (${techName}).\nيمكنك الآن تتبع حركة الفني المباشرة عبر الخريطة والدردشة المباشرة مع الفني والإدارة.`,
      type: "task_assigned"
    });

    toast(`تم إسناد البلاغ ${targetTicket.id} بنجاح للفني (${techName}). تم إرسال الإشعارات والبريد الإلكتروني للطرفين بنجاح.`);
  };

  const handleAutoSuggestTechnician = () => {
    const targetTicket = assigningTicket || selectedTicket;
    if (!targetTicket) return;

    const ticketLocation = targetTicket.location || "الرياض";
    const ticketCity = ticketLocation.includes("جدة") ? "جدة" : ticketLocation.includes("الدمام") ? "الدمام" : "الرياض";
    const ticketProblem = targetTicket.problemType || "";

    // 1. Match City and Specialization behind the scenes
    let candidates = technicians.filter(t => {
      const matchCity = t.city && t.city.includes(ticketCity);
      const matchSpec = ticketProblem ? t.specialization.includes("هيدروليك") || t.specialization.includes("ميكانيك") : true;
      return matchCity || matchSpec;
    });

    if (candidates.length === 0) candidates = [...technicians];

    // 2. Sort by lowest workload
    candidates.sort((a, b) => a.currentTasks - b.currentTasks);

    const recommended = candidates[0];
    if (recommended) {
      toast(`🤖 قام النظام باختيار الفني (${recommended.name}) تلقائياً وفقاً لمعايير النطاق الجغرافي وحجم المهام الحالي!`, "success");
      // Instant Assignment immediately
      handleAssignTechnician(recommended.name);
    }
  };

  const handleEscalateToAdmin = () => {
    const updatedTickets = tickets.map(t => {
      if (t.id === selectedTicket.id) {
        return { ...t, status: "قيد المراجعة" };
      }
      return t;
    });
    setTickets(updatedTickets);
    alert("تم تحويل البلاغ بنجاح إلى الإدارة العليا للصيانة للمراجعة الفنية.");
  };

  const handlePartRequestSubmit = (e) => {
    e.preventDefault();
    if (role !== "technician" && role !== "admin") {
      toast("عذراً، صلاحية طلب قطع الغيار مقتصرة على الفنيين (technician) فقط.", "error");
      return;
    }
    if (!selectedTicket || selectedTicket.status === "مغلق") {
      toast("لا يمكن تقديم طلب قطعة غيار لبلاغ غير نشط أو مغلق.", "error");
      return;
    }
    if (!partNo) return;

    const selectedPart = warehouseParts.find(p => p.partNo === partNo);
    const partName = selectedPart ? selectedPart.name : "قطعة صيانة غير معروفة";

    const newReq = {
      id: `REQ-${Math.floor(100 + Math.random() * 900)}`,
      ticketId: selectedTicket.id,
      partNo: partNo,
      name: partName,
      qty: parseInt(qty),
      priority: priority,
      technicianName: selectedTicket.assignedTechnician !== "غير مسند" ? selectedTicket.assignedTechnician : "المهندس المناوب",
      status: "قيد المراجعة",
      warranty: selectedTicket.warrantyStatus === "سارٍ" ? "تحت الضمان (مجاني)" : "خارج الضمان (سيتم إصدار عرض سعر)",
      date: new Date().toISOString().split("T")[0]
    };

    const updatedWarehouseRequests = [newReq, ...warehouseRequests];
    setWarehouseRequests(updatedWarehouseRequests);

    const updatedTickets = tickets.map(t => {
      if (t.id === selectedTicket.id) {
        const parts = t.requestParts ? [...t.requestParts] : [];
        parts.push({ partNo, name: partName, qty: parseInt(qty), priority, status: "قيد المراجعة" });
        return { ...t, status: "بانتظار قطعة", requestParts: parts };
      }
      return t;
    });
    setTickets(updatedTickets);

    setPartNo("");
    setQty(1);
    setPriority("عادية");
    setPartNotes("");
    setShowPartRequestForm(false);
    toast(`تم إرسال طلب القطعة (${partName}) بنجاح للمستودع.`);
  };

  const handleCloseTicket = () => {
    const updatedTickets = tickets.map(t => {
      if (t.id === selectedTicket.id) {
        return { ...t, status: "مغلق" };
      }
      return t;
    });
    setTickets(updatedTickets);
  };

  const handleReopenTicket = () => {
    const updatedTickets = tickets.map(t => {
      if (t.id === selectedTicket.id) {
        return { ...t, status: "جديد" };
      }
      return t;
    });
    setTickets(updatedTickets);
  };

  const handleGetGPSLocation = () => {
    if ("geolocation" in navigator) {
      toast("جاري تحديد موقعك الجغرافي عبر الـ GPS...", "info");
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude.toFixed(6);
          const lng = pos.coords.longitude.toFixed(6);
          const gpsLocation = "الموقع الحالي: " + ` (${lat}, ${lng})`;
          setNewTicket(prev => ({ ...prev, location: gpsLocation }));
          toast("✅ تم تحديد موقعك الجغرافي بنجاح!", "success");
        },
        (err) => {
          console.warn("GPS Location error:", err);
          setNewTicket(prev => ({ ...prev, location: "الرياض - موقع العميل التفصيلي" }));
          toast("تم تحديد الموقع الافتراضي بنجاح.", "info");
        }
      );
    } else {
      setNewTicket(prev => ({ ...prev, location: "الرياض - موقع العميل" }));
    }
  };

  const handleCreateTicket = (e) => {
    e.preventDefault();
    const isCustomer = role === "customer";
    const customerCust = (customers || []).find(c => c.name === userName || c.email === userName);
    const userCompany = customerCust ? customerCust.company : userName;
    const finalCustomerName = isCustomer ? userCompany : newTicket.customerName;

    if (!finalCustomerName || !newTicket.serial || !newTicket.description) {
      alert("يرجى تعبئة جميع الحقول المطلوبة.");
      return;
    }
    const ticketId = `T-${Date.now().toString().slice(-6)}${Math.floor(10 + Math.random() * 90)}`;
    const newObj = {
      id: ticketId,
      ...newTicket,
      customerName: finalCustomerName,
      creationDate: new Date().toISOString().split("T")[0],
      status: "جديد",
      assignedTechnician: "غير مسند",
      requestParts: []
    };

    // Direct Async Insert to Supabase tickets table
    if (supabase) {
      try {
        const dbPayload = {
          id: ticketId,
          customer_name: finalCustomerName,
          equipment_name: newTicket.equipmentName || "معدة صيانة",
          serial: newTicket.serial,
          problem_type: newTicket.problemType || "صيانة عامة",
          urgency: newTicket.urgency || "عادي",
          description: newTicket.description,
          creation_date: new Date().toISOString().split("T")[0],
          warranty_status: newTicket.warrantyStatus || "سارٍ",
          service_type: newTicket.serviceType || "خدمة عامة",
          status: "جديد",
          assigned_technician: "غير مسند",
          location: newTicket.location || "الرياض"
        };
        supabase.from('tickets').insert([dbPayload]).then(({ error }) => {
          if (error) console.warn("Direct ticket insert warning:", error);
          else console.log("✅ Ticket saved directly to Supabase tickets table:", ticketId);
        });
      } catch (sbErr) {
        console.warn("Direct ticket insert notice:", sbErr);
      }
    }

    setTickets([newObj, ...tickets]);
    setShowNewTicketForm(false);
    
    if (notifContext && notifContext.addSystemNotification) {
      notifContext.addSystemNotification(
        "رفع بلاغ صيانة جديد",
        `قام العميل (${finalCustomerName}) برفع بلاغ جديد برقم (${ticketId}) للمعدة (${newTicket.equipmentName}).`,
        "new_ticket",
        "admin"
      );
    }

    // 📧 Dispatch Real Email to Admin
    sendRealEmail({
      toEmail: "amynahmdalswydy3@gmail.com",
      toName: "الإدارة العامة للمتابعة",
      subject: `📧 إشعار رفع بلاغ صيانة جديد برقم (${ticketId})`,
      body: `قام العميل (${finalCustomerName}) برفع بلاغ جديد برقم (${ticketId}) للمعدة (${newTicket.equipmentName}).\nتفاصيل العطل: ${newTicket.description}.\nالموقع: ${newTicket.location || "الرياض"}.`,
      type: "new_ticket"
    });
    setNewTicket({
      customerName: "",
      equipmentName: "",
      serial: "",
      problemType: "",
      urgency: "",
      description: "",
      location: "",
      warrantyStatus: "",
    });
    toast(`تم تسجيل البلاغ بنجاح برقم: ${ticketId}`);
  };

  return (
    <div className="space-y-6">
      <>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b-[1px] border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-black text-slate-900">إدارة بلاغات وطلبات الصيانة</h2>
              <p className="text-xs text-slate-500 mt-1">تلقي بلاغات الأعطال، التحقق من سريان الضمان، وإسناد المهام للفنيين الميدانيين</p>
            </div>
            {role !== "technician" && (
              <button
                onClick={() => setShowNewTicketForm(true)}
                className="bg-blue-800 hover:bg-blue-700 text-white text-xs font-bold py-2.5 px-5 rounded shadow-md hover:shadow-lg transition-all flex items-center gap-2 self-start sm:self-center cursor-pointer"
              >
                <Plus size={14} />
                <span>تسجيل بلاغ صيانة جديد</span>
              </button>
            )}
          </div>

          <div className="bg-white border-[1px] border-slate-200 p-4 rounded-none flex flex-wrap items-center justify-between gap-4 text-xs font-semibold text-slate-700">
            <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[280px]">
              <div className="relative w-full sm:w-90">
                <span className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-slate-400">
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </span>
                <input
                  type="text"
                  placeholder="ابحث برقم البلاغ، اسم العميل، المعدة، أو الرقم التسلسلي..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-50 border-[5px] border-slate-300 rounded py-1.5 pr-9 pl-4 text-slate-800 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-0 text-xs"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="text-slate-500">حالة البلاغ:</span>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="bg-slate-50 border-[5px] border-slate-350 rounded py-1.5 px-3 focus:outline-none focus:bg-white text-slate-850 cursor-pointer"
                >
                  <option value="الكل">كل الحالات</option>
                  <option value="جديد">جديد</option>
                  <option value="قيد المراجعة">قيد المراجعة</option>
                  <option value="تم الإسناد">تم الإسناد</option>
                  <option value="الفني في الطريق">الفني في الطريق</option>
                  <option value="بانتظار قطعة">بانتظار قطعة</option>
                  <option value="تم الإصلاح">تم الإصلاح</option>
                  <option value="مغلق">مغلق</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-slate-500">الاولوية:</span>
                <select
                  value={filterUrgency}
                  onChange={(e) => setFilterUrgency(e.target.value)}
                  className="bg-slate-50 border-[5px] border-slate-350 rounded py-1.5 px-3 focus:outline-none focus:bg-white text-slate-850 cursor-pointer"
                >
                  <option value="الكل">الكل</option>
                  <option value="عادي">عادي</option>
                  <option value="عاجل">عاجل</option>
                  <option value="طارئ">طارئ</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-4 shrink-0">
              <div className="text-slate-500">
                العدد: <span className="font-black text-slate-900">{filteredTickets.length}</span>
              </div>
              <button
                onClick={() => {
                  toast("تم تحديث قائمة البلاغات.");
                  setFilterStatus("الكل");
                  setFilterUrgency("الكل");
                  setSearchQuery("");
                }}
                className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-full transition-all cursor-pointer flex items-center justify-center"
                title="تحديث البيانات"
              >
                <RefreshCw size={14} />
              </button>
            </div>
          </div>

          <div className="bg-white border-[1px] border-slate-200 rounded-none shadow-none p-5">
            {filteredTickets.length === 0 ? (
              <div className="text-center py-12 text-slate-400 font-bold text-sm">
                لا توجد بلاغات تطابق معايير البحث الحالية.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b-[1px] border-slate-200">
                      <th className="py-2.5 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">رقم البلاغ</th>
                      {role !== "customer" && (
                        <th className="py-2.5 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">العميل</th>
                      )}
                      <th className="py-2.5 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">نوع الطلب</th>
                      <th className="py-2.5 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">الاولوية</th>
                      <th className="py-2.5 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">الحالة</th>
                      <th className="py-2.5 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">الفني</th>
                      <th className="py-2.5 px-3 font-bold text-slate-600 text-center">إجراءات محددة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredTickets.map((ticket) => (
                      <tr 
                        key={ticket.id}
                        onClick={() => {
                          setClickedTicket(ticket);
                          navigate(`${base}/tickets/${encodeURIComponent(ticket.id)}`);
                        }}
                        className="hover:bg-slate-50/75 cursor-pointer transition-colors"
                      >
                        <td className="py-3.5 px-3 font-bold text-corporate-blue border-l-[1px] border-slate-100">{ticket.id}</td>
                        {role !== "customer" && (
                          <td className="py-3.5 px-3 font-semibold text-slate-900 border-l-[1px] border-slate-100" onClick={(e) => e.stopPropagation()}>
                            <Link 
                              to={`${base}/customers/${encodeURIComponent(ticket.customerName)}`}
                              className="text-corporate-blue hover:underline font-bold"
                            >
                              {ticket.customerName}
                            </Link>
                          </td>
                        )}
                        <td className="py-3.5 px-3 border-l-[1px] border-slate-100">
                          <span className="font-semibold text-slate-800">{ticket.problemType}</span>
                        </td>
                        <td className="py-3.5 px-3 border-l-[1px] border-slate-100">
                          <span className={`inline-block px-2.5 py-0.5 font-bold rounded ${getUrgencyClass(ticket.urgency)}`}>
                            {ticket.urgency}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 border-l-[1px] border-slate-100">
                          <span className={`inline-block px-2 py-0.5 font-bold ${getStatusBadgeClass(ticket.status)}`}>
                            {ticket.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 border-l-[1px] border-slate-100">
                          <span className="font-semibold text-slate-700">{ticket.assignedTechnician}</span>
                        </td>
                        <td className="py-3.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => {
                                if (!ticket.assignedTechnician || ticket.assignedTechnician === "غير مسند") {
                                  toast("لا يمكن التتبع حالياً: البلاغ بانتظار إسناد فني صيانة من قِبل الإدارة.", "warning");
                                  return;
                                }
                                navigate(`${base}/tickets/${encodeURIComponent(ticket.id)}/track`);
                              }}
                          className="w-8 h-8 rounded-full flex items-center bg-blue-600 hover:bg-blue-800 text-white justify-center hover:border-blue-600 text-slate-800 transition-all cursor-pointer"
                              title="تتبع مسار وموقع الفني الميداني"
                            >
                              <Navigation size={12} className="animate-pulse" />
                            </button>
                            <button
                              onClick={() => {
                                setClickedTicket(ticket);
                                navigate(`${base}/tickets/${encodeURIComponent(ticket.id)}`);
                              }}
                              className="w-8 h-8 rounded-full flex items-center justify-center border bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800 transition-all cursor-pointer"
                              title="عرض التفاصيل"
                            >
                              <Eye size={16} />
                            </button>
                            {(role === "admin" || role === "customer") && (
                              <>
                                {role === "admin" && (
                                  <button
                                    onClick={() => setEditingTicket(ticket)}
                                    className="w-8 h-8 rounded-full flex items-center justify-center border bg-slate-100 hover:bg-blue-600 hover:text-white border-slate-300 hover:border-blue-600 text-slate-800 transition-all cursor-pointer"
                                    title="تعديل البلاغ"
                                  >
                                    <Edit2 size={16} />
                                  </button>
                                )}
                                <button
                                  onClick={(e) => handleDeleteTicket(ticket, e)}
                                  className="w-8 h-8 rounded-full flex items-center justify-center border bg-red-50 hover:bg-red-600 hover:text-white border-red-200 hover:border-red-600 text-red-650 transition-all cursor-pointer"
                                  title="حذف البلاغ"
                                >
                                  <Trash2 size={16} />
                                </button>
                              </>
                            )}
                            <button
                              onClick={() => {
                                setActiveChatTicket(ticket);
                              }}
                              className="w-8 h-8 rounded-full flex items-center justify-center border bg-slate-100 hover:bg-blue-600 hover:text-white border-slate-300 hover:border-blue-600 text-slate-800 transition-all cursor-pointer"
                              title="محادثة البلاغ"
                            >
                              <MessageSquare size={16} />
                            </button>
                            {role !== "customer" && (
                              <button
                                onClick={() => setAssigningTicket(ticket)}
                                className="w-8 h-8 rounded-full flex items-center justify-center border bg-slate-100 hover:bg-yellow-500 hover:text-slate-950 border-slate-300 hover:border-yellow-500 text-slate-800 transition-all cursor-pointer"
                                title="إسناد المهمة لفني"
                              >
                                <Users size={16} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>

      {selectedTicket && (
        /* SIDE DRAWER: Ticket Details */
        <>
          <div 
            onClick={() => {
              setClickedTicket(null);
              clearSelectedTicketFromHome?.();
              navigate(`${base}/tickets`);
            }} 
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px] z-50 cursor-pointer"
          />
          <div className="fixed top-0 left-0 h-full w-[450px] sm:w-[650px] bg-white border-r-[1px] border-slate-200 z-50 shadow-2xl p-6 text-right flex flex-col justify-between animate-slideInLeft overflow-y-auto space-y-6 select-text">
            
            <div className="flex items-center justify-between border-b-[1px] border-slate-200 pb-3 shrink-0">
              <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <FileText size={18} className="text-corporate-blue" />
                ملف تفاصيل وتتبع البلاغ الفني رقم: <span className=" text-corporate-blue">{selectedTicket.id}</span>
              </h4>
              <button 
                onClick={() => {
                  setClickedTicket(null);
                  clearSelectedTicketFromHome?.();
                  navigate(`${base}/tickets`);
                }} 
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
<div className="mb-4">
  <div className="flex items-center gap-3 mb-3">
    <h3 className="text-sm font-bold text-slate-700">إجراءات سريعة</h3>
    <div className="flex-2 h-px bg-slate-200"></div>

  <div className="flex items-center gap-3">
    <button
      onClick={() => {
        if (!selectedTicket.assignedTechnician || selectedTicket.assignedTechnician === "غير مسند") {
          toast("لا يمكن التتبع حالياً: البلاغ بانتظار إسناد فني صيانة من قِبل الإدارة.", "warning");
          return;
        }
        navigate(`${base}/tickets/${encodeURIComponent(selectedTicket.id)}/track`);
      }}
                          className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center text-white hover:bg-emerald-700  hover:text-white  text-slate-800 transition-all cursor-pointer"
      title="تتبع مسار وموقع الفني الميداني"
    >
      <Navigation size={16} className="animate-pulse" />
    </button>
                            {role === "admin" && (
                              <>
                                <button
                                  onClick={() => setEditingTicket(selectedTicket)}
                                  className="w-8 h-8 rounded-full flex items-center justify-center border bg-slate-100 hover:bg-blue-600 hover:text-white border-slate-300 hover:border-blue-600 text-slate-800 transition-all cursor-pointer"
                                  title="تعديل البلاغ"
                                >
                                  <Edit2 size={16} />
                                </button>
                                <button
                                  onClick={(e) => handleDeleteTicket(selectedTicket, e)}
                                  className="w-8 h-8 rounded-full flex items-center justify-center border bg-red-50 hover:bg-red-600 hover:text-white border-red-200 hover:border-red-600 text-red-650 transition-all cursor-pointer"
                                  title="حذف البلاغ"
                                >
                                  <Trash2 size={16} />
                                </button>
                              </>
                            )}
                            <button
                              onClick={() => {
                                setActiveChatTicket(selectedTicket);
                              }}
                              className="w-8 h-8 rounded-full flex items-center justify-center border bg-slate-100 hover:bg-blue-600 hover:text-white border-slate-300 hover:border-blue-600 text-slate-800 transition-all cursor-pointer"
                              title="محادثة البلاغ"
                            >
                              <MessageSquare size={16} />
                            </button>
                            {role !== "customer" && (
                              <button
                                onClick={() => setAssigningTicket(selectedTicket)}
                                className="w-8 h-8 rounded-full flex items-center justify-center border bg-slate-100 hover:bg-yellow-500 hover:text-slate-950 border-slate-300 hover:border-yellow-500 text-slate-800 transition-all cursor-pointer"
                                title="إسناد المهمة لفني"
                              >
                                <Users size={16} />
                              </button>
                            )}
  </div>
  </div>
              <div className="grid grid-cols-1 gap-6 text-xs font-semibold text-slate-700">
                <div className="bg-slate-50 border-[1px] border-slate-200 p-4 space-y-3">
                  <h5 className="text-[11px] font-black text-slate-900 border-b-[1px] border-slate-200/60 pb-2 flex items-center gap-1.5">
                    <span className="w-1 h-2 bg-corporate-blue"></span>
                    بيانات العميل طالب الخدمة والمعدة
                  </h5>
                  <div className="flex items-center gap-2 border-b border-slate-200/50 pb-2">
                    <span className="text-slate-500">العميل:</span>
                    <Link to={`${base}/customers/${encodeURIComponent(selectedTicket.customerName)}`} className="font-bold text-corporate-blue hover:underline">
                      {selectedTicket.customerName}
                    </Link>
                  </div>
                  <div className="flex items-center gap-2 border-b border-slate-200/50 pb-2">
                    <span className="text-slate-500">المعدة / الأصل:</span>
                    <span className="text-slate-900 font-bold">{selectedTicket.equipmentName}</span>
                  </div>
                  <div className="flex items-center gap-2 border-b border-slate-200/50 pb-2">
                    <span className="text-slate-500">الرقم التسلسلي S/N:</span>
                    <Link to={`${base}/equipment/${encodeURIComponent(selectedTicket.serial)}`} className="font-bold text-corporate-blue hover:underline ">
                      {selectedTicket.serial}
                    </Link>
                  </div>
                </div>

                <div className="bg-slate-50 border-[1px] border-slate-200 p-4 space-y-3">
                  <h5 className="text-[11px] font-black text-slate-900 border-b-[1px] border-slate-200/60 pb-2 flex items-center gap-1.5">
                    <span className="w-1 h-2 bg-corporate-blue"></span>
                    تفاصيل العطل والتشخيص الميداني
                  </h5>
                  <div className="flex items-center gap-2 border-b border-slate-200/50 pb-2">
                    <span className="text-slate-500">نوع الطلب:</span>
                    <span className="text-slate-900 font-bold">{selectedTicket.problemType}</span>
                  </div>
                  <div className="flex items-center gap-2 border-b border-slate-200/50 pb-2">
                    <span className="text-slate-555">موقع العمل:</span>
                    <span className="text-slate-900">{selectedTicket.location}</span>
                  </div>
                  <div className="flex items-center gap-2 border-b border-slate-200/50 pb-2">
                    <span className="text-slate-555">تاريخ تسجيل البلاغ:</span>
                    <span className="text-slate-900 ">{selectedTicket.creationDate}</span>
                  </div>
                  <div className="flex items-center gap-2 border-b border-slate-200/50 pb-2">
                    <span className="text-slate-555">درجة الاولوية:</span>
                    <span className={`inline-block px-2 py-0.5 border-[1px] font-bold rounded-none ${getUrgencyClass(selectedTicket.urgency)}`}>
                      {selectedTicket.urgency}
                    </span>
                  </div>
                  <div className="space-y-1 pt-2">
                    <span className="text-slate-555 block">شرح وتفصيل المشكلة:</span>
                    <p className="text-slate-900 font-normal leading-relaxed bg-white p-2 border-[1px] border-slate-200/60">
                      {selectedTicket.description}
                    </p>
                  </div>
                </div>

                <div className="bg-slate-50 border-[1px] border-slate-200 p-4 space-y-3">
                  <h5 className="text-[11px] font-black text-slate-900 border-b-[1px] border-slate-200/60 pb-2 flex items-center gap-1.5">
                    <span className="w-1 h-2 bg-corporate-blue"></span>
                    إجراءات البلاغ والمهمة الفنية
                  </h5>
                  <div className="flex items-center gap-2 border-b border-slate-200/50 pb-2">
                    <span className="text-slate-555">الفني المسؤول:</span>
                    {selectedTicket.assignedTechnician === "غير مسند" ? (
                      <span className="text-red-500 font-bold bg-red-50 border-[1px] border-red-150 px-2 py-0.5">غير مسند</span>
                    ) : (
                      <Link to={`${base}/technicians/${encodeURIComponent(selectedTicket.assignedTechnician)}`} className="font-bold text-corporate-blue hover:underline">
                        {selectedTicket.assignedTechnician}
                      </Link>
                    )}
                  </div>
                  
                  <div className="grid grid-cols-1 gap-3 text-[11px] font-semibold mt-2">
                    <div className="bg-white p-2 border-[1px] border-slate-200/60">
                      <span className="text-slate-555 block">التكلفة التقديرية للحل:</span>
                      <span className="text-slate-900 font-bold">
                        {selectedTicket.warrantyStatus === "سارٍ" ? "0 ريال (تحت الضمان)" : "خاضع لعرض السعر"}
                      </span>
                    </div>
                  </div>
                </div>

                {selectedTicket.requestParts && selectedTicket.requestParts.length > 0 && (
                  <div className="bg-slate-50 border-[1px] border-slate-200 p-3 rounded-none space-y-2">
                    <p className="font-bold text-slate-800 flex items-center gap-1.5">
                      <Package size={14} className="text-corporate-blue" />
                      <span>قطع الغيار المطلوبة للبلاغ:</span>
                    </p>
                    <ul className="space-y-1.5 font-semibold divide-y divide-slate-200/50">
                      {selectedTicket.requestParts.map((p, index) => (
                        <li key={index} className="pt-1.5 first:pt-0 flex items-center justify-between text-[11px]">
                          <span>{p.name} ({p.qty} حبة)</span>
                          <span className="text-slate-500  text-[10px] bg-white border-[1px] border-slate-200 px-1">{p.status}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {getAvailableActions().length > 0 && (
                  <div className="bg-slate-50 border-[1px] border-slate-200 p-4 rounded-none space-y-3">
                    <p className="font-bold text-slate-800 flex items-center gap-1.5 text-[11px]">
                      <Sparkles size={16} className="text-corporate-blue animate-pulse" />
                      <span>إجراءات الصيانة والمتابعة السريعة:</span>
                    </p>
                    <SearchableSelect
                      options={getAvailableActions()}
                      placeholder="ابحث أو حدد الإجراء المطلوب لتنفيذه..."
                      value=""
                      clearAfterSelect={true}
                      onChange={(actionVal) => {
                        if (!actionVal) return;
                        
                        if (actionVal === "إسناد البلاغ لفني الصيانة") {
                          setShowAssignModal(true);
                        } else if (actionVal === "تحويل البلاغ للإدارة العليا") {
                          handleEscalateToAdmin();
                        } else if (actionVal === "طلب قطعة غيار من المستودع") {
                          if (selectedTicket.assignedTechnician === "غير مسند") {
                            alert("يرجى إسناد البلاغ لفني أولاً قبل طلب قطع الغيار.");
                          } else {
                            setShowPartRequestForm(true);
                          }
                        } else if (actionVal === "إغلاق البلاغ وإنهاء التذكرة") {
                          handleCloseTicket();
                          alert("تم إغلاق البلاغ وإنهاء المهمة الميدانية.");
                        } else if (actionVal === "إعادة فتح البلاغ المغلق") {
                          handleReopenTicket();
                          alert("تم إعادة فتح البلاغ بنجاح.");
                        } else if (actionVal === "تحديث الحالة: في الطريق للموقع") {
                          setTickets(tickets.map(t => t.id === selectedTicket.id ? { ...t, status: "الفني في الطريق" } : t));
                          alert("تم تحديث حالة المهمة: الفني في الطريق إلى الموقع.");
                        } else if (actionVal === "تحديث الحالة: وصلت للموقع") {
                          setTickets(tickets.map(t => t.id === selectedTicket.id ? { ...t, status: "وصلت" } : t));
                          alert("تم تحديث حالة المهمة: تأكيد وصول الفني للموقع الميداني.");
                        } else if (actionVal === "تحديث الحالة: بدأت العمل وفحص العطل") {
                          setTickets(tickets.map(t => t.id === selectedTicket.id ? { ...t, status: "بدأت العمل" } : t));
                          alert("تم تحديث حالة المهمة: تم البدء في العمل الفعلي وفحص المعدة.");
                        } else if (actionVal === "تحديث الحالة: تم إصلاح العطل") {
                          setTickets(tickets.map(t => t.id === selectedTicket.id ? { ...t, status: "تم الإصلاح" } : t));
                          alert("تم تحديث حالة المهمة: تم إصلاح المعدة وتأكيد تشغيلها.");
                        } else if (actionVal === "تحديث الحالة: إنهاء وإغلاق المهمة") {
                          setTickets(tickets.map(t => t.id === selectedTicket.id ? { ...t, status: "مغلق" } : t));
                          alert("تم إنهاء المهمة وإغلاق بلاغ الصيانة بنجاح.");
                        } else if (actionVal === "اتصال هاتف بالعميل") {
                          const phone = (customers.find(c => c.company === selectedTicket.customerName)?.phone || "+966501234567").replace(/\s+/g, '');
                          window.open(`tel:${phone}`, "_self");
                        } else if (actionVal === "واتساب مع العميل") {
                          const phone = (customers.find(c => c.company === selectedTicket.customerName)?.phone || "966501234567").replace(/[^0-9]/g, '');
                          window.open(`https://wa.me/${phone}`, "_blank");
                        } else if (actionVal === "خرائط جوجل لموقع العميل") {
                          window.open(`https://maps.google.com/?q=${encodeURIComponent(selectedTicket.location)}`, "_blank");
                        }
                      }}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {selectedTicket && (
        <button
          onClick={() => setShowChatModal(true)}
          title="فتح محادثة البلاغ"
          className="fixed bottom-6 left-6 z-40 w-14 h-14 bg-corporate-blue hover:bg-blue-700 text-white rounded-full shadow-xl flex items-center justify-center transition-all hover:scale-110 cursor-pointer border-2 border-white"
          style={{ direction: "ltr" }}
        >
          <MessageSquare size={24} />
        </button>
      )}

      {showChatModal && selectedTicket && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full sm:max-w-2xl h-[90vh] sm:h-[600px] flex flex-col rounded-lg border-[1px] border-slate-300 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b-[1px] border-slate-200 bg-slate-50 shrink-0">
              <div className="flex items-center gap-2">
                <MessageSquare size={16} className="text-corporate-blue" />
                <span className="text-sm font-black text-slate-900">
                  محادثة البلاغ: <span className="text-corporate-blue ">{selectedTicket.id}</span>
                </span>
              </div>
              <button
                onClick={() => setShowChatModal(false)}
                className="p-1.5 hover:bg-slate-200 text-slate-500 hover:text-slate-900 transition-colors rounded-full cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-hidden">
              <ChatPanel
                ticketId={selectedTicket.id}
                currentUserRole={role}
                currentUserName={role === "admin" ? "م. أمين قحطان" : role === "customer" ? "العميل الفهد" : "الفني محمد"}
                chats={chats}
                onSendMessage={onSendMessage}
              />
            </div>
          </div>
        </div>
      )}

      {showAssignModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px] z-50 flex items-center justify-center p-4">
          <div className="bg-white border-[1px] border-slate-300 w-full max-w-lg rounded-none shadow-none p-6 text-right space-y-5 overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between border-b-[1px] border-slate-200 pb-3">
              <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Users size={18} className="text-corporate-blue" />
                إسناد المهمة وتحديد الموظف الفني
              </h4>
              <button onClick={() => setShowAssignModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed font-semibold">
              استعرض تفاصيل البلاغ أدناه واختر الفني المناسب لإسناد المهمة، أو اضغط زر الاختيار التلقائي ليقوم النظام بمطابقة النطاق والمجال فوراً.
            </p>

            {assigningTicket && (
              <div className="bg-slate-50 border-[1px] border-slate-200 p-3.5 space-y-2 text-xs font-semibold text-slate-700">
                <p className="font-black text-slate-900 border-b-[1px] border-slate-200/60 pb-1.5 text-[11px] flex justify-between">
                  <span>تفاصيل البلاغ المراد تكليفه:</span>
                  <span className="text-corporate-blue font-black">{assigningTicket.id}</span>
                </p>
                <div className="space-y-1.5 text-[11px] leading-relaxed">
                  <p><span className="text-slate-500 font-medium">العميل صاحب البلاغ:</span> <span className="text-slate-900 font-bold">{assigningTicket.customerName}</span></p>
                  <p><span className="text-slate-500 font-medium">المعدة وطرازها:</span> <span className="text-slate-900 font-bold">{assigningTicket.equipmentName}</span></p>
                  <p><span className="text-slate-500 font-medium">الرقم التسلسلي:</span> <span className="text-slate-900 font-bold">{assigningTicket.serial}</span></p>
                  <p><span className="text-slate-500 font-medium">موقع البلاغ والمدينة:</span> <span className="text-slate-900 font-bold">{assigningTicket.location}</span></p>
                  <p><span className="text-slate-500 font-medium">نوع العطل / المشكلة:</span> <span className="text-amber-700 font-bold">{assigningTicket.problemType || "بلاغ عطل"}</span></p>
                </div>
              </div>
            )}

            <button 
              onClick={handleAutoSuggestTechnician}
              className="w-full bg-slate-900 hover:bg-corporate-blue text-white border-[1px] border-slate-800 hover:border-corporate-blue text-xs font-bold py-2.5 rounded-none transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-sm"
            >
              <Sparkles size={14} className="text-yellow-400" />
              <span>الإسناد التلقائي الآلي (مطابقة المدينة والتخصص والضغط فوراً)</span>
            </button>

            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              <p className="text-[11px] font-bold text-slate-700 mb-1">أو اختر الفني الميداني يدوياً:</p>
              {technicians.map((tech) => (
                <div 
                  key={tech.id}
                  className="bg-slate-50 hover:bg-slate-100/80 border-[1px] border-slate-200 p-3 text-[11px] flex items-center justify-between rounded-none"
                >
                  <div className="space-y-1">
                    <p className="font-bold text-slate-900">{tech.name}</p>
                    <p className="text-[10px] text-slate-500 font-medium">{tech.specialization} ({tech.city || "غير محدد"})</p>
                  </div>
                  
                  <div className="flex items-center gap-4">
                    <div className="text-left">
                      <p className="font-semibold text-slate-700 text-[10px]">الضغط: {tech.pressure}</p>
                      <p className="text-[9px] text-slate-400 mt-0.5">{tech.currentTasks} مهام نشطة</p>
                    </div>
                    <button
                      onClick={() => handleAssignTechnician(tech.name)}
                      className="bg-slate-900 hover:bg-corporate-blue text-white font-bold px-3 py-1.5 rounded-none border-[1px] border-slate-800 transition-colors text-[10px] cursor-pointer"
                    >
                      إسناد البلاغ
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-3 border-t-[1px] border-slate-200">
              <button 
                onClick={() => setShowAssignModal(false)}
                className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-5 py-2 text-xs rounded-none cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {showPartRequestForm && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-white border-[1px] border-slate-200 w-full max-w-lg rounded-lg shadow-2xl p-6 text-right space-y-5 overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between border-b-[1px] border-slate-200 pb-3">
              <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Package size={18} className="text-corporate-blue" />
                طلب قطعة غيار من المستودع
              </h4>
              <button onClick={() => setShowPartRequestForm(false)} className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handlePartRequestSubmit} className="space-y-4 text-xs font-semibold text-slate-700">
              <div>
                <label className="block text-slate-700 mb-1.5">ابحث واختر قطعة الغيار المطلوبة:</label>
                <SearchableSelect
                  options={warehouseParts.map(p => `${p.name} (${p.partNo}) - المخزون: ${p.stock} حبة`)}
                  placeholder="ابحث عن قطعة الغيار باسمها أو برقمها..."
                  value={partNo ? (warehouseParts.find(p => p.partNo === partNo) ? `${warehouseParts.find(p => p.partNo === partNo).name} (${partNo}) - المخزون: ${warehouseParts.find(p => p.partNo === partNo).stock} حبة` : partNo) : ""}
                  onChange={(val) => {
                    const match = val.match(/\(([^)]+)\)/);
                    const code = match ? match[1] : val;
                    setPartNo(code);
                  }}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-700 mb-1.5">الكمية المطلوبة:</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    className="w-full bg-white border-[1px] border-slate-300 rounded-none py-2 px-3 focus:outline-none focus:border-corporate-blue focus:ring-0 text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1.5">الأولوية:</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="w-full bg-white border-[1px] border-slate-300 rounded-none py-2 px-3 focus:outline-none focus:border-corporate-blue focus:ring-0 text-slate-800"
                  >
                    <option value="عادية">عادية</option>
                    <option value="عالية">عالية</option>
                    <option value="حرجة">حرجة (توقف المعدة)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 mb-1.5">ملاحظات إضافية للفني / أمين المستودع:</label>
                <textarea
                  rows="3"
                  value={partNotes}
                  onChange={(e) => setPartNotes(e.target.value)}
                  className="w-full bg-white border-[1px] border-slate-300 rounded-none py-2 px-3 focus:outline-none focus:border-corporate-blue focus:ring-0 text-slate-800 font-normal leading-relaxed"
                  placeholder="مثال: يرجى التحقق من صمام الأمان وتطابق الحجم..."
                />
              </div>

              <div className="p-3 bg-slate-50 border-[1px] border-slate-200 text-[11px] text-slate-600 rounded-none leading-relaxed">
                <span className="font-bold text-slate-800">تنويه التكلفة والضمان:</span>
                {selectedTicket.warrantyStatus === "سارٍ" 
                  ? " هذا البلاغ يندرج تحت الضمان الفعال، وبالتالي فإن تكلفة هذه القطعة ستكون مجانية تماماً ويتحملها مركز التوكيل."
                  : " الضمان منتهٍ لهذه المعدة. سيتم إرسال عرض تسعير تكلفة القطعة للعميل للموافقة والفوترة."}
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowPartRequestForm(false)}
                  className="bg-white hover:bg-slate-50 border-[1px] border-slate-300 text-slate-800 px-4 py-2 rounded-none transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="bg-slate-900 hover:bg-corporate-blue text-white font-bold px-5 py-2 rounded-none border-[1px] border-slate-800 transition-colors flex items-center gap-1.5"
                >
                  <Send size={16} />
                  <span>إرسال الطلب</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showNewTicketForm && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-white border-[1px] border-slate-200 w-full max-w-lg rounded-lg shadow-2xl p-6 text-right space-y-5 overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between border-b-[1px] border-slate-200 pb-3">
              <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <FileText size={18} className="text-corporate-blue" />
                تسجيل بلاغ صيانة دورية أو طارئة جديدة
              </h4>
              <button onClick={() => setShowNewTicketForm(false)} className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateTicket} className="space-y-4 text-xs font-semibold text-slate-700">
              {role === "admin" && (
                <div>
                  <label className="block text-slate-700 mb-1.5">اسم الشركة / العميل طالب الخدمة:</label>
                  <SearchableSelect
                    options={customers.map(c => c.company)}
                    placeholder="ابحث واختر العميل المالك..."
                    value={newTicket.customerName}
                    onChange={(val) => {
                      setNewTicket({ ...newTicket, customerName: val, equipmentName: "", serial: "" });
                    }}
                    required
                  />
                </div>
              )}

              {equipment.filter(e => !newTicket.customerName || e.customerName === newTicket.customerName || e.customerName?.includes(newTicket.customerName)).length === 0 ? (
                <div className="bg-amber-50 border-[1px] border-amber-300 text-amber-900 p-4 rounded text-xs space-y-2 text-right">
                  <div className="font-black text-amber-950 flex items-center gap-2">
                    <AlertCircle size={16} className="text-amber-600" />
                    <span>لا توجد معدات معتمدة مسجلة بحسابك حالياً</span>
                  </div>
                  <p className="leading-relaxed text-[11px]">
                    يرجى الذهاب إلى تبويب <b>المعدات</b> لإضافة معدتك الجديدة، وتنتقل لحالة الاعتماد لتتمكن من تقديم بلاغات الصيانة عليها.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-slate-700 mb-1.5">طراز المعدة:</label>
                    <SearchableSelect
                      options={Array.from(new Set(
                        equipment
                          .filter(e => !newTicket.customerName || e.customerName === newTicket.customerName || e.customerName?.includes(newTicket.customerName))
                          .map(e => e.name)
                      ))}
                      placeholder="ابحث واختر المعدة..."
                      value={newTicket.equipmentName}
                      onChange={(val) => setNewTicket({ ...newTicket, equipmentName: val })}
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 mb-1.5">الرقم التسلسلي (سيريال):</label>
                    <SearchableSelect
                      options={equipment
                        .filter(e => {
                          const matchesCustomer = !newTicket.customerName || e.customerName === newTicket.customerName || e.customerName?.includes(newTicket.customerName);
                          const matchesEqName = !newTicket.equipmentName || e.name === newTicket.equipmentName;
                          return matchesCustomer && matchesEqName;
                        })
                        .map(e => e.serial)}
                      placeholder="ابحث عن السيريال (S/N)..."
                      value={newTicket.serial}
                      onChange={(val) => {
                        const foundEq = equipment.find(e => e.serial === val);
                        setNewTicket({ 
                          ...newTicket, 
                          serial: val, 
                          equipmentName: foundEq ? foundEq.name : newTicket.equipmentName,
                          customerName: foundEq ? foundEq.customerName : newTicket.customerName
                        });
                      }}
                      required
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-slate-700 mb-1.5">نوع الطلب:</label>
                  <select
                    value={newTicket.problemType}
                    onChange={(e) => setNewTicket({ ...newTicket, problemType: e.target.value })}
                    className="w-full bg-white border-[1px] border-slate-300 rounded-none py-2 px-3 focus:outline-none focus:border-corporate-blue focus:ring-0 text-slate-800"
                  >
                    <option value="عطل">عطل (Breakdown)</option>
                    <option value="صيانة">صيانة (Maintenance)</option>
                    <option value="تركيب">تركيب (Installation)</option>
                    <option value="تدريب">تدريب (Training)</option>
                    <option value="معاينة">معاينة (Inspection)</option>
                    <option value="تحديث">تحديث (Upgrade)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 mb-1.5">درجة الاولوية:</label>
                  <select
                    value={newTicket.urgency}
                    onChange={(e) => setNewTicket({ ...newTicket, urgency: e.target.value })}
                    className="w-full bg-white border-[1px] border-slate-300 rounded-none py-2 px-3 focus:outline-none focus:border-corporate-blue focus:ring-0 text-slate-800"
                  >
                    <option value="عادي">عادي</option>
                    <option value="عاجل">عاجل</option>
                    <option value="طارئ">طارئ</option>
                  </select>
                </div>
                  {role === "admin" &&(
                <div>
                  <label className="block text-slate-700 mb-1.5">حالة الضمان:</label>
                  <select
                    value={newTicket.warrantyStatus}
                    onChange={(e) => setNewTicket({ ...newTicket, warrantyStatus: e.target.value })}
                    className="w-full bg-white border-[1px] border-slate-300 rounded-none py-2 px-3 focus:outline-none focus:border-corporate-blue focus:ring-0 text-slate-800 font-bold"
                  >
                    <option value="سارٍ">سارٍ (تحت الضمان)</option>
                    <option value="منتهٍ">منتهٍ (خارج الضمان)</option>
                  </select>
                </div>
              )}
              </div>

              {/* Dynamic Equipment Warranty Preview & Warning Alert */}
              {(() => {
                const targetEq = equipment.find(e => e.serial === newTicket.serial || e.name === newTicket.equipmentName);
                const isWarrantyActive = targetEq ? targetEq.warrantyStatus === "سارٍ" : newTicket.warrantyStatus === "سارٍ";
                const remainingPeriod = targetEq ? (targetEq.warrantyRemaining || "سارٍ") : "سارٍ";

                if (isWarrantyActive) {
                  return (
                    <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold rounded-none space-y-1">
                      <p className="font-black text-emerald-800 flex items-center gap-1.5">
                        <ShieldCheck size={16} className="text-emerald-600" />
                        <span>الضمان سارٍ للمعدة (الفترة المتبقية للضمان: {remainingPeriod})</span>
                      </p>
                      <p className="text-[11px] text-emerald-700 font-medium">سيتم تقديم الخدمة وإصلاح قطع الغيار مجاناً 100% بدون تكاليف إضافية.</p>
                    </div>
                  );
                } else {
                  return (
                    <div className="p-3 bg-red-50 border border-red-300 text-red-900 text-xs font-bold rounded-none space-y-1">
                      <p className="font-black text-red-700 flex items-center gap-1.5">
                        <ShieldAlert size={16} className="text-red-600 animate-bounce" />
                        <span>⚠️ تحذير هـام: فترة الضمان الخاصة بهذه المعدة منتهية بالكامل!</span>
                      </p>
                      <p className="text-[11px] text-red-800 font-medium">تنبيه: المعدة خارج التغطية المجانية، وسيقوم النظام تلقائياً بإصدار عرض سعر رسمي بقطع الغيار والخدمة واعتماده قبل البدء بالإصلاح.</p>
                    </div>
                  );
                }
              })()}

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-slate-700 font-bold">عنوان موقع العمل التفصيلي:</label>
                  {role!=="admin"&&(
                  <button
                    type="button"
                    onClick={handleGetGPSLocation}
                    className="bg-blue-50 hover:bg-blue-100 text-corporate-blue text-[10px] font-bold py-1 px-2.5 border border-blue-200 rounded-none flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <MapPin size={12} className="animate-pulse text-corporate-blue" />
                    <span>تحديد موقعي الجغرافي تلقائياً (GPS)</span>
                  </button>
                  )}
                </div>
                <input
                  type="text"
                  required
                  placeholder="مثال: الرياض - مشروع القدية، البوابة 4 (أو اضغط زر التحديد بالـ GPS)"
                  value={newTicket.location}
                  onChange={(e) => setNewTicket({ ...newTicket, location: e.target.value })}
                  className="w-full bg-white border-[1px] border-slate-300 rounded-none py-2 px-3 focus:outline-none focus:border-corporate-blue focus:ring-0 text-slate-800"
                />
              </div>

              <div>
                <label className="block text-slate-700 mb-1.5">شرح ووصف تفصيلي للمشكلة:</label>
                <textarea
                  rows="3"
                  required
                  placeholder="صف بدقة الأعطال الظاهرة للمعدة أو متطلبات الزيارة الميدانية بالتفصيل..."
                  value={newTicket.description}
                  onChange={(e) => setNewTicket({ ...newTicket, description: e.target.value })}
                  className="w-full bg-white border-[1px] border-slate-300 rounded-none py-2 px-3 focus:outline-none focus:border-corporate-blue focus:ring-0 text-slate-800 font-normal leading-relaxed"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowNewTicketForm(false)}
                  className="bg-white hover:bg-slate-50 border-[1px] border-slate-300 text-slate-800 px-4 py-2 rounded-none transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="bg-slate-900 hover:bg-corporate-blue text-white font-bold px-5 py-2 rounded-none border-[1px] border-slate-800 transition-colors"
                >
                  حفظ وتسجيل البلاغ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingTicket && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-white border-[1px] border-slate-200 w-full max-w-lg rounded-lg shadow-2xl p-6 text-right space-y-5 overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between border-b-[1px] border-slate-200 pb-3">
              <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Edit2 size={18} className="text-corporate-blue" />
                تعديل بيانات البلاغ والطلب رقم: {editingTicket.id}
              </h4>
              <button onClick={() => setEditingTicket(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveTicketEdit} className="space-y-4 text-xs font-semibold text-slate-700">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-700 mb-1.5">العميل:</label>
                  <SearchableSelect
                    options={customers.map(c => c.company)}
                    placeholder="ابحث عن العميل..."
                    value={editingTicket.customerName}
                    onChange={(val) => setEditingTicket({ ...editingTicket, customerName: val })}
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1.5">طراز المعدة:</label>
                  <SearchableSelect
                    options={Array.from(new Set(equipment.map(e => e.name)))}
                    placeholder="ابحث عن المعدة..."
                    value={editingTicket.equipmentName}
                    onChange={(val) => setEditingTicket({ ...editingTicket, equipmentName: val })}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-700 mb-1.5">الرقم التسلسلي (S/N):</label>
                  <SearchableSelect
                    options={equipment.map(e => e.serial)}
                    placeholder="ابحث عن السيريال (S/N)..."
                    value={editingTicket.serial}
                    onChange={(val) => {
                      const foundEq = equipment.find(e => e.serial === val);
                      setEditingTicket({ 
                        ...editingTicket, 
                        serial: val,
                        equipmentName: foundEq ? foundEq.name : editingTicket.equipmentName,
                        customerName: foundEq ? foundEq.customerName : editingTicket.customerName
                      });
                    }}
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1.5">نوع الطلب:</label>
                  <select
                    value={editingTicket.problemType}
                    onChange={(e) => setEditingTicket({ ...editingTicket, problemType: e.target.value })}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800 cursor-pointer"
                  >
                    <option value="بلاغ عطل">بلاغ عطل</option>
                    <option value="صيانة دورية وقائية">صيانة دورية وقائية</option>
                    <option value="طلب استبدال قطعة ضمن الضمان">طلب استبدال قطعة ضمن الضمان</option>
                    <option value="طلب تدريب على التشغيل">طلب تدريب على التشغيل</option>
                    <option value="استفسار">استفسار</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-slate-700 mb-1.5">حالة البلاغ:</label>
                  <select
                    value={editingTicket.status}
                    onChange={(e) => setEditingTicket({ ...editingTicket, status: e.target.value })}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded py-2 px-3 focus:outline-none focus:bg-white text-slate-800 cursor-pointer"
                  >
                    <option value="جديد">جديد</option>
                    <option value="قيد المراجعة">قيد المراجعة</option>
                    <option value="تم الإسناد">تم الإسناد</option>
                    <option value="الفني في الطريق">الفني في الطريق</option>
                    <option value="بانتظار قطعة">بانتظار قطعة</option>
                    <option value="تم الإصلاح">تم الإصلاح</option>
                    <option value="مغلق">مغلق</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 mb-1.5">الاولوية:</label>
                  <select
                    value={editingTicket.urgency}
                    onChange={(e) => setEditingTicket({ ...editingTicket, urgency: e.target.value })}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded py-2 px-3 focus:outline-none focus:bg-white text-slate-800 cursor-pointer"
                  >
                    <option value="عادي">عادي</option>
                    <option value="عاجل">عاجل</option>
                    <option value="طارئ">طارئ</option>
                  </select>
                </div>
                  {role === "admin"(
                <div>
                  <label className="block text-slate-700 mb-1.5">الضمان:</label>
                  <select
                    value={editingTicket.warrantyStatus}
                    onChange={(e) => setEditingTicket({ ...editingTicket, warrantyStatus: e.target.value })}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800 cursor-pointer"
                  >
                    <option value="سارٍ">سارٍ</option>
                    <option value="منتهٍ">منتهٍ</option>
                  </select>
                </div>
                  )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-700 mb-1.5">موقع العمل:</label>
                  <input
                    type="text"
                    required
                    value={editingTicket.location}
                    onChange={(e) => setEditingTicket({ ...editingTicket, location: e.target.value })}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1.5">الفني المسؤول:</label>
                  <select
                    value={editingTicket.assignedTechnician}
                    onChange={(e) => setEditingTicket({ ...editingTicket, assignedTechnician: e.target.value })}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800 cursor-pointer"
                  >
                    <option value="غير مسند">غير مسند</option>
                    {technicians.map(t => (
                      <option key={t.id} value={t.name}>{t.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 mb-1.5">الوصف الفني للمشكلة:</label>
                <textarea
                  rows="3"
                  required
                  value={editingTicket.description}
                  onChange={(e) => setEditingTicket({ ...editingTicket, description: e.target.value })}
                  className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800 font-normal leading-relaxed"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingTicket(null)}
                  className="bg-white hover:bg-slate-50 border-[1px] border-slate-300 text-slate-800 px-4 py-2 rounded-none transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="bg-slate-900 hover:bg-corporate-blue text-white font-bold px-5 py-2 rounded-none border-[1px] border-slate-800 transition-colors cursor-pointer"
                >
                  حفظ التعديلات
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(ticketToDelete)}
        title="حذف بلاغ الصيانة"
        message={`هل أنت متأكد من حذف البلاغ رقم: ${ticketToDelete?.id}؟`}
        onConfirm={async () => {
          setTickets(prev => prev.filter(x => x.id !== ticketToDelete.id));
          setTicketToDelete(null);
          toast("تم حذف البلاغ من النظام بنجاح.", "info");
        }}
        onCancel={() => setTicketToDelete(null)}
        confirmText="تأكيد حذف البلاغ"
      />
    </div>
  );
}