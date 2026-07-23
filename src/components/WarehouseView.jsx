import React, { useState } from "react";
import { Package, Search, ChevronLeft, Truck, Check, AlertCircle, Eye, Edit2, Trash2, X, Plus, RefreshCw, FileText } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import SearchableSelect from "./SearchableSelect";
import { useToast } from "./Toast";
import ConfirmModal from "./ConfirmModal";
import { generateUUID } from "../utils";

export default function WarehouseView({ 
  warehouseParts, 
  setWarehouseParts,
  warehouseRequests, 
  setWarehouseRequests,
  tickets,
  setTickets,
  role = "admin",
  userName = ""
}) {
  const toast = useToast();
  const navigate = useNavigate();
  const [partSearchQuery, setPartSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState("الكل");
  const [activePartDetails, setActivePartDetails] = useState(null);
  const [activeRequestDetails, setActiveRequestDetails] = useState(null);
  const [editingPart, setEditingPart] = useState(null);
  const [editingRequest, setEditingRequest] = useState(null);
  const [showAddPartForm, setShowAddPartForm] = useState(false);
  const [newPart, setNewPart] = useState({
    partNo: "",
    name: "",
    category: "",
    stock: 1,
    price: 0
  });

  const handleAddPartSubmit = (e) => {
    e.preventDefault();
    if (!newPart.partNo || !newPart.name) {
      alert("يرجى إدخال رقم القطعة واسمها.");
      return;
    }
    const createdPart = {
      ...newPart,
      id: generateUUID()
    };
    setWarehouseParts(prev => [createdPart, ...prev]);
    setShowAddPartForm(false);
    setNewPart({ partNo: "", name: "", category: "", stock: 1, price: 0 });
    toast("تم إضافة قطعة الغيار بنجاح.");
  };

  // Update Status of a Warehouse Request
  const handleUpdateStatus = (requestId, nextStatus) => {
    let targetRequest = null;
    const updatedRequests = warehouseRequests.map(r => {
      if (r.id === requestId) {
        targetRequest = { ...r, status: nextStatus };
        return targetRequest;
      }
      return r;
    });
    setWarehouseRequests(updatedRequests);

    if (targetRequest) {
      const updatedTickets = tickets.map(t => {
        if (t.id === targetRequest.ticketId) {
          const updatedParts = t.requestParts.map(p => {
            if (p.partNo === targetRequest.partNo) {
              return { ...p, status: nextStatus };
            }
            return p;
          });
          return { ...t, requestParts: updatedParts };
        }
        return t;
      });
      setTickets(updatedTickets);
    }
  };

  const [partToDelete, setPartToDelete] = useState(null);
  const [requestToDelete, setRequestToDelete] = useState(null);

  const handleDeletePart = (part, e) => {
    e.stopPropagation();
    setPartToDelete(part);
  };

  const handleDeleteRequest = (req, e) => {
    e.stopPropagation();
    setRequestToDelete(req);
  };

  const handleSavePartEdit = (e) => {
    e.preventDefault();
    setWarehouseParts(prev => prev.map(x => x.id === editingPart.id ? editingPart : x));
    setEditingPart(null);
    toast("تم تحديث بيانات المخزون بنجاح.");
  };

  const handleSaveRequestEdit = (e) => {
    e.preventDefault();
    setWarehouseRequests(prev => prev.map(x => x.id === editingRequest.id ? editingRequest : x));
    
    // Sync with corresponding ticket parts as well
    const updatedTickets = tickets.map(t => {
      if (t.id === editingRequest.ticketId) {
        const updatedParts = t.requestParts.map(p => {
          if (p.partNo === editingRequest.partNo) {
            return { ...p, qty: editingRequest.qty, status: editingRequest.status };
          }
          return p;
        });
        return { ...t, requestParts: updatedParts };
      }
      return t;
    });
    setTickets(updatedTickets);
    setEditingRequest(null);
    toast("تم تحديث بيانات طلب قطع الغيار.");
  };

  const filteredParts = warehouseParts.filter(part => {
    const matchesSearch = part.name.toLowerCase().includes(partSearchQuery.toLowerCase()) ||
      part.partNo.toLowerCase().includes(partSearchQuery.toLowerCase()) ||
      (part.category && part.category.toLowerCase().includes(partSearchQuery.toLowerCase()));
      
    const matchesCategory = filterCategory === "الكل" || part.category === filterCategory;

    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-6">
      {/* Page Title & Action */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b-[1px] border-slate-200 pb-4">
        <div>
          <h2 className="text-lg font-black text-slate-900">إدارة قطع الغيار والمستودعات</h2>
          <p className="text-xs text-slate-500 mt-1">مراقبة المخزون الاحتياطي وتجهيز طلبيات قطع الغيار المطلوبة من الفنيين لحالات الصيانة</p>
        </div>
        {role !== "technician" && (
          <button 
            onClick={() => setShowAddPartForm(true)}
            className="bg-blue-800 hover:bg-blue-700 text-white text-xs font-bold py-2.5 px-5 rounded shadow-md hover:shadow-lg transition-all flex items-center gap-2 self-start sm:self-center cursor-pointer"
          >
            <Plus size={14} />
            <span>إضافة قطعة جديدة</span>
          </button>
        )}
      </div>

      {/* Filters Bar */}
      <div className="bg-white border-[1px] border-slate-200 p-4 rounded-none flex flex-wrap items-center justify-between gap-4 text-xs font-semibold text-slate-700">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[280px]">
          <div className="relative w-full sm:w-90">
            <span className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-slate-400">
              <Search size={14} />
            </span>
            <input
              type="text"
              placeholder="البحث برقم القطعة، الاسم، أو التصنيف..."
              value={partSearchQuery}
              onChange={(e) => setPartSearchQuery(e.target.value)}
              className="w-full bg-slate-50 border-[1px] border-slate-350 rounded py-1.5 pr-9 pl-4 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-0 text-xs"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-500">التصنيف:</span>
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="bg-slate-50 border-[1px] border-slate-350 rounded py-1.5 px-3 focus:outline-none focus:bg-white text-slate-850 cursor-pointer"
            >
              <option value="الكل">كل التصنيفات</option>
              <option value="أنظمة الهيدروليك">أنظمة الهيدروليك</option>
              <option value="ناقل الحركة">ناقل الحركة</option>
              <option value="صيانة دورية">صيانة دورية</option>
              <option value="نظام التبريد">نظام التبريد</option>
              <option value="الهيكل والحركة">الهيكل والحركة</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <div className="text-slate-500">
            العدد: <span className="font-black text-slate-900">{filteredParts.length}</span>
          </div>
          <button
            onClick={() => {
              toast("تم تحديث قائمة قطع الغيار.");
              setFilterCategory("الكل");
              setPartSearchQuery("");
            }}
            className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-full transition-all cursor-pointer flex items-center justify-center"
            title="تحديث البيانات"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      <div className="space-y-6">
        
        {/* Parts Stock Directory (Full Width) */}
        <div className="bg-white border-[1px] border-slate-200 p-5 rounded-none shadow-none space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b-[1px] border-slate-200">
                  <th className="py-2.5 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">رقم القطعة</th>
                  <th className="py-2.5 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">اسم القطعة</th>
                  <th className="py-2.5 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">التصنيف</th>
                  <th className="py-2.5 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">مستوى المخزون</th>
                  <th className="py-2.5 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">سعر الوحدة</th>
                  <th className="py-2.5 px-3 font-bold text-slate-600 text-center">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {filteredParts.map((part) => (
                  <tr 
                    key={part.id} 
                    onClick={() => setActivePartDetails(part)}
                    className="hover:bg-slate-50/50 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-3 font-bold text-slate-900  border-l-[1px] border-slate-100">{part.partNo}</td>
                    <td className="py-3 px-3 text-slate-900 border-l-[1px] border-slate-100">{part.name}</td>
                    <td className="py-3 px-3 text-slate-500 font-semibold border-l-[1px] border-slate-100">{part.category}</td>
                    <td className="py-3 px-3 border-l-[1px] border-slate-100">
                      {part.stock === 0 ? (
                        <span className="text-red-700  border-red-300 font-bold px-2.5 py-0.5 text-[10px] rounded-none inline-flex items-center gap-1">
                          <span>نفذ المخزن (Out of Stock)</span>
                        </span>
                      ) : part.stock < 10 ? (
                        <span className="text-amber-700  border-amber-300 font-bold px-2.5 py-0.5 text-[10px] rounded-none inline-flex items-center gap-1">
                          <span>مخزون منخفض ({part.stock} حبة)</span>
                        </span>
                      ) : (
                        <span className=" text-emerald-700  border-emerald-300 font-bold px-2.5 py-0.5 text-[10px] rounded-none inline-flex items-center gap-1">
                          <span>متوفر ({part.stock} حبة)</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 border-slate-100 font-extrabold text-slate-800 ">{part.price}</td>
                    
                    {/* Part actions */}
                    <td className="py-3 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => setActivePartDetails(part)}
                          className="w-8 h-8 rounded-full flex items-center justify-center border bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800 transition-all cursor-pointer"
                          title="عرض التفاصيل"
                        >
                          <Eye size={16} />
                        </button>
                        {role !== "technician" && (
                          <button
                            onClick={() => setEditingPart({ ...part })}
                            className="w-8 h-8 rounded-full flex items-center justify-center border bg-slate-100 hover:bg-blue-600 hover:text-white border-slate-300 hover:border-blue-600 text-slate-800 transition-all cursor-pointer"
                            title="تعديل القطعة"
                          >
                            <Edit2 size={16} />
                          </button>
                        )}
                        {role !== "technician" && (
                          <button
                            onClick={(e) => handleDeletePart(part, e)}
                            className="w-8 h-8 rounded-full flex items-center justify-center border bg-slate-100 hover:bg-red-600 hover:text-white border-slate-300 hover:border-red-600 text-slate-800 transition-all cursor-pointer"
                            title="حذف القطعة"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Real-time Technical Requests (Full Width Table) */}
        <div className="bg-white border-[1px] border-slate-200 p-6 rounded-none shadow-none space-y-4">
          <div className="flex items-center justify-between border-b-[1px] border-slate-200 pb-3">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <span className="w-1.5 h-3 bg-corporate-gold"></span>
              طلبات قطع الغيار الواردة
            </h3>
            <span className="text-xs text-slate-400 font-bold">طلبيات الصيانة الميدانية المعلقة والجاري شحنها</span>
          </div>

          {warehouseRequests.length === 0 ? (
            <p className="text-center py-10 text-slate-400 font-bold text-xs">لا توجد طلبات معلقة حالياً.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b-[1px] border-slate-200">
                    <th className="py-3 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">رقم الطلب</th>
                    <th className="py-3 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">رقم البلاغ</th>
                    <th className="py-3 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">القطعة المطلوبة</th>
                    <th className="py-3 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200 text-center">الكمية</th>
                    <th className="py-3 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">الفني الطالب</th>
                    <th className="py-3 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">الضمان / التكلفة</th>
                    <th className="py-3 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">التاريخ</th>
                    <th className="py-3 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">حالة الشحنة</th>
                    <th className="py-3 px-3 font-bold text-slate-600 text-center">إجراءات المستودع / الإدارة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {(role === "technician" ? warehouseRequests.filter(r => r.technicianName === userName) : warehouseRequests).map((req) => (
                    <tr 
                      key={req.id} 
                      onClick={() => setActiveRequestDetails(req)}
                      className="hover:bg-slate-50/50 cursor-pointer transition-colors"
                    >
                      {/* Req ID */}
                      <td className="py-3 px-3 border-l-[1px] border-slate-100 font-bold text-corporate-blue">
                        {req.id}
                      </td>

                      {/* Ticket ID */}
                      <td className="py-3 px-3 border-l-[1px] border-slate-100  text-slate-500 font-bold" onClick={(e) => e.stopPropagation()}>
                        <Link 
                          to={`/tickets/${encodeURIComponent(req.ticketId)}`}
                          className="text-corporate-blue hover:underline"
                        >
                          {req.ticketId}
                        </Link>
                      </td>

                      {/* Part Name & Number */}
                      <td className="py-3 px-3 border-l-[1px] border-slate-100">
                        <div className="space-y-0.5">
                          <p className="font-bold text-slate-900">{req.name}</p>
                          <span className="text-[10px] text-slate-400  block">Code: {req.partNo}</span>
                        </div>
                      </td>

                      {/* Qty */}
                      <td className="py-3 px-3 border-l-[1px] border-slate-100 text-center  font-bold">
                        {req.qty} حبة
                      </td>

                      {/* Tech Name */}
                      <td className="py-3.5 px-3 border-l-[1px] border-slate-100 font-semibold" onClick={(e) => e.stopPropagation()}>
                        <Link 
                          to={`/technicians/${encodeURIComponent(req.technicianName)}`}
                          className="text-corporate-blue hover:underline font-bold"
                        >
                          {req.technicianName}
                        </Link>
                      </td>

                      {/* Cost Warranty Type */}
                      <td className="py-3 px-3 border-l-[1px] border-slate-100">
                        <span className={`px-2 py-0.5 border-[1px] text-[10px] font-bold rounded-none ${
                          req.warranty.includes("مجاني") 
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200" 
                            : "bg-amber-50 text-amber-700 border-amber-200"
                        }`}>
                          {req.warranty}
                        </span>
                      </td>

                      {/* Date */}
                      <td className="py-3 px-3 border-l-[1px] border-slate-100  text-[10px] text-slate-500">
                        {req.date}
                      </td>

                      {/* Status */}
                      <td className="py-3 px-3 border-l-[1px] border-slate-100">
                        <span className={`px-2 py-0.5 text-[10px] font-bold border-[1px] rounded-none ${
                          req.status === "تم التسليم" 
                            ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                            : req.status === "تم الشحن"
                            ? "bg-blue-50 text-blue-700 border-blue-300"
                            : "bg-slate-100 text-slate-700 border-slate-300"
                        }`}>
                          {req.status}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-1">
                          <button 
                            onClick={() => handleUpdateStatus(req.id, "تم التجهيز")}
                            className={`py-1 px-1.5 text-[9px] font-bold border-[1px] rounded-none transition-colors ${
                              req.status === "تم التجهيز" 
                                ? "bg-slate-900 text-white border-slate-900" 
                                : "bg-white hover:bg-slate-100 text-slate-700 border-slate-300"
                            }`}
                          >
                            تجهيز
                          </button>
                          <button 
                            onClick={() => handleUpdateStatus(req.id, "تم الشحن")}
                            className={`py-1 px-1.5 text-[9px] font-bold border-[1px] rounded-none transition-colors ${
                              req.status === "تم الشحن" 
                                ? "bg-corporate-blue text-white border-corporate-blue" 
                                : "bg-white hover:bg-slate-100 text-slate-700 border-slate-300"
                            }`}
                          >
                            شحن
                          </button>
                          <button 
                            onClick={() => handleUpdateStatus(req.id, "تم التسليم")}
                            className={`py-1 px-1.5 text-[9px] font-bold border-[1px] rounded-none transition-colors ${
                              req.status === "تم التسليم" 
                                ? "bg-emerald-600 text-white border-emerald-600" 
                                : "bg-white hover:bg-slate-100 text-slate-700 border-slate-300"
                            }`}
                          >
                            تسليم
                          </button>
                          <button
                            onClick={() => setEditingRequest({ ...req })}
                            className="bg-slate-100 hover:bg-slate-200 text-slate-800 p-1 border-[1px] border-slate-300 rounded-none"
                            title="تعديل الطلب"
                          >
                            <Edit2 size={11} />
                          </button>
                          <button
                            onClick={(e) => handleDeleteRequest(req, e)}
                            className="bg-red-50 hover:bg-red-600 hover:text-white text-red-600 p-1 border-[1px] border-red-200 rounded-none"
                            title="حذف الطلب"
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

      </div>

      {/* SIDE DRAWER: Part Details (درج جانبي يساري) */}
      {activePartDetails && (
        <div 
          onClick={() => setActivePartDetails(null)} 
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px] z-50 flex justify-end cursor-pointer"
        >
          <div 
            onClick={(e) => e.stopPropagation()} 
            className="bg-white border-l-[1px] border-slate-300 h-full w-full max-w-md shadow-2xl p-6 text-right flex flex-col justify-between overflow-y-auto space-y-6 select-text animate-in slide-in-from-left duration-300 cursor-default"
          >
            <div className="flex items-center justify-between border-b-[1px] border-slate-200 pb-3">
              <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Package size={18} className="text-corporate-blue" />
                تفاصيل قطعة الغيار بالمخزون
              </h4>
              <button onClick={() => setActivePartDetails(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            {/* Quick Actions */}
<div className="mb-4">
  <div className="flex items-center gap-3 mb-3">
    <h3 className="text-sm font-bold text-slate-700">إجراءات سريعة</h3>
    <div className="flex-2 h-px bg-slate-200"></div>

  <div className="flex items-center gap-3">
    {/* فتح سجل الصيانة */}
                       <div className="flex items-center justify-center gap-1.5 flex-wrap">
                                      <button
                onClick={() => {
                  const targetId = activePartDetails.id || activePartDetails.partNo;
                  setActivePartDetails(null);
                  navigate(`/warehouse/${encodeURIComponent(targetId)}/report`);
                }}
                className="bg-corporate-blue rounded-full hover:bg-blue-700 text-white font-bold px-4 py-2 text-xs rounded-none cursor-pointer transition-colors flex items-center gap-2 shadow-xs"
              title="فتح تفاصيل أكثر (التقرير الكامل)"
              >
                <FileText size={16} />
              </button>
                        <button
                          onClick={() => setEditingPart({ ...activePartDetails })}
                          className="w-8 h-8 rounded-full flex items-center justify-center border bg-slate-100 hover:bg-blue-600 hover:text-white border-slate-300 hover:border-blue-600 text-slate-800 transition-all cursor-pointer"
                          title="تعديل القطعة"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          onClick={(e) => handleDeletePart(activePartDetails, e)}
                          className="w-8 h-8 rounded-full flex items-center justify-center border bg-red-50 hover:bg-red-650 hover:text-white border-red-200 hover:border-red-600 text-red-650 transition-all cursor-pointer"
                          title="حذف القطعة"
                        >
                          <Trash2 size={12} />
                        </button>
</div>
</div>
</div>
</div>
            <div className="space-y-4 text-xs font-semibold text-slate-700 flex-1">
              <div className="bg-slate-50 border-[1px] border-slate-200 p-4 space-y-3">
                <div className="flex items-center gap-2 border-b border-slate-200/50 pb-2">
                  <span className="text-slate-500">رقم القطعة (Code):</span>
                  <span className="text-slate-900  font-bold">
                    {activePartDetails.partNo}
                  </span>
                </div>
                <div className="flex items-center gap-2 border-b border-slate-200/50 pb-2">
                  <span className="text-slate-500">اسم قطعة الغيار:</span>
                  <span className="text-slate-900 font-bold">{activePartDetails.name}</span>
                </div>
                <div className="flex items-center gap-2 border-b border-slate-200/50 pb-2">
                  <span className="text-slate-500">تصنيف القطعة:</span>
                  <span className="text-slate-900">{activePartDetails.category}</span>
                </div>
                <div className="flex items-center gap-2 border-b border-slate-200/50 pb-2">
                  <span className="text-slate-500">الكمية المتوفرة بالمخزن:</span>
                  <span className="text-slate-900 font-bold">{activePartDetails.stock} حبة</span>
                </div>
                <div className="flex items-center gap-2 border-b border-slate-200/50 pb-2">
                  <span className="text-slate-500">حالة التوفر:</span>
                  <span className="text-slate-900 font-bold">{activePartDetails.status || 'متوفر'}</span>
                </div>
                <div className="flex items-center gap-2 border-b border-slate-200/50 pb-2">
                  <span className="text-slate-500">سعر الوحدة المعياري:</span>
                  <span className="text-corporate-blue font-extrabold">{activePartDetails.price}</span>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between pt-2 border-t-[1px] border-slate-200 gap-2">
              <button
                onClick={() => {
                  const targetId = activePartDetails.id || activePartDetails.partNo;
                  setActivePartDetails(null);
                  navigate(`/warehouse/${encodeURIComponent(targetId)}/report`);
                }}
                className="bg-corporate-blue hover:bg-blue-700 text-white font-bold px-4 py-2 text-xs rounded-none cursor-pointer transition-colors flex items-center gap-2 shadow-xs"
              >
                <FileText size={14} />
                <span>فتح تفاصيل أكثر (التقرير الكامل)</span>
              </button>
              <button onClick={() => setActivePartDetails(null)} className="bg-slate-900 text-white font-bold px-4 py-2 text-xs rounded-none cursor-pointer">إغلاق</button>
            </div>
          </div>
        </div>
      )}

      {/* SIDE DRAWER: Request Details (درج جانبي يساري) */}
      {activeRequestDetails && (
        <div 
          onClick={() => setActiveRequestDetails(null)} 
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px] z-50 flex justify-end cursor-pointer"
        >
          <div 
            onClick={(e) => e.stopPropagation()} 
            className="bg-white border-l-[1px] border-slate-300 h-full w-full max-w-md shadow-2xl p-6 text-right flex flex-col justify-between overflow-y-auto space-y-6 select-text animate-in slide-in-from-left duration-300 cursor-default"
          >
            <div className="flex items-center justify-between border-b-[1px] border-slate-200 pb-3">
              <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Truck size={18} className="text-corporate-gold" />
                تفاصيل طلب قطع الغيار للصيانة الميدانية
              </h4>
              <button onClick={() => setActiveRequestDetails(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-4 text-xs font-semibold text-slate-700 flex-1">
              <div className="bg-slate-50 border-[1px] border-slate-200 p-4 space-y-3">
                <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                  <span className="text-slate-500">رقم الطلب بالمستودع:</span>
                  <span className="text-slate-900 font-bold text-corporate-blue">{activeRequestDetails.id}</span>
                </div>
                <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                  <span className="text-slate-500">مرتبط ببلاغ رقم:</span>
                  <Link 
                    to={`/tickets/${encodeURIComponent(activeRequestDetails.ticketId)}`}
                    onClick={() => setActiveRequestDetails(null)}
                    className="text-corporate-blue hover:underline  font-bold"
                  >
                    {activeRequestDetails.ticketId}
                  </Link>
                </div>
                <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                  <span className="text-slate-500">القطعة المطلوبة:</span>
                  <span className="text-slate-900 font-bold">{activeRequestDetails.name} (Code: {activeRequestDetails.partNo})</span>
                </div>
                <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                  <span className="text-slate-500">الكمية المطلوبة:</span>
                  <span className="text-slate-900 font-bold">{activeRequestDetails.qty} حبات</span>
                </div>
                <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                  <span className="text-slate-500">الفني الميداني الطالب:</span>
                  <Link 
                    to={`/technicians/${encodeURIComponent(activeRequestDetails.technicianName)}`}
                    onClick={() => setActiveRequestDetails(null)}
                    className="text-corporate-blue hover:underline font-bold"
                  >
                    {activeRequestDetails.technicianName}
                  </Link>
                </div>
                {activeRequestDetails.customerName && (
                  <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                    <span className="text-slate-500">العميل صاحب المعدة:</span>
                    <span className="text-slate-900 font-bold">{activeRequestDetails.customerName}</span>
                  </div>
                )}
                {activeRequestDetails.equipmentName && (
                  <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                    <span className="text-slate-500">طراز المعدة والرقم التسلسلي:</span>
                    <span className="text-slate-900 font-bold">{activeRequestDetails.equipmentName} ({activeRequestDetails.serial || "S/N"})</span>
                  </div>
                )}
                <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                  <span className="text-slate-500">حالة تغطية الضمان:</span>
                  <span className={`px-2 py-0.5 text-[10px] font-bold border ${
                    activeRequestDetails.isWarrantyCovered || (activeRequestDetails.warranty && activeRequestDetails.warranty.includes("مجاني"))
                      ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                      : "bg-amber-50 text-amber-700 border-amber-300"
                  }`}>
                    {activeRequestDetails.warranty || "تحت المعاينة"}
                  </span>
                </div>
                {activeRequestDetails.quotationAmount && (
                  <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                    <span className="text-slate-500">تكلفة عرض السعر / التغطية:</span>
                    <span className="text-emerald-700 font-bold">{activeRequestDetails.quotationAmount}</span>
                  </div>
                )}
                <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                  <span className="text-slate-500">تاريخ إنشاء الطلب:</span>
                  <span className="text-slate-900 ">{activeRequestDetails.date}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500">حالة الشحنة والطلب الحالية:</span>
                  <span className="text-slate-900 font-bold text-corporate-gold">{activeRequestDetails.status}</span>
                </div>
              </div>
            </div>
            <div className="flex justify-end pt-2 border-t-[1px] border-slate-200">
              <button onClick={() => setActiveRequestDetails(null)} className="bg-slate-900 text-white font-bold px-4 py-2 text-xs rounded-none cursor-pointer">إغلاق</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Edit Part */}
      {editingPart && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px] z-50 flex items-center justify-center p-4">
          <div className="bg-white border-[1px] border-slate-300 w-full max-w-md rounded-none shadow-none p-6 text-right space-y-6">
            <div className="flex items-center justify-between border-b-[1px] border-slate-200 pb-3">
              <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Edit2 size={18} className="text-corporate-blue" />
                تعديل بيانات قطعة الغيار
              </h4>
              <button onClick={() => setEditingPart(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSavePartEdit} className="space-y-4 text-xs font-semibold text-slate-700">
              <div>
                <label className="block text-slate-700 mb-1.5">اسم قطعة الغيار:</label>
                <input
                  type="text"
                  required
                  value={editingPart.name}
                  onChange={(e) => setEditingPart({ ...editingPart, name: e.target.value })}
                  className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-700 mb-1.5">رقم القطعة (Code):</label>
                  <input
                    type="text"
                    required
                    value={editingPart.partNo}
                    onChange={(e) => setEditingPart({ ...editingPart, partNo: e.target.value })}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800 "
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1.5">التصنيف:</label>
                  <SearchableSelect
                    options={Array.from(new Set(warehouseParts.map(p => p.category)))}
                    placeholder="ابحث أو اختر التصنيف..."
                    value={editingPart.category}
                    onChange={(val) => setEditingPart({ ...editingPart, category: val })}
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-700 mb-1.5">الكمية المتوفرة:</label>
                  <input
                    type="number"
                    required
                    value={editingPart.stock}
                    onChange={(e) => setEditingPart({ ...editingPart, stock: parseInt(e.target.value) || 0 })}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1.5">سعر الوحدة:</label>
                  <input
                    type="text"
                    required
                    value={editingPart.price}
                    onChange={(e) => setEditingPart({ ...editingPart, price: e.target.value })}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-3">
                <button type="button" onClick={() => setEditingPart(null)} className="bg-white hover:bg-slate-50 border-[1px] border-slate-300 text-slate-800 px-4 py-2 rounded-none cursor-pointer">إلغاء</button>
                <button type="submit" className="bg-slate-900 hover:bg-corporate-blue text-white font-bold px-5 py-2 rounded-none cursor-pointer">حفظ</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Edit Request */}
      {editingRequest && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px] z-50 flex items-center justify-center p-4">
          <div className="bg-white border-[1px] border-slate-300 w-full max-w-md rounded-none shadow-none p-6 text-right space-y-6">
            <div className="flex items-center justify-between border-b-[1px] border-slate-200 pb-3">
              <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Edit2 size={18} className="text-corporate-gold" />
                تعديل طلب قطع الغيار
              </h4>
              <button onClick={() => setEditingRequest(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveRequestEdit} className="space-y-4 text-xs font-semibold text-slate-700">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-700 mb-1.5">الكمية المطلوبة:</label>
                  <input
                    type="number"
                    required
                    value={editingRequest.qty}
                    onChange={(e) => setEditingRequest({ ...editingRequest, qty: parseInt(e.target.value) || 1 })}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1.5">الضمان / التكلفة:</label>
                  <input
                    type="text"
                    required
                    value={editingRequest.warranty}
                    onChange={(e) => setEditingRequest({ ...editingRequest, warranty: e.target.value })}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-700 mb-1.5">حالة الشحنة:</label>
                <select
                  value={editingRequest.status}
                  onChange={(e) => setEditingRequest({ ...editingRequest, status: e.target.value })}
                  className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800 cursor-pointer"
                >
                  <option value="معلق">معلق</option>
                  <option value="تم التجهيز">تم التجهيز</option>
                  <option value="تم الشحن">تم الشحن</option>
                  <option value="تم التسليم">تم التسليم</option>
                </select>
              </div>
              <div className="flex justify-end gap-3 pt-3">
                <button type="button" onClick={() => setEditingRequest(null)} className="bg-white hover:bg-slate-50 border-[1px] border-slate-300 text-slate-800 px-4 py-2 rounded-none cursor-pointer">إلغاء</button>
                <button type="submit" className="bg-slate-900 hover:bg-corporate-blue text-white font-bold px-5 py-2 rounded-none cursor-pointer">حفظ</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* POPUP MODAL: Add Spare Part (إضافة قطعة جديدة) */}
      {showAddPartForm && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px] z-50 flex items-center justify-center p-4">
          <div className="bg-white border-[1px] border-slate-300 w-full max-w-md rounded-none shadow-none p-6 text-right space-y-6">
            <div className="flex items-center justify-between border-b-[1px] border-slate-200 pb-3">
              <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Plus size={18} className="text-corporate-blue" />
                إضافة قطعة غيار جديدة للمستودع
              </h4>
              <button onClick={() => setShowAddPartForm(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAddPartSubmit} className="space-y-4 text-xs font-semibold text-slate-700">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-700 mb-1.5">رقم القطعة (Part No.): <span className="text-red-500">*</span></label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: XCMG-PART-999"
                    value={newPart.partNo}
                    onChange={(e) => setNewPart({ ...newPart, partNo: e.target.value })}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white focus:border-corporate-blue  text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1.5">تصنيف القطعة:</label>
                  <input
                    type="text"
                    placeholder="مثال: هيدروليك / كهربائي"
                    value={newPart.category}
                    onChange={(e) => setNewPart({ ...newPart, category: e.target.value })}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white focus:border-corporate-blue text-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 mb-1.5">اسم القطعة / وصفها: <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  required
                  placeholder="مثال: مضخة هيدروليك رئيسية 250 بار"
                  value={newPart.name}
                  onChange={(e) => setNewPart({ ...newPart, name: e.target.value })}
                  className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white focus:border-corporate-blue text-slate-800"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-700 mb-1.5">الكمية في المستودع:</label>
                  <input
                    type="number"
                    min="0"
                    value={newPart.stock}
                    onChange={(e) => setNewPart({ ...newPart, stock: parseInt(e.target.value) || 0 })}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1.5">السعر (ر.س):</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0"
                    value={newPart.price}
                    onChange={(e) => setNewPart({ ...newPart, price: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t-[1px] border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAddPartForm(false)}
                  className="bg-white hover:bg-slate-50 border-[1px] border-slate-300 text-slate-800 px-4 py-2 rounded-none transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="bg-slate-900 hover:bg-corporate-blue text-white font-bold px-5 py-2 rounded-none border-[1px] border-slate-800 hover:border-corporate-blue transition-colors cursor-pointer"
                >
                  إضافة القطعة للمستودع
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(partToDelete)}
        title="حذف قطعة غيار"
        message={`هل أنت متأكد من حذف قطعة الغيار ${partToDelete?.name} (Code: ${partToDelete?.partNo}) من المستودع؟`}
        onConfirm={async () => {
          setWarehouseParts(prev => prev.filter(x => x.id !== partToDelete.id));
          setPartToDelete(null);
          toast("تم حذف القطعة من الدليل.", "info");
        }}
        onCancel={() => setPartToDelete(null)}
        confirmText="تأكيد حذف القطعة"
      />

      <ConfirmModal
        isOpen={Boolean(requestToDelete)}
        title="إلغاء طلب قطع الغيار"
        message={`هل أنت متأكد من إلغاء/حذف طلب قطع الغيار رقم: ${requestToDelete?.id}؟`}
        onConfirm={async () => {
          setWarehouseRequests(prev => prev.filter(x => x.id !== requestToDelete.id));
          setRequestToDelete(null);
          toast("تم حذف الطلب بنجاح.", "info");
        }}
        onCancel={() => setRequestToDelete(null)}
        confirmText="تأكيد إلغاء الطلب"
      />
    </div>
  );
}



