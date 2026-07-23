import React, { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { 
  Building2, User, Phone, Mail, MapPin, Printer, ArrowRight, Wrench, 
  FileText, CheckCircle2, Shield, Search, Layout, History, Award
} from "lucide-react";

export default function CustomerReportView({ customers = [], equipment = [], tickets = [] }) {
  const { customerId } = useParams();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("equipment");
  const [searchQuery, setSearchQuery] = useState("");

  const decodedId = customerId ? decodeURIComponent(customerId) : "";
  const item = customers.find(c => c.id === decodedId || c.company === decodedId || c.name === decodedId) || customers[0];

  if (!item) {
    return (
      <div className="p-8 text-center text-slate-500 font-bold text-xs" dir="rtl">
        لم يتم العثور على ملف العميل المطلوب.
        <button onClick={() => navigate(-1)} className="block mx-auto mt-4 text-corporate-blue underline">العودة للخلف</button>
      </div>
    );
  }

  // Related equipment & tickets
  const relatedEquipment = equipment.filter(e => 
    e.customerName && (e.customerName.includes(item.company) || e.customerName.includes(item.name))
  );

  const relatedTickets = tickets.filter(t => 
    t.customerName && (t.customerName.includes(item.company) || t.customerName.includes(item.name))
  );

  const filteredEquipment = relatedEquipment.filter(eq => 
    eq.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    eq.serial.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredTickets = relatedTickets.filter(t => 
    t.id.toLowerCase().includes(searchQuery.toLowerCase()) || 
    t.problemType.includes(searchQuery)
  );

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
              <span>ملف بيانات العميل: {item.company}</span>
            </h1>
            <p className="text-[10px] text-slate-500 mt-0.5">لوحة التحكم التفصيلية لإدارة حساب العميل وأسطوله وبلاغات الصيانة المرفوعة</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <span className={`px-2 py-0.5 border text-[10px] font-bold ${
            item.activeContracts.includes("سارٍ") ? "bg-emerald-50 text-emerald-700 border-emerald-300" : "bg-red-50 text-red-700 border-red-300"
          }`}>
            {item.activeContracts}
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

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        
        {/* Left Side: Contact Information & Contracts */}
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 p-4 space-y-4 shadow-2xs">
            <div className="border-b border-slate-100 pb-2">
              <h3 className="text-[11px] font-black text-slate-900 flex items-center gap-1.5">
                <Building2 size={14} className="text-corporate-blue" />
                بيانات الشركة وجهة التواصل
              </h3>
            </div>

            <div className="space-y-2.5 text-[11px]">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">اسم المسؤول:</span>
                <span className="text-slate-900 font-bold">{item.name}</span>
              </div>
              <div className="flex items-center gap-2 border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">اسم المنشأة:</span>
                <span className="text-slate-900 font-bold">{item.company}</span>
              </div>
              <div className="flex items-center gap-2 border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">رقم الهاتف الجوال:</span>
                <span className="text-slate-900  font-bold">{item.phone}</span>
              </div>
              <div className="flex items-center gap-2 border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">البريد الإلكتروني:</span>
                <span className="text-slate-900 ">{item.email}</span>
              </div>
              <div className="flex items-center gap-2 border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">العنوان والموقع:</span>
                <span className="text-slate-900">{item.location || "غير مسجل"}</span>
              </div>
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="bg-white border border-slate-200 p-4 space-y-3 shadow-2xs">
            <div className="border-b border-slate-100 pb-2">
              <h3 className="text-[11px] font-black text-slate-900 flex items-center gap-1.5">
                <Award size={14} className="text-corporate-blue" />
                مؤشرات أداء حساب العميل
              </h3>
            </div>
            <div className="grid grid-cols-2 gap-2 text-center text-[10px] font-bold">
              <div className="bg-blue-50 border border-blue-100 p-2.5">
                <span className="text-blue-700 block">إجمالي أسطول الأصول</span>
                <span className="text-sm font-black text-blue-900 block mt-0.5">{relatedEquipment.length} معدات</span>
              </div>
              <div className="bg-amber-50 border border-amber-100 p-2.5">
                <span className="text-amber-700 block">البلاغات المسجلة</span>
                <span className="text-sm font-black text-amber-900 block mt-0.5">{relatedTickets.length} بلاغات</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Tabbed Equipment Fleet and Tickets List */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white border border-slate-200 shadow-2xs">
            
            {/* Tabs Selector */}
            <div className="flex border-b border-slate-200 bg-slate-50 print:hidden">
              <button
                onClick={() => { setActiveTab("equipment"); setSearchQuery(""); }}
                className={`flex items-center gap-1.5 py-2.5 px-4 font-bold border-b-2 cursor-pointer transition-all ${
                  activeTab === "equipment" 
                    ? "border-corporate-blue text-corporate-blue bg-white" 
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <Wrench size={16} />
                <span>أسطول المعدات ({relatedEquipment.length})</span>
              </button>
              <button
                onClick={() => { setActiveTab("tickets"); setSearchQuery(""); }}
                className={`flex items-center gap-1.5 py-2.5 px-4 font-bold border-b-2 cursor-pointer transition-all ${
                  activeTab === "tickets" 
                    ? "border-corporate-blue text-corporate-blue bg-white" 
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <FileText size={16} />
                <span>سجل البلاغات التاريخية ({relatedTickets.length})</span>
              </button>
            </div>

            {/* Content Body */}
            <div className="p-4">
              
              {/* Search bar inside tab */}
              <div className="relative w-full max-w-xs mb-3 print:hidden">
                <span className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-slate-400">
                  <Search size={12} />
                </span>
                <input
                  type="text"
                  placeholder={activeTab === "equipment" ? "بحث باسم المعدة أو السيريال..." : "بحث برقم البلاغ أو نوع العطل..."}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-555 border border-slate-300 rounded-none py-1 pr-8 pl-3 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600 text-[11px]"
                />
              </div>

              {activeTab === "equipment" ? (
                <div>
                  {filteredEquipment.length === 0 ? (
                    <div className="text-center py-8 text-slate-400 font-bold text-[11px]">
                      لا توجد معدات مسجلة مطابقة للبحث.
                    </div>
                  ) : (
                    <div className="overflow-x-auto border border-slate-200">
                      <table className="w-full text-right text-[11px] border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600">
                            <th className="p-2 border-l">اسم وموديل المعدة</th>
                            <th className="p-2 border-l">الرقم التسلسلي S/N</th>
                            <th className="p-2 border-l">الضمان</th>
                            <th className="p-2 border-l">آخر فحص فني</th>
                            <th className="p-2">الحالة</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 font-medium text-slate-800">
                          {filteredEquipment.map((eq, idx) => (
                            <tr key={idx} className="hover:bg-slate-50">
                              <td className="p-2 border-l font-bold text-slate-900">
                                <Link to={`/equipment/${encodeURIComponent(eq.id || eq.serial)}/report`} className="text-corporate-blue hover:underline">
                                  {eq.name}
                                </Link>
                              </td>
                              <td className="p-2 border-l  font-bold">{eq.serial}</td>
                              <td className="p-2 border-l">{eq.warrantyStatus}</td>
                              <td className="p-2 border-l  text-slate-600">{eq.lastVisit || "غير متوفر"}</td>
                              <td className="p-2">
                                <span className={`px-1.5 py-0.5 border text-[9px] font-bold ${
                                  eq.status === "نشط" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-50 text-slate-700 border-slate-200"
                                }`}>
                                  {eq.status || "نشط"}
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
                <div>
                  {filteredTickets.length === 0 ? (
                    <div className="text-center py-8 text-slate-400 font-bold text-[11px]">
                      لا توجد تذاكر مطابقة لمعايير البحث.
                    </div>
                  ) : (
                    <div className="overflow-x-auto border border-slate-200">
                      <table className="w-full text-right text-[11px] border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600">
                            <th className="p-2 border-l">رقم البلاغ</th>
                            <th className="p-2 border-l">اسم المعدة المعنية</th>
                            <th className="p-2 border-l">نوع العطل</th>
                            <th className="p-2 border-l">التاريخ</th>
                            <th className="p-2 border-l">الفني المسؤول</th>
                            <th className="p-2">حالة البلاغ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 font-medium text-slate-800">
                          {filteredTickets.map((t, idx) => (
                            <tr key={idx} className="hover:bg-slate-50">
                              <td className="p-2 border-l font-bold  text-corporate-blue">
                                <Link to={`/tickets/${encodeURIComponent(t.id)}`} className="hover:underline">{t.id}</Link>
                              </td>
                              <td className="p-2 border-l font-semibold">{t.equipmentName}</td>
                              <td className="p-2 border-l">{t.problemType}</td>
                              <td className="p-2 border-l  text-slate-600">{t.creationDate}</td>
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
              )}

            </div>

          </div>
        </div>

      </div>
    </div>
  );
}
