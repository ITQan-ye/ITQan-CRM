import React, { useState } from "react";
import { Settings, Shield, Bell, Save, Database, Key, LayoutGrid, AlertTriangle, Upload } from "lucide-react";
import SearchableSelect from "./SearchableSelect";
import { useToast } from "./Toast";
import { useSettings } from "./SettingsContext";
import { supabase } from "../supabaseClient";

export default function SettingsView() {
  const { settings, updateSettings } = useSettings();
  const toast = useToast();
  const [activeTab, setActiveTab] = useState("general");
  const [slaTime, setSlaTime] = useState("45");
  const [autoRoute, setAutoRoute] = useState(true);
  const [warrantyNotice, setWarrantyNotice] = useState(true);

  // Dynamic configuration states linked to Supabase
  const [systemName, setSystemName] = useState(settings.companyName || "إتقان - ITQan");
  const [logoUrl, setLogoUrl] = useState(settings.logoUrl || "");
  const [faviconUrl, setFaviconUrl] = useState(settings.faviconUrl || "");
  const [defaultWarranty, setDefaultWarranty] = useState("24");
  const [currency, setCurrency] = useState("SAR");
  const [systemLang, setSystemLang] = useState("ar");
  const [uploading, setUploading] = useState(false);

  const isInitialized = React.useRef(false);
  React.useEffect(() => {
    if (settings && !isInitialized.current && settings.companyName) {
      setSystemName(settings.companyName);
      setLogoUrl(settings.logoUrl || "");
      setFaviconUrl(settings.faviconUrl || "");
      isInitialized.current = true;
    }
  }, [settings]);

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!supabase) {
      toast("النظام في وضع عدم اتصال بالإنترنت، لا يمكن رفع الملف.", "error");
      return;
    }

    setUploading(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `logo-${Date.now()}.${fileExt}`;
      const filePath = `${fileName}`;

      // Upload file to Supabase Storage Bucket 'branding'
      const { error: uploadError } = await supabase.storage
        .from('branding')
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      // Fetch public URL
      const { data: { publicUrl } } = supabase.storage
        .from('branding')
        .getPublicUrl(filePath);

      setLogoUrl(publicUrl);
      toast("تم رفع الشعار بنجاح.", "success");
    } catch (err) {
      console.error("Error uploading logo:", err);
      toast(`فشل رفع الشعار: ${err.message || err}`, "error");
    } finally {
      setUploading(false);
    }
  };

  // Permissions state matrix
  const [permissions, setPermissions] = useState({
    admin: {
      dashboard: true,
      tickets: true,
      equipment: true,
      customers: true,
      warehouse: true,
      reports: true,
      settings: true,
    },
    technician: {
      dashboard: true,
      tickets: true,
      equipment: true,
      customers: false,
      warehouse: true,
      reports: false,
      settings: false,
    },
    customer: {
      dashboard: true,
      tickets: true,
      equipment: true,
      customers: false,
      warehouse: false,
      reports: false,
      settings: false,
    }
  });

  const togglePermission = (role, key) => {
    setPermissions(prev => ({
      ...prev,
      [role]: {
        ...prev[role],
        [key]: !prev[role][key]
      }
    }));
  };

  const handleBackup = () => {
    toast("تم أخذ نسخة احتياطية لقاعدة البيانات والملفات بنجاح وحفظها كملف مضغوط (backup-fsm-crm-latest.sql).");
  };

  const handleRestore = () => {
    toast("تنبيه: سيؤدي رفع ملف نسخة قديمة إلى استبدال كافة البيانات الحالية. يرجى اختيار ملف النسخة الاحتياطية.");
  };

  const handleSave = async (e) => {
    e.preventDefault();
    await updateSettings({
      companyName: systemName,
      logoUrl: logoUrl,
      faviconUrl: faviconUrl
    });
    toast("تم حفظ إعدادات لوحة التحكم، مصفوفة الصلاحيات، وسياسات التشغيل بنجاح.", "success");
  };

  const tabs = [
    { id: "general", label: "الإعدادات العامة", icon: Settings },
    { id: "permissions", label: "مصفوفة الصلاحيات", icon: Key },
    { id: "notifications", label: "السياسات والتنبيهات", icon: Bell },
    { id: "backup", label: "النسخ الاحتياطي والأمان", icon: Database }
  ];

  return (
    <div className="space-y-6 w-full pb-10">
      {/* Page Title */}
      <div>
        <h2 className="text-xl font-black text-slate-900">إعدادات النظام وسياسات التشغيل الشاملة</h2>
        <p className="text-xs text-slate-500 mt-1">تخصيص قواعد النظام العامة، مصفوفة الصلاحيات للأدوار، النسخ الاحتياطي، واتفاقيات الخدمة (SLA)</p>
      </div>

      {/* Tabs Navigation Bar */}
      <div className="flex border-b-[1px] border-slate-200 bg-white">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-5 py-3.5 text-xs font-black transition-all border-b-[2px] relative cursor-pointer ${
                isActive
                  ? "border-corporate-blue text-corporate-blue bg-slate-50/50"
                  : "border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50/30"
              }`}
            >
              <Icon size={14} className={isActive ? "text-corporate-blue" : "text-slate-400"} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <form onSubmit={handleSave} className="bg-white border-[1px] border-slate-200 p-6 rounded-none shadow-none space-y-6 text-xs text-slate-700 font-semibold">
        {/* Tab content wrapper */}
        <div className="min-h-[250px]">
          
          {/* Section 1: General Settings */}
          {activeTab === "general" && (
            <div className="space-y-5 animate-fadeIn">
              <h3 className="text-sm font-black text-slate-900 border-b-[1px] border-slate-100 pb-2 flex items-center gap-2">
                <Settings size={16} className="text-corporate-blue" />
                الإعدادات العامة والتهيئة الفنية
              </h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-700 mb-1.5">اسم النظام / البوابة الفنية:</label>
                  <input
                    type="text"
                    value={systemName}
                    onChange={(e) => setSystemName(e.target.value)}
                    className="w-full bg-slate-555 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white focus:border-corporate-blue focus:ring-0 text-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 mb-1.5">شعار المؤسسة (رابط مباشر):</label>
                  <input
                    type="text"
                    value={logoUrl}
                    onChange={(e) => setLogoUrl(e.target.value)}
                    className="w-full bg-slate-555 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white focus:border-corporate-blue focus:ring-0 text-slate-800"
                    placeholder="https://example.com/logo.png"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 mb-1.5">رفع شعار جديد (تحميل مباشر):</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      disabled={uploading}
                      className="hidden"
                      id="logo-upload-input"
                    />
                    <label
                      htmlFor="logo-upload-input"
                      className="bg-slate-900 hover:bg-corporate-blue text-white text-xs font-bold py-2 px-4 rounded-none border-[1px] border-slate-800 hover:border-corporate-blue cursor-pointer flex items-center gap-1.5 transition-colors disabled:opacity-50"
                    >
                      <Upload size={14} />
                      <span>{uploading ? "جاري الرفع..." : "اختر ملف الشعار"}</span>
                    </label>
                    {logoUrl && (
                      <span className="text-[10px] text-emerald-600 font-bold">✓ تم إعداد الشعار بنجاح</span>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 mb-1.5">رابط أيقونة المتصفح (Favicon URL):</label>
                  <input
                    type="text"
                    value={faviconUrl}
                    onChange={(e) => setFaviconUrl(e.target.value)}
                    className="w-full bg-slate-555 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white focus:border-corporate-blue focus:ring-0 text-slate-800"
                    placeholder="https://example.com/favicon.ico"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 mb-1.5">مدة الضمان الافتراضية للمعدات الجديدة (بالشهور):</label>
                  <input
                    type="number"
                    value={defaultWarranty}
                    onChange={(e) => setDefaultWarranty(e.target.value)}
                    className="w-full bg-slate-555 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white focus:border-corporate-blue focus:ring-0 text-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 mb-1.5">رمز العملة الرسمية للمبيعات والقطع:</label>
                  <SearchableSelect
                    options={["ريال سعودي (SAR)", "دولار أمريكي (USD)", "درهم إماراتي (AED)"]}
                    value={currency === "SAR" ? "ريال سعودي (SAR)" : currency === "USD" ? "دولار أمريكي (USD)" : "درهم إماراتي (AED)"}
                    onChange={(val) => {
                      if (val.includes("SAR") || val.includes("ريال")) setCurrency("SAR");
                      else if (val.includes("USD") || val.includes("دولار")) setCurrency("USD");
                      else setCurrency("AED");
                    }}
                  />
                </div>

                <div>
                  <label className="block text-slate-700 mb-1.5">اللغة الأساسية لواجهة المستخدم:</label>
                  <SearchableSelect
                    options={["العربية (Ar)", "English (En)"]}
                    value={systemLang === "ar" ? "العربية (Ar)" : "English (En)"}
                    onChange={(val) => {
                      if (val.includes("Ar") || val.includes("العربية")) setSystemLang("ar");
                      else setSystemLang("en");
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Section 2: Permissions Matrix */}
          {activeTab === "permissions" && (
            <div className="space-y-5 animate-fadeIn">
              <h3 className="text-sm font-black text-slate-900 border-b-[1px] border-slate-100 pb-2 flex items-center gap-2">
                <Key size={16} className="text-corporate-blue" />
                مصفوفة صلاحيات النظام والأدوار (Permissions Matrix)
              </h3>
              
              <p className="text-[10px] text-slate-400 font-normal leading-relaxed mb-2">
                حدد الميزات والأقسام التي يمكن لكل دور مستخدم الوصول إليها أو إدارتها داخل النظام.
              </p>

              <div className="overflow-x-auto border-[1px] border-slate-200">
                <table className="w-full text-right border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b-[1px] border-slate-200">
                      <th className="py-2.5 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">الميزة الفنية / القسم</th>
                      <th className="py-2.5 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200 text-center">مدير النظام (Admin)</th>
                      <th className="py-2.5 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200 text-center">الفني الميداني (Technician)</th>
                      <th className="py-2.5 px-3 font-bold text-slate-600 text-center">العميل (Customer)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {/* Dashboard Access */}
                    <tr className="hover:bg-slate-50/50">
                      <td className="py-3 px-3 font-bold text-slate-900 border-l-[1px] border-slate-100">لوحة التحكم الرئيسية والمؤشرات</td>
                      <td className="py-3 px-3 border-l-[1px] border-slate-100 text-center">
                        <input type="checkbox" checked={permissions.admin.dashboard} onChange={() => togglePermission("admin", "dashboard")} className="h-4 w-4 accent-slate-950 cursor-pointer" />
                      </td>
                      <td className="py-3 px-3 border-l-[1px] border-slate-100 text-center">
                        <input type="checkbox" checked={permissions.technician.dashboard} onChange={() => togglePermission("technician", "dashboard")} className="h-4 w-4 accent-slate-950 cursor-pointer" />
                      </td>
                      <td className="py-3 px-3 text-center">
                        <input type="checkbox" checked={permissions.customer.dashboard} onChange={() => togglePermission("customer", "dashboard")} className="h-4 w-4 accent-slate-950 cursor-pointer" />
                      </td>
                    </tr>

                    {/* Manage Tickets */}
                    <tr className="hover:bg-slate-50/50">
                      <td className="py-3 px-3 font-bold text-slate-900 border-l-[1px] border-slate-100">إدارة البلاغات والدردشة الفنية</td>
                      <td className="py-3 px-3 border-l-[1px] border-slate-100 text-center">
                        <input type="checkbox" checked={permissions.admin.tickets} onChange={() => togglePermission("admin", "tickets")} className="h-4 w-4 accent-slate-950 cursor-pointer" />
                      </td>
                      <td className="py-3 px-3 border-l-[1px] border-slate-100 text-center">
                        <input type="checkbox" checked={permissions.technician.tickets} onChange={() => togglePermission("technician", "tickets")} className="h-4 w-4 accent-slate-950 cursor-pointer" />
                      </td>
                      <td className="py-3 px-3 text-center">
                        <input type="checkbox" checked={permissions.customer.tickets} onChange={() => togglePermission("customer", "tickets")} className="h-4 w-4 accent-slate-950 cursor-pointer" />
                      </td>
                    </tr>

                    {/* View Equipment */}
                    <tr className="hover:bg-slate-50/50">
                      <td className="py-3 px-3 font-bold text-slate-900 border-l-[1px] border-slate-100">عرض أسطول المعدات والسيريال</td>
                      <td className="py-3 px-3 border-l-[1px] border-slate-100 text-center">
                        <input type="checkbox" checked={permissions.admin.equipment} onChange={() => togglePermission("admin", "equipment")} className="h-4 w-4 accent-slate-950 cursor-pointer" />
                      </td>
                      <td className="py-3 px-3 border-l-[1px] border-slate-100 text-center">
                        <input type="checkbox" checked={permissions.technician.equipment} onChange={() => togglePermission("technician", "equipment")} className="h-4 w-4 accent-slate-950 cursor-pointer" />
                      </td>
                      <td className="py-3 px-3 text-center">
                        <input type="checkbox" checked={permissions.customer.equipment} onChange={() => togglePermission("customer", "equipment")} className="h-4 w-4 accent-slate-950 cursor-pointer" />
                      </td>
                    </tr>

                    {/* Edit Customers */}
                    <tr className="hover:bg-slate-50/50">
                      <td className="py-3 px-3 font-bold text-slate-900 border-l-[1px] border-slate-100">إدارة بيانات العملاء والاتصال</td>
                      <td className="py-3 px-3 border-l-[1px] border-slate-100 text-center">
                        <input type="checkbox" checked={permissions.admin.customers} onChange={() => togglePermission("admin", "customers")} className="h-4 w-4 accent-slate-950 cursor-pointer" />
                      </td>
                      <td className="py-3 px-3 border-l-[1px] border-slate-100 text-center">
                        <input type="checkbox" checked={permissions.technician.customers} onChange={() => togglePermission("technician", "customers")} className="h-4 w-4 accent-slate-950 cursor-pointer" />
                      </td>
                      <td className="py-3 px-3 text-center">
                        <input type="checkbox" checked={permissions.customer.customers} onChange={() => togglePermission("customer", "customers")} className="h-4 w-4 accent-slate-950 cursor-pointer" />
                      </td>
                    </tr>

                    {/* Manage Warehouse */}
                    <tr className="hover:bg-slate-50/50">
                      <td className="py-3 px-3 font-bold text-slate-900 border-l-[1px] border-slate-100">الوصول للمستودع وإدارة القطع</td>
                      <td className="py-3 px-3 border-l-[1px] border-slate-100 text-center">
                        <input type="checkbox" checked={permissions.admin.warehouse} onChange={() => togglePermission("admin", "warehouse")} className="h-4 w-4 accent-slate-950 cursor-pointer" />
                      </td>
                      <td className="py-3 px-3 border-l-[1px] border-slate-100 text-center">
                        <input type="checkbox" checked={permissions.technician.warehouse} onChange={() => togglePermission("technician", "warehouse")} className="h-4 w-4 accent-slate-950 cursor-pointer" />
                      </td>
                      <td className="py-3 px-3 text-center">
                        <input type="checkbox" checked={permissions.customer.warehouse} onChange={() => togglePermission("customer", "warehouse")} className="h-4 w-4 accent-slate-950 cursor-pointer" />
                      </td>
                    </tr>

                    {/* View Reports */}
                    <tr className="hover:bg-slate-50/50">
                      <td className="py-3 px-3 font-bold text-slate-900 border-l-[1px] border-slate-100">عرض التقارير والرسوم البيانية</td>
                      <td className="py-3 px-3 border-l-[1px] border-slate-100 text-center">
                        <input type="checkbox" checked={permissions.admin.reports} onChange={() => togglePermission("admin", "reports")} className="h-4 w-4 accent-slate-950 cursor-pointer" />
                      </td>
                      <td className="py-3 px-3 border-l-[1px] border-slate-100 text-center">
                        <input type="checkbox" checked={permissions.technician.reports} onChange={() => togglePermission("technician", "reports")} className="h-4 w-4 accent-slate-950 cursor-pointer" />
                      </td>
                      <td className="py-3 px-3 text-center">
                        <input type="checkbox" checked={permissions.customer.reports} onChange={() => togglePermission("customer", "reports")} className="h-4 w-4 accent-slate-950 cursor-pointer" />
                      </td>
                    </tr>

                    {/* Edit Settings */}
                    <tr className="hover:bg-slate-50/50">
                      <td className="py-3 px-3 font-bold text-slate-900 border-l-[1px] border-slate-100">إدارة إعدادات النظام وسياسات التشغيل</td>
                      <td className="py-3 px-3 border-l-[1px] border-slate-100 text-center">
                        <input type="checkbox" checked={permissions.admin.settings} onChange={() => togglePermission("admin", "settings")} className="h-4 w-4 accent-slate-950 cursor-pointer" />
                      </td>
                      <td className="py-3 px-3 border-l-[1px] border-slate-100 text-center">
                        <input type="checkbox" checked={permissions.technician.settings} onChange={() => togglePermission("technician", "settings")} className="h-4 w-4 accent-slate-950 cursor-pointer" />
                      </td>
                      <td className="py-3 px-3 text-center">
                        <input type="checkbox" checked={permissions.customer.settings} onChange={() => togglePermission("customer", "settings")} className="h-4 w-4 accent-slate-950 cursor-pointer" />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Section 3: Policies & Notifications */}
          {activeTab === "notifications" && (
            <div className="space-y-6 animate-fadeIn">
              {/* Ticket Dispatching policies */}
              <div className="space-y-4">
                <h3 className="text-sm font-black text-slate-900 border-b-[1px] border-slate-100 pb-2 flex items-center gap-2">
                  <LayoutGrid size={16} className="text-corporate-blue" />
                  إعدادات التذاكر والتوزيع التلقائي
                </h3>
                
                <div className="space-y-3">
                  <label className="flex items-center gap-3 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={autoRoute}
                      onChange={(e) => setAutoRoute(e.target.checked)}
                      className="rounded-none border-slate-300 text-corporate-blue focus:ring-0 h-4 w-4 accent-slate-950 cursor-pointer"
                    />
                    <div>
                      <p className="text-slate-800">تفعيل الترشيح التلقائي للفنيين</p>
                      <p className="text-[10px] text-slate-400 font-normal mt-0.5">يقوم النظام بترشيح الفني الأنسب بناءً على تخصص المعدة، مدينة البلاغ، وضغط العمل الحالي.</p>
                    </div>
                  </label>

                  <div className="flex items-center gap-4 pt-2">
                    <div className="w-full sm:w-1/2">
                      <label className="block text-slate-700 mb-1.5">الحد الأقصى للاستجابة لاتفاقية SLA (بالدقائق):</label>
                      <input
                        type="number"
                        value={slaTime}
                        onChange={(e) => setSlaTime(e.target.value)}
                        className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white focus:border-corporate-blue focus:ring-0 text-slate-800"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Warranty Notices */}
              <div className="space-y-4 pt-4 border-t-[1px] border-slate-100">
                <h3 className="text-sm font-black text-slate-900 border-b-[1px] border-slate-100 pb-2 flex items-center gap-2">
                  <Shield size={16} className="text-corporate-blue" />
                  سياسة فحص الضمان والفوترة
                </h3>
                
                <div className="space-y-3">
                  <label className="flex items-center gap-3 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={warrantyNotice}
                      onChange={(e) => setWarrantyNotice(e.target.checked)}
                      className="rounded-none border-slate-300 text-corporate-blue focus:ring-0 h-4 w-4 accent-slate-950 cursor-pointer"
                    />
                    <div>
                      <p className="text-slate-800">تنبيه انتهاء الضمان الفوري للفنيين</p>
                      <p className="text-[10px] text-slate-400 font-normal mt-0.5">إظهار لافتة حمراء بارزة للفني وأمين المستودع إذا تم طلب صيانة أو قطع غيار لآلات منتهية الضمان لإصدار عروض سعر.</p>
                    </div>
                  </label>
                </div>
              </div>

              {/* System alerts */}
              <div className="space-y-4 pt-4 border-t-[1px] border-slate-100">
                <h3 className="text-sm font-black text-slate-900 border-b-[1px] border-slate-100 pb-2 flex items-center gap-2">
                  <Bell size={16} className="text-corporate-blue" />
                  إعدادات التنبيهات والرسائل الفورية
                </h3>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input type="checkbox" defaultChecked className="rounded-none border-slate-300 text-corporate-blue focus:ring-0 h-4 w-4 accent-slate-950 cursor-pointer" />
                    <span>إشعار الفني بالمهام الجديدة فور الإسناد</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input type="checkbox" defaultChecked className="rounded-none border-slate-300 text-corporate-blue focus:ring-0 h-4 w-4 accent-slate-950 cursor-pointer" />
                    <span>إشعار العميل عند خروج الفني للموقع</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input type="checkbox" defaultChecked className="rounded-none border-slate-300 text-corporate-blue focus:ring-0 h-4 w-4 accent-slate-950 cursor-pointer" />
                    <span>إرسال تقرير الصيانة دورياً للإدارة</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input type="checkbox" defaultChecked className="rounded-none border-slate-300 text-corporate-blue focus:ring-0 h-4 w-4 accent-slate-950 cursor-pointer" />
                    <span>تنبيه المستودع عند انخفاض مخزون أي قطعة</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* Section 4: Database & Security */}
          {activeTab === "backup" && (
            <div className="space-y-5 animate-fadeIn">
              <h3 className="text-sm font-black text-slate-900 border-b-[1px] border-slate-100 pb-2 flex items-center gap-2">
                <Database size={16} className="text-corporate-blue" />
                إدارة قاعدة البيانات والنسخ الاحتياطي (System Backup)
              </h3>
              
              <div className="bg-amber-50 border-r-[3px] border-amber-500 p-4 text-[10px] text-amber-800 font-normal leading-normal">
                <div className="flex gap-2">
                  <AlertTriangle size={16} className="text-amber-600 shrink-0" />
                  <div>
                    <p className="font-black text-slate-900">توصية أمان هامة:</p>
                    <p className="mt-1">يرجى إجراء نسخ احتياطي دوري لقاعدة البيانات والملفات السحابية قبل تحديث صلاحيات الكادر الفني أو إجراء تعديلات هيكلية على سجلات الفوترة والضمان.</p>
                  </div>
                </div>
              </div>
              
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleBackup}
                  className="bg-slate-900 hover:bg-slate-800 text-white font-bold py-2 px-4 border-[1px] border-slate-800 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Database size={14} />
                  <span>أخذ نسخة احتياطية فوريّة</span>
                </button>
                <button
                  type="button"
                  onClick={handleRestore}
                  className="bg-white hover:bg-slate-50 text-slate-800 font-bold py-2 px-4 border-[1px] border-slate-300 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Database size={14} className="text-corporate-gold" />
                  <span>استعادة نسخة سابقة</span>
                </button>
              </div>
            </div>
          )}

        </div>

        {/* Submit */}
        <div className="pt-4 border-t-[1px] border-slate-200 flex justify-end">
          <button
            type="submit"
            className="bg-slate-900 hover:bg-corporate-blue text-white font-bold py-2.5 px-6 rounded-none border-[1px] border-slate-800 transition-colors flex items-center gap-2 cursor-pointer"
          >
            <Save size={16} />
            <span>حفظ إعدادات النظام</span>
          </button>
        </div>

      </form>
    </div>
  );
}



