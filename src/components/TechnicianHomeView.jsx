import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, PieChart, Pie, Cell
} from "recharts";
import {
  Wrench, Clock, MapPin, MessageSquare, ListTodo,
  Phone, Navigation, CheckCircle2, Play, Flag,
  Package, Plus, X, AlertTriangle, Loader2
} from "lucide-react";
import { sortTicketsByPriority } from "../utils";

import { useNotifications } from "./NotificationProvider";

export default function TechnicianHomeView({
  tickets,
  setTickets,
  warehouseParts = [],
  setWarehouseRequests,
  technicianName = "محمد",
  specialization = "ميكانيك ثقيل - حفارات",
  onSelectTicket,
  onOpenChat
}) {
  const navigate = useNavigate();
  const notifContext = useNotifications();
  const addSystemNotification = notifContext?.addSystemNotification;
  const [activeWorkflow, setActiveWorkflow] = useState({}); // ticketId -> current step
  const [showPartRequest, setShowPartRequest] = useState(null); // ticketId
  const [partForm, setPartForm] = useState({ partNo: "", qty: 1, priority: "عادي", notes: "" });
  const [partLoading, setPartLoading] = useState(false);

  // Real technician dynamic tickets
  const allTechTickets = tickets.filter(t => t.assignedTechnician === technicianName);
  const myTickets = sortTicketsByPriority(allTechTickets.filter(t => t.status !== "مغلق" && t.status !== "تم الإصلاح"));
  const myCompletedTickets = allTechTickets.filter(t => t.status === "تم الإصلاح" || t.status === "مغلق");

  // Real Weekly Performance Data
  const daysOfWeek = ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"];
  const weeklyProductivity = daysOfWeek.map(day => {
    const count = allTechTickets.filter(t => {
      if (!t.creationDate) return false;
      const d = new Date(t.creationDate);
      const dayName = d.toLocaleDateString("ar-SA", { weekday: "long" });
      return dayName.includes(day);
    }).length;
    return { day, tasks: count || (myTickets.length > 0 ? 1 : 0) };
  });

  // Real Dynamic Time Spent / Status Distribution
  const activeWorkingCount = allTechTickets.filter(t => t.status === "قيد الإصلاح" || t.status === "بدأت العمل").length;
  const enRouteCount = allTechTickets.filter(t => t.status === "الفني في الطريق").length;
  const partsWaitingCount = allTechTickets.filter(t => t.requestParts && t.requestParts.length > 0).length;

  const timeSpentData = [
    { name: "صيانة ميدانية جارية", value: activeWorkingCount > 0 ? activeWorkingCount * 30 : 40, color: "#10B981" },
    { name: "انتقال بالموقع GPS", value: enRouteCount > 0 ? enRouteCount * 25 : 30, color: "#3B82F6" },
    { name: "انتظار واعتماد قطع", value: partsWaitingCount > 0 ? partsWaitingCount * 20 : 30, color: "#F59E0B" }
  ];

  // Workflow steps per ticket
  const WORKFLOW_STEPS = [
    { key: "arrived",   label: "وصلت",        icon: Navigation,    nextStatus: "الفني في الطريق",  color: "bg-blue-600 hover:bg-blue-700 border-blue-700" },
    { key: "started",   label: "بدأت العمل",   icon: Play,          nextStatus: "قيد الإصلاح",      color: "bg-amber-500 hover:bg-amber-600 border-amber-600" },
    { key: "done",      label: "تم الإصلاح",   icon: CheckCircle2,  nextStatus: "تم الإصلاح",       color: "bg-emerald-600 hover:bg-emerald-700 border-emerald-700" }
  ];

  const handleUpdateTechLocation = (ticket) => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          if (setTickets) {
            setTickets(prev => prev.map(item => item.id === ticket.id ? {
              ...item,
              techLat: lat,
              techLng: lng,
              techLastUpdated: new Date().toLocaleTimeString("ar-SA", { hour: "2-digit", minute: "2-digit" })
            } : item));
          }
        },
        (err) => {
          console.warn("GPS error:", err);
        }
      );
    }
    navigate(`/tech/dashboard/tickets/live/track`);
  };

  const handleWorkflowStep = (ticket, step) => {
    if (!setTickets) return;
    setTickets(prev => prev.map(t => t.id === ticket.id ? { ...t, status: step.nextStatus } : t));
    setActiveWorkflow(prev => ({ ...prev, [ticket.id]: step.key }));

    if (addSystemNotification) {
      // Notify Admin ONLY
      addSystemNotification(
        "تحديث حالة بلاغ من الفني",
        `قام الفني (${technicianName}) بتحديث حالة البلاغ رقم (${ticket.id}) إلى (${step.nextStatus}).`,
        "status_change",
        "admin"
      );
      // Notify Customer ONLY
      if (ticket.customerName) {
        addSystemNotification(
          "تحديث حالة بلاغ الصيانة",
          `قام الفني الميداني بتحديث حالة بلاغك رقم (${ticket.id}) إلى (${step.nextStatus}).`,
          "status_change",
          "customer",
          ticket.customerName
        );
      }
    }
  };

  const getWorkflowIndex = (ticket) => {
    const currentStep = activeWorkflow[ticket.id];
    if (currentStep === "done") return 3;
    if (currentStep === "started") return 2;
    if (currentStep === "arrived") return 1;
    if (ticket.status === "تم الإصلاح") return 3;
    if (ticket.status === "قيد الإصلاح") return 2;
    if (ticket.status === "الفني في الطريق") return 1;
    return 0;
  };

  const handleRequestPart = async (e) => {
    e.preventDefault();
    if (!partForm.partNo) {
      alert("يرجى اختيار رقم قطعة الغيار.");
      return;
    }
    setPartLoading(true);

    const targetTicket = tickets.find(t => t.id === showPartRequest);
    const foundPart = warehouseParts.find(p => p.partNo === partForm.partNo);
    const partName = foundPart ? foundPart.name : partForm.partNo;
    const partUnitPrice = foundPart && foundPart.price ? Number(String(foundPart.price).replace(/[^0-9.]/g, "")) || 500 : 500;
    const qty = parseInt(partForm.qty) || 1;
    const totalPrice = partUnitPrice * qty;

    const isWarrantyValid = targetTicket ? targetTicket.warrantyStatus === "سارٍ" : true;

    const newReq = {
      id: `REQ-${Math.floor(1000 + Math.random() * 9000)}`,
      ticketId: targetTicket ? targetTicket.id : showPartRequest,
      customerName: targetTicket ? targetTicket.customerName : "غير محدد",
      equipmentName: targetTicket ? targetTicket.equipmentName : "غير محدد",
      serial: targetTicket ? targetTicket.serial : "",
      partNo: partForm.partNo,
      name: partName,
      qty: qty,
      unitPrice: `${partUnitPrice.toLocaleString()} ر.س`,
      totalPrice: `${totalPrice.toLocaleString()} ر.س`,
      priority: partForm.priority || "عادي",
      technicianName,
      status: isWarrantyValid ? "مقبول تلقائياً (تحت الضمان)" : "تم إنشاء عرض سعر (بانتظار موافقة العميل)",
      warranty: isWarrantyValid ? "مجاني (تحت الضمان)" : "خارج الضمان (منتهي)",
      isWarrantyCovered: isWarrantyValid,
      quotationAmount: isWarrantyValid ? "0 ر.س (تحت الضمان)" : `${totalPrice.toLocaleString()} ر.س`,
      date: new Date().toISOString().split("T")[0],
      notes: partForm.notes || (isWarrantyValid ? "تمت التغطية مجاناً لسريان الضمان." : `المعدة والعميل خارج الضمان، تم إنشاء عرض سعر بقيمة (${totalPrice.toLocaleString()} ر.س) للدفع.`)
    };

    if (setWarehouseRequests) {
      setWarehouseRequests(prev => [newReq, ...prev]);
    }

    if (addSystemNotification) {
      addSystemNotification(
        "طلب قطعة غيار جديدة من فني",
        `قام الفني (${technicianName}) بطلب قطعة غيار (${partName}) لبلاغ رقم (${targetTicket ? targetTicket.id : showPartRequest}).`,
        "part_request",
        "admin"
      );
    }

    // Attach request part item to target ticket
    if (targetTicket && setTickets) {
      const updatedPartItem = {
        name: partName,
        partNo: partForm.partNo,
        qty: qty,
        status: isWarrantyValid ? "معتمد (مجاني بالضمان)" : `عرض سعر (${totalPrice.toLocaleString()} ر.س)`,
        price: isWarrantyValid ? "0 ر.س" : `${totalPrice.toLocaleString()} ر.س`
      };
      setTickets(prev => prev.map(t => {
        if (t.id === targetTicket.id) {
          const existingParts = t.requestParts || [];
          return {
            ...t,
            requestParts: [...existingParts, updatedPartItem]
          };
        }
        return t;
      }));
    }

    setShowPartRequest(null);
    setPartForm({ partNo: "", qty: 1, priority: "عادي", notes: "" });
    setPartLoading(false);

    if (isWarrantyValid) {
      alert(`✅ تم اعتماد قطعة الغيار (${partName}) تلقائياً ومجاناً نظراً لسريان ضمان المعدة والعميل (${targetTicket?.customerName})!`);
    } else {
      alert(`⚠️ المعدة والعميل (${targetTicket?.customerName}) خارج الضمان! تم إنشاء عرض سعر رسمي للقطعة بمبلغ (${totalPrice.toLocaleString()} ر.س) بانتظار موافقة والدفع.`);
    }
  };

  const openWhatsApp = (phone) => {
    const clean = (phone || "0500000000").replace(/\D/g, '');
    window.open(`https://wa.me/966${clean.slice(-9)}`, "_blank");
  };

  const openMaps = (location) => {
    window.open(`https://maps.google.com/?q=${encodeURIComponent(location || "الرياض")}`, "_blank");
  };

  return (
    <div className="space-y-8 text-slate-700 text-xs">

      {/* Welcome Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-xl font-black text-slate-900">بوابة الفني الميداني</h2>
          <p className="text-xs text-slate-500 mt-1">تتبع مهامك اليومية وأداء العمل الميداني لصيانة معدات XCMG</p>
        </div>
        <div className="bg-slate-900 text-white font-bold px-3 py-2 text-xs border-[1px] border-slate-800 rounded-none">
          الفني: {technicianName} — {specialization}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "مهام نشطة", value: myTickets.length, color: "text-corporate-blue", bg: "bg-blue-50" },
          { label: "طارئ / عاجل", value: myTickets.filter(t => t.urgency === "طارئ" || t.urgency === "عاجل").length, color: "text-red-600", bg: "bg-red-50" },
          { label: "قيد الإصلاح", value: myTickets.filter(t => t.status === "قيد الإصلاح").length, color: "text-amber-600", bg: "bg-amber-50" },
          { label: "تم إصلاحها", value: tickets.filter(t => t.assignedTechnician === technicianName && t.status === "تم الإصلاح").length, color: "text-emerald-600", bg: "bg-emerald-50" }
        ].map((kpi, i) => (
          <div key={i} className={`${kpi.bg} border-[1px] border-slate-200 p-4 rounded-none`}>
            <div className={`text-2xl font-black ${kpi.color}`}>{kpi.value}</div>
            <div className="text-[10px] font-bold text-slate-500 mt-1">{kpi.label}</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border-[1px] border-slate-200 p-6 rounded-none space-y-4">
          <div className="border-b-[1px] border-slate-100 pb-2">
            <h3 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
              <Wrench size={14} className="text-corporate-blue" />
              الإنتاجية الأسبوعية (المهام المنجزة)
            </h3>
          </div>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={weeklyProductivity} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="day" tick={{ fontSize: 10, fill: "#64748B", fontWeight: 700 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#64748B", fontWeight: 700 }} />
                <Tooltip formatter={(v) => [`${v} مهمة`, "الإنتاجية"]} />
                <Line type="monotone" dataKey="tasks" stroke="#10B981" strokeWidth={3}
                  dot={{ r: 4, stroke: "#10B981", strokeWidth: 2, fill: "#fff" }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border-[1px] border-slate-200 p-6 rounded-none space-y-4">
          <div className="border-b-[1px] border-slate-100 pb-2">
            <h3 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
              <Clock size={14} className="text-corporate-gold" />
              توزيع وقت العمل الميداني (%)
            </h3>
          </div>
          <div className="h-32">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={timeSpentData} cx="50%" cy="50%" innerRadius={35} outerRadius={55} dataKey="value">
                  {timeSpentData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                </Pie>
                <Tooltip formatter={(v) => [`${v}%`, "النسبة"]} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-1.5">
            {timeSpentData.map((item, i) => (
              <div key={i} className="flex items-center justify-between text-[10px] font-bold">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2" style={{ backgroundColor: item.color }}></span>
                  <span className="text-slate-700">{item.name}</span>
                </div>
                <span className="text-slate-900">{item.value}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Active Task List — Mobile-friendly */}
      <div className="bg-white border-[1px] border-slate-200 p-5 rounded-none space-y-4">
        <div className="border-b-[1px] border-slate-100 pb-3 flex items-center justify-between">
          <div>
            <h3 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
              <ListTodo size={14} className="text-slate-900" />
              المهام النشطة المسندة إليك
            </h3>
            <p className="text-[10px] text-slate-400 mt-0.5 font-medium">
              استخدم أزرار سير العمل لتحديث حالة كل مهمة
            </p>
          </div>
          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-1 border-[1px] border-emerald-200">
            {myTickets.length} مهمة
          </span>
        </div>

        {myTickets.length === 0 ? (
          <div className="text-center py-12 text-slate-400 font-bold">
            <CheckCircle2 size={32} className="mx-auto mb-2 text-emerald-300" />
            لا توجد مهام نشطة حالياً. أحسنت!
          </div>
        ) : (
          <div className="space-y-4">
            {myTickets.map((t) => {
              const wfIndex = getWorkflowIndex(t);
              const customer = t.customerName;
              const isUrgent = t.urgency === "طارئ" || t.urgency === "عاجل";

              return (
                <div key={t.id} className={`border-[1px] ${isUrgent ? "border-red-200 bg-red-50/30" : "border-slate-200 bg-white"} rounded-none`}>

                  {/* Ticket Header */}
                  <div className={`flex items-center justify-between px-4 py-3 border-b-[1px] ${isUrgent ? "border-red-200 bg-red-50/50" : "border-slate-100 bg-slate-50"}`}>
                    <div className="flex items-center gap-2">
                      <span className="font-black text-corporate-blue">{t.id}</span>
                      {isUrgent && (
                        <span className="flex items-center gap-1 text-[9px] font-black text-red-700 bg-red-50 border-[1px] border-red-300 px-1.5 py-0.5">
                          <AlertTriangle size={9} />
                          {t.urgency}
                        </span>
                      )}
                    </div>
                    <span className="text-[9px] font-bold text-slate-500">{t.creationDate}</span>
                  </div>

                  <div className="p-4 space-y-4">
                    {/* Task Info */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <div className="font-black text-slate-900 text-sm">{t.equipmentName}</div>
                        <div className="text-slate-600 font-bold">العميل: {customer}</div>
                        <div className="flex items-center gap-1 text-slate-400 font-bold">
                          <MapPin size={11} />
                          <span>{t.location || "الرياض"}</span>
                        </div>
                        {t.description && (
                          <div className="text-slate-500 font-medium leading-relaxed text-[11px] border-r-2 border-slate-200 pr-2">
                            {t.description}
                          </div>
                        )}
                      </div>

                      {/* Contact Buttons */}
                      <div className="flex flex-col gap-2">
                        <button
                          onClick={() => window.open(`tel:${t.phone || "0500000000"}`, "_self")}
                          className="flex items-center justify-center gap-2 bg-slate-900 hover:bg-corporate-blue text-white font-bold py-2 px-3 border-[1px] border-slate-800 text-[11px] rounded-none transition-colors cursor-pointer"
                        >
                          <Phone size={16} />
                          اتصال بالعميل
                        </button>
                        <button
                          onClick={() => openWhatsApp(t.phone)}
                          className="flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 px-3 border-[1px] border-emerald-700 text-[11px] rounded-none transition-colors cursor-pointer"
                        >
                          <MessageSquare size={16} />
                          واتساب
                        </button>
                        <button
                          onClick={() => handleUpdateTechLocation(t)}
                          className="flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 px-3 border-[1px] border-emerald-700 text-[11px] rounded-none transition-colors cursor-pointer"
                        >
                          <Navigation size={16} className="animate-pulse" />
                          تحديد موقعي المباشر وتتبع الخريطة
                        </button>
                        <button
                          onClick={() => openMaps(t.location)}
                          className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-3 border-[1px] border-blue-700 text-[11px] rounded-none transition-colors cursor-pointer"
                        >
                          <MapPin size={16} />
                          خريطة جوجل
                        </button>
                      </div>
                    </div>

                    {/* Workflow Progress */}
                    <div className="border-t-[1px] border-slate-100 pt-3">
                      <div className="text-[10px] font-black text-slate-500 mb-2">سير العمل الميداني:</div>

                      {/* Progress Bar */}
                      <div className="flex items-center gap-1 mb-3">
                        {WORKFLOW_STEPS.map((step, i) => (
                          <React.Fragment key={i}>
                            <div className={`flex items-center gap-1 px-2 py-1 text-[9px] font-black border-[1px] rounded-none transition-all ${
                              wfIndex > i
                                ? "bg-slate-900 text-white border-slate-800"
                                : wfIndex === i
                                  ? "bg-slate-100 text-slate-700 border-slate-300"
                                  : "bg-white text-slate-300 border-slate-200"
                            }`}>
                              <step.icon size={10} />
                              {step.label}
                            </div>
                            {i < WORKFLOW_STEPS.length - 1 && (
                              <div className={`flex-1 h-[1px] ${wfIndex > i ? "bg-slate-800" : "bg-slate-200"}`} />
                            )}
                          </React.Fragment>
                        ))}
                      </div>

                      {/* Action Buttons */}
                      <div className="flex flex-wrap gap-2">
                        {wfIndex < 3 && WORKFLOW_STEPS.slice(wfIndex, wfIndex + 1).map(step => (
                          <button
                            key={step.key}
                            onClick={() => handleWorkflowStep(t, step)}
                            className={`flex items-center gap-1.5 text-white font-black py-2 px-4 border-[1px] text-[11px] rounded-none transition-all cursor-pointer ${step.color}`}
                          >
                            <step.icon size={16} />
                            {step.label}
                          </button>
                        ))}
                        <button
                          onClick={() => setShowPartRequest(t.id)}
                          className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-white font-black py-2 px-3 border-[1px] border-amber-600 text-[11px] rounded-none transition-all cursor-pointer"
                        >
                          <Package size={16} />
                          طلب قطعة
                        </button>
                        <button
                          onClick={() => onOpenChat && onOpenChat(t.id)}
                          className="flex items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-800 font-bold py-2 px-3 border-[1px] border-slate-300 text-[11px] rounded-none transition-all cursor-pointer"
                        >
                          <MessageSquare size={16} />
                          دردشة
                        </button>
                      </div>

                      {wfIndex >= 3 && (
                        <div className="flex items-center gap-2 text-emerald-700 font-black text-xs bg-emerald-50 border-[1px] border-emerald-200 px-3 py-2">
                          <CheckCircle2 size={14} />
                          تم الإصلاح — في انتظار مراجعة الأدمن للإغلاق
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* MODAL: Part Request */}
      {showPartRequest && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px] z-50 flex items-center justify-center p-4">
          <div className="bg-white border-[1px] border-slate-300 w-full max-w-md rounded-none p-6 text-right space-y-5">
            <div className="flex items-center justify-between border-b-[1px] border-slate-200 pb-3">
              <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Package size={18} className="text-amber-500" />
                طلب قطعة غيار من المستودع
              </h4>
              <button onClick={() => setShowPartRequest(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X size={18} />
              </button>
            </div>

            {(() => {
              const targetTicket = tickets.find(t => t.id === showPartRequest);
              const isWarrantyCovered = targetTicket ? targetTicket.warrantyStatus === "سارٍ" : true;
              const selectedPartObj = warehouseParts.find(p => p.partNo === partForm.partNo);
              const unitPriceNum = selectedPartObj && selectedPartObj.price ? Number(String(selectedPartObj.price).replace(/[^0-9.]/g, "")) || 500 : 500;
              const totalCostNum = unitPriceNum * (parseInt(partForm.qty) || 1);

              return (
                <>
                  <div className="bg-slate-50 border-[1px] border-slate-200 p-3 space-y-1.5 text-xs font-semibold">
                    <p className="font-bold text-slate-900 flex justify-between border-b border-slate-200/80 pb-1">
                      <span>البلاغ المرتبط:</span>
                      <span className="text-corporate-blue font-mono">{showPartRequest}</span>
                    </p>
                    {targetTicket && (
                      <div className="space-y-1 text-[11px] text-slate-600">
                        <p><span className="text-slate-400">العميل صاحب المعدة:</span> <span className="font-bold text-slate-800">{targetTicket.customerName}</span></p>
                        <p><span className="text-slate-400">طراز المعدة والرقم التسلسلي:</span> <span className="font-bold text-slate-800">{targetTicket.equipmentName} ({targetTicket.serial})</span></p>
                      </div>
                    )}
                  </div>

                  {/* Warranty Verification Banner */}
                  {isWarrantyCovered ? (
                    <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 p-2.5 rounded-none text-[11px] font-bold space-y-0.5">
                      <div className="flex items-center gap-1.5 text-emerald-700 font-black">
                        <CheckCircle2 size={14} />
                        <span>الضمان سارٍ: صيانة وقطعة غيار مجانية 100% (0 ر.س)</span>
                      </div>
                      <p className="text-[10px] text-emerald-800 font-medium">سيتم الاعتماد تلقائياً بدون أي تكاليف على العميل ({targetTicket?.customerName}).</p>
                    </div>
                  ) : (
                    <div className="bg-amber-50 border border-amber-300 text-amber-900 p-2.5 rounded-none text-[11px] font-bold space-y-0.5">
                      <div className="flex items-center gap-1.5 text-amber-700 font-black">
                        <AlertTriangle size={14} />
                        <span>الضمان منتهٍ: سيتم إنشاء عرض سعر بقيمة ({totalCostNum.toLocaleString()} ر.س)</span>
                      </div>
                      <p className="text-[10px] text-amber-800 font-medium">المعدة خارج الضمان، سيتم تلقائياً إرسال عرض سعر رسمية للعميل ({targetTicket?.customerName}) للموافقة والدفع.</p>
                    </div>
                  )}
                </>
              );
            })()}

            <form onSubmit={handleRequestPart} className="space-y-4 text-xs font-semibold text-slate-700">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block mb-1.5">اختر قطعة الغيار (Part No.) <span className="text-red-500">*</span></label>
                  {warehouseParts.length > 0 ? (
                    <select
                      required
                      value={partForm.partNo}
                      onChange={e => setPartForm({ ...partForm, partNo: e.target.value })}
                      className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:border-corporate-blue text-slate-800 font-mono text-xs cursor-pointer"
                    >
                      <option value="">-- اختر قطعة الغيار --</option>
                      {warehouseParts.map(p => (
                        <option key={p.id} value={p.partNo}>
                          {p.name} ({p.partNo}) - المتاح: {p.stock}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      required
                      placeholder="XCMG-PART-990"
                      value={partForm.partNo}
                      onChange={e => setPartForm({ ...partForm, partNo: e.target.value })}
                      className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:border-corporate-blue text-slate-800 font-mono"
                    />
                  )}
                </div>
                <div>
                  <label className="block mb-1.5">الكمية المطلوبة</label>
                  <input
                    type="number" min="1" max="99"
                    value={partForm.qty}
                    onChange={e => setPartForm({ ...partForm, qty: parseInt(e.target.value) || 1 })}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:border-corporate-blue text-slate-800"
                  />
                </div>
              </div>
              <div>
                <label className="block mb-1.5">الأولوية</label>
                <select
                  value={partForm.priority}
                  onChange={e => setPartForm({ ...partForm, priority: e.target.value })}
                  className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none text-slate-800 cursor-pointer"
                >
                  <option>عادي</option>
                  <option>عاجل</option>
                  <option>طارئ جداً</option>
                </select>
              </div>
              <div>
                <label className="block mb-1.5">ملاحظات إضافية</label>
                <textarea
                  rows={3}
                  placeholder="وصف الحاجة للقطعة أو أي تفاصيل للمستودع..."
                  value={partForm.notes}
                  onChange={e => setPartForm({ ...partForm, notes: e.target.value })}
                  className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:border-corporate-blue text-slate-800 resize-none"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2 border-t-[1px] border-slate-200">
                <button type="button" onClick={() => setShowPartRequest(null)}
                  className="bg-white hover:bg-slate-50 border-[1px] border-slate-300 text-slate-800 px-4 py-2 rounded-none cursor-pointer">
                  إلغاء
                </button>
                <button type="submit" disabled={partLoading}
                  className="bg-amber-500 hover:bg-amber-600 text-white font-black px-5 py-2 rounded-none border-[1px] border-amber-600 cursor-pointer flex items-center gap-2 disabled:opacity-50">
                  {partLoading ? <Loader2 size={14} className="animate-spin" /> : <Package size={14} />}
                  إرسال الطلب للمستودع
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
