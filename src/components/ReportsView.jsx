import React from "react";
import { BarChart3, TrendingUp, ShieldAlert, Award, FileText, CheckCircle2 } from "lucide-react";

export default function ReportsView({ tickets = [], technicians = [], warehouseRequests = [] }) {
  
  const techPerformance = technicians.map(tech => {
    const techTickets = tickets.filter(t => t.assignedTechnician === tech.name);
    const total = techTickets.length;
    const closed = techTickets.filter(t => t.status === "مغلق").length;
    const resolvedRate = total > 0 ? Math.round((closed / total) * 100) : 100;
    return {
      name: tech.name,
      tasks: total,
      rating: tech.rating,
      resolved: `${resolvedRate}%`
    };
  });

  const getFailuresByType = () => {
    const counts = {};
    let total = 0;
    tickets.forEach(t => {
      counts[t.problemType] = (counts[t.problemType] || 0) + 1;
      total++;
    });

    if (total === 0) {
      return [
        { type: "لا توجد بلاغات مسجلة", count: 0, percentage: 0 }
      ];
    }

    return Object.keys(counts).map(type => ({
      type: type,
      count: counts[type],
      percentage: Math.round((counts[type] / total) * 100)
    })).sort((a, b) => b.count - a.count);
  };

  const failuresByType = getFailuresByType();

  // Part prices mapping to calculate values
  const partPrices = {
    "XCMG-PART-990": 12500,
    "XCMG-PART-124": 4200,
    "XCMG-PART-332": 180,
    "XCMG-PART-401": 2900,
    "XCMG-PART-776": 22000
  };

  const sparePartsSales = warehouseRequests
    .filter(r => !r.warranty?.includes("مجاني") && r.status !== "ملغى")
    .reduce((sum, r) => sum + (r.qty * (partPrices[r.partNo] || 1000)), 0);

  const warrantyCost = warehouseRequests
    .filter(r => r.warranty?.includes("مجاني") && r.status !== "ملغى")
    .reduce((sum, r) => sum + (r.qty * (partPrices[r.partNo] || 1000)), 0);

  const closedTickets = tickets.filter(t => t.status === "مغلق").length;
  const totalTickets = tickets.length;
  const slaCommitment = totalTickets > 0 
    ? Math.round((closedTickets / totalTickets) * 100) 
    : 100;

  return (
    <div className="space-y-8">
      {/* Page Title */}
      <div>
        <h2 className="text-xl font-black text-slate-900">التقارير التحليلية ومؤشرات الأداء (KPIs)</h2>
        <p className="text-xs text-slate-500 mt-1">عرض إحصاءات التزام SLA ومبيعات قطع غيار صيانة معدات XCMG وتكلفة تغطية الضمان</p>
      </div>

      {/* Grid of Report Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Metric 1: Spare Parts Sales */}
        <div className="bg-white border-[1px] border-slate-200 p-5 rounded-none shadow-none space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">مبيعات قطع الغيار (الشهر الحالي)</span>
            <TrendingUp size={18} className="text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-slate-900">{sparePartsSales.toLocaleString()} ر.س</p>
          <div className="text-[10px] text-slate-400 font-semibold flex items-center gap-1">
            <span className="text-emerald-600 font-bold">+12.4%</span>
            <span>مقارنة بالشهر الماضي</span>
          </div>
        </div>

        {/* Metric 2: Warranty Coverage Cost */}
        <div className="bg-white border-[1px] border-slate-200 p-5 rounded-none shadow-none space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">إجمالي تكلفة الضمان المغطاة</span>
            <ShieldAlert size={18} className="text-corporate-blue" />
          </div>
          <p className="text-2xl font-black text-slate-900">{warrantyCost.toLocaleString()} ر.س</p>
          <div className="text-[10px] text-slate-400 font-semibold">
            تكاليف الإصلاحات المجانية المدفوعة
          </div>
        </div>

        {/* Metric 3: Overall SLA Commitment */}
        <div className="bg-white border-[1px] border-slate-200 p-5 rounded-none shadow-none space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">معدل التزام باتفاقيات SLA</span>
            <Award size={18} className="text-corporate-gold" />
          </div>
          <p className="text-2xl font-black text-slate-900">{slaCommitment}%</p>
          <div className="text-[10px] text-slate-400 font-semibold flex items-center gap-1 text-emerald-600 font-bold">
            <CheckCircle2 size={12} />
            <span>{slaCommitment >= 95 ? "ضمن نطاق الأداء المخطط (أعلى من 95%)" : "أقل من النطاق المخطط"}</span>
          </div>
        </div>

      </div>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Failure Types Chart */}
        <div className="bg-white border-[1px] border-slate-200 p-6 rounded-none shadow-none space-y-5 text-xs text-slate-700">
          <div className="border-b-[1px] border-slate-200 pb-3 flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <span className="w-1.5 h-3 bg-slate-900"></span>
              أكثر الأعطال الفنية تكراراً بالأسطول
            </h3>
            <span className="text-[10px] text-slate-400 font-bold">حسب تصنيف البلاغات</span>
          </div>

          <div className="space-y-4">
            {failuresByType.map((item, idx) => (
              <div key={idx} className="space-y-1.5">
                <div className="flex justify-between font-semibold">
                  <span className="text-slate-800">{item.type}</span>
                  <span className="text-slate-900 font-bold">{item.count} بلاغ ({item.percentage}%)</span>
                </div>
                {/* Horizontal Progress Bar */}
                <div className="w-full bg-slate-100 h-3 border-[1px] border-slate-200 rounded-none overflow-hidden">
                  <div 
                    className="bg-slate-900 h-full rounded-none" 
                    style={{ width: `${item.percentage}%` }}
                  ></div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Technician Performance Directory */}
        <div className="bg-white border-[1px] border-slate-200 p-6 rounded-none shadow-none space-y-4 text-xs">
          <div className="border-b-[1px] border-slate-200 pb-3">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <span className="w-1.5 h-3 bg-corporate-blue"></span>
              جدول تقييم إنتاجية المهندسين الفنيين
            </h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b-[1px] border-slate-200">
                  <th className="py-2 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">الفني</th>
                  <th className="py-2 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">المهام المكتملة</th>
                  <th className="py-2 px-3 font-bold text-slate-600 border-l-[1px] border-slate-200">معدل التقييم</th>
                  <th className="py-2 px-3 font-bold text-slate-600">نسبة الالتزام بالوقت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-semibold text-slate-800">
                {techPerformance.map((tech, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/50">
                    <td className="py-3 px-3 text-slate-900 border-l-[1px] border-slate-100">{tech.name}</td>
                    <td className="py-3 px-3 border-l-[1px] border-slate-100 ">{tech.tasks} مهام</td>
                    <td className="py-3 px-3 border-l-[1px] border-slate-100  text-corporate-gold font-bold">★ {tech.rating}</td>
                    <td className="py-3 px-3 text-emerald-600  font-bold">{tech.resolved}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  );
}
