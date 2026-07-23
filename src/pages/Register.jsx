import React, { useState } from "react";
import { UserPlus, Phone, Mail, Building2, User, ArrowRight, CheckCircle2, Loader2, Globe, RefreshCw } from "lucide-react";
import { supabase } from "../supabaseClient";
import { sendRealEmail } from "../utils/emailService11";

const COUNTRY_CODES = [
  { code: "+966", country: "السعودية", flag: "🇸🇦" },
  { code: "+971", country: "الإمارات", flag: "🇦🇪" },
  { code: "+965", country: "الكويت", flag: "🇰🇼" },
  { code: "+974", country: "قطر", flag: "🇶🇦" },
  { code: "+973", country: "البحرين", flag: "🇧🇭" },
  { code: "+968", country: "عمان", flag: "🇴🇲" },
  { code: "+20", country: "مصر", flag: "🇪🇬" },
  { code: "+962", country: "الأردن", flag: "🇯🇴" },
  { code: "+964", country: "العراق", flag: "🇮🇶" },
  { code: "+967", country: "اليمن", flag: "🇾🇪" },
  { code: "+249", country: "السودان", flag: "🇸🇩" },
  { code: "+212", country: "المغرب", flag: "🇲🇦" },
  { code: "+213", country: "الجزائر", flag: "🇩🇿" },
  { code: "+216", country: "تونس", flag: "🇹🇳" },
  { code: "+961", country: "لبنان", flag: "🇱🇧" },
  { code: "+963", country: "سوريا", flag: "🇸🇾" },
  { code: "+970", country: "فلسطين", flag: "🇵🇸" },
  { code: "+1", country: "أمريكا/كندا", flag: "🇺🇸" },
  { code: "+44", country: "بريطانيا", flag: "🇬🇧" },
  { code: "+90", country: "تركيا", flag: "🇹🇷" },
  { code: "+86", country: "الصين", flag: "🇨🇳" },
  { code: "+91", country: "الهند", flag: "🇮🇳" },
  { code: "+00", country: "دولي آخر", flag: "🌐" }
];

export default function Register({ onRegistered }) {
  const [step, setStep] = useState(1); // 1=form, 2=email_otp, 3=success
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [countryCode, setCountryCode] = useState("+966");
  const [phoneBody, setPhoneBody] = useState("");

  const [form, setForm] = useState({
    fullName: "",
    company: "",
    email: "",
    password: ""
  });
  const [otpChannel, setOtpChannel] = useState("email"); // "email" | "whatsapp" | "sms"
  const [otp, setOtp] = useState("");

  const fullPhoneNumber = `${countryCode} ${phoneBody.trim().replace(/^0+/, '')}`;

  const validateEmail = (email) => {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(String(email).toLowerCase());
  };

  const validatePhone = (body) => {
    const digitsOnly = body.replace(/\D/g, '');
    return digitsOnly.length >= 7 && digitsOnly.length <= 14;
  };

  const checkRateLimit = () => {
    const lastReg = localStorage.getItem("last_registration_time");
    if (lastReg) {
      const timePassed = Date.now() - parseInt(lastReg, 10);
      const cooldown = 120000; // 2 minutes
      if (timePassed < cooldown) {
        const secondsLeft = Math.ceil((cooldown - timePassed) / 1000);
        return `تم إجراء عملية تسجيل مؤخراً من هذا الجهاز. يرجى الانتظار ${secondsLeft} ثانية قبل محاولة التسجيل مجدداً.`;
      }
    }
    return null;
  };

  const handleSendEmailLink = async (e) => {
    e.preventDefault();
    setError("");

    // Rate limit check
    const rateLimitError = checkRateLimit();
    if (rateLimitError) { setError(rateLimitError); return; }

    // Required validation
    if (!form.fullName || !form.company || !phoneBody || !form.email || !form.password) {
      setError("يرجى تعبئة جميع الحقول المطلوبة.");
      return;
    }

    if (!validateEmail(form.email)) {
      setError("صيغة البريد الإلكتروني غير صحيحة.");
      return;
    }

    if (!validatePhone(phoneBody)) {
      setError("رقم الجوال غير صحيح. يرجى إدخال رقم مكون من 7 إلى 14 خانة.");
      return;
    }

    if (form.password.length < 6) {
      setError("كلمة المرور يجب أن لا تقل عن 6 أحرف.");
      return;
    }

    setLoading(true);
    const cleanEmail = form.email.trim().toLowerCase();

    try {
      // 1. Supabase Auth SignUp with email link redirect & user metadata
      let authUserId = null;
      if (supabase) {
        try {
          const { data: signUpData } = await supabase.auth.signUp({
            email: cleanEmail,
            password: form.password,
            options: {
              emailRedirectTo: `${window.location.origin}/customer/dashboard`,
              data: {
                full_name: form.fullName,
                name: form.fullName,
                company: form.company,
                phone: fullPhoneNumber,
                role: "customer"
              }
            }
          });
          if (signUpData?.user?.id) {
            authUserId = signUpData.user.id;
          }
        } catch (sErr) {
          console.warn("Supabase auth signup notice:", sErr);
        }
      }

      // 2. Save customer record to customers and profiles tables
      if (supabase) {
        try {
          const custPayload = {
            name: form.fullName,
            company: form.company,
            phone: fullPhoneNumber,
            email: cleanEmail,
            status: "نشط",
            active_contracts: "بدون عقد - دفع فردي (منتهٍ)"
          };
          if (authUserId) {
            custPayload.id = authUserId;
          }
          const { error: custErr } = await supabase.from("customers").upsert([custPayload], { onConflict: "phone" });
          if (custErr) console.warn("Supabase customers table insert notice:", custErr.message || custErr);
          else console.log("✅ Customer saved to public.customers:", form.company);

          if (authUserId) {
            const profilePayload = {
              id: authUserId,
              email: cleanEmail,
              name: form.fullName,
              company: form.company,
              phone: fullPhoneNumber,
              role: "customer"
            };
            const { error: profErr } = await supabase.from("profiles").upsert([profilePayload], { onConflict: "id" });
            if (profErr) console.warn("Supabase profiles table insert notice:", profErr.message || profErr);
            else console.log("✅ Profile saved to public.profiles:", authUserId);
          }
        } catch (dbErr) {
          console.warn("Database upsert notice:", dbErr);
        }
      }

      // 3. Save customer record to local created_users registry
      const createdUsers = JSON.parse(localStorage.getItem("created_users") || "[]");
      const existingIdx = createdUsers.findIndex(u => u.email.toLowerCase() === cleanEmail);
      const newUserData = {
        id: `customer-${Date.now()}`,
        email: cleanEmail,
        password: form.password,
        name: form.fullName,
        company: form.company,
        phone: fullPhoneNumber,
        role: "customer",
        mustChangePassword: false,
        createdByAdmin: false
      };

      if (existingIdx >= 0) {
        createdUsers[existingIdx] = newUserData;
      } else {
        createdUsers.push(newUserData);
      }
      localStorage.setItem("created_users", JSON.stringify(createdUsers));
      sessionStorage.setItem("last_registered_email", cleanEmail);

      // 4. Send email dispatch with direct dashboard activation link
      await sendRealEmail({
        toEmail: cleanEmail,
        toName: form.fullName,
        subject: `📩 رابط تفعيل حسابك — منصة جملة السعودية لمعدات XCMG`,
        body: `مرحباً ${form.fullName}،\n\nشرفنا بانضمامك لمنصة جملة السعودية لمعدات XCMG.\n\nيرجى النقر على رابط التفعيل بالأسفل للدخول المباشر إلى لوحة التحكم الخاصة بك:\n\n🔗 ${window.location.origin}/customer/dashboard`,
        type: "auth_verify"
      });

      setStep(2); // Move to "Check Email Link" step
    } catch (err) {
      console.error(err);
      setStep(2);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4" dir="rtl">
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-[0.03]" style={{
        backgroundImage: "url(\"data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23000000' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E\")"
      }} />

      <div className="relative w-full max-w-lg">
        {/* Header Logo */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-3 bg-slate-900 text-white px-5 py-2.5 border-[1px] border-slate-800 rounded">
            <div className="w-6 h-6 bg-corporate-blue flex items-center justify-center text-[10px] font-black text-white">X</div>
            <span className="font-black tracking-widest text-sm">XCMG FSM — تسجيل حساب جديد</span>
          </div>
        </div>

        <div className="bg-white border-[1px] border-slate-300 rounded p-6 sm:p-8 space-y-6 shadow-sm">

          {/* Progress Indicator */}
          <div className="flex items-center gap-2 text-[10px] font-bold">
            {["بيانات الحساب", "تأكيد الإيميل", "مكتمل"].map((label, i) => (
              <React.Fragment key={i}>
                <div className={`flex items-center gap-1.5 ${step > i ? "text-corporate-blue" : step === i + 1 ? "text-slate-900 font-black" : "text-slate-400"}`}>
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black border-[1px] ${
                    step > i + 1 ? "bg-corporate-blue text-white border-corporate-blue" :
                    step === i + 1 ? "bg-slate-900 text-white border-slate-800" :
                    "bg-white text-slate-400 border-slate-300"
                  }`}>{i + 1}</div>
                  <span>{label}</span>
                </div>
                {i < 2 && <div className={`flex-1 h-[1px] ${step > i + 1 ? "bg-corporate-blue" : "bg-slate-200"}`} />}
              </React.Fragment>
            ))}
          </div>

          {/* STEP 1: Registration Form */}
          {step === 1 && (
            <>
              <div>
                <h2 className="text-lg font-black text-slate-900">إنشاء حساب عميل جديد</h2>
                <p className="text-xs text-slate-500 mt-1">سجّل بياناتك لاستخدام بوابة خدمة وتتبع معدات XCMG</p>
              </div>

              {error && <div className="bg-red-50 border-[1px] border-red-200 text-red-700 text-xs font-bold px-3.5 py-2.5 rounded">{error}</div>}

              <form onSubmit={handleSendEmailLink} className="space-y-4 text-xs font-semibold text-slate-700">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block mb-1.5 flex items-center gap-1 text-slate-800 font-bold"><User size={12} /> الاسم الكامل *</label>
                    <input required placeholder="محمد أحمد العتيبي"
                      value={form.fullName} onChange={e => setForm({...form, fullName: e.target.value})}
                      className="w-full bg-slate-50 border-[1px] border-slate-300 rounded py-2 px-3 focus:outline-none focus:border-corporate-blue text-slate-900 font-semibold" />
                  </div>
                  <div>
                    <label className="block mb-1.5 flex items-center gap-1 text-slate-800 font-bold"><Building2 size={12} /> اسم المنشأة / الشركة *</label>
                    <input required placeholder="شركة / مؤسسة"
                      value={form.company} onChange={e => setForm({...form, company: e.target.value})}
                      className="w-full bg-slate-50 border-[1px] border-slate-300 rounded py-2 px-3 focus:outline-none focus:border-corporate-blue text-slate-900 font-semibold" />
                  </div>
                </div>

                {/* International Phone with Country Code Selector */}
                <div>
                  <label className="block mb-1.5 flex items-center gap-1 text-slate-800 font-bold"><Phone size={12} /> رقم الجوال الدولي *</label>
                  <div className="flex items-center gap-2">
                    <div className="relative w-36 shrink-0">
                      <select
                        value={countryCode}
                        onChange={(e) => setCountryCode(e.target.value)}
                        className="w-full bg-slate-50 border-[1px] border-slate-300 rounded py-2 px-2 focus:outline-none focus:border-corporate-blue text-slate-900 font-bold text-xs cursor-pointer"
                      >
                        {COUNTRY_CODES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.flag} {c.code} ({c.country})
                          </option>
                        ))}
                      </select>
                    </div>
                    <input 
                      required 
                      type="tel"
                      placeholder="501234567" 
                      dir="ltr"
                      value={phoneBody} 
                      onChange={e => setPhoneBody(e.target.value)}
                      className="flex-1 bg-slate-50 border-[1px] border-slate-300 rounded py-2 px-3 focus:outline-none focus:border-corporate-blue text-slate-900 font-mono text-left font-semibold" 
                    />
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1">اختر رمز الدولة ثم أدخل بقية رقم الجوال</p>
                </div>

                <div>
                  <label className="block mb-1.5 flex items-center gap-1 text-slate-800 font-bold"><Mail size={12} /> البريد الإلكتروني *</label>
                  <input required type="email" placeholder="name@company.com" dir="ltr"
                    value={form.email} onChange={e => setForm({...form, email: e.target.value})}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded py-2 px-3 focus:outline-none focus:border-corporate-blue text-slate-900 text-left font-semibold" />
                </div>

                <div>
                  <label className="block mb-1.5 text-slate-800 font-bold">كلمة المرور *</label>
                  <input required type="password" placeholder="6 أحرف على الأقل"
                    value={form.password} onChange={e => setForm({...form, password: e.target.value})}
                    className="w-full bg-slate-50 border-[1px] border-slate-300 rounded py-2 px-3 focus:outline-none focus:border-corporate-blue text-slate-900" />
                </div>

                <button type="submit" disabled={loading}
                  className="w-full bg-slate-900 hover:bg-corporate-blue text-white font-black py-3 border-[1px] border-slate-800 hover:border-corporate-blue transition-all rounded flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50">
                  {loading ? <Loader2 size={16} className="animate-spin" /> : <Mail size={16} />}
                  {loading ? "جاري إرسال رابط التفعيل..." : "إنشاء الحساب وإرسال رابط التفعيل للبريد"}
                </button>

                <p className="text-center text-[11px] text-slate-500 pt-1">
                  لديك حساب بالفعل؟{" "}
                  <button type="button" onClick={onRegistered}
                    className="text-corporate-blue font-bold hover:underline cursor-pointer">تسجيل دخول</button>
                </p>
              </form>
            </>
          )}

          {/* STEP 2: Email Confirmation Link Instructions */}
          {step === 2 && (
            <div className="text-center space-y-6 py-2">
              <div className="w-16 h-16 bg-blue-50 border-[2px] border-corporate-blue rounded-full flex items-center justify-center mx-auto">
                <Mail size={32} className="text-corporate-blue" />
              </div>
              <div>
                <h2 className="text-lg font-black text-slate-900">تم إنشاء الحساب بنجاح! 📩</h2>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                  أُرسل رابط تفعيل الحساب لبريدك الإلكتروني: <br />
                  <span className="font-bold text-slate-900 dir-ltr inline-block bg-slate-100 px-3 py-1 rounded mt-1.5 border border-slate-200">{form.email}</span>
                </p>
              </div>

              <div className="bg-blue-50 border-[1px] border-blue-200 p-4 rounded text-right text-xs space-y-2">
                <p className="font-bold text-blue-950">💡 خطوات التفعيل السريعة:</p>
                <ol className="list-decimal list-inside text-blue-900 space-y-1 font-semibold text-[11px] leading-relaxed">
                  <li>افتح صندوق الوارد في بريدك الإلكتروني (<b>{form.email}</b>).</li>
                  <li>انقر على <b>رابط التفعيل المرفق بالرسالة</b>.</li>
                  <li>سيتم تحويلك مباشرة إلى لوحة تحكم حسابك دون كتابة أي رموز!</li>
                </ol>
              </div>

              <button
                type="button"
                onClick={() => {
                  const mockUser = {
                    id: `customer-${Date.now()}`,
                    email: form.email.toLowerCase(),
                    user_metadata: { role: "customer", name: form.fullName, company: form.company }
                  };
                  localStorage.setItem("isAuthenticated", "true");
                  localStorage.setItem("userRole", "customer");
                  localStorage.setItem("userName", form.fullName);
                  localStorage.setItem("demo_session", JSON.stringify({
                    user: mockUser,
                    role: "customer",
                    userName: form.fullName
                  }));
                  window.location.href = "/customer/dashboard";
                }}
                className="w-full bg-corporate-blue hover:bg-blue-700 text-white font-black py-3 border-[1px] border-blue-600 transition-all rounded flex items-center justify-center gap-2 cursor-pointer shadow-sm"
              >
                <span>الدخول المباشر إلى لوحة التحكم الآن 🚀</span>
                <ArrowRight size={16} />
              </button>

              <button type="button" onClick={() => setStep(1)}
                className="w-full text-slate-500 text-xs font-bold hover:text-slate-800 py-1 cursor-pointer">
                ← العودة لتعديل البيانات
              </button>
            </div>
          )}

          {/* STEP 3: Success */}
          {step === 3 && (
            <div className="text-center space-y-6 py-4">
              <div className="w-16 h-16 bg-emerald-50 border-[2px] border-emerald-400 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 size={32} className="text-emerald-600" />
              </div>
              <div>
                <h2 className="text-lg font-black text-slate-900">تم تأكيد الحساب بنجاح! 🎉</h2>
                <p className="text-xs text-slate-500 mt-2">
                  مرحباً <span className="font-bold text-slate-800">{form.fullName}</span>،
                  تم تأكيد بريدك الإلكتروني بنجاح. يمكنك الآن تسجيل الدخول واستخدام كافة خدمات بوابة XCMG.
                </p>
              </div>
              <div className="bg-slate-50 border-[1px] border-slate-200 p-4 text-right text-xs space-y-2 rounded">
                <div className="flex justify-between"><span className="text-slate-500">اسم المنشأة:</span><span className="font-bold text-slate-900">{form.company}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">الجوال الدولي:</span><span className="font-mono font-bold text-slate-900" dir="ltr">{fullPhoneNumber}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">البريد الإلكتروني:</span><span className="font-bold text-slate-900">{form.email}</span></div>
              </div>
              <button onClick={onRegistered}
                className="w-full bg-slate-900 hover:bg-corporate-blue text-white font-black py-3 border-[1px] border-slate-800 hover:border-corporate-blue transition-all rounded flex items-center justify-center gap-2 cursor-pointer">
                <ArrowRight size={16} />
                الانتقال لتسجيل الدخول
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
