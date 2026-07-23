import React, { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { 
  Wrench, Shield, ShieldAlert, Printer, ArrowRight, User, Calendar, 
  FileText, CheckCircle2, AlertCircle, Building2, Search, Sliders, Layout, History
} from "lucide-react";

export default function EquipmentReportView({ equipment = [], tickets = [], customers = [], technicians = [], role = "admin" }) {
  const { equipmentId } = useParams();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("tickets");
  const [ticketSearch, setTicketSearch] = useState("");

  const decodedId = equipmentId ? decodeURIComponent(equipmentId) : "";
  const item = equipment.find(e => e.id === decodedId || e.serial === decodedId) || equipment[0];

  if (!item) {
    return (
      <div className="p-8 text-center text-slate-500 font-bold text-xs" dir="rtl">
        لم يتم العثور على المعدة المطلوبة.
        <button onClick={() => navigate(-1)} className="block mx-auto mt-4 text-corporate-blue underline">العودة للخلف</button>
      </div>
    );
  }

  // Related tickets & customers
  const relatedTickets = tickets.filter(t => t.serial === item.serial || t.equipmentName === item.name);
  const filteredTickets = relatedTickets.filter(t => 
    t.id.toLowerCase().includes(ticketSearch.toLowerCase()) ||
    t.problemType.includes(ticketSearch) ||
    t.assignedTechnician.includes(ticketSearch)
  );

  const customerList = item.customerName 
    ? item.customerName.split(",").map(c => c.trim()).filter(Boolean)
    : [];

  return (
    <div className="space-y-4 select-text text-xs p-1 sm:p-3" dir="rtl">
      
      {/* Header controls (Dashboard Style) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 pb-3 print:hidden">
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate(-1)}
            className="bg-white hover:bg-slate-50 text-slate-700 p-2 border border-slate-350 rounded-none transition-colors cursor-pointer"
            title="العودة"
          >
            <ArrowRight size={14} />
          </button>
          <div>
            <h1 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
              <Layout size={16} className="text-corporate-blue" />
              <span>مركز تفاصيل المعدة: {item.name}</span>
            </h1>
            <p className="text-[10px] text-slate-500 mt-0.5">لوحة التحكم التفصيلية لمتابعة حالة الأصل، الضمان، وسجلات الصيانة</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <span className={`px-2 py-0.5 border text-[10px] font-bold ${
            item.isApproved !== false ? "bg-emerald-50 text-emerald-700 border-emerald-300" : "bg-amber-50 text-amber-700 border-amber-300"
          }`}>
            {item.isApproved !== false ? "معتمدة ونشطة" : "في انتظار الاعتماد"}
          </span>
          <button
            onClick={() => window.print()}
            className="bg-slate-900 hover:bg-corporate-blue text-white text-[11px] font-bold py-1.5 px-3 border border-slate-800 rounded-none flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs"
          >
            <Printer size={12} />
            <span>طباعة الصفحة / تصدير PDF</span>
          </button>
        </div>
      </div>

      {/* Main Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        
        {/* Left Side: Core Asset Specs (Takes 1 Col) */}
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 p-4 space-y-4 shadow-2xs">
            <div className="border-b border-slate-100 pb-2">
              <h3 className="text-[11px] font-black text-slate-900 flex items-center gap-1.5">
                <Wrench size={14} className="text-corporate-blue" />
                البطاقة التعريفية الفنية
              </h3>
            </div>

            <div className="space-y-2.5 text-[11px]">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">طراز المعدة:</span>
                <span className="text-slate-900 font-bold">{item.name}</span>
              </div>
              <div className="flex items-center gap-2 border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">الرقم التسلسلي S/N:</span>
                <span className="text-slate-900  font-bold">{item.serial}</span>
              </div>
              <div className="flex items-center gap-2 border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">حالة تشغيل الأصل:</span>
                <span className="text-slate-900 font-bold">{item.status || "نشط"}</span>
              </div>
              <div className="flex items-center gap-2 border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">تاريخ الشراء:</span>
                <span className="text-slate-900 ">{item.purchaseDate || "غير محدد"}</span>
              </div>
              <div className="flex items-center gap-2 border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">الفني المسؤول:</span>
                <span className="text-slate-900 font-bold">
                  {item.technicianAssigned && item.technicianAssigned !== "غير مسند" 
                    ? item.technicianAssigned 
                    : role === "customer" ? "تحت التغطية والدعم الفني" : "غير مسند"}
                </span>
              </div>
              <div className="space-y-1 pb-1">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-1.5">
                  <span className="text-slate-500">الضمان:</span>
                  <span className="text-slate-900 font-bold">{item.warrantyStatus || "سارٍ"} ({item.warrantyMonths || 24} شهراً)</span>
                </div>
                {item.warrantyRemaining && (
                  <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden border border-slate-200 mt-1">
                    <div 
                      className="h-full bg-emerald-500 transition-all" 
                      style={{ width: `${Math.min(100, Math.max(0, (parseInt(item.warrantyRemaining) || 0) / (parseInt(item.warrantyMonths) || 24) * 100))}%` }}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Multi-Customer Ownership Box (Visible ONLY to Admin) */}
          {role !== "customer" && (
            <div className="bg-white border border-slate-200 p-4 space-y-3 shadow-2xs">
              <div className="border-b border-slate-100 pb-2">
                <h3 className="text-[11px] font-black text-slate-900 flex items-center gap-1.5">
                  <Building2 size={14} className="text-corporate-blue" />
                  الشركات والملاك المرتبطين
                </h3>
              </div>
              
              <div className="space-y-2">
                {customerList.length === 0 ? (
                  <span className="text-slate-400 block text-[10px]">لا يوجد ملاك مسجلين</span>
                ) : (
                  customerList.map((custName, idx) => (
                    <div key={idx} className="bg-slate-50 border border-slate-200 p-2 flex items-center gap-2">
                      <span className="w-1.5 h-1.5 bg-corporate-blue rounded-full"></span>
                      <span className="font-bold text-slate-800 text-[10px]">{custName}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Statistics summary */}
          <div className="bg-white border border-slate-200 p-4 space-y-3 shadow-2xs">
            <div className="border-b border-slate-100 pb-2">
              <h3 className="text-[11px] font-black text-slate-900 flex items-center gap-1.5">
                <Sliders size={14} className="text-corporate-blue" />
                إحصائيات الأصل التشغيلية
              </h3>
            </div>
            <div className="grid grid-cols-2 gap-2 text-center text-[10px] font-bold">
              <div className="bg-red-50 border border-red-100 p-2.5">
                <span className="text-red-700 block">بلاغات الأعطال</span>
                <span className="text-sm font-black text-red-900 block mt-0.5">{item.failuresCount || 0}</span>
              </div>
              <div className="bg-emerald-50 border border-emerald-100 p-2.5">
                <span className="text-emerald-700 block">الصيانات الوقائية</span>
                <span className="text-sm font-black text-emerald-900 block mt-0.5">{item.maintenanceCount || 0}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Tabbed details & Interactive table lists (Takes 2 Cols) */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white border border-slate-200 shadow-2xs">
            
            {/* Tabs Selector */}
            <div className="flex border-b border-slate-200 bg-slate-50 print:hidden">
              <button
                onClick={() => setActiveTab("tickets")}
                className={`flex items-center gap-1.5 py-2.5 px-4 font-bold border-b-2 cursor-pointer transition-all ${
                  activeTab === "tickets" 
                    ? "border-corporate-blue text-corporate-blue bg-white" 
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <FileText size={16} />
                <span>سجل البلاغات والطلبات ({relatedTickets.length})</span>
              </button>
              <button
                onClick={() => setActiveTab("visits")}
                className={`flex items-center gap-1.5 py-2.5 px-4 font-bold border-b-2 cursor-pointer transition-all ${
                  activeTab === "visits" 
                    ? "border-corporate-blue text-corporate-blue bg-white" 
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <History size={16} />
                <span>جدول الزيارات الفنية ({item.maintenanceCount || 0})</span>
              </button>
            </div>

            {/* Content Body */}
            <div className="p-4">
              {activeTab === "tickets" ? (
                <div className="space-y-3">
                  {/* Search bar inside tab */}
                  <div className="relative w-full max-w-xs print:hidden">
                    <span className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-slate-400">
                      <Search size={12} />
                    </span>
                    <input
                      type="text"
                      placeholder="بحث برقم التذكرة أو الفني الطالب..."
                      value={ticketSearch}
                      onChange={(e) => setTicketSearch(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-none py-1 pr-8 pl-3 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600 text-[11px]"
                    />
                  </div>

                  {filteredTickets.length === 0 ? (
                    <div className="text-center py-8 text-slate-400 font-bold text-[11px]">
                      لا توجد بلاغات مطابقة لمعايير البحث.
                    </div>
                  ) : (
                    <div className="overflow-x-auto border border-slate-200">
                      <table className="w-full text-right text-[11px] border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600">
                            <th className="p-2 border-l">رقم البلاغ</th>
                            <th className="p-2 border-l">نوع الطلب</th>
                            <th className="p-2 border-l">التاريخ</th>
                            <th className="p-2 border-l">العميل الطالب</th>
                            <th className="p-2 border-l">الفني المسؤول</th>
                            <th className="p-2">الحالة</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 font-medium text-slate-800">
                          {filteredTickets.map((t, idx) => (
                            <tr key={idx} className="hover:bg-slate-50">
                              <td className="p-2 border-l font-bold  text-corporate-blue">
                                <Link to={`/tickets/${encodeURIComponent(t.id)}`} className="hover:underline">{t.id}</Link>
                              </td>
                              <td className="p-2 border-l">{t.problemType}</td>
                              <td className="p-2 border-l  text-slate-600">{t.creationDate}</td>
                              <td className="p-2 border-l">{t.customerName}</td>
                              <td className="p-2 border-l">{t.assignedTechnician}</td>
                              <td className="p-2">
                                <span className={`px-1.5 py-0.5 border text-[9px] font-bold ${
                                  t.status === "جديد" ? "bg-blue-50 text-blue-700 border-blue-200" : "bg-slate-50 text-slate-700 border-slate-200"
                                }`}>
                                  {t.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="bg-slate-50 border border-slate-200 p-3 text-[11px] space-y-2">
                    <div className="flex justify-between">
                      <span className="text-slate-500">تاريخ آخر زيارة فنية مسجلة:</span>
                      <span className="text-slate-900 font-bold ">{item.lastVisit || "لم تسجل بعد"}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">متوسط الأيام بين الصيانات:</span>
                      <span className="text-slate-900 font-bold">180 يوماً (صيانة نصف سنوية دورية)</span>
                    </div>
                  </div>
                  <div className="border border-slate-200 p-4 text-center text-slate-400 font-bold">
                    جدول الزيارات التفصيلي للمعدات متاح ضمن جداول الزيارات والجدولة الميدانية.
                  </div>
                </div>
              )}
            </div>

          </div>
        </div>

      </div>
    </div>
  );
}
