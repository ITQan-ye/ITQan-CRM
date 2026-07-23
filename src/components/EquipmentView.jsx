import React, { useState } from "react";
import { Wrench, Shield, ShieldAlert, Search, User, MapPin, Eye, BadgeCheck, Edit2, ClipboardList, Trash2, X, Plus, RefreshCw, FileText, Clock, Mail, CheckCircle, AlertCircle } from "lucide-react";
import { useParams, useNavigate, Link } from "react-router-dom";
import SearchableSelect from "./SearchableSelect";
import { PlusCircle, Printer } from "lucide-react";

import { useToast } from "./Toast";
import ConfirmModal from "./ConfirmModal";
import { generateUUID } from "../utils";

import { supabase } from "../supabaseClient";

export default function EquipmentView({ equipment, setEquipment, customers = [], technicians = [], tickets = [], onCreateTicket, role = "admin", userName, basePath, pendingEquipment = [], onSendNotification }) {
  const toast = useToast();
  const navigate = useNavigate();
  const { equipmentId } = useParams();
  const base = basePath || (role === "admin" ? "/admin/dashboard" : role === "technician" ? "/tech/dashboard" : "/customer/dashboard");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterWarranty, setFilterWarranty] = useState("الكل");
  const [activeDetails, setActiveDetails] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);

  const customerCust = (customers || []).find(c => c.name === userName || c.email === userName);
  const userCompany = customerCust ? customerCust.company : (userName || "");

  const getItemFailuresCount = (item) => {
    if (!item) return 0;
    const ticketFailures = (tickets || []).filter(t => t.serial === item.serial && (t.problemType === 'عطل' || t.problemType === 'بلاغ عطل' || t.urgency === 'طارئ' || t.urgency === 'عاجل')).length;
    return Math.max(item.failuresCount || 0, ticketFailures);
  };

  const getItemMaintenanceCount = (item) => {
    if (!item) return 0;
    const ticketMaint = (tickets || []).filter(t => t.serial === item.serial && (t.problemType === 'صيانة' || t.problemType === 'صيانة دورية وقائية')).length;
    return Math.max(item.maintenanceCount || 0, ticketMaint);
  };

  const [newItem, setNewItem] = useState({
    name: "",
    serial: "",
    price: "150,000 ر.س",
    customerName: role === "customer" ? userCompany : "",
    technicianAssigned: "غير مسند",
    warrantyStatus: "سارٍ",
    warrantyMonths: 24,
    purchaseDate: new Date().toISOString().split("T")[0],
    failuresCount: 0,
    maintenanceCount: 0,
    lastVisit: ""
  });

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    if (!newItem.name || !newItem.serial) {
      alert("يرجى إدخال اسم طراز المعدة والرقم التسلسلي.");
      return;
    }
    const isCustomer = role === "customer";
    const finalCustomerName = isCustomer 
      ? userCompany 
      : (newItem.customerName && newItem.customerName.trim() ? newItem.customerName : "غير محدد (معدة بالمستودع)");

    const createdItem = {
      ...newItem,
      customerName: finalCustomerName,
      technicianAssigned: isCustomer ? "غير مسند" : (newItem.technicianAssigned || "غير مسند"),
      id: generateUUID(),
      isApproved: !isCustomer,
      status: isCustomer ? "في انتظار موافقة الإدارة" : (finalCustomerName === "غير محدد (معدة بالمستودع)" ? "في المخزون" : "نشط")
    };

    // 1. Update React state immediately
    setEquipment(prev => [createdItem, ...prev]);

    // 2. Persist to local created_equipment storage
    try {
      const storedEq = JSON.parse(localStorage.getItem("created_equipment") || "[]");
      storedEq.unshift(createdItem);
      localStorage.setItem("created_equipment", JSON.stringify(storedEq));
    } catch (err) {
      console.warn("Could not save to created_equipment storage:", err);
    }

    // 3. Insert into Supabase equipment table
    if (supabase) {
      (async () => {
        try {
          let realCustomerId = null;
          const isValidUUID = (str) => typeof str === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);
          
          if (finalCustomerName && finalCustomerName !== "غير محدد (معدة بالمستودع)") {
            const custObj = (customers || []).find(c => c.company === finalCustomerName || c.name === finalCustomerName);
            if (custObj && custObj.id && isValidUUID(custObj.id)) {
              realCustomerId = custObj.id;
            } else {
              const { data: existingCust } = await supabase
                .from("customers")
                .select("id")
                .or(`company.eq.${finalCustomerName},name.eq.${finalCustomerName}`)
                .maybeSingle();

              if (existingCust && existingCust.id) {
                realCustomerId = existingCust.id;
              } else {
                const { data: insertedCust } = await supabase
                  .from("customers")
                  .insert([{
                    name: finalCustomerName,
                    company: finalCustomerName,
                    phone: `+9665${Math.floor(10000000 + Math.random() * 90000000)}`,
                    location: "السعودية",
                    active_contracts: "سارٍ"
                  }])
                  .select("id")
                  .single();

                if (insertedCust && insertedCust.id) {
                  realCustomerId = insertedCust.id;
                }
              }
            }
          }

          const dbPayload = {
            name: createdItem.name,
            serial: createdItem.serial,
            customer_id: realCustomerId && isValidUUID(realCustomerId) ? realCustomerId : null,
            purchase_date: createdItem.purchaseDate || new Date().toISOString().split("T")[0],
            warranty_months: parseInt(createdItem.warrantyMonths) || 24,
            warranty_status: createdItem.warrantyStatus || "سارٍ",
            failures_count: createdItem.failuresCount || 0,
            maintenance_count: createdItem.maintenanceCount || 0,
            last_visit: createdItem.lastVisit || null,
            status: createdItem.status,
            is_approved: createdItem.isApproved
          };

          const { error } = await supabase.from("equipment").upsert([dbPayload], { onConflict: "serial" });
          if (error) {
            console.warn("Supabase equipment insert notice:", error.message || error);
          } else {
            console.log("✅ Equipment saved and linked directly to Supabase equipment table:", createdItem.serial);
          }
        } catch (dbErr) {
          console.warn("Supabase equipment DB insert notice:", dbErr);
        }
      })();
    }

    setShowAddForm(false);

    if (isCustomer) {
      const emailNotifText = `📧 إشعار بريدي للإدارة: قام العميل "${finalCustomerName}" برفع طلب إضافة معدة جديدة (طراز: ${createdItem.name} - سيريال: ${createdItem.serial}). يرجى المراجعة والاعتماد.`;
      if (onSendNotification) {
        onSendNotification({
          id: `notif-${Date.now()}`,
          text: emailNotifText,
          time: new Date().toLocaleTimeString("ar-SA", { hour: "2-digit", minute: "2-digit" }),
          unread: true
        });
      }
      toast("تم رفع طلب إضافة المعدة بنجاح، وتم إرسال إشعار بريدي للإدارة لمراجعتها واعتمادها لأسطولك.", "info");
    } else {
      toast(finalCustomerName === "غير محدد (معدة بالمستودع)" ? "تمت إضافة المعدة إلى مخزون المستودع بنجاح." : "تمت إضافة المعدة واعتمادها للعميل بنجاح.");
    }
    setNewItem({
      name: "",
      serial: "",
      price: "150,000 ر.س",
      customerName: role === "customer" ? userCompany : "",
      technicianAssigned: "غير مسند",
      warrantyStatus: "سارٍ",
      warrantyMonths: 24,
      purchaseDate: new Date().toISOString().split("T")[0],
      failuresCount: 0,
      maintenanceCount: 0,
      lastVisit: ""
    });
  };

  const handleApproveEquipment = async (item, e) => {
    if (e) e.stopPropagation();

    const updatedItem = { ...item, isApproved: true, status: "نشط" };

    // 1. Update React state
    setEquipment(prev => prev.map(x => (x.id === item.id || x.serial === item.serial) ? updatedItem : x));
    if (activeDetails && (activeDetails.id === item.id || activeDetails.serial === item.serial)) {
      setActiveDetails(updatedItem);
    }

    // 2. Persist update in local created_equipment storage
    try {
      const storedEq = JSON.parse(localStorage.getItem("created_equipment") || "[]");
      const updated = storedEq.map(x => (x.id === item.id || x.serial === item.serial) ? updatedItem : x);
      localStorage.setItem("created_equipment", JSON.stringify(updated));
    } catch (err) {
      console.warn("Notice updating created_equipment storage:", err);
    }

    // 3. Update Supabase equipment database table
    if (supabase) {
      try {
        await supabase.from("equipment").update({
          is_approved: true,
          status: "نشط"
        }).or(`id.eq.${item.id},serial.eq.${item.serial}`);
      } catch (dbErr) {
        console.warn("Supabase equipment approval update notice:", dbErr);
      }
    }

    const approvalNotifText = `✅ تمت موافقة الإدارة على إضافة معدتك "${item.name}" (سيريال: ${item.serial}). أصبحت مضافة لأسطولك المعتمد ويمكنك الآن تقديم بلاغات صيانة عليها.`;
    if (onSendNotification) {
      onSendNotification({
        id: `notif-${Date.now()}`,
        text: approvalNotifText,
        time: new Date().toLocaleTimeString("ar-SA", { hour: "2-digit", minute: "2-digit" }),
        unread: true
      });
    }
    toast("تم اعتماد المعدة بنجاح وإضافتها لأسطول العميل المعتمد.");
  };

  const calculateWarrantyInfo = (purchaseDate, warrantyMonths, overrideStatus) => {
    if (!purchaseDate) {
      purchaseDate = new Date().toISOString().split("T")[0];
    }
    const months = parseInt(warrantyMonths) || 24;
    const pDate = new Date(purchaseDate);
    if (isNaN(pDate.getTime())) {
      return { status: "منتهٍ", remaining: "منتهٍ", endDate: "غير محدد", free: false, percentage: 0 };
    }

    const expireDate = new Date(pDate.getTime());
    expireDate.setMonth(expireDate.getMonth() + months);
    const endDateString = expireDate.toISOString().split("T")[0];

    const now = new Date();
    const diffMs = expireDate.getTime() - now.getTime();
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    const diffMonths = Math.floor(diffDays / 30.4375);
    const remainingDays = Math.max(0, Math.floor(diffDays % 30.4375));

    if (diffMs <= 0 || overrideStatus === "منتهٍ") {
      return {
        status: "منتهٍ",
        remaining: "منتهٍ",
        endDate: endDateString,
        free: false,
        percentage: 0
      };
    }

    let remainingText = "";
    if (diffMonths > 0 && remainingDays > 0) {
      remainingText = `متبقي ${diffMonths} شهر و ${remainingDays} يوم (ينتهي في ${endDateString})`;
    } else if (diffMonths > 0) {
      remainingText = `متبقي ${diffMonths} شهر (ينتهي في ${endDateString})`;
    } else {
      remainingText = `متبقي ${diffDays} يوم (ينتهي في ${endDateString})`;
    }

    const startMs = pDate.getTime();
    const endMs = expireDate.getTime();
    const currentMs = now.getTime();
    const percentage = Math.max(0, Math.min(100, ((endMs - currentMs) / (endMs - startMs)) * 100));

    return {
      status: "سارٍ",
      remaining: remainingText,
      endDate: endDateString,
      free: true,
      percentage
    };
  };

  React.useEffect(() => {
    if (equipmentId) {
      const decodedEqId = decodeURIComponent(equipmentId);
      const found = equipment.find(e => e.id === decodedEqId || e.serial === decodedEqId);
      if (found) {
        setActiveDetails(found);
      }
    }
  }, [equipmentId, equipment]);

  const filteredEquipment = equipment.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.serial.toLowerCase().includes(searchQuery.toLowerCase());
      
    const calc = calculateWarrantyInfo(item.purchaseDate, item.warrantyMonths, item.warrantyStatus);
    const matchesWarranty = filterWarranty === "الكل" || 
      (filterWarranty === "سارٍ" && calc.free) ||
      (filterWarranty === "منتهٍ" && !calc.free);

    return matchesSearch && matchesWarranty;
  });

  const handleMaintenanceRequest = (item, e) => {
    e.stopPropagation();
    if (onCreateTicket) {
      onCreateTicket(item.serial);
    }
  };

  const [eqToDelete, setEqToDelete] = useState(null);

  const handleDelete = (item, e) => {
    e.stopPropagation();
    setEqToDelete(item);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    const months = parseInt(editingItem.warrantyMonths) || 24;
    const pDate = editingItem.purchaseDate || new Date().toISOString().split("T")[0];
    const warrantyCalc = calculateWarrantyInfo(pDate, months, editingItem.warrantyStatus);

    const updatedItem = {
      ...editingItem,
      purchaseDate: pDate,
      warrantyMonths: months,
      warrantyStatus: warrantyCalc.status,
      warrantyRemaining: warrantyCalc.remaining,
      warrantyEndDate: warrantyCalc.endDate
    };

    // 1. Update React state
    setEquipment(prev => prev.map(x => (x.id === updatedItem.id || x.serial === updatedItem.serial) ? updatedItem : x));
    if (activeDetails && (activeDetails.id === updatedItem.id || activeDetails.serial === updatedItem.serial)) {
      setActiveDetails(updatedItem);
    }

    // 2. Persist update in local created_equipment storage
    try {
      const storedEq = JSON.parse(localStorage.getItem("created_equipment") || "[]");
      const updatedStored = storedEq.map(x => (x.id === updatedItem.id || x.serial === updatedItem.serial) ? updatedItem : x);
      localStorage.setItem("created_equipment", JSON.stringify(updatedStored));
    } catch (err) {
      console.warn("Notice updating created_equipment storage:", err);
    }

    // 3. Update Supabase equipment database table
    if (supabase) {
      try {
        const custObj = (customers || []).find(c => c.company === updatedItem.customerName || c.name === updatedItem.customerName);
        await supabase.from("equipment").update({
          name: updatedItem.name,
          serial: updatedItem.serial,
          customer_id: custObj ? custObj.id : null,
          purchase_date: pDate,
          warranty_months: months,
          warranty_status: warrantyCalc.status,
          price: updatedItem.price || "0 ر.س",
          status: updatedItem.status || "نشط"
        }).or(`id.eq.${updatedItem.id},serial.eq.${updatedItem.serial}`);
      } catch (dbErr) {
        console.warn("Supabase equipment edit update notice:", dbErr);
      }
    }

    setEditingItem(null);
    toast(`تم تحديث بيانات ومواعيد الضمان بنجاح (${warrantyCalc.status} — ${warrantyCalc.remaining}).`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b-[1px] border-slate-200 pb-4">
        <div>
          <h2 className="text-lg font-black text-slate-900">إدارة أسطول المعدات والأصول</h2>
          <p className="text-xs text-slate-500 mt-1">تتبع الحالات الفنية لكل آلة مباعة، سجلات الأعطال، سريان الضمان، والزيارات الوقائية</p>
        </div>
        <button 
          onClick={() => setShowAddForm(true)}
              className="bg-blue-800 hover:bg-blue-700 text-white text-xs font-bold py-2.5 px-5 rounded shadow-md hover:shadow-lg transition-all flex items-center gap-2 self-start sm:self-center cursor-pointer"
        >
          <Plus size={14} />
          <span>إضافة معدة جديدة</span>
        </button>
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
              placeholder="بحث باسم المعدة، الرقم التسلسلي، أو العميل..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-50 border-[1px] border-slate-350 rounded py-1.5 pr-9 pl-4 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-0 text-xs"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-500">الضمان:</span>
            <select
              value={filterWarranty}
              onChange={(e) => setFilterWarranty(e.target.value)}
              className="bg-slate-50 border-[1px] border-slate-350 rounded py-1.5 px-3 focus:outline-none focus:bg-white text-slate-850 cursor-pointer"
            >
              <option value="الكل">الكل</option>
              <option value="سارٍ">سارٍ</option>
              <option value="منتهٍ">منتهٍ</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <div className="text-slate-500">
            العدد: <span className="font-black text-slate-900">{filteredEquipment.length}</span>
          </div>
          <button
            onClick={() => {
              toast("تم تحديث قائمة المعدات.");
              setFilterWarranty("الكل");
              setSearchQuery("");
            }}
            className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-full transition-all cursor-pointer flex items-center justify-center"
            title="تحديث البيانات"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* Customer Pending Equipment Approval Section */}
      {role === "customer" && pendingEquipment.length > 0 && (
        <div className="bg-amber-50/80 border-[1px] border-amber-300 p-4 rounded-none space-y-3">
          <div className="flex items-center justify-between border-b-[1px] border-amber-200 pb-2">
            <div className="flex items-center gap-2 text-amber-950 font-black text-xs">
              <Clock size={16} className="text-amber-600" />
              <span>طلبات إضافة معدات بانتظار موافقة واعتماد الإدارة ({pendingEquipment.length})</span>
            </div>
            <span className="text-[10px] bg-amber-100 text-amber-900 font-bold px-2 py-0.5 border border-amber-300">
              قيد مراجعة الإدارة
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {pendingEquipment.map(p => (
              <div key={p.id} className="bg-white border-[1px] border-amber-200 p-3 text-xs space-y-1.5 font-semibold text-slate-700">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-slate-900">{p.name}</span>
                  <span className="text-[9px] bg-amber-50 text-amber-700 font-bold px-1.5 py-0.5 border border-amber-200">في انتظار الاعتماد</span>
                </div>
                <p className="text-[10px] text-slate-500 ">سيريال: {p.serial}</p>
                <p className="text-[9px] text-slate-400">تاريخ الطلب: {p.purchaseDate || new Date().toISOString().split('T')[0]}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Equipment Table */}
      <div className="bg-white border-[1px] border-slate-200 rounded-none shadow-none p-5">
        {filteredEquipment.length === 0 ? (
          <div className="text-center py-12 text-slate-400 font-bold text-sm">
            لا توجد معدات تطابق معايير البحث الحالية.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b-[1px] border-slate-200">
                  <th className="py-3 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">طراز المعدة</th>
                  <th className="py-3 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">الرقم التسلسلي</th>
                  <th className="py-3 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">السعر</th>
                  {role !== "customer" && (
                    <th className="py-3 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">العميل الحالي</th>
                  )}
                  {/* <th className="py-3 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">الفني المسؤول</th> */}
                  <th className="py-3 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">الضمان</th>
                  <th className="py-3 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200 text-center">أعطال/صيانات</th>
                  <th className="py-3 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">آخر زيارة</th>
                  <th className="py-3 px-3 font-bold text-slate-600 text-center">إجراءات محددة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {filteredEquipment.map((item) => (
                  <tr 
                    key={item.id} 
                    onClick={() => setActiveDetails(item)}
                    className="hover:bg-slate-50/50 transition-colors cursor-pointer"
                  >
                    {/* Model Name */}
                    <td className="py-3.5 px-3 border-l-[1px] border-slate-100">
                      <div className="flex items-center gap-2">
                        <Wrench size={14} className="text-corporate-blue shrink-0" />
                        <span className="font-bold text-slate-900">{item.name}</span>
                      </div>
                    </td>
                    
                    {/* Serial Number */}
                    <td className="py-3.5 px-3  font-bold text-slate-800 border-l-[1px] border-slate-100">
                      {item.serial}
                    </td>

                    {/* Price */}
                    <td className="py-3.5 px-3 font-bold text-emerald-700 border-l-[1px] border-slate-100">
                      {item.price || "150,000 ر.س"}
                    </td>

                    {/* Customer */}
                    {role !== "customer" && (
                      <td className="py-3.5 px-3 border-l-[1px] border-slate-100 font-semibold" onClick={(e) => e.stopPropagation()}>
                         <Link 
                           to={`${base}/customers/${encodeURIComponent(item.customerName || '')}`}
                           className="text-corporate-blue hover:underline font-bold"
                         >
                           {item.customerName}
                         </Link>
                      </td>
                    )}

                    {/* Assigned Technician */}
                    <td className="py-3.5 px-3 border-l-[1px] border-slate-100" onClick={(e) => e.stopPropagation()}>
                      {item.technicianAssigned && item.technicianAssigned !== "غير مسند" ? (
                        <Link 
                          to={`${base}/technicians/${encodeURIComponent(item.technicianAssigned)}`}
                          className="text-corporate-blue hover:underline bg-slate-100 border-[1px] border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-800 rounded-none"
                        >
                          {item.technicianAssigned}
                        </Link>
                      ) : (
                        <span className="text-slate-600 bg-slate-50 border border-slate-200 px-2 py-0.5 text-[10px] font-semibold">
                          {role === "customer" ? "تحت التغطية والدعم" : "غير مسند"}
                        </span>
                      )}
                    </td>

                    {/* Warranty Status */}
                    <td className="py-3.5 px-3 border-l-[1px] border-slate-100">
                      {calculateWarrantyInfo(item.purchaseDate, item.warrantyMonths).free ? (
                        <span className="bg-emerald-50 text-emerald-700 border-[1px] border-emerald-300 font-black px-2.5 py-1 text-[11px] rounded-none inline-flex items-center gap-1">
                          <Shield size={12} />
                          <span>سارٍ</span>
                        </span>
                      ) : (
                        <span className="bg-red-50 text-red-700 border-[1px] border-red-300 font-black px-2.5 py-1 text-[11px] rounded-none inline-flex items-center gap-1">
                          <ShieldAlert size={12} />
                          <span>منتهٍ</span>
                        </span>
                      )}
                    </td>

                    {/* Failures / Maintenance Counts */}
                    <td className="py-3.5 px-3 border-l-[1px] border-slate-100 text-center ">
                      <span className="text-red-600 font-bold">{getItemFailuresCount(item)} أعطال</span>
                      <span className="text-slate-300 mx-1.5">|</span>
                      <span className="text-emerald-600 font-bold">{getItemMaintenanceCount(item)} صيانات</span>
                    </td>

                    {/* Last Visit */}
                    <td className="py-3.5 px-3 border-l-[1px] border-slate-100  text-[10px] text-slate-500 font-semibold">
                      {item.lastVisit}
                    </td>

                    {/* Actions Column */}
                    <td className="py-3.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-center gap-1.5 flex-wrap">
                        {role === "admin" && item.isApproved === false && (
                          <button
                            onClick={(e) => handleApproveEquipment(item, e)}
                            className="w-8 h-8 rounded-full flex items-center justify-center border bg-emerald-600  hover:bg-emerald-700 text-white text-[10px] font-bold px-2 py-1 cursor-pointer"
                            title="موافقة واعتماد المعدة"
                          >
                            <BadgeCheck size={16} />
                          </button>
                        )}
                        <button
                          onClick={() => setActiveDetails(item)}
                          className="w-8 h-8 rounded-full flex items-center justify-center border bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800 transition-all cursor-pointer"
                          title="عرض التفاصيل"
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          onClick={() => setEditingItem({ ...item })}
                          className="w-8 h-8 rounded-full flex items-center justify-center border bg-slate-100 hover:bg-blue-600 hover:text-white border-slate-300 hover:border-blue-600 text-slate-800 transition-all cursor-pointer"
                          title="تعديل"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          onClick={(e) => handleDelete(item, e)}
                          className="w-8 h-8 rounded-full bg-red-600 text-white flex items-center justify-center border bg-red-50 hover:bg-red-600 hover:text-white border-red-200 hover:border-red-600 text-red-650 transition-all cursor-pointer"
                          title="حذف"
                        >
                          <Trash2 size={16} />
                        </button>
                        <button
                          onClick={(e) => handleMaintenanceRequest(item, e)}
                          className="w-8 h-8 rounded-full flex items-center justify-center border bg-slate-100 hover:bg-emerald-600 hover:text-white border-slate-300 hover:border-emerald-600 text-slate-800 transition-all cursor-pointer"
                          title="طلب صيانة"
                        >
                          <Wrench size={16} />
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

      {/* SIDE DRAWER: Equipment Details (درج جانبي من اليسار) */}
      {activeDetails && (
        <div 
          onClick={() => setActiveDetails(null)} 
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px] z-50 flex justify-end cursor-pointer"
        >
          <div 
            onClick={(e) => e.stopPropagation()} 
            className="bg-white border-l-[1px] border-slate-300 h-full w-full max-w-lg shadow-2xl p-6 text-right flex flex-col justify-between overflow-y-auto space-y-6 select-text animate-in slide-in-from-left duration-300 cursor-default"
          >
            <div className="flex items-center justify-between border-b-[1px] border-slate-200 pb-3">
              <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Wrench size={18} className="text-corporate-blue" />
                ملف بيانات المعدة الفني والأصل الميداني
              </h4>
              <button onClick={() => setActiveDetails(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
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
                        {role === "admin" && activeDetails .isApproved === false && (
                          <button
                            onClick={(e) => handleApproveEquipment(activeDetails , e)}
                            className="w-8 h-8 bg-emerald-600 rounded-full hover:bg-emerald-700 text-white text-[10px] font-bold px-2 py-1 rounded-none cursor-pointer transition-all shrink-0"
                            title="اعتماد المعدة"
                          >
                            <BadgeCheck size={16} />
                          </button>
                        )}
                                      <button
                onClick={() => {
                  const targetId = activeDetails.id || activeDetails.serial;
                  const base = basePath || (role === "admin" ? "/admin/dashboard" : role === "technician" ? "/tech/dashboard" : "/customer/dashboard");
                  setActiveDetails(null);
                  navigate(`${base}/equipment/${encodeURIComponent(targetId)}/report`);
                }}
                className="bg-corporate-blue rounded-full hover:bg-blue-700 text-white font-bold px-4 py-2 text-xs rounded-none cursor-pointer transition-colors flex items-center gap-2 shadow-xs"
              title="فتح ملف المعدة الكامل"
              >
                <FileText size={16} />
              </button>
                        <button
                          onClick={() => setEditingItem({ ...activeDetails  })}
                          className="w-8 h-8 rounded-full flex items-center justify-center border bg-slate-100 hover:bg-blue-600 hover:text-white border-slate-300 hover:border-blue-600 text-slate-800 transition-all cursor-pointer"
                          title="تعديل"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          onClick={(e) => handleDelete(activeDetails , e)}
                          className="w-8 h-8 rounded-full flex items-center justify-center border bg-red-50 hover:bg-red-600 hover:text-white border-red-200 hover:border-red-600 text-red-650 transition-all cursor-pointer"
                          title="حذف"
                        >
                          <Trash2 size={16} />
                        </button>
                        <button
                          onClick={(e) => handleMaintenanceRequest(activeDetails , e)}
                          className="w-8 h-8 rounded-full flex items-center justify-center border bg-slate-100 hover:bg-emerald-600 hover:text-white border-slate-300 hover:border-emerald-600 text-slate-800 transition-all cursor-pointer"
                          title="طلب صيانة"
                        >
                          <Wrench size={16} />
                        </button>
</div>
</div>
</div>
</div>
            <div className="grid grid-cols-1 gap-6 text-xs font-semibold text-slate-700">
              {/* Technical Specifications Column */}
              <div className="bg-slate-50 border-[1px] border-slate-200 p-4 space-y-3">
                <h5 className="text-[11px] font-black text-slate-900 border-b-[1px] border-slate-200/60 pb-2 flex items-center gap-1.5">
                  <span className="w-1 h-2 bg-corporate-blue"></span>
                  البطاقة الفنية الأساسية للأصل
                </h5>
                <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                  <span className="text-slate-500">طراز المعدة:</span>
                  <span className="text-slate-900 font-bold">{activeDetails.name}</span>
                </div>
                <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                  <span className="text-slate-500">الرقم التسلسلي (S/N):</span>
                  <span className="text-slate-900  font-bold">{activeDetails.serial}</span>
                </div>
                {role !== "customer" && (
                  <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                    <span className="text-slate-500">العميل المالك الحالي:</span>
                    <span className="text-slate-900 font-bold">{activeDetails.customerName}</span>
                  </div>
                )}
                <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                  <span className="text-slate-500">الفني المسؤول المباشر:</span>
                  <span className="text-slate-900 font-bold">
                    {activeDetails.technicianAssigned && activeDetails.technicianAssigned !== "غير مسند"
                      ? activeDetails.technicianAssigned
                      : role === "customer" ? "تحت التغطية والدعم الفني" : "غير مسند"}
                  </span>
                </div>
                <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                  <span className="text-slate-500">تاريخ الشراء الأساسي:</span>
                  <span className="text-slate-900 ">{activeDetails.purchaseDate}</span>
                </div>
                <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                  <span className="text-slate-500">فترة عقد الضمان الأصلي:</span>
                  <span className="text-slate-900">{activeDetails.warrantyMonths} شهراً</span>
                </div>
                {(() => {
                  const drawerCalc = calculateWarrantyInfo(activeDetails.purchaseDate, activeDetails.warrantyMonths, activeDetails.warrantyStatus);
                  return (
                    <>
                      <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                        <span className="text-slate-500">تاريخ انتهاء الضمان:</span>
                        <span className="text-slate-900 font-extrabold">{drawerCalc.endDate}</span>
                      </div>
                      <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                        <span className="text-slate-550">متبقي الضمان الحالي:</span>
                        <span className={`font-bold ${drawerCalc.free ? "text-emerald-700" : "text-red-600"}`}>
                          {drawerCalc.remaining}
                        </span>
                      </div>
                      
                      {/* Visual Warranty Progress Bar */}
                      <div className="space-y-1.5 border-b-[1px] border-slate-200/50 pb-2">
                        <div className="flex justify-between items-center">
                          <span className="text-slate-500">سريان التغطية:</span>
                          <span className={`px-2.5 py-0.5 border-[1px] text-[10px] font-bold ${
                            drawerCalc.free ? "bg-emerald-50 text-emerald-700 border-emerald-300" : "bg-red-50 text-red-600 border-red-300"
                          }`}>
                            {drawerCalc.status === "سارٍ" ? "✔ تحت التغطية المجانية" : "⚠ الضمان منتهٍ"}
                          </span>
                        </div>
                        {drawerCalc.free && (
                          <div className="space-y-1 pt-1">
                            <div className="w-full h-2 bg-slate-100 border-[1px] border-slate-200 rounded-full overflow-hidden">
                              <div 
                                className="h-full bg-emerald-500 transition-all duration-500"
                                style={{ width: `${drawerCalc.percentage}%` }}
                              />
                            </div>
                            <div className="flex justify-between text-[9px] text-slate-400 font-bold">
                              <span>ينتهي في: {drawerCalc.endDate}</span>
                              <span>المدة الأصلية: {activeDetails.warrantyMonths || 24} شهراً</span>
                            </div>
                          </div>
                        )}
                      </div>
                    </>
                  );
                })()}
                <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                  <span className="text-slate-500">سعر المعدة الأساسي:</span>
                  <span className="text-emerald-700 font-bold">{activeDetails.price || "150,000 ر.س"}</span>
                </div>
                <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                  <span className="text-slate-500">إجمالي البلاغات والأعطال:</span>
                  <span className="text-red-600 font-bold">{getItemFailuresCount(activeDetails)} أعطال مسجلة</span>
                </div>
                <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                  <span className="text-slate-500">إجمالي الزيارات والوقائية المنجزة:</span>
                  <span className="text-emerald-600 font-bold">{getItemMaintenanceCount(activeDetails)} صيانات</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500">آخر فحص فني ميداني:</span>
                  <span className="text-slate-900 ">{activeDetails.lastVisit || "لم يسجل فحص مؤخراً"}</span>
                </div>
              </div>

              {/* Customers list who own/have this equipment */}
              <div className="bg-blue-50/60 border-[1px] border-blue-200 p-4 space-y-3">
                <h5 className="text-[11px] font-black text-slate-900 border-b-[1px] border-blue-200/80 pb-2 flex items-center gap-1.5">
                  <User size={14} className="text-corporate-blue" />
                  العملاء المسجلين بحوزتهم هذا الطراز/المعدة
                </h5>
                {(() => {
                  const matchingCusts = customers.filter(c => 
                    c.company === activeDetails.customerName ||
                    (c.purchasedEquipment && c.purchasedEquipment.some(pe => pe.includes(activeDetails.name) || pe.includes(activeDetails.serial)))
                  );
                  if (matchingCusts.length === 0) {
                    return <p className="text-[11px] text-slate-500">لا يوجد عملاء إضافيين مسجلين بحوزتهم هذه المعدة.</p>;
                  }
                  return (
                    <ul className="space-y-2 text-xs divide-y divide-blue-100/80">
                      {matchingCusts.map(c => (
                        <li key={c.id} className="pt-2 first:pt-0 flex items-center justify-between">
                          <div>
                            <Link to={`/customers/${encodeURIComponent(c.company)}`} className="text-corporate-blue font-bold hover:underline">
                              {c.company}
                            </Link>
                            <span className="text-[10px] text-slate-500 block">جهة الاتصال: {c.name}</span>
                          </div>
                          <span className="text-[10px] text-slate-600  bg-white border border-blue-200 px-2 py-0.5">{c.phone}</span>
                        </li>
                      ))}
                    </ul>
                  );
                })()}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t-[1px] border-slate-200 gap-2">
              <button
                onClick={() => {
                  const targetId = activeDetails.id || activeDetails.serial;
                  const base = basePath || (role === "admin" ? "/admin/dashboard" : role === "technician" ? "/tech/dashboard" : "/customer/dashboard");
                  setActiveDetails(null);
                  navigate(`${base}/equipment/${encodeURIComponent(targetId)}/report`);
                }}
                className="bg-corporate-blue hover:bg-blue-700 text-white font-bold px-4 py-2 text-xs rounded-none cursor-pointer transition-colors flex items-center gap-2 shadow-xs"
              >
                <FileText size={14} />
                <span>فتح ملف المعدة الكامل</span>
              </button>
              <button
                onClick={() => setActiveDetails(null)}
                className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-4 py-2 text-xs rounded-none cursor-pointer transition-colors"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* POPUP MODAL: Edit Equipment (تعديل المعدة) */}
      {editingItem && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px] z-50 flex items-center justify-center p-4">
          <div className="bg-white border-[1px] border-slate-300 w-full max-w-lg rounded-none shadow-none p-6 text-right space-y-6">
            <div className="flex items-center justify-between border-b-[1px] border-slate-200 pb-3">
              <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Edit2 size={18} className="text-corporate-blue" />
                تعديل بيانات المعدة والأصل
              </h4>
              <button onClick={() => setEditingItem(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4 text-xs font-semibold text-slate-700">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-slate-700 mb-1.5">طراز المعدة:</label>
                  <input
                    type="text"
                    required
                    value={editingItem.name}
                    onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1.5">الرقم التسلسلي (S/N):</label>
                  <input
                    type="text"
                    required
                    value={editingItem.serial}
                    onChange={(e) => setEditingItem({ ...editingItem, serial: e.target.value })}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white  text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1.5">السعر:</label>
                  <input
                    type="text"
                    placeholder="مثال: 150,000 ر.س"
                    value={editingItem.price || ""}
                    onChange={(e) => setEditingItem({ ...editingItem, price: e.target.value })}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800 font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-700 mb-1.5">العميل المالك الحالي:</label>
                  <SearchableSelect
                    options={["غير محدد (معدة بالمستودع)", ...customers.map(c => c.company)]}
                    placeholder="اختر العميل المالك أو ربط بالمستودع..."
                    value={editingItem.customerName}
                    onChange={(val) => setEditingItem({ ...editingItem, customerName: val })}
                  />
                </div>
                {/* <div>
                  <label className="block text-slate-700 mb-1.5">الفني المسؤول المباشر:</label>
                  <SearchableSelect
                    options={["غير مسند", ...technicians.map(t => t.name)]}
                    placeholder="اختر الفني المسند..."
                    value={editingItem.technicianAssigned}
                    onChange={(val) => setEditingItem({ ...editingItem, technicianAssigned: val })}
                  />
                </div> */}
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-700 mb-1.5">حالة الضمان:</label>
                  <select
                    value={editingItem.warrantyStatus}
                    onChange={(e) => setEditingItem({ ...editingItem, warrantyStatus: e.target.value })}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-2 focus:outline-none focus:bg-white text-slate-800 cursor-pointer font-bold"
                  >
                    <option value="سارٍ">سارٍ</option>
                    <option value="منتهٍ">منتهٍ</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 mb-1.5">مدة الضمان (شهر):</label>
                  <input
                    type="number" min="1" max="120"
                    value={editingItem.warrantyMonths || 24}
                    onChange={(e) => setEditingItem({ ...editingItem, warrantyMonths: parseInt(e.target.value) || 24 })}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-2 focus:outline-none focus:bg-white text-slate-800 font-bold"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1.5">تاريخ الشراء:</label>
                  <input
                    type="date"
                    value={editingItem.purchaseDate || ""}
                    onChange={(e) => setEditingItem({ ...editingItem, purchaseDate: e.target.value })}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-2 focus:outline-none focus:bg-white text-slate-800"
                  />
                </div>
              </div>

              {/* Dynamic Live Warranty Calculation Preview */}
              {(() => {
                const calc = calculateWarrantyInfo(editingItem.purchaseDate, editingItem.warrantyMonths, editingItem.warrantyStatus);
                const isExpired = calc.status === "منتهٍ";
                return (
                  <div className={`p-3 border text-xs font-bold space-y-1.5 ${
                    isExpired ? "bg-red-50 border-red-200 text-red-800" : "bg-emerald-50 border-emerald-200 text-emerald-800"
                  }`}>
                    <div className="flex items-center justify-between">
                      <span className="font-black">حساب الضمان التلقائي للنظام: {isExpired ? "🔴 الضمان منتهٍ (خارج التغطية)" : "🟢 الضمان سارٍ (مغطى مجاناً)"}</span>
                      <span>تاريخ الانتهاء: {calc.endDate}</span>
                    </div>
                    <p className="text-[11px] font-semibold">{calc.remaining}</p>
                  </div>
                );
              })()}

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-slate-700 mb-1.5">عدد الأعطال:</label>
                  <input
                    type="number"
                    value={editingItem.failuresCount}
                    onChange={(e) => setEditingItem({ ...editingItem, failuresCount: parseInt(e.target.value) || 0 })}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1.5">عدد الصيانات:</label>
                  <input
                    type="number"
                    value={editingItem.maintenanceCount}
                    onChange={(e) => setEditingItem({ ...editingItem, maintenanceCount: parseInt(e.target.value) || 0 })}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1.5">آخر زيارة:</label>
                  <input
                    type="text"
                    value={editingItem.lastVisit}
                    onChange={(e) => setEditingItem({ ...editingItem, lastVisit: e.target.value })}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800 "
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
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

      {/* POPUP MODAL: Add Equipment (إضافة معدة جديدة) */}
      {showAddForm && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px] z-50 flex items-center justify-center p-4">
          <div className="bg-white border-[1px] border-slate-300 w-full max-w-lg rounded-none shadow-none p-6 text-right space-y-6">
            <div className="flex items-center justify-between border-b-[1px] border-slate-200 pb-3">
              <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Plus size={18} className="text-corporate-blue" />
                إضافة معدة / أصل ميداني جديد
              </h4>
              <button onClick={() => setShowAddForm(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-4 text-xs font-semibold text-slate-700">
              {role === "customer" && (
                <div className="bg-blue-50 border border-blue-200 p-3 text-[11px] text-blue-900 leading-relaxed font-semibold">
                  ℹ️ <b>تنبيه هام للعميل:</b> يرجى اختيار طراز المعدة المضافة بسجلات الإدارة وإدخال الرقم التسلسلي (S/N) الخاص بآلتك. الأسعار وفترات الضمان وبنود الخدمة <b>تخضع حصرياً لمراجعة وتأكيد الإدارة العامة</b> عند تفعيل الطلب.
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-slate-700 mb-1.5">طراز وموديل المعدة: <span className="text-red-500">*</span></label>
                  {role === "customer" ? (
                    <SearchableSelect
                      options={Array.from(new Set((equipment || []).map(e => e.name).filter(Boolean)))}
                      placeholder="اختر طراز المعدة من المعدات المضافة بالإدارة..."
                      value={newItem.name}
                      onChange={(val) => setNewItem({ ...newItem, name: val })}
                      required
                    />
                  ) : (
                    <input
                      type="text"
                      required
                      placeholder="مثال: XCMG QY50KA"
                      value={newItem.name}
                      onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
                      className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white focus:border-corporate-blue text-slate-800"
                    />
                  )}
                </div>
                <div>
                  <label className="block text-slate-700 mb-1.5">الرقم التسلسلي (S/N): <span className="text-red-500">*</span></label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: XCM2024-001"
                    value={newItem.serial}
                    onChange={(e) => setNewItem({ ...newItem, serial: e.target.value })}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white focus:border-corporate-blue text-slate-800 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1.5">سعر المعدة (ر.س):</label>
                  <input
                    type="text"
                    disabled={role === "customer"}
                    placeholder={role === "customer" ? "تحدده الإدارة عند الاعتماد" : "مثال: 150,000 ر.س"}
                    value={role === "customer" ? "خاضع لتقييم الإدارة" : newItem.price}
                    onChange={(e) => setNewItem({ ...newItem, price: e.target.value })}
                    className={`w-full border-[1px] border-slate-300 rounded-none py-1.5 px-3 font-bold text-slate-800 ${
                      role === "customer" ? "bg-slate-100 text-slate-500 cursor-not-allowed" : "bg-slate-50 focus:bg-white focus:border-corporate-blue"
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-700 mb-1.5">العميل المالك الحالي:</label>
                  {role === "admin" ? (
                    <SearchableSelect
                      options={["غير محدد (معدة بالمستودع)", ...customers.map(c => c.company)]}
                      placeholder="اختر العميل أو اتركها خالية لربطها لاحقاً بالمستودع..."
                      value={newItem.customerName}
                      onChange={(val) => setNewItem({ ...newItem, customerName: val })}
                    />
                  ) : (
                    <input
                      type="text"
                      disabled
                      readOnly
                      value={userCompany}
                      className="w-full bg-slate-100 border-[1px] border-slate-300 rounded py-1.5 px-3 text-slate-700 font-bold cursor-not-allowed"
                    />
                  )}
                </div>
                {/* {role === "admin" && (
                  <div>
                    <label className="block text-slate-700 mb-1.5">الفني المسؤول:</label>
                    <SearchableSelect
                      options={["غير مسند", ...technicians.map(t => t.name)]}
                      placeholder="ابحث عن الفني..."
                      value={newItem.technicianAssigned}
                      onChange={(val) => setNewItem({ ...newItem, technicianAssigned: val })}
                    />
                  </div>
                )} */}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-700 mb-1.5">تاريخ الشراء:</label>
                  <input
                    type="date"
                    value={newItem.purchaseDate}
                    onChange={(e) => setNewItem({ ...newItem, purchaseDate: e.target.value })}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1.5">حالة الضمان:</label>
                  <select
                    disabled={role === "customer"}
                    value={newItem.warrantyStatus}
                    onChange={(e) => setNewItem({ ...newItem, warrantyStatus: e.target.value })}
                    className={`w-full border-[1px] border-slate-300 rounded-none py-1.5 px-3 text-slate-800 ${
                      role === "customer" ? "bg-slate-100 text-slate-500 cursor-not-allowed font-bold" : "bg-slate-50 cursor-pointer"
                    }`}
                  >
                    <option value="سارٍ">سارٍ (ضمان الشركة المعتمد)</option>
                    <option value="منتهٍ">منتهٍ</option>
                  </select>
                </div>
              </div>

              {role === "admin" && (
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-slate-700 mb-1.5">مدة الضمان (شهر):</label>
                    <input
                      type="number"
                      min="0"
                      value={newItem.warrantyMonths}
                      onChange={(e) => setNewItem({ ...newItem, warrantyMonths: parseInt(e.target.value) || 0 })}
                      className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 mb-1.5">عدد الأعطال:</label>
                    <input
                      type="number"
                      min="0"
                      value={newItem.failuresCount}
                      onChange={(e) => setNewItem({ ...newItem, failuresCount: parseInt(e.target.value) || 0 })}
                      className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 mb-1.5">عدد الصيانات:</label>
                    <input
                      type="number"
                      min="0"
                      value={newItem.maintenanceCount}
                      onChange={(e) => setNewItem({ ...newItem, maintenanceCount: parseInt(e.target.value) || 0 })}
                      className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800"
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-3 border-t-[1px] border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="bg-white hover:bg-slate-50 border-[1px] border-slate-300 text-slate-800 px-4 py-2 rounded-none transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="bg-slate-900 hover:bg-corporate-blue text-white font-bold px-5 py-2 rounded-none border-[1px] border-slate-800 hover:border-corporate-blue transition-colors cursor-pointer"
                >
                  إضافة المعدة
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(eqToDelete)}
        title="حذف معدة من الأسطول"
        message={`هل أنت متأكد من حذف المعدة: ${eqToDelete?.name} (S/N: ${eqToDelete?.serial})؟ سيتم حذف جميع البلاغات المرتبطة بها وإخراجها من أسطول العميل نهائياً.`}
        onConfirm={async () => {
          const targetSerial = eqToDelete?.serial;
          const targetName = eqToDelete?.name;
          const targetId = eqToDelete?.id;

          // 1. Remove from React state
          setEquipment(prev => prev.filter(x => x.id !== targetId && x.serial !== targetSerial));

          // 2. Remove from local created_equipment storage
          try {
            const storedEq = JSON.parse(localStorage.getItem("created_equipment") || "[]");
            const filtered = storedEq.filter(x => x.id !== targetId && x.serial !== targetSerial);
            localStorage.setItem("created_equipment", JSON.stringify(filtered));
          } catch (err) {
            console.warn("Notice deleting from created_equipment storage:", err);
          }

          // 3. Delete from Supabase equipment table
          if (supabase) {
            try {
              if (targetId) {
                await supabase.from("equipment").delete().eq("id", targetId);
              } else if (targetSerial) {
                await supabase.from("equipment").delete().eq("serial", targetSerial);
              }
            } catch (dbErr) {
              console.warn("Supabase equipment delete notice:", dbErr);
            }
          }

          // 4. Cascade delete all tickets linked to this equipment (state only)
          if (setTickets) {
            setTickets(prev => prev.filter(t => t.serial !== targetSerial && t.equipmentName !== targetName));
          }

          setEqToDelete(null);
          if (activeDetails && (activeDetails.id === targetId || activeDetails.serial === targetSerial)) {
            setActiveDetails(null);
          }
          toast("تم حذف المعدة نهائياً وإخراجها من أسطول العميل بنجاح.", "info");
        }}
        onCancel={() => setEqToDelete(null)}
        confirmText="تأكيد حذف المعدة والبلاغات"
      />
    </div>
  );
}



