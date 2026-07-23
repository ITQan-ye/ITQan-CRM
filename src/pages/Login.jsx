import React, { useState } from "react";
import { Mail, Lock, ShieldCheck, AlertCircle, Loader2 } from "lucide-react";
import { Link } from "react-router-dom";
import { useSettings } from "../components/SettingsContext";
import { useAuth } from "../components/AuthContext";

export default function Login() {
  const { settings } = useSettings();
  const { login } = useAuth();
  const [email, setEmail] = useState(() => {
    return sessionStorage.getItem("last_registered_email") || "admin@xcmg-fsm.com";
  });
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setError("يرجى إدخال البريد الإلكتروني وكلمة المرور.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      await login(email, password);
    } catch (err) {
      console.error(err);
      setError(err.message || "البريد الإلكتروني أو كلمة المرور غير صحيحة.");
    } finally {
      setLoading(false);
    }
  };


  return (
    <div className="professional-bg min-h-screen flex items-center justify-center p-4">
      {/* Centered Modern Login Card */}
      <div className="w-full max-w-md bg-white border-[1px] border-slate-200 rounded-xl p-8 shadow-sm">
        
        {/* Top Header Logo Placeholder & Title */}
        <div className="text-center mb-8 flex flex-col items-center">
          <div className="inline-flex items-center justify-center mb-4">
            {settings.logoUrl ? (
              <img src={settings.logoUrl} alt={settings.companyName} className="h-14 object-contain" />
            ) : (
              <div className="bg-slate-900 text-white p-3 rounded-xl border-[1px] border-slate-700">
                <ShieldCheck size={28} className="text-corporate-blue" />
              </div>
            )}
          </div>
          <h1 className="text-lg font-bold text-slate-800 tracking-tight">{settings.companyName}</h1>
          <p className="text-xs text-slate-500 mt-1 uppercase tracking-wider font-semibold">بوابة الصيانة والتحكم (FSM & CRM)</p>
        </div>

        {error && (
          <div className="bg-red-50 text-red-700 border-[1px] border-red-200 p-3 mb-6 rounded-lg flex items-start gap-2 text-xs">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Email Input */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2" htmlFor="email">
              البريد الإلكتروني 
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-slate-400">
                <Mail size={16} />
              </span>
              <input
                id="email"
                type="email"
                required
                className="w-full bg-white border-[1px] border-slate-300 rounded-lg py-2.5 pr-10 pl-3 text-slate-900 text-xs focus:outline-none focus:border-corporate-blue focus:ring-0 placeholder-slate-400 cursor-text"
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          {/* Password Input */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2" htmlFor="password">
              كلمة المرور
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-slate-400">
                <Lock size={16} />
              </span>
              <input
                id="password"
                type="password"
                required
                className="w-full bg-white border-[1px] border-slate-300 rounded-lg py-2.5 pr-10 pl-3 text-slate-900 text-xs focus:outline-none focus:border-corporate-blue focus:ring-0 placeholder-•••••••• cursor-text"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          {/* Options */}
          <div className="flex items-center justify-between text-[11px] font-bold">
            <label className="flex items-center gap-2 text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                className="rounded-lg border-slate-300 text-corporate-blue focus:ring-0 h-4 w-4 accent-slate-900 cursor-pointer"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              <span>تذكر بياناتي</span>
            </label>
            <a 
              href="#" 
              onClick={(e) => { e.preventDefault(); alert("يرجى التواصل مع مدير تقنية المعلومات لإعادة تعيين كلمة المرور."); }}
              className="text-corporate-blue hover:underline"
            >
              نسيت كلمة المرور؟
            </a>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-slate-900 text-white font-bold py-3 px-4 border-[1px] border-slate-800 rounded-lg hover:bg-corporate-blue transition-colors focus:outline-none focus:ring-0 active:bg-slate-950 text-xs cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading && <Loader2 size={16} className="animate-spin" />}
            <span>{loading ? "جاري التحقق من الحساب..." : "تسجيل الدخول للنظام"}</span>
          </button>
        </form>

        <div className="mt-6 pt-4 border-t-[1px] border-slate-250 text-center space-y-3">
          <p className="text-xs text-slate-500 font-bold">
            عميل جديد ولا يوجد لك حساب؟{" "}
            <Link to="/register" className="text-corporate-blue font-black hover:underline">
              سجّل الآن مجاناً
            </Link>
          </p>
          <p className="text-[10px] text-slate-400 font-semibold leading-relaxed">
            تخضع بوابة النظام لرقابة أمن المعلومات الرسمية. أي استخدام غير مصرح به يعرض صاحبه للمساءلة القانونية.
          </p>
        </div>
      </div>
    </div>
  );
}
