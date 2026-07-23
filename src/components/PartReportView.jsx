import React, { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { 
  Package, Printer, ArrowRight, Truck, Check, AlertCircle, FileText, 
  Calendar, Wrench, Search, Layout, History, Sliders, Layers
} from "lucide-react";

export default function PartReportView({ warehouseParts = [], warehouseRequests = [], tickets = [] }) {
  const { partId } = useParams();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("requests");
  const [searchQuery, setSearchQuery] = useState("");

  const decodedId = partId ? decodeURIComponent(partId) : "";
  const item = warehouseParts.find(p => p.id === decodedId || p.partNo === decodedId || p.name === decodedId) || warehouseParts[0];

  if (!item) {
    return (
      <div className="p-8 text-center text-slate-500 font-bold text-xs" dir="rtl">
        لم يتم العثور على ملف قطعة الغيار المطلوبة.
        <button onClick={() => navigate(-1)} className="block mx-auto mt-4 text-corporate-blue underline">العودة للخلف</button>
      </div>
    );
  }

  // Related warehouse requests
  const relatedRequests = warehouseRequests.filter(r => r.partNo === item.partNo);
  const filteredRequests = relatedRequests.filter(r => 
    r.id.toLowerCase().includes(searchQuery.toLowerCase()) || 
    r.ticketId.toLowerCase().includes(searchQuery.toLowerCase()) || 
    r.technicianName.includes(searchQuery)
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
              <span>ملف قطعة الغيار: {item.name}</span>
            </h1>
            <p className="text-[10px] text-slate-500 mt-0.5">لوحة التحكم والمراقبة لحركة المخزون وسجلات الصرف لقطع الغيار الفنية</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <span className={`px-2 py-0.5 border text-[10px] font-bold ${
            item.stock > 0 ? "bg-emerald-50 text-emerald-700 border-emerald-300" : "bg-red-50 text-red-700 border-red-300"
          }`}>
            {item.stock > 0 ? `متوفر: ${item.stock} حبات` : "نفذ المخزون"}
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
        
        {/* Left Side: Stock metrics & core properties */}
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 p-4 space-y-4 shadow-2xs">
            <div className="border-b border-slate-100 pb-2">
              <h3 className="text-[11px] font-black text-slate-900 flex items-center gap-1.5">
                <Package size={14} className="text-corporate-blue" />
                البطاقة التعريفية للقطعة
              </h3>
            </div>

            <div className="space-y-2.5 text-[11px]">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">اسم قطعة الغيار:</span>
                <span className="text-slate-900 font-bold">{item.name}</span>
              </div>
              <div className="flex items-center gap-2 border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">رقم/كود القطعة Part No:</span>
                <span className="text-slate-900  font-bold">{item.partNo}</span>
              </div>
              <div className="flex items-center gap-2 border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">تصنيف الفئة:</span>
                <span className="text-slate-900 font-bold">{item.category || "صيانة عامة"}</span>
              </div>
              <div className="flex items-center gap-2 border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">سعر القطعة المعتمد:</span>
                <span className="text-corporate-blue font-extrabold">{item.price}</span>
              </div>
              <div className="flex items-center gap-2 border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">حالة الإمداد والتوريد:</span>
                <span className="text-slate-900 font-bold">{item.status || "متوفر"}</span>
              </div>
            </div>
          </div>

          {/* Core Analytics */}
          <div className="bg-white border border-slate-200 p-4 space-y-3 shadow-2xs">
            <div className="border-b border-slate-100 pb-2">
              <h3 className="text-[11px] font-black text-slate-900 flex items-center gap-1.5">
                <Sliders size={14} className="text-corporate-blue" />
                حركة الاستهلاك والمخازن
              </h3>
            </div>
            <div className="grid grid-cols-2 gap-2 text-center text-[10px] font-bold">
              <div className="bg-blue-50 border border-blue-100 p-2.5">
                <span className="text-blue-700 block">إجمالي طلبات السحب</span>
                <span className="text-sm font-black text-blue-900 block mt-0.5">{relatedRequests.length} حركات</span>
              </div>
              <div className="bg-emerald-50 border border-emerald-100 p-2.5">
                <span className="text-emerald-700 block">الكميات المسحوبة</span>
                <span className="text-sm font-black text-emerald-900 block mt-0.5">
                  {relatedRequests.reduce((sum, r) => sum + (parseInt(r.qty) || 0), 0)} قطع
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Tabbed Requests List and Utilized Tickets */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white border border-slate-200 shadow-2xs">
            
            {/* Tabs Selector */}
            <div className="flex border-b border-slate-200 bg-slate-50 print:hidden">
              <button
                onClick={() => { setActiveTab("requests"); setSearchQuery(""); }}
                className={`flex items-center gap-1.5 py-2.5 px-4 font-bold border-b-2 cursor-pointer transition-all ${
                  activeTab === "requests" 
                    ? "border-corporate-blue text-corporate-blue bg-white" 
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <Truck size={16} />
                <span>حركة طلبات الصرف المستودعية ({relatedRequests.length})</span>
              </button>
              <button
                onClick={() => { setActiveTab("assets"); setSearchQuery(""); }}
                className={`flex items-center gap-1.5 py-2.5 px-4 font-bold border-b-2 cursor-pointer transition-all ${
                  activeTab === "assets" 
                    ? "border-corporate-blue text-corporate-blue bg-white" 
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <Layers size={16} />
                <span>التذاكر والمعدات المستفيدة</span>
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
                  placeholder="بحث برقم الطلب أو تذكرة الصيانة أو الفني الطالب..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-555 border border-slate-300 rounded-none py-1 pr-8 pl-3 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600 text-[11px]"
                />
              </div>

              {activeTab === "requests" ? (
                <div>
                  {filteredRequests.length === 0 ? (
                    <div className="text-center py-8 text-slate-400 font-bold text-[11px]">
                      لا توجد طلبات سحب مخزنية مطابقة للبحث.
                    </div>
                  ) : (
                    <div className="overflow-x-auto border border-slate-200">
                      <table className="w-full text-right text-[11px] border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600">
                            <th className="p-2 border-l">رقم حركة الصرف</th>
                            <th className="p-2 border-l">رقم تذكرة الصيانة</th>
                            <th className="p-2 border-l">الكمية المصروفة</th>
                            <th className="p-2 border-l">الفني الطالب للقطعة</th>
                            <th className="p-2 border-l">تاريخ الصرف</th>
                            <th className="p-2">الحالة الحالية للطلب</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 font-medium text-slate-800">
                          {filteredRequests.map((req, idx) => (
                            <tr key={idx} className="hover:bg-slate-50">
                              <td className="p-2 border-l font-bold  text-corporate-blue">{req.id}</td>
                              <td className="p-2 border-l ">
                                <Link to={`/tickets/${encodeURIComponent(req.ticketId)}`} className="hover:underline">{req.ticketId}</Link>
                              </td>
                              <td className="p-2 border-l font-bold text-slate-900">{req.qty} حبة</td>
                              <td className="p-2 border-l">{req.technicianName}</td>
                              <td className="p-2 border-l  text-slate-600">{req.date}</td>
                              <td className="p-2">
                                <span className="px-1.5 py-0.5 border text-[9px] font-bold bg-amber-50 text-amber-700 border-amber-200">
                                  {req.status}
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
                  <div className="bg-slate-50 border border-slate-200 p-3 text-[11px] space-y-2 mb-3">
                    <span className="text-slate-500 font-bold block">ملاحظة حركة الإمداد:</span>
                    <p className="text-slate-800">يتم إسناد وسحب قطع الغيار تلقائياً عند موافقة المستودع على طلب الصرف المرفق بالتذاكر النشطة للفنيين.</p>
                  </div>
                  <div className="border border-slate-200 p-6 text-center text-slate-400 font-bold">
                    سجل المعدات المستفيدة مباشرة متاح ضمن جدول حركات الصرف أعلاه لربطه برقم تذكرة الخدمة مباشرة.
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
