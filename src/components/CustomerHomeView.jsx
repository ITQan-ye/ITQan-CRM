import React, { useState } from "react";
import { 
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, 
  CartesianGrid, Tooltip, PieChart, Pie, Cell 
} from "recharts";
import { 
  Wrench, Shield, CheckCircle, AlertTriangle, Clock, 
  MessageSquare, Plus, X, Upload, HelpCircle, User, FileText 
} from "lucide-react";
import { sortTicketsByPriority } from "../utils";
import { sendRealEmail } from "../utils/emailService11";
import { useNotifications } from "./NotificationProvider";
import { supabase } from "../supabaseClient";

export default function CustomerHomeView({ tickets, setTickets, equipment = [], onSelectTicket, onOpenChat, customerName = "" }) {
  const notifContext = useNotifications();
  const [showNewRequestForm, setShowNewRequestForm] = useState(false);
  const [successModal, setSuccessModal] = useState(null);
  const [wizardStep, setWizardStep] = useState(1); // 1=Equipment, 2=Type+Urgency, 3=Desc+Files, 4=Review
  
  // New Request Form State
  const [selectedEqSerial, setSelectedEqSerial] = useState(equipment[0]?.serial || "");
  const [requestType, setRequestType] = useState("بلاغ عطل");
  const [urgency, setUrgency] = useState("عادي");
  const [description, setDescription] = useState("");
  const [mockFiles, setMockFiles] = useState([]);

  // Warranty check for selected equipment
  const selectedEq = equipment.find(eq => eq.serial === selectedEqSerial);
  const warrantyValid = selectedEq?.warrantyStatus === "سارٍ";

  // Fleet Status Data for the circular chart
  const activeEqCount = equipment.filter(e => e.warrantyStatus === "سارٍ").length;
  const inMaintenanceCount = tickets.filter(t => t.status !== "مغلق").length;
  const expiredEqCount = equipment.filter(e => e.warrantyStatus === "منتهٍ").length;

  const fleetData = [
    { name: "معدات تعمل بنشاط", value: activeEqCount, color: "#10B981" },
    { name: "معدات قيد الصيانة", value: inMaintenanceCount, color: "#F59E0B" },
    { name: "معدات منتهية الضمان", value: expiredEqCount, color: "#EF4444" }
  ];

  // 12 Months maintenance request history data computed dynamically
  const customerTickets = tickets.filter(t => t.customerName === customerName);

  const getYearlyTrendData = () => {
    const months = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
    const counts = Array(12).fill(0);
    
    customerTickets.forEach(t => {
      if (t.creationDate) {
        const date = new Date(t.creationDate);
        if (!isNaN(date.getTime())) {
          const monthIndex = date.getMonth();
          if (monthIndex >= 0 && monthIndex < 12) {
            counts[monthIndex]++;
          }
        }
      }
    });

    return months.map((month, idx) => ({
      month,
      requests: counts[idx]
    }));
  };

  const yearlyTrendData = getYearlyTrendData();

  // File Upload Helper
  const handleFileChange = (e) => {
    if (e.target.files) {
      const names = Array.from(e.target.files).map(file => file.name);
      setMockFiles(prev => [...prev, ...names]);
    }
  };

  // Submit Request Handler
  const handleSendRequest = (e) => {
    e.preventDefault();
    
    if (equipment.length === 0) {
      alert("لا تملك أي معدة معتمدة في حسابك حالياً. يرجى إضافة معدتك من تبويب أسطول المعدات أولاً.");
      return;
    }
    
    const targetEq = equipment.find(eq => eq.serial === selectedEqSerial) || equipment[0];
    
    // Generate unique Ticket ID to prevent DB primary key collision
    const generatedTicketId = `T-${Date.now().toString().slice(-6)}${Math.floor(10 + Math.random() * 90)}`;
    
    const newTicketObj = {
      id: generatedTicketId,
      customerName: customerName || "العميل",
      equipmentName: targetEq.name,
      serial: targetEq.serial,
      problemType: requestType,
      urgency: urgency,
      description: description,
      creationDate: new Date().toISOString().split('T')[0],
      warrantyStatus: targetEq.warrantyStatus,
      serviceType: warrantyValid ? "إصلاح مجاني" : "خدمة مدفوعة",
      status: "جديد",
      assignedTechnician: "غير مسند",
      location: "الرياض - طريق الملك فهد",
      requestParts: [],
      attachments: mockFiles
    };

    // Direct Async Insert to Supabase tickets table
    if (supabase) {
      try {
        const dbPayload = {
          id: generatedTicketId,
          customer_name: customerName || "العميل",
          equipment_name: targetEq.name || "معدة صيانة",
          serial: targetEq.serial || "S/N-UNKNOWN",
          problem_type: requestType || "بلاغ عطل",
          urgency: urgency || "عادي",
          description: description,
          creation_date: new Date().toISOString().split('T')[0],
          warranty_status: targetEq.warrantyStatus || "سارٍ",
          service_type: warrantyValid ? "إصلاح مجاني" : "خدمة مدفوعة",
          status: "جديد",
          assigned_technician: "غير مسند",
          location: "الرياض - طريق الملك فهد"
        };
        supabase.from('tickets').insert([dbPayload]).then(({ error }) => {
          if (error) console.warn("Direct Supabase insert ticket notice:", error);
          else console.log("✅ Ticket saved directly to Supabase tickets table:", generatedTicketId);
        });
      } catch (sbErr) {
        console.warn("Direct Supabase insert exception:", sbErr);
      }
    }

    setTickets(prev => [newTicketObj, ...prev]);
    setShowNewRequestForm(false);
    setSuccessModal(generatedTicketId);

    // In-app Notification to Admin
    if (notifContext && notifContext.addSystemNotification) {
      notifContext.addSystemNotification(
        "رفع بلاغ صيانة جديد من العميل",
        `قام العميل (${customerName || "العميل"}) برفع بلاغ صيانة جديد برقم (${generatedTicketId}) للمعدة (${targetEq.name}).`,
        "new_ticket",
        "admin"
      );
    }

    // 📧 Dispatch Real Email to Admin
    try {
      sendRealEmail({
        toEmail: "admin@jumla.sa",
        toName: "الإدارة العامة",
        subject: `📧 إشعار رفع بلاغ صيانة جديد من العميل (${customerName})`,
        body: `قام العميل (${customerName}) برفع بلاغ جديد برقم (${generatedTicketId}) للمعدة (${targetEq.name}).\nوصف العطل: ${description}.`,
        type: "new_ticket"
      });
    } catch (err) {
      console.warn("Error sending real email on ticket creation:", err);
    }

    // Reset Form
    setDescription("");
    setMockFiles([]);
    setUrgency("عادي");
    setRequestType("بلاغ عطل");
    setWizardStep(1);
  };

  return (
    <div className="space-y-8 text-slate-700 text-xs">
      
      {/* Top Welcome Title */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-black text-slate-900 font-tajawal">بوابة العميل الرقمية لشركة XCMG</h2>
            {customerName && (
              <span className="bg-blue-50 text-corporate-blue border border-blue-200 px-2.5 py-1 text-xs font-bold rounded">
                المؤسسة: {customerName}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1">تتبع أسطول المعدات والضمانات، وتقديم بلاغات الأعطال وطلبات الدعم الفني</p>
        </div>
        <div className="flex items-center gap-3">
          {/* Big Action Button */}
          <button
            onClick={() => {
              if (equipment.length > 0) {
                setSelectedEqSerial(equipment[0].serial);
              }
              setShowNewRequestForm(true);
            }}
            className="bg-corporate-gold hover:bg-amber-500 text-slate-950 font-black py-2 px-5 border-[1px] border-corporate-gold transition-colors flex items-center gap-2 cursor-pointer shadow-sm text-xs rounded-none"
          >
            <Plus size={16} />
            <span>رفع طلب جديد (بلاغ عطل / صيانة)</span>
          </button>
        </div>
      </div>

      {/* Grid: Fleet Overview & Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Fleet Equipment List Card */}
        <div className="bg-white border-[1px] border-slate-200 p-6 rounded-none flex flex-col justify-between space-y-4">
          <div className="border-b-[1px] border-slate-100 pb-2">
            <h3 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
              <Shield size={14} className="text-corporate-blue" />
              سجل المعدات والأصول المسجلة لحسابكم
            </h3>
            <p className="text-[10px] text-slate-400 mt-0.5 font-medium">قائمة تفصيلية بالحالة وتغطية الضمان لجميع أصولكم</p>
          </div>

          <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
            {equipment.length === 0 ? (
              <div className="text-center py-6 text-slate-400 font-bold text-[11px]">لا توجد معدات مسجلة لحسابكم حالياً.</div>
            ) : equipment.map((item) => {
              const months = parseInt(item.warrantyMonths) || 24;
              const pDate = item.purchaseDate ? new Date(item.purchaseDate) : new Date();
              const expireDate = new Date(pDate.getTime());
              expireDate.setMonth(expireDate.getMonth() + months);
              const endDateString = !isNaN(expireDate.getTime()) ? expireDate.toISOString().split("T")[0] : "غير محدد";

              const now = new Date();
              const diffMs = expireDate.getTime() - now.getTime();
              const isUnder = diffMs > 0 && item.warrantyStatus !== "منتهٍ";

              const diffDays = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
              const diffMonths = Math.floor(diffDays / 30);
              const remainingDays = diffDays % 30;

              let remainingText = "";
              if (!isUnder) {
                remainingText = `منتهٍ الضمان (انتهى بتاريخ ${endDateString})`;
              } else if (diffMonths > 0 && remainingDays > 0) {
                remainingText = `متبقي ${diffMonths} شهر و ${remainingDays} يوم`;
              } else if (diffMonths > 0) {
                remainingText = `متبقي ${diffMonths} شهر`;
              } else {
                remainingText = `متبقي ${diffDays} يوم`;
              }

              return (
              <div key={item.id} className="border-[1px] border-slate-200 p-3 bg-slate-50 space-y-2">
                <div className="flex justify-between items-start">
                  <span className="font-bold text-slate-900 text-[11px]">{item.name}</span>
                  <span className={`px-2 py-0.5 border-[1px] font-bold text-[9px] ${
                    isUnder 
                      ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                      : "bg-red-50 text-red-700 border-red-200"
                  }`}>
                    {isUnder ? "✔ تحت الضمان المجاني" : "⚠ خدمة مدفوعة (منتهٍ)"}
                  </span>
                </div>
                <div className="space-y-1 text-[10px] font-semibold text-slate-600 leading-normal">
                  <p>الرقم التسلسلي (S/N): <span className="text-slate-800 font-bold">{item.serial}</span></p>
                  <p className="text-slate-700">تاريخ انتهاء الضمان: <span className="font-extrabold text-slate-900">{endDateString}</span></p>
                  <p className={`font-bold ${!isUnder ? "text-red-600" : "text-emerald-700"}`}>
                    الوقت المتبقي للضمان: <span>{remainingText}</span>
                  </p>
                </div>
              </div>
              );
            })}
          </div>
        </div>

        {/* Fleet Status Donut Chart */}
        <div className="bg-white border-[1px] border-slate-200 p-6 rounded-none flex flex-col justify-between space-y-4">
          <div className="border-b-[1px] border-slate-100 pb-2">
            <h3 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
              <CheckCircle size={14} className="text-emerald-600" />
              جاهزية وكفاءة الأسطول (Fleet Status)
            </h3>
            <p className="text-[10px] text-slate-400 mt-0.5 font-medium">مراقبة الجاهزية والضمان والطلبات النشطة لأسطولكم</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={fleetData}
                    cx="50%"
                    cy="50%"
                    innerRadius={40}
                    outerRadius={60}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {fleetData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => [`${value} معدة`, "العدد"]} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            
            <div className="space-y-2">
              {fleetData.map((item, index) => (
                <div key={index} className="flex justify-between items-center p-2 bg-slate-50 border-[1px] border-slate-200">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2" style={{ backgroundColor: item.color }}></span>
                    <span className="font-bold text-slate-800 text-[10px]">{item.name}</span>
                  </div>
                  <span className="font-black text-slate-900">{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Maintenance requests trend */}
        <div className="bg-white border-[1px] border-slate-200 p-6 rounded-none space-y-4">
          <div className="border-b-[1px] border-slate-100 pb-2">
            <h3 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
              <Wrench size={14} className="text-corporate-blue" />
              سجل صيانة المعدات
            </h3>
            <p className="text-[10px] text-slate-400 mt-0.5 font-medium">معدل رفع طلبات الصيانة المنجزة والنشطة شهرياً</p>
          </div>

          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={yearlyTrendData} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="month" tick={{ fontSize: 9, fill: "#64748B", fontWeight: 700 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 9, fill: "#64748B", fontWeight: 700 }} />
                <Tooltip formatter={(value) => [`${value} طلب صيانة`, "عدد الطلبات"]} />
                <Line 
                  type="monotone" 
                  dataKey="requests" 
                  stroke="#2563EB" 
                  strokeWidth={2} 
                  dot={{ r: 3, stroke: "#2563EB", strokeWidth: 1.5, fill: "#fff" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

      {/* Grid: Customer Active Tickets */}
      <div className="bg-white border-[1px] border-slate-200 p-6 rounded-none space-y-4">
        <div className="border-b-[1px] border-slate-100 pb-2 flex items-center justify-between">
          <div>
            <h3 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
              <Clock size={14} className="text-corporate-gold" />
              حالة بلاغات وطلبات الخدمة الخاصة بكم
            </h3>
            <p className="text-[10px] text-slate-400 mt-0.5 font-medium">متابعة لحظية لحالة المهام الميدانية ودردشة الدعم الفني الفورية</p>
          </div>
          <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 border-[1px] border-slate-200">
            إجمالي الطلبات: {customerTickets.length}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b-[1px] border-slate-200">
                <th className="py-2.5 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">رقم البلاغ / التذكرة</th>
                <th className="py-2.5 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">المعدة المعنية / السيريال</th>
                <th className="py-2.5 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">نوع الطلب</th>
                <th className="py-2.5 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">الأولوية</th>
                <th className="py-2.5 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">الحالة التشغيلية</th>
                <th className="py-2.5 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">تاريخ الطلب</th>
                <th className="py-2.5 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">الفني المسؤول</th>
                <th className="py-2.5 px-3 font-bold text-slate-600">الإجراء المتاح</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-semibold">
              {customerTickets.length === 0 ? (
                <tr>
                  <td colSpan="8" className="text-center py-10 text-slate-400 font-bold">لا توجد بلاغات مسجلة حالياً.</td>
                </tr>
              ) : (
                sortTicketsByPriority(customerTickets).map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-3.5 px-3 font-bold text-corporate-blue border-l-[1px] border-slate-100">{t.id}</td>
                    <td className="py-3.5 px-3 border-l-[1px] border-slate-100">
                      <div className="font-bold text-slate-800">{t.equipmentName}</div>
                      <div className="text-[9px] text-slate-400  mt-0.5">{t.serial}</div>
                    </td>
                    <td className="py-3.5 px-3 text-slate-700 border-l-[1px] border-slate-100">{t.problemType}</td>
                    <td className="py-3.5 px-3 border-l-[1px] border-slate-100">
                      <span className={`px-2 py-0.5 border-[1px] text-[9px] rounded-none font-bold ${
                        t.urgency === "طارئ" ? "text-red-700 bg-red-50 border-red-200" :
                        t.urgency === "عاجل" ? "text-orange-700 bg-orange-50 border-orange-200" :
                        "text-slate-600 bg-slate-50 border-slate-200"
                      }`}>
                        {t.urgency}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 border-l-[1px] border-slate-100">
                      <span className={`px-2.5 py-0.5 text-[9px] font-bold border-[1px] rounded-none ${
                        t.status === "تم الإصلاح" || t.status === "مغلق" 
                          ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                          : t.status === "جديد"
                          ? "bg-blue-50 text-blue-700 border-blue-300"
                          : "bg-amber-50 text-amber-700 border-amber-200"
                      }`}>
                        {t.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-3  text-slate-500 border-l-[1px] border-slate-100">{t.creationDate}</td>
                    <td className="py-3.5 px-3 font-bold text-slate-800 border-l-[1px] border-slate-100">
                      {t.assignedTechnician}
                    </td>
                    <td className="py-3.5 px-3">
                      <button
                        onClick={() => onOpenChat(t.id)}
                        className="bg-slate-900 hover:bg-corporate-blue text-white font-bold py-1 px-2.5 border-[1px] border-slate-800 hover:border-corporate-blue rounded-none flex items-center gap-1 transition-colors text-[10px] cursor-pointer"
                      >
                        <MessageSquare size={12} />
                        <span>غرفة المحادثة</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* POPUP MODAL: 4-Step Ticket Wizard */}
      {showNewRequestForm && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px] z-50 flex items-center justify-center p-4">
          <div className="bg-white border-[1px] border-slate-300 w-full max-w-lg rounded-none shadow-none p-6 text-right space-y-5">
            {/* Header + Close */}
            <div className="flex items-center justify-between border-b-[1px] border-slate-200 pb-3">
              <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Wrench size={18} className="text-corporate-gold" />
                تقديم طلب خدمة جديد
              </h4>
              <button onClick={() => { setShowNewRequestForm(false); setWizardStep(1); }} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X size={18} />
              </button>
            </div>

            {/* Step Progress */}
            <div className="flex items-center gap-1 text-[9px] font-bold">
              {["المعدة", "نوع الطلب", "الوصف", "المراجعة"].map((label, i) => (
                <React.Fragment key={i}>
                  <div className={`flex items-center gap-1 px-2 py-1 border-[1px] ${
                    wizardStep > i + 1 ? "bg-slate-900 text-white border-slate-800" :
                    wizardStep === i + 1 ? "bg-corporate-blue text-white border-corporate-blue" :
                    "bg-white text-slate-300 border-slate-200"
                  }`}>
                    <span>{i + 1}</span>
                    <span>{label}</span>
                  </div>
                  {i < 3 && <div className={`flex-1 h-[1px] ${wizardStep > i + 1 ? "bg-slate-800" : "bg-slate-200"}`} />}
                </React.Fragment>
              ))}
            </div>

            {/* STEP 1: Select Equipment */}
            {wizardStep === 1 && (
              <div className="space-y-4 text-xs font-semibold text-slate-700">
                <div>
                  <label className="block mb-2 font-black">حدد المعدة المتأثرة:</label>
                  <div className="space-y-2">
                    {equipment.length === 0 && (
                      <div className="text-center py-4 text-slate-400">لا توجد معدات مسجلة</div>
                    )}
                    {equipment.map(eq => (
                      <label key={eq.serial} className={`block border-[1px] p-3 cursor-pointer transition-all ${
                        selectedEqSerial === eq.serial ? "border-corporate-blue bg-blue-50" : "border-slate-200 hover:border-slate-400"
                      }`}>
                        <input type="radio" name="eq" value={eq.serial}
                          checked={selectedEqSerial === eq.serial}
                          onChange={() => setSelectedEqSerial(eq.serial)}
                          className="hidden" />
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="font-black text-slate-900">{eq.name}</div>
                            <div className=" text-[10px] text-slate-500">{eq.serial}</div>
                          </div>
                          <span className={`px-2 py-1 text-[9px] font-black border-[1px] ${
                            eq.warrantyStatus === "سارٍ"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                              : "bg-red-50 text-red-700 border-red-200"
                          }`}>
                            {eq.warrantyStatus === "سارٍ" ? "✔ إصلاح مجاني" : "⚠ خدمة مدفوعة"}
                          </span>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
                {selectedEq && (
                  <div className={`p-3 border-[1px] text-[11px] font-bold ${
                    warrantyValid ? "bg-emerald-50 border-emerald-300 text-emerald-800" : "bg-amber-50 border-amber-300 text-amber-800"
                  }`}>
                    {warrantyValid
                      ? "✅ هذه المعدة تحت الضمان — سيتم إصلاح العطل مجاناً"
                      : "⚠️ انتهى ضمان هذه المعدة — سيتم إصدار عرض سعر لهذه الخدمة"}
                  </div>
                )}
                <div className="flex justify-end pt-2">
                  <button onClick={() => setWizardStep(2)} disabled={!selectedEqSerial}
                    className="bg-slate-900 hover:bg-corporate-blue text-white font-black px-6 py-2 border-[1px] border-slate-800 rounded-none cursor-pointer disabled:opacity-40">
                    التالي ←
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: Type + Urgency */}
            {wizardStep === 2 && (
              <div className="space-y-4 text-xs font-semibold text-slate-700">
                <div>
                  <label className="block mb-2 font-black">نوع الطلب:</label>
                  <div className="grid grid-cols-2 gap-2">
                    {["بلاغ عطل", "صيانة دورية", "زيارة فني", "طلب قطعة غيار", "استبدال ضمن الضمان", "تدريب تشغيلي"].map(type => (
                      <label key={type} className={`border-[1px] p-2.5 cursor-pointer text-center transition-all ${
                        requestType === type ? "border-corporate-blue bg-blue-50 text-corporate-blue font-black" : "border-slate-200 hover:border-slate-400 text-slate-700"
                      }`}>
                        <input type="radio" name="type" value={type} checked={requestType === type} onChange={() => setRequestType(type)} className="hidden" />
                        {type}
                      </label>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block mb-2 font-black">درجة الأولوية:</label>
                  <div className="flex gap-3">
                    {[
                      { val: "عادي", active: "bg-slate-900 text-white border-slate-900", rest: "bg-white border-slate-300 text-slate-700" },
                      { val: "عاجل", active: "bg-orange-500 text-white border-orange-500", rest: "bg-white border-orange-300 text-orange-700" },
                      { val: "طارئ", active: "bg-red-600 text-white border-red-600", rest: "bg-white border-red-300 text-red-700" }
                    ].map(({ val, active, rest }) => (
                      <label key={val} className={`flex-1 border-[1px] p-2.5 cursor-pointer text-center font-black text-sm transition-all ${urgency === val ? active : rest}`}>
                        <input type="radio" name="urgency" value={val} checked={urgency === val} onChange={() => setUrgency(val)} className="hidden" />
                        {val}
                      </label>
                    ))}
                  </div>
                </div>
                <div className="flex justify-between">
                  <button onClick={() => setWizardStep(1)} className="bg-white border-[1px] border-slate-300 text-slate-700 font-bold px-4 py-2 rounded-none cursor-pointer">→ السابق</button>
                  <button onClick={() => setWizardStep(3)} className="bg-slate-900 hover:bg-corporate-blue text-white font-black px-6 py-2 border-[1px] border-slate-800 rounded-none cursor-pointer">التالي ←</button>
                </div>
              </div>
            )}

            {/* STEP 3: Description + Files */}
            {wizardStep === 3 && (
              <div className="space-y-4 text-xs font-semibold text-slate-700">
                <div>
                  <label className="block mb-1.5 font-black">وصف المشكلة تفصيلياً: <span className="text-red-500">*</span></label>
                  <textarea rows={4} value={description} onChange={e => setDescription(e.target.value)}
                    placeholder="صف العطل بتفصيل: متى بدأ؟ ما الأعراض؟ هل توقفت المعدة؟"
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-2 px-3 focus:outline-none focus:border-corporate-blue text-slate-800 font-normal resize-none" />
                </div>
                <div>
                  <label className="block mb-1.5 font-black">صور ومقاطع العطل (اختياري):</label>
                  <div className="border-[1px] border-dashed border-slate-300 bg-slate-50 p-4 text-center hover:bg-slate-100 transition-colors relative cursor-pointer">
                    <input type="file" multiple accept="image/*,video/*,.pdf" onChange={handleFileChange}
                      className="absolute inset-0 opacity-0 cursor-pointer w-full h-full" />
                    <div className="flex flex-col items-center gap-1.5 text-slate-400 pointer-events-none">
                      <Upload size={20} />
                      <span className="text-[10px] font-bold">اضغط لرفع الصور أو الفيديو</span>
                    </div>
                  </div>
                  {mockFiles.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {mockFiles.map((fname, i) => (
                        <span key={i} className="bg-slate-100 border-[1px] border-slate-200 px-2 py-0.5 text-[9px] text-slate-800 flex items-center gap-1">
                          {fname}
                          <button type="button" onClick={() => setMockFiles(prev => prev.filter((_, idx) => idx !== i))} className="text-slate-400 hover:text-red-600"><X size={10} /></button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex justify-between">
                  <button onClick={() => setWizardStep(2)} className="bg-white border-[1px] border-slate-300 text-slate-700 font-bold px-4 py-2 rounded-none cursor-pointer">→ السابق</button>
                  <button onClick={() => { if (!description.trim()) { alert("يرجى كتابة وصف المشكلة"); return; } setWizardStep(4); }}
                    className="bg-slate-900 hover:bg-corporate-blue text-white font-black px-6 py-2 border-[1px] border-slate-800 rounded-none cursor-pointer">التالي ←</button>
                </div>
              </div>
            )}

            {/* STEP 4: Review + Submit */}
            {wizardStep === 4 && (
              <div className="space-y-4 text-xs font-semibold">
                <h5 className="font-black text-slate-900">مراجعة تفاصيل الطلب قبل الإرسال:</h5>
                <div className="bg-slate-50 border-[1px] border-slate-200 p-4 space-y-2.5 text-slate-700">
                  {[
                    { label: "المعدة", val: selectedEq?.name || "-" },
                    { label: "نوع الطلب", val: requestType },
                    { label: "الأولوية", val: urgency },
                    { label: "نوع الخدمة", val: warrantyValid ? "إصلاح مجاني" : "خدمة مدفوعة" }
                  ].map(({ label, val }) => (
                    <div key={label} className="flex justify-between border-b-[1px] border-slate-100 pb-2">
                      <span className="text-slate-500">{label}:</span>
                      <span className="font-bold text-slate-900">{val}</span>
                    </div>
                  ))}
                  <div>
                    <span className="text-slate-500">الوصف:</span>
                    <p className="mt-1 text-slate-800 font-medium leading-relaxed">{description}</p>
                  </div>
                </div>
                <div className="flex justify-between">
                  <button onClick={() => setWizardStep(3)} className="bg-white border-[1px] border-slate-300 text-slate-700 font-bold px-4 py-2 rounded-none cursor-pointer">→ تعديل</button>
                  <button onClick={handleSendRequest}
                    className="bg-corporate-gold hover:bg-amber-500 text-slate-900 font-black px-6 py-2 border-[1px] border-corporate-gold rounded-none cursor-pointer flex items-center gap-2">
                    <Plus size={14} />
                    إرسال الطلب الآن
                  </button>
                </div>
              </div>
            )}

          </div>
        </div>
      )}

      {/* SUCCESS MODAL: Ticket Created Alert */}
      {successModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px] z-50 flex items-center justify-center p-4">
          <div className="bg-white border-[1px] border-slate-300 w-full max-w-sm rounded-none shadow-none p-6 text-center space-y-4 animate-scaleUp">
            <div className="w-12 h-12 bg-emerald-50 text-emerald-600 border-[1px] border-emerald-300 flex items-center justify-center mx-auto rounded-none">
              <CheckCircle size={24} />
            </div>
            <div>
              <h4 className="text-sm font-black text-slate-900">تم تقديم طلب الخدمة بنجاح</h4>
              <p className="text-[10px] text-slate-400 mt-1">تم تسجيل طلبكم في النظام تحت رمز التذكرة التالي:</p>
              <p className="text-sm font-black text-corporate-blue  mt-2">{successModal}</p>
            </div>
            <p className="text-[10px] text-slate-500 leading-normal">
              تم إشعار إدارة الصيانة والتشغيل لدراسة الطلب وترشيح الفني الأنسب ومتابعة قطع الغيار المطلوبة.
            </p>
            <div className="pt-2">
              <button
                onClick={() => setSuccessModal(null)}
                className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-2 text-xs rounded-none cursor-pointer transition-colors"
              >
                متابعة الطلبات
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
