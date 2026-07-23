import React, { useState } from "react";
import { Users, Search, Phone, Mail, MapPin, Award, CheckCircle, Eye, Edit2, Trash2, X, Plus, RefreshCw, Wrench, Loader2, FileText, ShoppingCart } from "lucide-react";
import { useParams, useNavigate, Link } from "react-router-dom";
import SearchableSelect from "./SearchableSelect";
import { useToast } from "./Toast";
import ConfirmModal from "./ConfirmModal";
import { generateUUID } from "../utils";
import { supabase } from "../supabaseClient";
import { adminAuthClient } from "./AuthContext";
import { sendRealEmail } from "../utils/emailService11";

export default function CustomersView({ customers, basePath, role = "admin", setCustomers, onCreateTicket, equipment = [], setEquipment }) {
  const toast = useToast();
  const navigate = useNavigate();
  const base = basePath || (role === "admin" ? "/admin/dashboard" : role === "technician" ? "/tech/dashboard" : "/customer/dashboard");
  const { customerId } = useParams();
  const [searchQuery, setSearchQuery] = useState("");
  const [filterContract, setFilterContract] = useState("الكل");
  const [activeDetails, setActiveDetails] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  
  // Sell Equipment Modal State
  const [sellModalCustomer, setSellModalCustomer] = useState(null);
  const [sellMode, setSellMode] = useState("stock"); // 'stock' or 'new'
  const [selectedStockSerial, setSelectedStockSerial] = useState("");
  const [newEqToSell, setNewEqToSell] = useState({ name: "", serial: "", warrantyStatus: "سارٍ", purchaseDate: new Date().toISOString().split("T")[0] });

  // Initial Equipment when creating new customer
  const [initialEqList, setInitialEqList] = useState([]);
  const [initialEqInput, setInitialEqInput] = useState({ name: "", serial: "" });

  const [newCustomer, setNewCustomer] = useState({
    name: "", company: "", phone: "", email: "", location: "", activeContracts: "بدون عقد - دفع فردي (منتهٍ)", password: ""
  });

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    if (!newCustomer.name || !newCustomer.company || !newCustomer.email || !newCustomer.password || !newCustomer.phone) {
      alert("يرجى إدخال الاسم، اسم الشركة، رقم الهاتف، البريد الإلكتروني، وكلمة المرور الافتراضية.");
      return;
    }

    // International phone validation (7 to 16 digits)
    const phone = newCustomer.phone.trim();
    const cleanPhone = phone.replace(/[\s-]/g, "");
    if (cleanPhone.length < 7 || cleanPhone.length > 16) {
      alert("رقم الهاتف غير صالح. يرجى إدخال رقم هاتف صحيح بمفتاح الدولة (مثال: +966501234567 أو +971501234567)");
      return;
    }

    const formattedPhone = phone;

    // Check duplicate email / phone locally
    const emailExists = customers.some(c => c.email.toLowerCase() === newCustomer.email.toLowerCase());
    if (emailExists) {
      alert("البريد الإلكتروني هذا مسجل بالفعل لعميل آخر.");
      return;
    }

    setSubmitting(true);
    try {
      let authUserId = generateUUID();
      if (supabase && adminAuthClient) {
        try {
          const { data, error: signUpErr } = await adminAuthClient.auth.signUp({
            email: newCustomer.email,
            password: newCustomer.password,
            options: {
              data: {
                role: "customer",
                full_name: newCustomer.name,
                company: newCustomer.company,
                phone: formattedPhone,
                must_change_password: true,
                default_password: newCustomer.password
              }
            }
          });
          if (!signUpErr && data?.user) {
            authUserId = data.user.id;
          } else if (signUpErr) {
            console.warn("Supabase Auth Rate Limit Notice (handing locally):", signUpErr.message);
          }
        } catch (authErr) {
          console.warn("Supabase Auth Signup Notice:", authErr);
        }
      }

      // 1. Save created account to local created_users registry to ensure instant login capability
      const createdUsers = JSON.parse(localStorage.getItem("created_users") || "[]");
      const existingIdx = createdUsers.findIndex(u => u.email.toLowerCase() === newCustomer.email.toLowerCase());
      const userData = {
        id: authUserId,
        email: newCustomer.email,
        password: newCustomer.password,
        name: newCustomer.name,
        company: newCustomer.company,
        role: "customer",
        mustChangePassword: true
      };
      if (existingIdx >= 0) {
        createdUsers[existingIdx] = userData;
      } else {
        createdUsers.push(userData);
      }
      localStorage.setItem("created_users", JSON.stringify(createdUsers));

      // Automatically create record in profiles and customers tables in Supabase
      if (supabase) {
        try {
          const isValidUUID = (str) => typeof str === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);
          
          const custPayload = {
            name: newCustomer.name,
            company: newCustomer.company,
            phone: formattedPhone,
            email: newCustomer.email,
            location: newCustomer.location || "الرياض - المملكة العربية السعودية",
            active_contracts: newCustomer.activeContracts || "سارٍ",
            status: "نشط"
          };

          if (authUserId && isValidUUID(authUserId)) {
            custPayload.id = authUserId;
          }

          const { error: custErr } = await supabase.from("customers").upsert([custPayload], { onConflict: "phone" });
          if (custErr) console.warn("Supabase customers table insert notice:", custErr.message || custErr);
          else console.log("✅ Customer saved to public.customers:", newCustomer.company);

          if (authUserId && isValidUUID(authUserId)) {
            const profilePayload = {
              id: authUserId,
              email: newCustomer.email,
              name: newCustomer.name,
              company: newCustomer.company,
              phone: formattedPhone,
              role: "customer"
            };
            const { error: profErr } = await supabase.from("profiles").upsert([profilePayload], { onConflict: "id" });
            if (profErr) console.warn("Supabase profiles table insert notice:", profErr.message || profErr);
            else console.log("✅ Profile saved to public.profiles:", authUserId);
          }
        } catch (err) {
          console.warn("Customer/Profile DB insert exception:", err);
        }
      }

      // Process initial sold equipment if added during customer registration
      let initialPurchasedStrings = [];
      if (initialEqList.length > 0) {
        const createdEqItems = initialEqList.map(eq => ({
          id: generateUUID(),
          name: eq.name,
          serial: eq.serial,
          customerName: newCustomer.company,
          technicianAssigned: "غير مسند",
          warrantyStatus: "سارٍ",
          warrantyMonths: 24,
          purchaseDate: new Date().toISOString().split("T")[0],
          failuresCount: 0,
          maintenanceCount: 0,
          lastVisit: "",
          isApproved: true,
          status: "نشط"
        }));

        if (setEquipment) {
          setEquipment(prev => [...createdEqItems, ...prev]);
        }
        initialPurchasedStrings = createdEqItems.map(eq => `${eq.name} (${eq.serial})`);
      }

      const created = { 
        id: authUserId, 
        name: newCustomer.name,
        company: newCustomer.company, 
        phone: formattedPhone,
        email: newCustomer.email, 
        location: newCustomer.location || "الرياض - المملكة العربية السعودية",
        activeContracts: newCustomer.activeContracts, 
        purchasedEquipment: initialPurchasedStrings,
        mustChangePassword: true,
        defaultPassword: newCustomer.password
      };

      setCustomers(prev => [created, ...prev]);
      setShowAddForm(false);

      // 📧 Dispatch Real Verification & Credentials Email
      sendRealEmail({
        toEmail: newCustomer.email,
        toName: newCustomer.name,
        subject: `📧 حساب جديد ورابط التفعيل — منصة جملة السعودية`,
        body: `عزيزي/ة ${newCustomer.name} (${newCustomer.company})،\n\nتم إنشاء حسابكم وتفعيله في نظام خدمة ومتابعة الصيانة.\n\nبيانات تسجيل الدخول للتحقق:\nالبريد الإلكتروني: ${newCustomer.email}\nكلمة المرور المؤقتة: ${newCustomer.password}\nالرابط: https://crm.jumla.sa/login\n\nيرجى تسجيل الدخول وتغيير كلمة المرور فوراً.`,
        type: "auth_verify"
      });
      setNewCustomer({ name: "", company: "", phone: "", email: "", location: "", activeContracts: "بدون عقد - دفع فردي (منتهٍ)", password: "" });
      setInitialEqList([]);
      setInitialEqInput({ name: "", serial: "" });
      toast("تم إضافة العميل وإعداد حسابه وإسناد المعدات الأولية بنجاح! يمكن للعميل الآن تسجيل الدخول.");
    } catch (err) {
      console.error(err);
      alert("فشل إنشاء حساب العميل: " + (err.message || err));
    } finally {
      setSubmitting(false);
    }
  };

  // Multi-item Sell Cart State
  const [soldItemsList, setSoldItemsList] = useState([]);

  const handleAddStockItemToCart = () => {
    if (!selectedStockSerial) {
      alert("يرجى اختيار معدة من القائمة أولاً.");
      return;
    }
    // Find matching model from equipment fleet
    const found = equipment.find(e => 
      e.serial === selectedStockSerial || 
      e.id === selectedStockSerial || 
      `${e.name} (S/N: ${e.serial}) - [${e.customerName || "المستودع"}]` === selectedStockSerial ||
      e.name === selectedStockSerial
    );

    if (!found) {
      alert("لم يتم العثور على المعدة المختارة في النظام.");
      return;
    }

    const existsInCart = soldItemsList.some(item => item.stockId === found.id || item.serial === found.serial);
    if (existsInCart) {
      alert("هذه المعدة تم إدراجها بالفعل في قائمة مبيعات العميل الحالي.");
      return;
    }

    setSoldItemsList(prev => [...prev, {
      stockId: found.id,
      name: found.name,
      serial: found.serial,
      warrantyStatus: found.warrantyStatus || "سارٍ",
      purchaseDate: new Date().toISOString().split("T")[0],
      isStock: true
    }]);
    setSelectedStockSerial("");
  };

  const handleAddNewItemToCart = () => {
    if (!newEqToSell.name || !newEqToSell.serial) {
      alert("يرجى إدخال طراز المعدة والرقم التسلسلي.");
      return;
    }
    const exists = soldItemsList.some(item => item.serial === newEqToSell.serial);
    if (exists) {
      alert("هذه المعدة بالرقم التسلسلي مضافة بالفعل في قائمة المبيعات.");
      return;
    }
    setSoldItemsList(prev => [...prev, {
      name: newEqToSell.name,
      serial: newEqToSell.serial,
      warrantyStatus: newEqToSell.warrantyStatus || "سارٍ",
      purchaseDate: newEqToSell.purchaseDate || new Date().toISOString().split("T")[0],
      isStock: false
    }]);
    setNewEqToSell({ name: "", serial: "", warrantyStatus: "سارٍ", purchaseDate: new Date().toISOString().split("T")[0] });
  };

  const handleConfirmSellEquipment = (e) => {
    e.preventDefault();
    if (!sellModalCustomer) return;

    if (soldItemsList.length === 0) {
      alert("يرجى إضافة معدة واحدة على الأقل في قائمة المبيعات قبل التأكيد.");
      return;
    }

    let updatedEqList = [...equipment];
    const newPurchasedStrings = [];

    soldItemsList.forEach(item => {
      const eqStr = `${item.name} (${item.serial})`;
      newPurchasedStrings.push(eqStr);

      // Check if this equipment item already exists in the system (by stockId, id, or serial)
      const existingIdx = updatedEqList.findIndex(e => 
        (item.stockId && e.id === item.stockId) || 
        (item.serial && e.serial === item.serial)
      );

      if (existingIdx >= 0) {
        // UPDATE EXISTING EQUIPMENT IN-PLACE (Transfers ownership to customer, keeps system equipment count constant!)
        updatedEqList[existingIdx] = {
          ...updatedEqList[existingIdx],
          customerName: sellModalCustomer.company,
          status: "نشط",
          isApproved: true,
          purchaseDate: item.purchaseDate || updatedEqList[existingIdx].purchaseDate || new Date().toISOString().split("T")[0],
          warrantyStatus: item.warrantyStatus || updatedEqList[existingIdx].warrantyStatus || "سارٍ"
        };
      } else {
        // Create new equipment ONLY if it does not exist in the system at all
        const createdCustomerEq = {
          id: generateUUID(),
          name: item.name,
          serial: item.serial,
          customerName: sellModalCustomer.company,
          technicianAssigned: "غير مسند",
          warrantyStatus: item.warrantyStatus || "سارٍ",
          warrantyMonths: 24,
          purchaseDate: item.purchaseDate || new Date().toISOString().split("T")[0],
          failuresCount: 0,
          maintenanceCount: 0,
          lastVisit: "",
          isApproved: true,
          status: "نشط"
        };
        updatedEqList.unshift(createdCustomerEq);
      }
    });

    // Direct Async Upsert to Supabase equipment table
    if (supabase) {
      (async () => {
        try {
          let realCustomerId = null;
          const targetName = sellModalCustomer.company || sellModalCustomer.name;
          const isValidUUID = (str) => typeof str === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);

          if (sellModalCustomer.id && isValidUUID(sellModalCustomer.id)) {
            realCustomerId = sellModalCustomer.id;
          } else {
            const { data: existingCust } = await supabase
              .from("customers")
              .select("id")
              .or(`company.eq.${targetName},name.eq.${targetName}`)
              .maybeSingle();

            if (existingCust && existingCust.id) {
              realCustomerId = existingCust.id;
            } else {
              const { data: insertedCust } = await supabase
                .from("customers")
                .insert([{
                  name: sellModalCustomer.name || targetName,
                  company: sellModalCustomer.company || targetName,
                  phone: sellModalCustomer.phone || `+9665${Math.floor(10000000 + Math.random() * 90000000)}`,
                  email: sellModalCustomer.email || null,
                  location: sellModalCustomer.location || "السعودية",
                  active_contracts: sellModalCustomer.activeContracts || "سارٍ"
                }])
                .select("id")
                .single();

              if (insertedCust && insertedCust.id) {
                realCustomerId = insertedCust.id;
              }
            }
          }

          const finalCustId = realCustomerId && isValidUUID(realCustomerId) ? realCustomerId : null;

          for (const item of soldItemsList) {
            const dbPayload = {
              name: item.name,
              serial: item.serial,
              customer_id: finalCustId,
              purchase_date: item.purchaseDate || new Date().toISOString().split("T")[0],
              warranty_months: 24,
              warranty_status: item.warrantyStatus || "سارٍ",
              status: "نشط",
              is_approved: true
            };

            const { error } = await supabase.from("equipment").upsert([dbPayload], { onConflict: "serial" });
            if (error) {
              console.warn("[Direct Supabase Sell Equipment Warning]:", error.message || error);
            } else {
              console.log("✅ Sold equipment saved and linked directly in Supabase:", item.serial, "to customer:", targetName);
            }
          }
        } catch (err) {
          console.warn("Direct Supabase sell equipment notice:", err);
        }
      })();
    }

    if (setEquipment) {
      setEquipment(updatedEqList);
    }

    setCustomers(prev => prev.map(c => {
      if (c.id === sellModalCustomer.id || c.company === sellModalCustomer.company) {
        const existing = c.purchasedEquipment || [];
        const merged = Array.from(new Set([...existing, ...newPurchasedStrings]));
        return {
          ...c,
          purchasedEquipment: merged
        };
      }
      return c;
    }));

    toast(`تم نقل وتخصيص ملكية المعدات المباعة لأسطول ومشتريات العميل [${sellModalCustomer.company}]. عدد معدات النظام ثابت دون تكرار.`);
    setSellModalCustomer(null);
    setSoldItemsList([]);
    setSelectedStockSerial("");
    setNewEqToSell({ name: "", serial: "", warrantyStatus: "سارٍ", purchaseDate: new Date().toISOString().split("T")[0] });
  };


  React.useEffect(() => {
    if (customerId) {
      const decodedCustId = decodeURIComponent(customerId);
      const found = customers.find(c => c.id === decodedCustId || c.company === decodedCustId);
      if (found) {
        setActiveDetails(found);
      }
    }
  }, [customerId, customers]);

  const filteredCustomers = customers.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.company.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.email.toLowerCase().includes(searchQuery.toLowerCase());
      
    const contractVal = (c.activeContracts || "").toLowerCase();
    const matchesContract = filterContract === "الكل" || 
      (filterContract === "سارٍ" && contractVal.includes("سارٍ")) ||
      (filterContract === "منتهٍ" && !contractVal.includes("سارٍ"));

    return matchesSearch && matchesContract;
  });

  const handleCreateTicketForCustomer = (cust) => {
    if (onCreateTicket) {
      onCreateTicket(cust.company);
    }
  };

  const [custToDelete, setCustToDelete] = useState(null);

  const handleDelete = (cust, e) => {
    e.stopPropagation();
    setCustToDelete(cust);
  };

  const handleSaveEdit = (e) => {
    e.preventDefault();
    if (!editingItem.phone) {
      alert("يرجى إدخال رقم الهاتف.");
      return;
    }

    const phone = editingItem.phone.trim();
    const cleanPhone = phone.replace(/[\s-]/g, "");
    if (cleanPhone.length < 7 || cleanPhone.length > 16) {
      alert("رقم الهاتف غير صالح. يرجى إدخال رقم هاتف صحيح بمفتاح الدولة (مثال: +966501234567 أو +971501234567)");
      return;
    }

    let formattedPhone = phone;
    if (phone.startsWith("05") && phone.length === 10) {
      formattedPhone = "+966" + phone.slice(1);
    }

    const phoneExists = customers.some(c => c.phone === formattedPhone && c.id !== editingItem.id);
    if (phoneExists) {
      alert("رقم الهاتف هذا مسجل بالفعل لعميل آخر.");
      return;
    }

    const updatedItem = { ...editingItem, phone: formattedPhone };
    setCustomers(prev => prev.map(x => x.id === updatedItem.id ? updatedItem : x));
    setEditingItem(null);
    toast("تم تحديث بيانات العميل بنجاح.");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b-[1px] border-slate-200 pb-4">
        <div>
          <h2 className="text-lg font-black text-slate-900">سجل العملاء وإدارة الحسابات</h2>
          <p className="text-xs text-slate-500 mt-1">إدارة بيانات التواصل للعملاء، مواقعهم الميدانية، والتحقق من صلاحية العقود والمشتريات</p>
        </div>
        <button
          onClick={() => setShowAddForm(true)}
              className="bg-blue-800 hover:bg-blue-700 text-white text-xs font-bold py-2.5 px-5 rounded shadow-md hover:shadow-lg transition-all flex items-center gap-2 self-start sm:self-center cursor-pointer"
        >
          <Plus size={14} />
          <span>إضافة عميل جديد</span>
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
              placeholder="بحث باسم العميل، الشركة، أو البريد..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-50 border-[1px] border-slate-350 rounded py-1.5 pr-9 pl-4 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-0 text-xs"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-500">العقد:</span>
            <select
              value={filterContract}
              onChange={(e) => setFilterContract(e.target.value)}
              className="bg-slate-50 border-[1px] border-slate-350 rounded py-1.5 px-3 focus:outline-none focus:bg-white text-slate-850 cursor-pointer"
            >
              <option value="الكل">الكل</option>
              <option value="سارٍ">سارٍ</option>
              <option value="منتهٍ">بدون عقد / منتهٍ</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <div className="text-slate-500">
            العدد: <span className="font-black text-slate-900">{filteredCustomers.length}</span>
          </div>
          <button
            onClick={() => {
              toast("تم تحديث قائمة العملاء.");
              setFilterContract("الكل");
              setSearchQuery("");
            }}
            className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-full transition-all cursor-pointer flex items-center justify-center"
            title="تحديث البيانات"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* Customers Table */}
      <div className="bg-white border-[1px] border-slate-200 rounded-none shadow-none p-5">
        {filteredCustomers.length === 0 ? (
          <div className="text-center py-12 text-slate-400 font-bold text-sm">
            لا يوجد عملاء يطابقون معايير البحث الحالية.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b-[1px] border-slate-200">
                  <th className="py-3 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">العميل / الشركة</th>
                  <th className="py-3 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">جهة الاتصال</th>
                  <th className="py-3 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">رقم الهاتف</th>
                  <th className="py-3 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">البريد الإلكتروني</th>
                  <th className="py-3 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">العقد النشط</th>
                  <th className="py-3 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">الموقع الميداني</th>
                  <th className="py-3 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">الأصول المشتراة</th>
                  <th className="py-3 px-3 font-bold text-slate-600 text-center">إجراءات محددة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {filteredCustomers.map((cust) => (
                  <tr 
                    key={cust.id} 
                    onClick={() => setActiveDetails(cust)}
                    className="hover:bg-slate-50/50 transition-colors cursor-pointer"
                  >
                    {/* Company */}
                    <td className="py-3.5 px-3 border-l-[1px] border-slate-100 font-bold text-slate-900">
                      <div className="flex items-center gap-2">
                        <Users size={14} className="text-corporate-blue shrink-0" />
                        <span>{cust.company}</span>
                      </div>
                    </td>

                    {/* Contact Person */}
                    <td className="py-3.5 px-3 border-l-[1px] border-slate-100 font-semibold">
                      {cust.name}
                    </td>

                    {/* Phone */}
                    <td className="py-3.5 px-3 border-l-[1px] border-slate-100  font-semibold text-slate-800">
                      {cust.phone}
                    </td>

                    {/* Email */}
                    <td className="py-3.5 px-3 border-l-[1px] border-slate-100 font-semibold text-slate-600">
                      {cust.email}
                    </td>

                    {/* Contracts */}
                    <td className="py-3.5 px-3 border-l-[1px] border-slate-100">
                      <span className={`px-2 py-0.5 font-bold text-[10px] rounded-none inline-flex items-center gap-1 ${
                        cust.activeContracts.includes("سارٍ")
                          ? "text-emerald-600"
                          : "text-red-600"
                      }`}>
                        <span>{cust.activeContracts}</span>
                      </span>
                    </td>

                    {/* Location */}
                    <td className="py-3.5 px-3 border-l-[1px] border-slate-100 text-slate-500 font-semibold">
                      <div className="flex items-center gap-1">
                        <MapPin size={12} className="text-slate-400 shrink-0" />
                        <span>{cust.location}</span>
                      </div>
                    </td>

                    {/* Purchased Equipment List */}
                    <td className="py-3.5 px-3 border-l-[1px] border-slate-100 font-semibold text-[11px]">
                      {cust.purchasedEquipment.map((eq, i) => {
                        const match = eq.match(/\(([^)]+)\)/);
                        const serial = match ? match[1] : null;
                        return (
                          <div key={i} className="flex items-center gap-1 text-slate-800" onClick={(e) => e.stopPropagation()}>
                            <CheckCircle size={10} className="text-corporate-blue shrink-0" />
                            {serial ? (
                              <Link 
                                to={`${base}/equipment/${encodeURIComponent(serial)}`}
                                className="text-corporate-blue hover:underline font-bold"
                              >
                                {eq}
                              </Link>
                            ) : (
                              <span>{eq}</span>
                            )}
                          </div>
                        );
                      })}
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => setSellModalCustomer(cust)}
                          className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center text-white hover:bg-emerald-700  hover:text-white  text-slate-800 transition-all cursor-pointer"
                          title="بيع وإسناد معدات جديدة للعميل"
                        >
                          <ShoppingCart size={16} />
                        </button>
                        <button
                          onClick={() => setActiveDetails(cust)}
                          className="w-8 h-8 rounded-full flex items-center justify-center border bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800 transition-all cursor-pointer"
                          title="عرض الملف"
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          onClick={() => setEditingItem({ ...cust })}
                          className="w-8 h-8 rounded-full flex items-center justify-center border bg-slate-100 hover:bg-blue-600 hover:text-white border-slate-300 hover:border-blue-600 text-slate-800 transition-all cursor-pointer"
                          title="تعديل البيانات"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          onClick={(e) => handleDelete(filteredCustomers, e)}
                          className="w-8 h-8 rounded-full flex items-center justify-center border bg-red-50 hover:bg-red-600 hover:text-white border-red-200 hover:border-red-600 text-red-650 transition-all cursor-pointer"
                          title="حذف العميل"
                        >
                          <Trash2 size={16} />
                        </button>
                        <button
                          onClick={() => handleCreateTicketForCustomer(filteredCustomers)}
                          className="w-8 h-8 rounded-full flex items-center justify-center border bg-slate-100 hover:bg-emerald-600 hover:text-white border-slate-300 hover:border-emerald-600 text-slate-800 transition-all cursor-pointer"
                          title="إنشاء بلاغ صيانة"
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

      {/* SIDE DRAWER: Customer Details (درج جانبي يساري) */}
      {activeDetails && (
        <div 
          onClick={() => setActiveDetails(null)} 
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px] z-50 flex justify-end cursor-pointer"
        >
          <div 
            onClick={(e) => e.stopPropagation()} 
            className="bg-white border-l-[1px] border-slate-300 h-full w-full max-w-lg shadow-2xl p-6 text-right flex flex-col justify-between overflow-y-auto space-y-6 select-text animate-in slide-in-from-left duration-300 cursor-default"
          >
            <div>
              <div className="flex items-center justify-between border-b-[1px] border-slate-200 pb-3 mb-6">
                <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <Users size={18} className="text-corporate-blue" />
                  ملف بيانات العميل وعقد الخدمة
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
                                         <button
                onClick={() => {
                  const targetId = activeDetails.id || activeDetails.company;
                  setActiveDetails(null);
                  navigate(`${base}/customers/${encodeURIComponent(targetId)}/report`);
                }}
                className="bg-corporate-blue rounded-full hover:bg-blue-700 text-white font-bold px-4 py-2 text-xs rounded-none cursor-pointer transition-colors flex items-center gap-2 shadow-xs"
              title="فتح تفاصيل أكثر (التقرير الكامل)"
              >

                 <FileText size={16} />

              </button>          
                        <button
                          onClick={() => setEditingItem({ ...activeDetails })}
                          className="w-8 h-8 rounded-full flex items-center justify-center border bg-slate-100 hover:bg-blue-600 hover:text-white border-slate-300 hover:border-blue-600 text-slate-800 transition-all cursor-pointer"
                          title="تعديل البيانات"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          onClick={(e) => handleDelete(activeDetails, e)}
                          className="w-8 h-8 rounded-full flex items-center justify-center border bg-red-50 hover:bg-red-600 hover:text-white border-red-200 hover:border-red-600 text-red-650 transition-all cursor-pointer"
                          title="حذف العميل"
                        >
                          <Trash2 size={16} />
                        </button>
                        <button
                          onClick={() => handleCreateTicketForCustomer(activeDetails)}
                          className="w-8 h-8 rounded-full flex items-center justify-center border bg-slate-100 hover:bg-emerald-600 hover:text-white border-slate-300 hover:border-emerald-600 text-slate-800 transition-all cursor-pointer"
                          title="إنشاء بلاغ صيانة"
                        >
                          <Wrench size={16} />
                        </button>
              </div>
              </div>
              </div>
              </div>
              <div className="grid grid-cols-1 gap-6 text-xs font-semibold text-slate-700">
                {/* Account details */}
                <div className="bg-slate-50 border-[1px] border-slate-200 p-4 space-y-3">
                  <h5 className="text-[11px] font-black text-slate-900 border-b-[1px] border-slate-200/60 pb-2 flex items-center gap-1.5">
                    <span className="w-1 h-2 bg-corporate-blue"></span>
                    بيانات الحساب والاتصال
                  </h5>
                  <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                    <span className="text-slate-500">اسم الشركة / المؤسسة:</span>
                    <span className="text-slate-900 font-bold">{activeDetails.company}</span>
                  </div>
                  <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                    <span className="text-slate-500">جهة الاتصال (المسؤول):</span>
                    <span className="text-slate-900 font-bold">{activeDetails.name}</span>
                  </div>
                  <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                    <span className="text-slate-500">رقم الهاتف الجوال:</span>
                    <span className="text-slate-900 ">{activeDetails.phone}</span>
                  </div>
                  <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                    <span className="text-slate-500">البريد الإلكتروني:</span>
                    <span className="text-slate-900">{activeDetails.email}</span>
                  </div>
                  <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                    <span className="text-slate-500">العقد النشط حالياً:</span>
                    <span className="text-slate-900 font-bold">
                         <span className={`px-2 py-0.5 font-bold text-[10px] rounded-none inline-flex items-center gap-1 ${
                        activeDetails.activeContracts.includes("سارٍ")
                          ? "text-emerald-600"
                          : "text-red-600"
                      }`}>
                      {activeDetails.activeContracts}</span></span>
                  </div>
                  <div className="flex items-center gap-2 border-b-[1px] border-slate-200/50 pb-2">
                    <span className="text-slate-500">الموقع الميداني (العنوان):</span>
                    <span className="text-slate-900">{activeDetails.location}</span>
                  </div>
                </div>

                {/* Real Registered Equipment List */}
                <div className="border-[1px] border-slate-200 p-4 space-y-4">
                  <h5 className="text-[11px] font-black text-slate-900 border-b-[1px] border-slate-200 pb-2 flex items-center gap-1.5">
                    <span className="w-1.5 h-3 bg-corporate-blue"></span>
                    الأصول والمعدات المسجلة للعميل
                  </h5>
                  <div className="flex flex-wrap gap-1">
                    {activeDetails.purchasedEquipment && activeDetails.purchasedEquipment.map((eq, idx) => {
                      const match = eq.match(/\(([^)]+)\)/);
                      const serial = match ? match[1] : null;
                      return serial ? (
                        <Link 
                          key={idx} 
                          to={`${base}/equipment/${encodeURIComponent(serial)}`}
                          onClick={() => setActiveDetails(null)}
                          className="bg-white hover:bg-slate-50 border-[1px] border-slate-200 px-2 py-1 font-bold text-corporate-blue hover:underline text-[10px] rounded-none cursor-pointer"
                        >
                          {eq}
                        </Link>
                      ) : (
                        <span key={idx} className="bg-white border-[1px] border-slate-200 px-2 py-1 font-bold text-slate-800 text-[10px] rounded-none">
                          {eq}
                        </span>
                      );
                    })}
                    {(!activeDetails.purchasedEquipment || activeDetails.purchasedEquipment.length === 0) && (
                      <span className="text-slate-400 text-[10px]">لا توجد معدات مسجلة</span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t-[1px] border-slate-200 mt-6 gap-2">
              <button
                  onClick={() => {
                  const targetId = activeDetails.id || activeDetails.company;
                  const base = basePath || (role === "admin" ? "/admin/dashboard" : role === "technician" ? "/tech/dashboard" : "/customer/dashboard");
                  setActiveDetails(null);
                  navigate(`${base}/customers/${encodeURIComponent(targetId)}/report`);
                }}
                  // navigate(`/customers/${encodeURIComponent(targetId)}/report`);
                className="bg-corporate-blue hover:bg-blue-700 text-white font-bold px-4 py-2 text-xs rounded-none cursor-pointer transition-colors flex items-center gap-2 shadow-xs"
              >
                <FileText size={14} />
                <span>فتح تفاصيل أكثر (التقرير الكامل)</span>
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

      {/* POPUP MODAL: Edit Customer */}
      {editingItem && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-white border-[1px] border-slate-200 w-full max-w-lg rounded-lg shadow-2xl p-6 text-right space-y-5 overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between border-b-[1px] border-slate-200 pb-3">
              <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Edit2 size={18} className="text-corporate-blue" />
                تعديل بيانات العميل وعقد الخدمة
              </h4>
              <button onClick={() => setEditingItem(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4 text-xs font-semibold text-slate-700">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-700 mb-1.5">اسم الشركة / المؤسسة:</label>
                  <input
                    type="text"
                    required
                    value={editingItem.company}
                    onChange={(e) => setEditingItem({ ...editingItem, company: e.target.value })}
                    className="w-full bg-slate-555 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1.5">جهة الاتصال (المسؤول):</label>
                  <input
                    type="text"
                    required
                    value={editingItem.name}
                    onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                    className="w-full bg-slate-555 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-700 mb-1.5">رقم الهاتف الجوال:</label>
                  <input
                    type="text"
                    required
                    value={editingItem.phone}
                    onChange={(e) => setEditingItem({ ...editingItem, phone: e.target.value })}
                    className="w-full bg-slate-555 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800 "
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1.5">البريد الإلكتروني:</label>
                  <input
                    type="email"
                    required
                    value={editingItem.email}
                    onChange={(e) => setEditingItem({ ...editingItem, email: e.target.value })}
                    className="w-full bg-slate-555 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-700 mb-1.5">العقد النشط حالياً:</label>
                  <SearchableSelect
                    options={["عقد صيانة شامل (سارٍ)", "عقد صيانة وقائية (سارٍ)", "بدون عقد - دفع فردي (منتهٍ)", "عقد تشغيل ودعم فني (سارٍ)"]}
                    placeholder="اختر أو اكتب حالة العقد..."
                    value={editingItem.activeContracts}
                    onChange={(val) => setEditingItem({ ...editingItem, activeContracts: val })}
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1.5">الموقع الميداني (العنوان):</label>
                  <input
                    type="text"
                    required
                    value={editingItem.location}
                    onChange={(e) => setEditingItem({ ...editingItem, location: e.target.value })}
                    className="w-full bg-slate-555 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t-[1px] border-slate-200">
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

      {/* POPUP MODAL: Add Customer */}
      {showAddForm && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-white border-[1px] border-slate-200 w-full max-w-lg rounded-lg shadow-2xl p-6 text-right space-y-5 overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between border-b-[1px] border-slate-200 pb-3">
              <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Plus size={18} className="text-corporate-blue" />
                إضافة عميل جديد وتفعيل حسابه
              </h4>
              <button onClick={() => setShowAddForm(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleAddSubmit} className="space-y-4 text-xs font-semibold text-slate-700">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block mb-1.5">الاسم الكامل جهة الاتصال <span className="text-red-500">*</span></label>
                  <input required placeholder="سليمان الفهد" value={newCustomer.name}
                    onChange={e => setNewCustomer({...newCustomer, name: e.target.value})}
                    className="w-full bg-slate-555 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:border-corporate-blue text-slate-800 cursor-text" />
                </div>
                <div>
                  <label className="block mb-1.5">اسم الشركة / المؤسسة <span className="text-red-500">*</span></label>
                  <input required placeholder="شركة الفهد للمقاولات" value={newCustomer.company}
                    onChange={e => setNewCustomer({...newCustomer, company: e.target.value})}
                    className="w-full bg-slate-555 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:border-corporate-blue text-slate-800 cursor-text" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block mb-1.5">رقم الجوال <span className="text-red-500">*</span></label>
                  <input required placeholder="+966501234567" value={newCustomer.phone}
                    onChange={e => setNewCustomer({...newCustomer, phone: e.target.value})}
                    className="w-full bg-slate-555 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:border-corporate-blue text-slate-800  cursor-text" />
                </div>
                <div>
                  <label className="block mb-1.5">البريد الإلكتروني المهني <span className="text-red-500">*</span></label>
                  <input required type="email" placeholder="fahad@alfahad.com" value={newCustomer.email}
                    onChange={e => setNewCustomer({...newCustomer, email: e.target.value})}
                    className="w-full bg-slate-555 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:border-corporate-blue text-slate-800 cursor-text" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block mb-1.5">كلمة المرور الافتراضية للحساب <span className="text-red-500">*</span></label>
                  <input required type="password" placeholder="أدخل كلمة مرور العميل للبريد الإلكتروني" value={newCustomer.password}
                    onChange={e => setNewCustomer({...newCustomer, password: e.target.value})}
                    className="w-full bg-slate-555 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:border-corporate-blue text-slate-800 cursor-text" />
                </div>
                <div>
                  <label className="block mb-1.5">الموقع الميداني / العنوان</label>
                  <input placeholder="الرياض، طريق الملك فهد" value={newCustomer.location}
                    onChange={e => setNewCustomer({...newCustomer, location: e.target.value})}
                    className="w-full bg-slate-555 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:border-corporate-blue text-slate-800 cursor-text" />
                </div>
              </div>
              <div>
                <label className="block mb-1.5">حالة العقد</label>
                <select value={newCustomer.activeContracts}
                  onChange={e => setNewCustomer({...newCustomer, activeContracts: e.target.value})}
                  className="w-full bg-slate-555 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none text-slate-800 cursor-pointer">
                  <option>بدون عقد - دفع فردي (منتهٍ)</option>
                  <option>عقد صيانة شامل (سارٍ)</option>
                  <option>عقد صيانة وقائية (سارٍ)</option>
                  <option>عقد تشغيل ودعم فني (سارٍ)</option>
                </select>
              </div>

              {/* Initial Equipment Section */}
              <div className="border-t-[1px] border-slate-200 pt-3 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-slate-900 font-black text-xs flex items-center gap-1.5">
                    <ShoppingCart size={14} className="text-emerald-600" />
                    <span>بيع / إسناد معدات أولية للعميل عند الإنشاء (اختياري):</span>
                  </label>
                </div>
                
                {/* Pick from existing system equipment inventory */}
                <div className="space-y-1 bg-blue-50/60 p-2.5 border border-blue-200">
                  <label className="block text-slate-800 text-[11px] font-bold">أو اختر معدة مباشرة من مخزون معدات النظام لتخصيصها للعميل:</label>
                  <select
                    value=""
                    onChange={(e) => {
                      const selSerial = e.target.value;
                      if (!selSerial) return;
                      const foundEq = equipment.find(eq => eq.serial === selSerial);
                      if (foundEq) {
                        setInitialEqList(prev => [...prev, { name: foundEq.name, serial: foundEq.serial }]);
                        toast(`تم إسناد المعدة (${foundEq.name}) لأسطول العميل بنجاح.`);
                      }
                    }}
                    className="w-full bg-white border border-slate-300 py-1.5 px-2 text-xs font-bold text-slate-800 cursor-pointer"
                  >
                    <option value="">-- اختر معدة من المخزون الحالي الإجمالي ({equipment.length} معدة) --</option>
                    {equipment.map(eq => (
                      <option key={eq.serial} value={eq.serial}>
                        {eq.name} — (S/N: {eq.serial}) — [{eq.customerName || "غير مباعة"}]
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-2 border border-slate-200">
                  <div className="col-span-6">
                    <input
                      placeholder="طراز المعدة (مثال: حفارة XCMG 210)"
                      value={initialEqInput.name}
                      onChange={(e) => setInitialEqInput({ ...initialEqInput, name: e.target.value })}
                      className="w-full bg-white border border-slate-300 py-1 px-2 text-xs"
                    />
                  </div>
                  <div className="col-span-4">
                    <input
                      placeholder="الرقم التسلسلي S/N"
                      value={initialEqInput.serial}
                      onChange={(e) => setInitialEqInput({ ...initialEqInput, serial: e.target.value })}
                      className="w-full bg-white border border-slate-300 py-1 px-2 text-xs "
                    />
                  </div>
                  <div className="col-span-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!initialEqInput.name || !initialEqInput.serial) return;
                        setInitialEqList(prev => [...prev, initialEqInput]);
                        setInitialEqInput({ name: "", serial: "" });
                      }}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-1 px-2 text-xs rounded transition-colors cursor-pointer"
                    >
                      + إضافة
                    </button>
                  </div>
                </div>

                {initialEqList.length > 0 && (
                  <div className="space-y-1 pt-1">
                    <span className="text-[11px] font-bold text-slate-600">المعدات المضافة لأسطول العميل:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {initialEqList.map((eq, idx) => (
                        <span key={idx} className="bg-emerald-100 border border-emerald-300 text-emerald-900 px-2 py-0.5 text-[11px] font-bold rounded flex items-center gap-1">
                          <span>{eq.name} ({eq.serial})</span>
                          <button type="button" onClick={() => setInitialEqList(prev => prev.filter((_, i) => i !== idx))} className="text-red-600 hover:text-red-800 cursor-pointer">
                            <X size={12} />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t-[1px] border-slate-200">
                <button type="button" onClick={() => setShowAddForm(false)}
                  className="bg-white hover:bg-slate-50 border-[1px] border-slate-300 text-slate-800 px-4 py-2 rounded-none cursor-pointer">إلغاء</button>
                <button type="submit"
                  className="bg-slate-900 hover:bg-corporate-blue text-white font-bold px-5 py-2 rounded-none border-[1px] border-slate-800 hover:border-corporate-blue cursor-pointer">إضافة العميل وإسناد المعدات</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* POPUP MODAL: Sell Equipment to Customer */}
      {sellModalCustomer && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-white border-[1px] border-slate-200 w-full max-w-md rounded-lg shadow-2xl p-6 text-right space-y-5">
            <div className="flex items-center justify-between border-b-[1px] border-slate-200 pb-3">
              <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <ShoppingCart size={18} className="text-emerald-600" />
                <span>بيع وإسناد معدة للعميل: {sellModalCustomer.company}</span>
              </h4>
              <button onClick={() => setSellModalCustomer(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleConfirmSellEquipment} className="space-y-4 text-xs font-semibold text-slate-700">
              <div className="flex items-center gap-4 bg-slate-100 p-2 rounded border border-slate-200">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="sellMode"
                    checked={sellMode === "stock"}
                    onChange={() => setSellMode("stock")}
                    className="accent-corporate-blue"
                  />
                  <span>من معدات المستودع المتوفرة</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="sellMode"
                    checked={sellMode === "new"}
                    onChange={() => setSellMode("new")}
                    className="accent-corporate-blue"
                  />
                  <span>إدخال بيانات معدة مباعة جديدة</span>
                </label>
              </div>

              {sellMode === "stock" ? (
                <div className="space-y-2">
                  <label className="block text-slate-800 font-bold">ابحث واختر معدة متوفرة بالمستودع:</label>
                  <div className="flex items-center gap-2">
                    <div className="flex-1">
                      <SearchableSelect
                        options={equipment.map(e => `${e.name} (S/N: ${e.serial}) - [${e.customerName || "المستودع"}]`)}
                        placeholder="ابحث بالطراز أو الرقم التسلسلي..."
                        value={selectedStockSerial}
                        onChange={(val) => setSelectedStockSerial(val)}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleAddStockItemToCart}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-1.5 px-3 rounded border border-emerald-700 transition-colors shrink-0 cursor-pointer"
                    >
                      + إضافة لطلب البيع
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 bg-slate-50 p-3 rounded border border-slate-200">
                  <div>
                    <label className="block text-slate-800 mb-1 font-bold">طراز المعدة المباعة: <span className="text-red-500">*</span></label>
                    <input
                      type="text"
                      placeholder="مثال: رافعة XCMG 50T"
                      value={newEqToSell.name}
                      onChange={(e) => setNewEqToSell({ ...newEqToSell, name: e.target.value })}
                      className="w-full bg-white border border-slate-300 rounded py-1.5 px-3 focus:outline-none text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-800 mb-1 font-bold">الرقم التسلسلي (S/N): <span className="text-red-500">*</span></label>
                    <input
                      type="text"
                      placeholder="مثال: XCM2026-99"
                      value={newEqToSell.serial}
                      onChange={(e) => setNewEqToSell({ ...newEqToSell, serial: e.target.value })}
                      className="w-full bg-white border border-slate-300 rounded py-1.5 px-3 focus:outline-none  text-slate-800"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-800 mb-1 font-bold">حالة الضمان:</label>
                      <select
                        value={newEqToSell.warrantyStatus}
                        onChange={(e) => setNewEqToSell({ ...newEqToSell, warrantyStatus: e.target.value })}
                        className="w-full bg-white border border-slate-300 rounded py-1.5 px-3 focus:outline-none text-slate-800"
                      >
                        <option>سارٍ</option>
                        <option>منتهٍ</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-800 mb-1 font-bold">تاريخ الشراء:</label>
                      <input
                        type="date"
                        value={newEqToSell.purchaseDate}
                        onChange={(e) => setNewEqToSell({ ...newEqToSell, purchaseDate: e.target.value })}
                        className="w-full bg-white border border-slate-300 rounded py-1.5 px-3 focus:outline-none text-slate-800"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddNewItemToCart}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-1.5 px-3 rounded border border-emerald-700 transition-colors cursor-pointer"
                  >
                    + إدراج المعدة في قائمة البيع
                  </button>
                </div>
              )}

              {/* Sold Items Cart Summary */}
              <div className="border-t border-slate-200 pt-3 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                  <span>المعدات المدرجة في عملية البيع الحالية:</span>
                  <span className="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded text-[11px]">
                    {soldItemsList.length} معدة
                  </span>
                </div>

                {soldItemsList.length === 0 ? (
                  <div className="text-center py-3 bg-slate-50 border border-dashed border-slate-300 text-slate-400 text-[11px]">
                    لم يتم إدراج معدات في طلب البيع بعد. قم باختيار أو كتابة معدة ثم اضغط إضافة.
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                    {soldItemsList.map((item, index) => (
                      <div key={index} className="flex items-center justify-between bg-emerald-50 border border-emerald-200 p-2 rounded text-xs">
                        <div>
                          <span className="font-bold text-slate-900">{item.name}</span>
                          <span className="text-slate-500  text-[11px] block">S/N: {item.serial} {item.isStock ? "(من المستودع)" : "(جديدة)"}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSoldItemsList(prev => prev.filter((_, i) => i !== index))}
                          className="text-red-500 hover:text-red-700 p-1 cursor-pointer"
                          title="حذف من السلة"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t-[1px] border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setSellModalCustomer(null);
                    setSoldItemsList([]);
                  }}
                  className="bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 px-4 py-2 rounded cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={soldItemsList.length === 0}
                  className={`font-bold px-5 py-2 rounded border transition-colors flex items-center gap-1.5 cursor-pointer ${
                    soldItemsList.length > 0 
                      ? "bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700" 
                      : "bg-slate-300 text-slate-500 border-slate-300 cursor-not-allowed"
                  }`}
                >
                  <ShoppingCart size={15} />
                  <span>تأكيد بيع وإسناد ({soldItemsList.length}) معدات</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(custToDelete)}
        title="حذف سجل العميل"
        message={`هل أنت متأكد من حذف العميل: ${custToDelete?.company}؟`}
        onConfirm={async () => {
          setCustomers(prev => prev.filter(x => x.id !== custToDelete.id));
          setCustToDelete(null);
          toast("تم حذف سجل العميل بنجاح.", "info");
        }}
        onCancel={() => setCustToDelete(null)}
        confirmText="تأكيد حذف العميل"
      />
    </div>
  );
}



