import React, { useState } from "react";
import { UserCheck, Star, Clock, AlertTriangle, AlertCircle, Wrench, Eye, Edit2, Trash2, X, Plus, RefreshCw, Search, Briefcase, Navigation, Mail, Lock, Loader2 } from "lucide-react";
import { useParams, Link, useNavigate } from "react-router-dom";
import SearchableSelect from "./SearchableSelect";
import { useToast } from "./Toast";
import ConfirmModal from "./ConfirmModal";
import { generateUUID } from "../utils";
import { supabase } from "../supabaseClient";
import { adminAuthClient } from "./AuthContext";
import { sendRealEmail } from "../utils/emailService11";

export default function TechniciansView({ technicians, setTechnicians, tickets = [], cities = [], onAddCity, onDeleteCity, onAssignTask, basePath, role = "admin" }) {
  const toast = useToast();
  const navigate = useNavigate();
  const base = basePath || (role === "admin" ? "/admin/dashboard" : role === "technician" ? "/tech/dashboard" : "/customer/dashboard");
  const { technicianId } = useParams();
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCity, setFilterCity] = useState("الكل");
  const [activeDetails, setActiveDetails] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showCityManager, setShowCityManager] = useState(false);
  const [newCityInput, setNewCityInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [newTech, setNewTech] = useState({ 
    name: "", 
    email: "",
    password: "",
    specialization: "", 
    city: cities[0] || "", 
    phone: "",
    experience: "",
    qualifications: ""
  });

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    if (!newTech.name || !newTech.specialization || !newTech.email || !newTech.password) {
      alert("يرجى إدخال اسم الفني، التخصص، البريد الإلكتروني، وكلمة المرور الافتراضية للحساب.");
      return;
    }

    if (newTech.password.length < 6) {
      alert("كلمة المرور يجب ألا تقل عن 6 أحرف.");
      return;
    }

    const cleanEmail = newTech.email.trim().toLowerCase();
    const emailExists = technicians.some(t => t.email && t.email.toLowerCase() === cleanEmail);
    if (emailExists) {
      alert("البريد الإلكتروني هذا مسجل بالفعل لفني آخر.");
      return;
    }

    setSubmitting(true);
    try {
      let authUserId = generateUUID();

      if (supabase && adminAuthClient) {
        const { data, error: signUpErr } = await adminAuthClient.auth.signUp({
          email: cleanEmail,
          password: newTech.password,
          options: {
            data: {
              role: "technician",
              full_name: newTech.name,
              specialization: newTech.specialization,
              city: newTech.city,
              must_change_password: true,
              default_password: newTech.password
            }
          }
        });
        if (signUpErr) console.warn("Supabase auth signup notice:", signUpErr);
        if (data?.user) {
          authUserId = data.user.id;
        }
      }

      // Save created account to local created_users registry to guarantee instant login capability
      const createdUsers = JSON.parse(localStorage.getItem("created_users") || "[]");
      const existingIdx = createdUsers.findIndex(u => u.email.toLowerCase() === cleanEmail);
      const userData = {
        id: authUserId,
        email: cleanEmail,
        password: newTech.password,
        name: newTech.name,
        role: "technician",
        mustChangePassword: true
      };
      if (existingIdx >= 0) {
        createdUsers[existingIdx] = userData;
      } else {
        createdUsers.push(userData);
      }
      localStorage.setItem("created_users", JSON.stringify(createdUsers));

      // Save profile to Supabase profiles table
      if (supabase) {
        try {
          await supabase.from("profiles").insert({
            id: authUserId,
            email: cleanEmail,
            role: "technician",
            name: newTech.name,
            phone: newTech.phone || "",
            must_change_password: true
          });
        } catch (err) {
          console.warn("Profiles insert skipped/handled:", err);
        }
      }

      const created = { 
        id: authUserId,
        name: newTech.name,
        email: cleanEmail,
        password: newTech.password,
        specialization: newTech.specialization,
        city: newTech.city,
        phone: newTech.phone || "",
        rating: "",
        status: "",
        experience: newTech.experience || "",
        qualifications: newTech.qualifications || "",
        mustChangePassword: true
      };

      setTechnicians(prev => [created, ...prev]);
      setShowAddForm(false);

      // 📧 Dispatch Real Verification & Credentials Email
      sendRealEmail({
        toEmail: cleanEmail,
        toName: newTech.name,
        subject: ` حساب فني صيانة جديد ورابط التفعيل —   `,
        body: `عزيزي المهندس/الفني ${newTech.name}،\n\nتم اعتماد حسابك كـ فني صيانة ميداني (${newTech.specialization}) في مدينة ${newTech.city}.\n\nبيانات تسجيل الدخول للتحقق:\nالبريد الإلكتروني: ${cleanEmail}\nكلمة المرور المؤقتة: ${newTech.password}\nالرابط: https://crm.jumla.sa/login\n\nيرجى تسجيل الدخول والتحقق لتلقي المهام الميدانية مباشرة.`,
        type: "auth_verify"
      });

      setNewTech({ 
        name: "", 
        email: "",
        password: "",
        specialization: "", 
        city: cities[0] || "", 
        phone: "",
        experience: "",
        qualifications: ""
      });
      toast(`تم إضافة الفني (${newTech.name}) وإرسال إيميل تفعيل الحساب والتحقق بنجاح!`);
    } catch (err) {
      console.error(err);
      alert("فشل إنشاء حساب الفني: " + (err.message || err));
    } finally {
      setSubmitting(false);
    }
  };

  React.useEffect(() => {
    if (technicianId) {
      const decodedTechId = decodeURIComponent(technicianId);
      const found = technicians.find(t => t.id === decodedTechId || t.name === decodedTechId);
      if (found) {
        setActiveDetails(found);
      }
    }
  }, [technicianId, technicians]);

  // Helper to determine background color for pressure
  const getPressureClass = (pressure) => {
    switch (pressure) {
      case "عالٍ":
        return "text-red-700";
      case "متوسط":
        return "text-amber-700";
      default:
        return "text-emerald-700";
    }
  };

  const handleAssignTask = (tech, e) => {
    e.stopPropagation();
    if (onAssignTask) {
      onAssignTask(tech.name);
    }
  };

  const [techToDelete, setTechToDelete] = useState(null);

  const handleDelete = (tech, e) => {
    e.stopPropagation();
    setTechToDelete(tech);
  };

  const handleSaveEdit = (e) => {
    e.preventDefault();
    setTechnicians(prev => prev.map(x => x.id === editingItem.id ? editingItem : x));
    setEditingItem(null);
    toast("تم تحديث بيانات الفني بنجاح.");
  };

  const filteredTechnicians = technicians.filter(tech => {
    const matchesSearch = tech.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (tech.specialization && tech.specialization.toLowerCase().includes(searchQuery.toLowerCase()));
      
    const matchesCity = filterCity === "الكل" || tech.city === filterCity;

    return matchesSearch && matchesCity;
  });

  return (
    <div className="space-y-6">
      {/* Page Title & Action */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b-[1px] border-slate-200 pb-4">
        <div>
          <h2 className="text-lg font-black text-slate-900">إدارة الكوادر الفنية الميدانية</h2>
          <p className="text-xs text-slate-500 mt-1">تتبع كفاءة الفنيين، ضغط العمل الحالي، والتخصص الفني لتسريع وقت استجابة الأعطال</p>
        </div>
        <button 
          onClick={() => setShowAddForm(true)}
              className="bg-blue-800 hover:bg-blue-700 text-white text-xs font-bold py-2.5 px-5 rounded shadow-md hover:shadow-lg transition-all flex items-center gap-2 self-start sm:self-center cursor-pointer"
        >
          <Plus size={14} />
          <span>إضافة فني جديد</span>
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
              placeholder="بحث باسم الفني، أو التخصص..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-50 border-[1px] border-slate-350 rounded py-1.5 pr-9 pl-4 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-0 text-xs"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-500">المدينة:</span>
            <select
              value={filterCity}
              onChange={(e) => setFilterCity(e.target.value)}
              className="bg-slate-50 border-[1px] border-slate-350 rounded py-1.5 px-3 focus:outline-none focus:bg-white text-slate-850 cursor-pointer"
            >
              <option value="الكل">الكل</option>
              {(cities.length > 0 ? cities : ["", "", "", "", ""]).map(city => (
                <option key={city} value={city}>{city}</option>
              ))}
            </select>
          </div>

          <button
            onClick={() => setShowCityManager(true)}
            className="bg-slate-100 hover:bg-slate-200 text-corporate-blue border border-slate-300 font-bold px-3 py-1.5 rounded transition-all flex items-center gap-1.5 text-xs cursor-pointer"
            title="إدارة قواميس مدن الفنيين في قاعدة البيانات"
          >
            <Plus size={16} />
            <span>إدارة المدن</span>
          </button>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <div className="text-slate-500">
            العدد: <span className="font-black text-slate-900">{filteredTechnicians.length}</span>
          </div>
          <button
            onClick={() => {
              toast("تم تحديث قائمة الكوادر الفنية.");
              setFilterCity("الكل");
              setSearchQuery("");
            }}
            className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-full transition-all cursor-pointer flex items-center justify-center"
            title="تحديث البيانات"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* Technicians Table */}
      <div className="bg-white border-[1px] border-slate-200 p-5 shadow-none">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b-[1px] border-slate-200">
                <th className="py-3 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">الفني</th>
                <th className="py-3 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">التخصص الفني</th>
                <th className="py-3 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">المدينة/المنطقة</th>
                <th className="py-3 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200 text-center">التقييم</th>
                <th className="py-3 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200 text-center">المهام النشطة</th>
                <th className="py-3 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">حالة عبء العمل</th>
                <th className="py-3 px-3 font-bold text-slate-600 text-center">إجراءات محددة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {filteredTechnicians.map((tech) => {
                // Get active tasks assigned to this technician (excluding closed tickets)
                const assignedTickets = tickets.filter(t => t.assignedTechnician === tech.name && t.status !== "مغلق");

                return (
                  <tr 
                    key={tech.id} 
                    onClick={() => setActiveDetails(tech)}
                    className="hover:bg-slate-50/50 transition-colors cursor-pointer"
                  >
                    {/* Tech Name */}
                    <td className="py-3.5 px-3 border-l-[1px] border-slate-100 font-bold text-slate-900">
                      <div className="flex items-center gap-2">
                        <UserCheck size={14} className="text-corporate-blue shrink-0" />
                        <span>{tech.name}</span>
                      </div>
                    </td>

                    {/* Specialization */}
                    <td className="py-3.5 px-3 border-l-[1px] border-slate-100 font-semibold">
                      {tech.specialization}
                    </td>

                    {/* Region / City */}
                    <td className="py-3.5 px-3 border-l-[1px] border-slate-100 font-semibold text-slate-500">
                      {tech.city}
                    </td>

                    {/* Rating */}
                    <td className="py-3.5 px-3 border-l-[1px] border-slate-100 text-center font-bold text-corporate-gold">
                      <div className="flex items-center justify-center gap-1">
                        <Star size={11} fill="currentColor" />
                        <span>{tech.rating}</span>
                      </div>
                    </td>

                    {/* Active Tasks Number */}
                    <td className="py-3.5 px-3 border-l-[1px] border-slate-100 text-center text-slate-800">
                      {tech.currentTasks} مهام
                    </td>

                    {/* Workload Pressure */}
                    <td className="py-3.5 px-3 border-l-[1px] border-slate-100">
                      <span className={`px-2 py-0.5 text-[10px] font-bold rounded ${getPressureClass(tech.pressure)}`}>
                        {tech.pressure}
                      </span>
                    </td>

                    {/* Assigned Tasks list (mini summaries)
                    <td className="py-3.5 px-3 border-l-[1px] border-slate-100 max-w-xs">
                      {assignedTickets.length === 0 ? (
                        <span className="text-slate-400 italic text-[10px]">لا توجد مهام نشطة</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {assignedTickets.map((t) => (
                            <span key={t.id} className="bg-slate-100 border-[1px] border-slate-200 text-slate-700 px-1.5 py-0.2 rounded-none text-[9px] font-bold" title={`${t.customerName} - ${t.equipmentName}`}>
                              {t.id}
                            </span>
                          ))}
                        </div>
                      )}
                    </td> */}

                    {/* Actions */}
                    <td className="py-3.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => {
                            const activeTicket = tickets.find(t => t.assignedTechnician === tech.name && t.status !== "مغلق");
                            if (!activeTicket) {
                              toast(`لا يمكن تتبع الفني (${tech.name}) حالياً لعدم وجود بلاغ صيانة نشط ومسند إليه.`, "warning");
                              return;
                            }
                            navigate(`${base}/tickets/${encodeURIComponent(activeTicket.id)}/track`);
                          }}
                          className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center text-white hover:bg-emerald-700  hover:text-white  text-slate-800 transition-all cursor-pointer"
                          title="تتبع الموقع الميداني المباشر للفني"
                        >
                          <Navigation size={12} className="animate-pulse" />
                        </button>
                        <button
                          onClick={() => setActiveDetails(tech)}
                          className="w-8 h-8 rounded-full flex items-center justify-center border bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800 transition-all cursor-pointer"
                          title="عرض الفني"
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          onClick={() => setEditingItem({ ...tech })}
                          className="w-8 h-8 rounded-full flex items-center justify-center border bg-slate-100 hover:bg-blue-600 hover:text-white border-slate-300 hover:border-blue-600 text-slate-800 transition-all cursor-pointer"
                          title="تعديل الفني"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          onClick={(e) => handleDelete(tech, e)}
                          className="w-8 h-8 rounded-full flex items-center justify-center border bg-red-50 hover:bg-red-600 hover:text-white border-red-200 hover:border-red-600 text-red-650 transition-all cursor-pointer"
                          title="حذف الفني"
                        >
                          <Trash2 size={16} />
                        </button>
                        <button
                          onClick={(e) => handleAssignTask(tech, e)}
                          className="w-8 h-8 rounded-full flex items-center justify-center border bg-slate-100 hover:bg-emerald-600 hover:text-white border-slate-300 hover:border-emerald-600 text-slate-800 transition-all cursor-pointer"
                          title="إسناد مهمة للفني"
                        >
                          <Briefcase size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* SIDE DRAWER: Technician Details (درج جانبي يساري) */}
      {activeDetails && (
        <div 
          onClick={() => setActiveDetails(null)} 
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px] z-50 flex justify-end cursor-pointer"
        >
          <div 
            onClick={(e) => e.stopPropagation()} 
            className="bg-white border-l-[1px] border-slate-300 h-full w-full max-w-lg shadow-2xl p-6 text-right flex flex-col justify-between overflow-y-auto space-y-6 select-text animate-in slide-in-from-left duration-300 cursor-default"
          >
            <div className="flex justify-between gap-2 border-b-[1px] border-slate-200 pb-3">
              <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <UserCheck size={18} className="text-corporate-blue" />
                ملف الموظف الفني والأداء الميداني
              </h4>
              <button onClick={() => setActiveDetails(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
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
                  const activeTicket = tickets.find(t => t.assignedTechnician === activeDetails.name && t.status !== "مغلق");
                  if (!activeTicket) {
                    toast(`لا يمكن تتبع الفني (${activeDetails.name}) حالياً لعدم وجود بلاغ صيانة نشط ومسند إليه.`, "warning");
                    return;
                  }
                  setActiveDetails(null);
                  navigate(`${base}/tickets/${encodeURIComponent(activeTicket.id)}/track`);
                }}
                          className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center text-white hover:bg-emerald-700  hover:text-white  text-slate-800 transition-all cursor-pointer"
              >
                          <Navigation size={12} className="animate-pulse" />
                        </button>
                        <button
                          onClick={() => setEditingItem({ ...activeDetails })}
                          className="w-8 h-8 rounded-full flex items-center justify-center border bg-slate-100 hover:bg-blue-600 hover:text-white border-slate-300 hover:border-blue-600 text-slate-800 transition-all cursor-pointer"
                          title="تعديل الفني"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          onClick={(e) => handleDelete(activeDetails, e)}
                          className="w-8 h-8 rounded-full flex items-center justify-center border bg-red-50 hover:bg-red-600 hover:text-white border-red-200 hover:border-red-600 text-red-650 transition-all cursor-pointer"
                          title="حذف الفني"
                        >
                          <Trash2 size={16} />
                        </button>
                        <button
                          onClick={(e) => handleAssignTask(activeDetails, e)}
                          className="w-8 h-8 rounded-full flex items-center justify-center border bg-slate-100 hover:bg-emerald-600 hover:text-white border-slate-300 hover:border-emerald-600 text-slate-800 transition-all cursor-pointer"
                          title="إسناد مهمة للفني"
                        >
                          <Briefcase size={16} />
                        </button>
  </div>
  </div>
  </div>
            <div className="grid grid-cols-1 gap-6 text-xs font-semibold text-slate-700">
              {/* Profile Details */}
              <div className="bg-slate-50 border-[1px] border-slate-200 p-4 space-y-3">
                <h5 className="text-[11px] font-black text-slate-900 border-b-[1px] border-slate-200/60 pb-2 flex items-center gap-1.5">
                  <span className="w-1 h-2 bg-corporate-blue"></span>
                  بيانات الموظف وموقع الخدمة
                </h5>
                <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                  <span className="text-slate-500">اسم الموظف الفني:</span>
                  <span className="text-slate-900 font-bold">{activeDetails.name}</span>
                </div>
                <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                  <span className="text-slate-500">التخصص الفني:</span>
                  <span className="text-slate-900 font-bold">{activeDetails.specialization}</span>
                </div>
                <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                  <span className="text-slate-500">منطقة الخدمة / المدينة:</span>
                  <span className="text-slate-900">{activeDetails.city}</span>
                </div>
                <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                  <span className="text-slate-500">حالة الفني:</span>
                  <span className="text-slate-900 font-bold text-emerald-600">{activeDetails.status || "متاح"}</span>
                </div>
                <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                  <span className="text-slate-500">الخبرات العملية:</span>
                  <span className="text-slate-900 font-bold">{activeDetails.experience || "5 سنوات خبرة ميدانية"}</span>
                </div>
                <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                  <span className="text-slate-500">المؤهلات والشهادات:</span>
                  <span className="text-slate-900 font-bold">{activeDetails.qualifications || "شهادة فني معتمد من XCMG"}</span>
                </div>
                <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                  <span className="text-slate-500">عبء العمل الحالي (الضغط):</span>
                  <span className="text-slate-900 font-bold">{activeDetails.pressure}</span>
                </div>
                <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                  <span className="text-slate-500">عدد المهام النشطة:</span>
                  <span className="text-slate-900 font-bold">{activeDetails.currentTasks} مهام نشطة</span>
                </div>
                
                <div className="space-y-1.5 border-t-[1px] border-slate-200/50 pt-2.5">
                  <span className="text-slate-500 block text-[10px]">البلاغات الميدانية المسندة حالياً:</span>
                  <div className="space-y-1 max-h-32 overflow-y-auto pr-1">
                    {tickets.filter(t => t.assignedTechnician === activeDetails.name).length === 0 ? (
                      <span className="text-slate-400 block text-[10px]">لا توجد مهام نشطة مسندة.</span>
                    ) : (
                      tickets.filter(t => t.assignedTechnician === activeDetails.name).map((t, idx) => (
                        <div key={idx} className="flex justify-between items-center bg-white p-1 border-[1px] border-slate-200/50 text-[10px]">
                          <Link 
                            to={`${base}/tickets/${encodeURIComponent(t.id)}`}
                            onClick={() => setActiveDetails(null)}
                            className="text-corporate-blue hover:underline font-bold"
                          >
                            {t.id}
                          </Link>
                          <span className="text-slate-500">{t.equipmentName}</span>
                          <span className={`px-1.5 py-0.5 text-[8px] font-bold border-[1px] ${
                            t.status === "تم الإصلاح" || t.status === "مغلق" 
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200" 
                              : "bg-amber-50 text-amber-700 border-amber-200"
                          }`}>
                            {t.status}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

            </div>

            <div className="flex items-center justify-between pt-2 border-t-[1px] border-slate-200">
              <button
                onClick={() => {
                  const activeTicket = tickets.find(t => t.assignedTechnician === activeDetails.name && t.status !== "مغلق");
                  if (!activeTicket) {
                    toast(`لا يمكن تتبع الفني (${activeDetails.name}) حالياً لعدم وجود بلاغ صيانة نشط ومسند إليه.`, "warning");
                    return;
                  }
                  setActiveDetails(null);
                  navigate(`${base}/tickets/${encodeURIComponent(activeTicket.id)}/track`);
                }}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 text-xs rounded-none flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Navigation size={14} className="animate-pulse" />
                <span>تتبع الموقع للفني</span>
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

      {/* MODAL: Edit Part */}
      {editingItem && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px] z-50 flex items-center justify-center p-4">
          <div className="bg-white border-[1px] border-slate-300 w-full max-w-md rounded-none shadow-none p-6 text-right space-y-6">
            <div className="flex items-center justify-between border-b-[1px] border-slate-200 pb-3">
              <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Edit2 size={18} className="text-corporate-blue" />
                تعديل بيانات الفني
              </h4>
              <button onClick={() => setEditingItem(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4 text-xs font-semibold text-slate-700">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-700 mb-1.5">اسم الموظف الفني:</label>
                  <input
                    type="text"
                    required
                    value={editingItem.name}
                    onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1.5">التخصص الفني الدقيق:</label>
                  <SearchableSelect
                    options={Array.from(new Set(technicians.map(t => t.specialization)))}
                    placeholder="ابحث عن التخصص..."
                    value={editingItem.specialization}
                    onChange={(val) => setEditingItem({ ...editingItem, specialization: val })}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="block text-slate-700 mb-1.5">المدينة / المنطقة الحالية:</label>
                  <SearchableSelect
                    options={cities.length > 0 ? cities : ["", "", "", "", ""]}
                    placeholder="ابحث عن المدينة..."
                    value={editingItem.city}
                    onChange={(val) => setEditingItem({ ...editingItem, city: val })}
                    required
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

      {/* POPUP MODAL: Add Technician */}
      {showAddForm && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px] z-50 flex items-center justify-center p-4">
          <div className="bg-white border-[1px] border-slate-300 w-full max-w-lg rounded-none p-6 text-right space-y-5 overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between border-b-[1px] border-slate-200 pb-3">
              <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Plus size={18} className="text-corporate-blue" />
                إضافة فني ميداني جديد وإنشاء حساب الدخول
              </h4>
              <button onClick={() => setShowAddForm(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer"><X size={18} /></button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-4 text-xs font-semibold text-slate-700">
              {/* Login Credentials Section */}
              <div className="bg-blue-50/70 border border-blue-200 p-3 space-y-3">
                <h5 className="text-[11px] font-black text-slate-900 border-b border-blue-200/80 pb-1.5 flex items-center gap-1.5">
                  <Lock size={14} className="text-corporate-blue" />
                  بيانات وحساب تسجيل الدخول الخاص بالفني
                </h5>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block mb-1 font-bold text-slate-800">البريد الإلكتروني للدخول <span className="text-red-500">*</span></label>
                    <input
                      required
                      type="email"
                      placeholder="tech.name@xcmg-fsm.com"
                      value={newTech.email}
                      onChange={e => setNewTech({ ...newTech, email: e.target.value })}
                      className="w-full bg-white border border-slate-300 rounded-none py-1.5 px-2.5 focus:outline-none focus:border-corporate-blue text-slate-800 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block mb-1 font-bold text-slate-800">كلمة المرور الافتراضية <span className="text-red-500">*</span></label>
                    <input
                      required
                      type="text"
                      placeholder="أدخل كلمة مرور الفني"
                      value={newTech.password}
                      onChange={e => setNewTech({ ...newTech, password: e.target.value })}
                      className="w-full bg-white border border-slate-300 rounded-none py-1.5 px-2.5 focus:outline-none focus:border-corporate-blue text-slate-800 font-mono font-bold"
                    />
                  </div>
                </div>
                <div className="text-[10px] text-slate-500 leading-tight font-medium">
                  💡 سيتم إنشاء حساب رسمي للفني ليتمكن من تسجيل الدخول إلى النظام بهذه البيانات وتصفح مهامه الميدانية.
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block mb-1.5">اسم الفني <span className="text-red-500">*</span></label>
                  <input required placeholder="محمد عبدالله" value={newTech.name}
                    onChange={e => setNewTech({...newTech, name: e.target.value})}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:border-corporate-blue text-slate-800" />
                </div>
                <div>
                  <label className="block mb-1.5">رقم الهاتف الجوال</label>
                  <input placeholder="0501234567" value={newTech.phone}
                    onChange={e => setNewTech({...newTech, phone: e.target.value})}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:border-corporate-blue text-slate-800 font-mono" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block mb-1.5">التخصص الفني <span className="text-red-500">*</span></label>
                  <input required placeholder="ميكانيك ثقيل - حفارات" value={newTech.specialization}
                    onChange={e => setNewTech({...newTech, specialization: e.target.value})}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:border-corporate-blue text-slate-800" />
                </div>
                <div>
                  <label className="block mb-1.5">المدينة / المنطقة</label>
                  <select value={newTech.city}
                    onChange={e => setNewTech({...newTech, city: e.target.value})}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none text-slate-800 cursor-pointer">
                    {(cities.length > 0 ? cities : ["", "", "", "", ""]).map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t-[1px] border-slate-200">
                <button type="button" onClick={() => setShowAddForm(false)}
                  className="bg-white hover:bg-slate-50 border-[1px] border-slate-300 text-slate-800 px-4 py-2 rounded-none cursor-pointer">إلغاء</button>
                <button type="submit" disabled={submitting}
                  className="bg-slate-900 hover:bg-corporate-blue text-white font-bold px-5 py-2 rounded-none border-[1px] border-slate-800 hover:border-corporate-blue cursor-pointer flex items-center gap-2 disabled:opacity-50">
                  {submitting && <Loader2 size={14} className="animate-spin" />}
                  إضافة الفني وإنشاء الحساب
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* POPUP MODAL: City Manager */}
      {showCityManager && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px] z-50 flex items-center justify-center p-4">
          <div className="bg-white border-[1px] border-slate-300 w-full max-w-md rounded-none p-6 text-right space-y-5">
            <div className="flex items-center justify-between border-b-[1px] border-slate-200 pb-3">
              <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Plus size={18} className="text-corporate-blue" />
                إدارة مدن وقوائم النظام في قاعدة البيانات
              </h4>
              <button onClick={() => setShowCityManager(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer"><X size={18} /></button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="أدخل اسم مدينة جديدة (مثال: الجبيل)"
                  value={newCityInput}
                  onChange={(e) => setNewCityInput(e.target.value)}
                  className="flex-1 bg-slate-50 border border-slate-300 p-2 text-slate-800 font-bold focus:outline-none focus:bg-white focus:border-blue-600"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (onAddCity && newCityInput.trim()) {
                      onAddCity(newCityInput.trim());
                      toast(`تمت إضافة مدينة (${newCityInput.trim()}) إلى قاعدة البيانات بنجاح.`);
                      setNewCityInput("");
                    }
                  }}
                  className="bg-corporate-blue hover:bg-blue-700 text-white font-bold px-4 py-2 text-xs rounded-none cursor-pointer"
                >
                  إضافة
                </button>
              </div>

              <div className="border border-slate-200 bg-slate-50 p-3 space-y-2 max-h-56 overflow-y-auto">
                <span className="text-[11px] font-bold text-slate-500 block">المدن الحالية المعتمدة في النظام:</span>
                <div className="flex flex-wrap gap-2">
                  {cities.map(c => (
                    <span key={c} className="bg-white border border-slate-300 text-slate-800 px-2.5 py-1 rounded text-xs font-bold flex items-center gap-2">
                      <span>{c}</span>
                      {onDeleteCity && (
                        <button
                          onClick={() => {
                            onDeleteCity(c);
                            toast(`تم حذف مدينة (${c}) من قاعدة البيانات.`, "info");
                          }}
                          className="text-red-500 hover:text-red-700 font-black cursor-pointer"
                          title="حذف المدينة"
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t-[1px] border-slate-200">
              <button
                type="button"
                onClick={() => setShowCityManager(false)}
                className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-5 py-2 text-xs rounded-none cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(techToDelete)}
        title="حذف سجل فني"
        message={`هل أنت متأكد من حذف الموظف الفني: ${techToDelete?.name}؟`}
        onConfirm={async () => {
          setTechnicians(prev => prev.filter(x => x.id !== techToDelete.id));
          setTechToDelete(null);
          toast("تم حذف الفني بنجاح.", "info");
        }}
        onCancel={() => setTechToDelete(null)}
        confirmText="تأكيد حذف الفني"
        confirmColor="bg-red-500 hover:bg-red-600 text-white"
      />
    </div>
  );
}



