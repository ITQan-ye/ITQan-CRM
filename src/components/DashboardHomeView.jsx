import React from "react";
import { FileText, AlertTriangle, Clock, ShieldCheck, ChevronLeft, Wrench, ShieldAlert, Users, UserCheck } from "lucide-react";
import { 
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, 
  CartesianGrid, Tooltip, PieChart, Pie, Cell 
} from "recharts";
import { useNavigate, useLocation } from "react-router-dom";
import { sortTicketsByPriority } from "../utils";

function CircularProgress({ percentage, label, colorClass = "text-corporate-blue", trailColor = "#e2e8f0" }) {
  const radius = 35;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percentage / 100) * circumference;

  return (
    <div className="bg-white border-[1px] border-slate-200 p-5 flex flex-col items-center justify-center space-y-3 rounded-none shadow-none">
      <div className="relative w-24 h-24 flex items-center justify-center">
        <svg className="w-full h-full transform -rotate-90">
          <circle
            cx="48"
            cy="48"
            r={radius}
            stroke={trailColor}
            strokeWidth="6"
            fill="transparent"
          />
          <circle
            cx="48"
            cy="48"
            r={radius}
            stroke="currentColor"
            strokeWidth="8"
            fill="transparent"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className={`${colorClass} transition-all duration-500`}
          />
        </svg>
        <span className="absolute text-base font-black text-slate-900">{Math.round(percentage)}%</span>
      </div>
      <p className="text-[11px] font-bold text-slate-600 text-center">{label}</p>
    </div>
  );
}

export default function DashboardHomeView({ tickets = [], technicians = [], warehouseParts = [], equipment = [], customers = [], onSelectTicket, navigateToTab }) {
  const navigate = useNavigate();
  const location = useLocation();
  const basePath = location.pathname.startsWith("/admin/dashboard") 
    ? "/admin/dashboard" 
    : location.pathname.startsWith("/tech/dashboard") 
      ? "/tech/dashboard" 
      : "/customer/dashboard";

  const totalTickets = tickets.length;
  
  // Calculate dynamic Circular Progress indicators
  const resolvedCount = tickets.filter(t => ["تم الإصلاح", "مغلق"].includes(t.status)).length;
  const slaPercentage = totalTickets > 0 ? (resolvedCount / totalTickets) * 100 : 100;
  
  const availableTechs = technicians.filter(tech => (parseInt(tech.currentTasks) || 0) < 3).length;
  const techAvailabilityPercentage = technicians.length > 0 ? (availableTechs / technicians.length) * 100 : 100;
  
  const inStockParts = warehouseParts.filter(p => p.stock > 0).length;
  const partsStockPercentage = warehouseParts.length > 0 ? (inStockParts / warehouseParts.length) * 100 : 100;

  // Urgent tickets
  const urgentCount = tickets.filter(t => ["عاجل", "طارئ"].includes(t.urgency) && t.status !== "مغلق").length;

  // Pending/New tickets
  const pendingCount = tickets.filter(t => ["جديد", "قيد المراجعة"].includes(t.status)).length;

  // Filter urgent & emergency tickets for bottom row table
  const priorityTickets = sortTicketsByPriority(tickets.filter(t => ["عاجل", "طارئ"].includes(t.urgency) && t.status !== "مغلق"));

  // Trend Data for Line Chart
  const getTrendData = () => {
    const countsByDate = {};
    tickets.forEach(t => {
      if (t.creationDate) {
        const parts = t.creationDate.split("-");
        if (parts.length >= 3) {
          const dateStr = `${parts[1]}-${parts[2]}`; // MM-DD
          countsByDate[dateStr] = (countsByDate[dateStr] || 0) + 1;
        }
      }
    });

    const trend = [];
    const now = new Date();
    for (let i = 14; i >= 0; i--) {
      const d = new Date();
      d.setDate(now.getDate() - i);
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const dateStr = `${mm}-${dd}`;
      trend.push({
        date: dateStr,
        count: countsByDate[dateStr] || 0
      });
    }
    return trend;
  };

  const trendData = getTrendData();

  // Ticket type distribution (6 service types)
  const serviceTypes = ["عطل", "صيانة", "تركيب", "تدريب", "معاينة", "تحديث"];
  const typeColors = ["#EF4444", "#3B82F6", "#F59E0B", "#10B981", "#8B5CF6", "#EC4899"];
  
  const typeData = totalTickets > 0 ? serviceTypes.map((type, idx) => {
    const count = tickets.filter(t => 
      (t.problemType && t.problemType.includes(type)) || 
      (t.serviceType && t.serviceType.includes(type))
    ).length;
    return {
      name: type,
      value: count,
      color: typeColors[idx]
    };
  }).filter(t => t.value > 0) : [];

  if (typeData.length === 0) {
    typeData.push({ name: "لا توجد بلاغات", value: 1, color: "#E2E8F0" });
  }

  // Helper status colors
  const getStatusBadgeClass = (status) => {
    switch (status) {
      case "جديد":
        return "bg-blue-50 text-blue-700 border-blue-300";
      case "قيد المراجعة":
        return "bg-purple-50 text-purple-700 border-purple-300";
      case "تم الإسناد":
        return "bg-amber-50 text-amber-700 border-amber-300";
      case "الفني في الطريق":
        return "bg-cyan-50 text-cyan-700 border-cyan-300";
      case "بانتظار قطعة":
        return "bg-orange-50 text-orange-700 border-orange-300";
      case "تم الإصلاح":
        return "bg-emerald-50 text-emerald-700 border-emerald-300";
      case "مغلق":
        return "bg-slate-100 text-slate-600 border-slate-300";
      default:
        return "bg-slate-50 text-slate-700 border-slate-200";
    }
  };

  const getUrgencyClass = (urgency) => {
    switch (urgency) {
      case "طارئ":
        return "text-red-700 bg-red-50 border-red-200";
      case "عاجل":
        return "text-orange-700 bg-orange-50 border-orange-200";
      default:
        return "text-slate-600 bg-slate-50 border-slate-200";
    }
  };

  return (
    <div className="space-y-8 text-slate-700 text-xs">
      {/* Page Title */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-slate-500 mt-1">لوحة تحكم إتقان الشاملة لمراقبة مؤشرات الأداء الميداني وعقود صيانة عملاء XCMG</p>
        </div>
        <div className="text-xs text-slate-400 font-bold">
          {new Date().toLocaleString("ar-SA-u-nu-latn", {
            weekday: "long",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          })}
        </div>
      </div>

      {/* Statistics Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div 
          onClick={() => navigate(`${basePath}/tickets?filter=all`)}
          className="bg-white border-[1px] border-slate-200 p-5 flex items-center justify-between hover:border-corporate-blue hover:shadow-md transition-all cursor-pointer group"
        >
          <div className="space-y-1">
            <span className="text-[11px] font-bold text-slate-500 block">إجمالي البلاغات</span>
            <span className="text-2xl font-black text-slate-900 block group-hover:text-corporate-blue transition-colors">{tickets.length}</span>
          </div>
          <div className="bg-slate-100 text-slate-700 p-3 group-hover:bg-blue-50 group-hover:text-corporate-blue transition-all">
            <FileText size={20} />
          </div>
        </div>

        <div 
          onClick={() => navigate(`${basePath}/tickets?filter=urgent`)}
          className="bg-white border-[1px] border-slate-200 p-5 flex items-center justify-between hover:border-red-500 hover:shadow-md transition-all cursor-pointer group border-r-4 border-r-red-500"
        >
          <div className="space-y-1">
            <span className="text-[11px] font-bold text-slate-500 block">البلاغات العاجلة والطارئة</span>
            <span className="text-2xl font-black text-red-600 block group-hover:text-red-700 transition-colors">{urgentCount}</span>
          </div>
          <div className="bg-red-50 text-red-655 p-3 group-hover:bg-red-100 group-hover:text-red-700 transition-all">
            <AlertTriangle size={20} className="text-red-500" />
          </div>
        </div>

        <div 
          onClick={() => navigate(`${basePath}/tickets?filter=pending`)}
          className="bg-white border-[1px] border-slate-200 p-5 flex items-center justify-between hover:border-amber-500 hover:shadow-md transition-all cursor-pointer group border-r-4 border-r-amber-500"
        >
          <div className="space-y-1">
            <span className="text-[11px] font-bold text-slate-500 block">البلاغات قيد المعالجة/الجديدة</span>
            <span className="text-2xl font-black text-amber-600 block group-hover:text-amber-700 transition-colors">{pendingCount}</span>
          </div>
          <div className="bg-amber-50 text-amber-655 p-3 group-hover:bg-amber-100 group-hover:text-amber-700 transition-all">
            <Clock size={20} className="text-amber-500" />
          </div>
        </div>

        <div 
          onClick={() => navigate(`${basePath}/technicians`)}
          className="bg-white border-[1px] border-slate-200 p-5 flex items-center justify-between hover:border-corporate-blue hover:shadow-md transition-all cursor-pointer group"
        >
          <div className="space-y-1">
            <span className="text-[11px] font-bold text-slate-500 block">الكوادر الفنية</span>
            <span className="text-2xl font-black text-slate-900 block group-hover:text-corporate-blue transition-colors">{technicians.length}</span>
          </div>
          <div className="bg-slate-100 text-slate-700 p-3 group-hover:bg-blue-50 group-hover:text-corporate-blue transition-all">
            <UserCheck size={20} />
          </div>
        </div>
      </div>

      {/* Top Row: Circular Progress indicators
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <CircularProgress percentage={slaPercentage} label="معدل الالتزام باتفاقية الخدمة SLA" colorClass="text-emerald-600" />
        <CircularProgress percentage={techAvailabilityPercentage} label="جاهزية وتوفر الكوادر الفنية" colorClass="text-corporate-blue" />
        <CircularProgress percentage={partsStockPercentage} label="حالة توافر قطع الغيار بالمخزون" colorClass="text-amber-500" />
      </div> */}

      {/* Middle Row: Line Chart & Pie Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Daily Ticket Trend Line Chart (Takes 2 cols) */}
        <div className="lg:col-span-2 bg-white border-[1px] border-slate-200 p-6 rounded-none space-y-4">
          <div className="border-b-[1px] border-slate-100 pb-2">
            <h3 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
              <Wrench size={14} className="text-corporate-blue" />
              تدفق البلاغات اليومي خلال الـ 15 يوماً الماضية (Daily Ticket Trend)
            </h3>
            <p className="text-[10px] text-slate-400 mt-0.5 font-medium">مراقبة ضغط العمل وحجم التذاكر المرفوعة يومياً</p>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#64748B", fontWeight: 700 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#64748B", fontWeight: 700 }} />
                <Tooltip formatter={(value) => [`${value} بلاغ`, "البلاغات المرفوعة"]} />
                <Line 
                  type="monotone" 
                  dataKey="count" 
                  stroke="#2563EB" 
                  strokeWidth={3} 
                  dot={{ r: 4, stroke: "#2563EB", strokeWidth: 2, fill: "#fff" }}
                  activeDot={{ r: 6 }} 
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Ticket Types Distribution Donut Chart (Takes 1 col) */}
        <div className="bg-white border-[1px] border-slate-200 p-6 rounded-none space-y-4 flex flex-col justify-between">
          <div className="border-b-[1px] border-slate-100 pb-2">
            <h3 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
              <FileText size={14} className="text-corporate-gold" />
              توزيع أنواع الطلبات المستلمة
            </h3>
            <p className="text-[10px] text-slate-400 mt-0.5 font-medium">مستويات توزيع الفئات الأكثر طلباً للصيانة والأعطال</p>
          </div>

          <div className="h-44 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={typeData}
                  cx="50%"
                  cy="50%"
                  innerRadius={40}
                  outerRadius={60}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {typeData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => [`${value} طلب`, "العدد"]} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-1.5 pt-2">
            {typeData.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between text-[10px] p-1.5 bg-slate-50 border-[1px] border-slate-150 rounded-none font-bold">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5" style={{ backgroundColor: item.color }}></span>
                  <span className="text-slate-800">{item.name}</span>
                </div>
                <span className="text-slate-900">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row: Priority Table (Urgent and Emergency tickets) */}
      <div className="bg-white border-[1px] border-slate-200 rounded-none shadow-none p-6 space-y-4">
        <div className="flex items-center justify-between border-b-[1px] border-slate-200 pb-3">
          <h3 className="text-sm font-black text-red-600 flex items-center gap-2">
            <ShieldAlert size={16} className="animate-pulse" />
            بلاغات حرجة وعاجلة تتطلب إجراء فوري (Priority Table)
          </h3>
          <button 
            onClick={() => navigateToTab("tickets")}
            className="text-xs text-corporate-blue font-bold hover:underline flex items-center gap-1"
          >
            <span>عرض جميع البلاغات ({tickets.length})</span>
            <ChevronLeft size={14} />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="enterprise-table">
            <thead>
              <tr>
                <th>رقم التذكرة</th>
                <th>العميل</th>
                <th>المعدة / السيريال</th>
                <th>درجة الاستعجال</th>
                <th>الحالة</th>
                <th>الفني المسند</th>
              </tr>
            </thead>
            <tbody>
              {priorityTickets.length === 0 ? (
                <tr>
                  <td colSpan="6" className="text-center py-6 text-slate-400 font-bold">
                    لا توجد بلاغات حرجة أو عاجلة معلقة حالياً.
                  </td>
                </tr>
              ) : (
                priorityTickets.map((ticket) => (
                  <tr 
                    key={ticket.id} 
                    onClick={() => onSelectTicket(ticket)}
                    className="hover:bg-slate-50/85 cursor-pointer transition-colors"
                  >
                    <td className="font-bold text-corporate-blue">{ticket.id}</td>
                    <td className="font-semibold text-slate-900">{ticket.customerName}</td>
                    <td>
                      <div className="font-semibold text-slate-800">{ticket.equipmentName}</div>
                      <div className="text-[10px] text-slate-400  mt-0.5">{ticket.serial}</div>
                    </td>
                    <td>
                      <span className={`inline-block px-2 py-0.5 border-[1px] text-[10px] font-bold ${getUrgencyClass(ticket.urgency)}`}>
                        {ticket.urgency}
                      </span>
                    </td>
                    <td>
                      <span className={`inline-block px-2.5 py-0.5 text-[10px] font-bold border-[1px] ${getStatusBadgeClass(ticket.status)}`}>
                        {ticket.status}
                      </span>
                    </td>
                    <td className="font-semibold text-slate-800">
                      {ticket.assignedTechnician === "غير مسند" ? (
                        <span className="text-red-500 font-bold bg-red-50 px-2 py-0.5 border-[1px] border-red-200">غير مسند</span>
                      ) : (
                        ticket.assignedTechnician
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
