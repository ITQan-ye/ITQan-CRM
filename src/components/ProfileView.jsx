import React, { useState, useEffect } from "react";
import { User, Mail, Phone, MapPin, Building, Lock, ShieldCheck, Save, CheckCircle2, Key, Wrench, Briefcase, Camera } from "lucide-react";
import { useToast } from "./Toast";
import { supabase } from "../supabaseClient";

export default function ProfileView({ role, userName, userEmail, customers, setCustomers, technicians, setTechnicians }) {
  const toast = useToast();

  // Find user details based on role and username/email
  const currentUserObj = React.useMemo(() => {
    if (role === "customer") {
      return (customers || []).find(c => c.email === userEmail || c.name === userName || c.company === userName);
    }
    if (role === "technician") {
      return (technicians || []).find(t => t.email === userEmail || t.name === userName);
    }
    return {
      name: userName || "أمين قحطان",
      company: "إدارة شركة جملة السعودية - XCMG",
      email: userEmail || "admin@jumla.sa",
      phone: "0501234567",
      location: "الرياض - المقر الرئيسي"
    };
  }, [role, userName, userEmail, customers, technicians]);

  const [formData, setFormData] = useState({
    name: "",
    company: "",
    email: "",
    phone: "",
    location: "",
    specialization: "",
    city: ""
  });

  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: ""
  });

  const [isSaving, setIsSaving] = useState(false);
  const [isChangingPass, setIsChangingPass] = useState(false);

  useEffect(() => {
    if (currentUserObj) {
      setFormData({
        name: currentUserObj.name || userName || "",
        company: currentUserObj.company || (role === "admin" ? "شركة جملة السعودية" : ""),
        email: currentUserObj.email || userEmail || "",
        phone: currentUserObj.phone || "0501234567",
        location: currentUserObj.location || "الرياض - المملكة العربية السعودية",
        specialization: currentUserObj.specialization || "هيدروليك وميكانيك",
        city: currentUserObj.city || "الرياض"
      });
    }
  }, [currentUserObj, userName, userEmail, role]);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.phone) {
      toast("يرجى تعبئة الحقول الأساسية المطلوبة.", "warning");
      return;
    }

    setIsSaving(true);
    const cleanEmail = (formData.email || userEmail || "").trim().toLowerCase();

    try {
      // 1. Update React state based on role
      if (role === "customer" && setCustomers) {
        setCustomers(prev => prev.map(c => 
          (c.email?.toLowerCase() === cleanEmail || c.name === userName || c.company === userName)
            ? { ...c, name: formData.name, company: formData.company, phone: formData.phone, location: formData.location }
            : c
        ));
      } else if (role === "technician" && setTechnicians) {
        setTechnicians(prev => prev.map(t => 
          (t.email?.toLowerCase() === cleanEmail || t.name === userName)
            ? { ...t, name: formData.name, phone: formData.phone, specialization: formData.specialization, city: formData.city }
            : t
        ));
      }

      // 2. Update Supabase tables cleanly with email primary key / conflict target
      if (supabase && cleanEmail) {
        try {
          if (role === "customer") {
            await supabase.from("customers").upsert({
              email: cleanEmail,
              name: formData.name,
              company: formData.company,
              phone: formData.phone,
              location: formData.location,
              status: "نشط"
            }, { onConflict: "email" });
          }

          await supabase.from("profiles").upsert({
            email: cleanEmail,
            name: formData.name,
            company: formData.company,
            role: role || "customer"
          }, { onConflict: "email" });
        } catch (err) {
          console.warn("Supabase profile save notice:", err);
        }
      }

      // 3. Update in created_users localStorage
      const createdUsers = JSON.parse(localStorage.getItem("created_users") || "[]");
      const userIdx = createdUsers.findIndex(u => 
        (u.email && cleanEmail && u.email.toLowerCase() === cleanEmail) ||
        u.name === userName ||
        u.company === userName
      );
      if (userIdx >= 0) {
        createdUsers[userIdx] = {
          ...createdUsers[userIdx],
          name: formData.name,
          company: formData.company,
          phone: formData.phone,
          location: formData.location
        };
        localStorage.setItem("created_users", JSON.stringify(createdUsers));
      }

      toast("✅ تم تحديث بيانات البروفايل بنجاح!", "success");
    } catch (err) {
      console.error(err);
      toast("حدث خطأ أثناء حفظ البيانات.", "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!passwordData.newPassword || passwordData.newPassword !== passwordData.confirmPassword) {
      toast("كلمات المرور الجديدة غير متطابقة.", "warning");
      return;
    }
    if (passwordData.newPassword.length < 6) {
      toast("يجب أن تتكون كلمة المرور الجديدة من 6 خانات على الأقل.", "warning");
      return;
    }

    setIsChangingPass(true);
    const cleanEmail = (userEmail || formData.email || "").trim().toLowerCase();

    try {
      // 1. Update Supabase Auth user password
      if (supabase) {
        try {
          const { error } = await supabase.auth.updateUser({ password: passwordData.newPassword });
          if (error) console.warn("Supabase password update notice:", error);
        } catch (sErr) {
          console.warn("Supabase auth update notice:", sErr);
        }
      }

      // 2. Update in created_users localStorage registry for all account types
      const createdUsers = JSON.parse(localStorage.getItem("created_users") || "[]");
      let found = false;
      const updated = createdUsers.map(u => {
        if ((u.email && cleanEmail && u.email.toLowerCase() === cleanEmail) || u.name === userName || u.company === userName) {
          found = true;
          return { ...u, password: passwordData.newPassword, mustChangePassword: false };
        }
        return u;
      });

      if (!found && cleanEmail) {
        updated.push({
          id: `customer-${Date.now()}`,
          email: cleanEmail,
          password: passwordData.newPassword,
          name: formData.name || userName,
          company: formData.company,
          phone: formData.phone,
          role: role || "customer",
          mustChangePassword: false,
          createdByAdmin: false
        });
      }
      localStorage.setItem("created_users", JSON.stringify(updated));

      setPasswordData({ currentPassword: "", newPassword: "", confirmPassword: "" });
      toast("✅ تم تحديث كلمة المرور الخاصة بك بنجاح!", "success");
    } catch (err) {
      console.error(err);
      toast("فشل تغيير كلمة المرور.", "error");
    } finally {
      setIsChangingPass(false);
    }
  };

  const roleTitle = role === "admin" ? "مدير النظام العام" : role === "technician" ? "فني صيانة " : "عميل";
  const roleBadgeColor = role === "admin" ? "bg-purple-100 text-purple-800 border-purple-300" : role === "technician" ? "bg-blue-100 text-blue-800 border-blue-300" : "bg-emerald-100 text-emerald-800 border-emerald-300";

  return (
    <div className="space-y-6 text-slate-700 text-xs select-none" dir="rtl">
      
      {/* Header Card Banner */}
      <div className="bg-slate-900 text-white p-6 rounded-none shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b-4 border-corporate-blue">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 bg-corporate-blue text-white font-black text-xl flex items-center justify-center border-2 border-white rounded-full shadow-md relative">
            {formData.name ? formData.name.split(" ").slice(0, 2).map(x => x[0]).join("") : "م ع"}
            <span className="absolute bottom-0 right-0 bg-emerald-500 w-4 h-4 rounded-full border-2 border-slate-900" title="متصل الآن"></span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-black text-white">{formData.name || userName}</h2>
              <span className={`px-2 py-0.5 text-[10px] font-bold border rounded ${roleBadgeColor}`}>
                {roleTitle}
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1 font-medium">{formData.email}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">{formData.company}</p>
          </div>
        </div>

        <div className="bg-slate-800/80 border border-slate-700 p-3 text-left text-slate-300 font-semibold space-y-1 text-[11px]">
          <div>حالة الحساب: <span className="text-emerald-400 font-bold">✔ نشط ومفعل</span></div>
          <div>صلاحية الوصول: <span className="text-white font-bold">{roleTitle}</span></div>
        </div>
      </div>

      {/* Main Grid: Details Form + Password Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Personal & Account Profile Details (8 Cols) */}
        <div className="lg:col-span-8 bg-white border border-slate-200 p-6 space-y-5 shadow-xs">
          <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <User size={16} className="text-corporate-blue" />
              تعديل البيانات الشخصية والمعلومات العامة
            </h3>
            <span className="text-[10px] text-slate-400">آخر تحديث: اليوم</span>
          </div>

          <form onSubmit={handleProfileSave} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-slate-700 mb-1.5 font-bold">الاسم الكامل <span className="text-red-500">*</span></label>
                <div className="relative">
                  <span className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400">
                    <User size={14} />
                  </span>
                  <input
                    required
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 py-2 pr-9 pl-3 text-xs text-slate-900 font-bold focus:outline-none focus:bg-white focus:border-corporate-blue"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 mb-1.5 font-bold">اسم المؤسسة / الشركة</label>
                <div className="relative">
                  <span className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400">
                    <Building size={14} />
                  </span>
                  <input
                    type="text"
                    value={formData.company}
                    onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 py-2 pr-9 pl-3 text-xs text-slate-900 font-bold focus:outline-none focus:bg-white focus:border-corporate-blue"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-slate-700 mb-1.5 font-bold">رقم الجوال (سعودي) <span className="text-red-500">*</span></label>
                <div className="relative">
                  <span className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400">
                    <Phone size={14} />
                  </span>
                  <input
                    required
                    type="tel"
                    placeholder="0501234567"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 py-2 pr-9 pl-3 text-xs text-slate-900 font-bold focus:outline-none focus:bg-white focus:border-corporate-blue"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 mb-1.5 font-bold">البريد الإلكتروني (غير قابل للتعديل المباشر)</label>
                <div className="relative">
                  <span className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400">
                    <Mail size={14} />
                  </span>
                  <input
                    disabled
                    type="email"
                    value={formData.email}
                    className="w-full bg-slate-100 border border-slate-200 py-2 pr-9 pl-3 text-xs text-slate-500 font-bold cursor-not-allowed"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-slate-700 mb-1.5 font-bold">العنوان / المدينة الميدانية</label>
                <div className="relative">
                  <span className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400">
                    <MapPin size={14} />
                  </span>
                  <input
                    type="text"
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 py-2 pr-9 pl-3 text-xs text-slate-900 font-bold focus:outline-none focus:bg-white focus:border-corporate-blue"
                  />
                </div>
              </div>

              {role === "technician" && (
                <div>
                  <label className="block text-slate-700 mb-1.5 font-bold">التخصص الفني</label>
                  <div className="relative">
                    <span className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400">
                      <Wrench size={14} />
                    </span>
                    <input
                      type="text"
                      value={formData.specialization}
                      onChange={(e) => setFormData({ ...formData, specialization: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-300 py-2 pr-9 pl-3 text-xs text-slate-900 font-bold focus:outline-none focus:bg-white focus:border-corporate-blue"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end">
              <button
                type="submit"
                disabled={isSaving}
                className="bg-slate-900 hover:bg-corporate-blue text-white font-bold text-xs px-6 py-2 border border-slate-800 transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Save size={14} />
                <span>{isSaving ? "جاري الحفظ..." : "حفظ التعديلات"}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Right Column: Change Password (4 Cols) */}
        <div className="lg:col-span-4 space-y-5">
          <div className="bg-white border border-slate-200 p-6 space-y-4 shadow-xs">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Key size={16} className="text-corporate-blue" />
                تغيير كلمة المرور
              </h3>
              <p className="text-[10px] text-slate-500 mt-1">تحديث كلمة مرور الحساب للحفاظ على الأمان</p>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-3">
              <div>
                <label className="block text-slate-700 mb-1 font-bold">كلمة المرور الجديدة <span className="text-red-500">*</span></label>
                <input
                  required
                  type="password"
                  autoComplete="new-password"
                  placeholder="******"
                  value={passwordData.newPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 py-1.5 px-3 text-xs text-slate-900 font-bold focus:outline-none focus:bg-white focus:border-corporate-blue"
                />
              </div>

              <div>
                <label className="block text-slate-700 mb-1 font-bold">تأكيد كلمة المرور الجديدة <span className="text-red-500">*</span></label>
                <input
                  required
                  type="password"
                  autoComplete="new-password"
                  placeholder="******"
                  value={passwordData.confirmPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 py-1.5 px-3 text-xs text-slate-900 font-bold focus:outline-none focus:bg-white focus:border-corporate-blue"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isChangingPass}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-2 border border-emerald-700 transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Lock size={14} />
                  <span>{isChangingPass ? "جاري التحديث..." : "تحديث كلمة المرور"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>

      </div>

    </div>
  );
}
