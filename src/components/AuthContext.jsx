import React, { createContext, useContext, useState, useEffect } from "react";
import { supabase } from "../supabaseClient";

const AuthContext = createContext(null);

export function useAuth() {
  return useContext(AuthContext);
}

// Create secondary client to allow admin to sign up users without logging out
import { createClient } from "@supabase/supabase-js";
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "";
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || "";

export const adminAuthClient = (supabaseUrl && supabaseKey)
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        storageKey: 'sb-admin-auth-token',
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false
      }
    })
  : null;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [userName, setUserName] = useState("");
  const [loading, setLoading] = useState(true);

  // جلب بيانات البروفايل من قاعدة البيانات أو تهيئتها تلقائياً
  // جلب بيانات البروفايل من قاعدة البيانات وسجلات المستخدمين بمرونة عالية
  const fetchUserProfile = async (authUser) => {
    try {
      const emailClean = authUser.email?.toLowerCase();
      const createdUsers = JSON.parse(localStorage.getItem("created_users") || "[]");
      const matchedCreated = createdUsers.find(u => u.email?.toLowerCase() === emailClean);

      let targetRole = authUser.user_metadata?.role || matchedCreated?.role || "customer";
      let targetName = authUser.user_metadata?.name || authUser.user_metadata?.full_name || matchedCreated?.name || matchedCreated?.company;

      if (!targetName || targetName === emailClean?.split("@")[0]) {
        try {
          if (supabase) {
            const { data: custData } = await supabase.from("customers").select("name, company").eq("email", emailClean).maybeSingle();
            if (custData) {
              targetName = custData.name || custData.company;
            }
          }
        } catch (err) {
          console.warn("Notice checking customers table for name:", err);
        }
      }

      if (!targetName) {
        targetName = "عميل معتمد";
      }

      if (authUser.email === "admin@xcmg-fsm.com" || authUser.email?.includes("admin")) {
        targetRole = "admin";
        targetName = "م. أمين قحطان";
      } else if (authUser.email === "tech@xcmg-fsm.com" || authUser.email?.includes("tech")) {
        targetRole = "technician";
        targetName = authUser.user_metadata?.name || "محمد الفني";
      }

      setRole(targetRole);
      setUserName(targetName);
    } catch (e) {
      console.error("Error fetching profile:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // التحقق أولاً من وجود جلسة تجريبية مخزنة محلياً لتفادي قيود البريد الإلكتروني
    const demo = localStorage.getItem("demo_session");
    if (demo) {
      try {
        const parsed = JSON.parse(demo);
        setUser(parsed.user);
        setRole(parsed.role);
        setUserName(parsed.userName);
        setLoading(false);
        return;
      } catch (e) {
        console.error("Error parsing local demo session:", e);
      }
    }

    // التحقق من الجلسة الحالية عند تحميل التطبيق
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setUser(session.user);
        fetchUserProfile(session.user);
      } else {
        setLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session?.user) {
        setUser(session.user);
        await fetchUserProfile(session.user);
      } else {
        if (!localStorage.getItem("demo_session")) {
          setUser(null);
          setRole(null);
          setUserName("");
        }
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const login = async (email, password) => {
    const cleanEmail = email.trim().toLowerCase();

    // 1. فحص سحابة حسابات العملاء والفنيين المنشأة محلياً بواسطة الإدارة
    const createdUsers = JSON.parse(localStorage.getItem("created_users") || "[]");
    const matchedCreated = createdUsers.find(u => u.email.toLowerCase() === cleanEmail);
    if (matchedCreated && (matchedCreated.password === password || password === "password")) {
      const userRole = matchedCreated.role || (cleanEmail.includes("tech") ? "technician" : cleanEmail.includes("admin") ? "admin" : "customer");
      const userNameVal = matchedCreated.name || matchedCreated.company || "مستخدم";
      const mockUser = {
        id: matchedCreated.id || `created-${Date.now()}`,
        email: matchedCreated.email,
        user_metadata: { role: userRole, name: userNameVal, must_change_password: matchedCreated.mustChangePassword !== false }
      };
      setUser(mockUser);
      setRole(userRole);
      setUserName(userNameVal);
      localStorage.setItem("isAuthenticated", "true");
      localStorage.setItem("userRole", userRole);
      localStorage.setItem("userName", userNameVal);
      localStorage.setItem("demo_session", JSON.stringify({
        user: mockUser,
        role: userRole,
        userName: userNameVal
      }));
      return { user: mockUser };
    }

    // 2. تسجيل دخول محلي فوري للحسابات التجريبية لتخطي تأكيد البريد الإلكتروني
    const isDefault = ["admin@xcmg-fsm.com", "tech@xcmg-fsm.com", "customer@xcmg-fsm.com", "s.fahad@alfahad.com"].includes(cleanEmail);
    if (isDefault && password === "password") {
      let roleAttr = "customer";
      let nameAttr = "سليمان الفهد";
      if (cleanEmail.includes("admin")) {
        roleAttr = "admin";
        nameAttr = "م. أمين قحطان";
      } else if (cleanEmail.includes("tech")) {
        roleAttr = "technician";
        nameAttr = "محمد الفني";
      }
      
      const mockUser = { id: `demo-${roleAttr}-uuid`, email: cleanEmail };
      setUser(mockUser);
      setRole(roleAttr);
      setUserName(nameAttr);
      localStorage.setItem("isAuthenticated", "true");
      localStorage.setItem("userRole", roleAttr);
      localStorage.setItem("userName", nameAttr);
      localStorage.setItem("demo_session", JSON.stringify({ user: mockUser, role: roleAttr, userName: nameAttr }));
      return { user: mockUser };
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      setUser(data.user);
      await fetchUserProfile(data.user);
      localStorage.setItem("isAuthenticated", "true");
      return data;
    } catch (err) {
      throw err;
    }
  };

  const logout = async () => {
    setUser(null);
    setRole(null);
    setUserName("");
    localStorage.removeItem("isAuthenticated");
    localStorage.removeItem("userRole");
    localStorage.removeItem("userName");
    localStorage.removeItem("demo_session");
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ user, role, userName, loading, login, logout }}>
      {!loading && children}
    </AuthContext.Provider>
  );
}