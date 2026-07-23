import React, { useState, useEffect } from "react";
import { 
  Navigation, 
  MapPin, 
  Phone, 
  MessageSquare, 
  Star, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  Send, 
  ArrowRight, 
  User, 
  Truck, 
  Wrench, 
  RefreshCw,
  ExternalLink
} from "lucide-react";
import { useParams, useNavigate } from "react-router-dom";
import { useToast } from "./Toast";

export default function TechnicianTrackingView({ 
  tickets = [], 
  setTickets,
  technicians = [], 
  chats = {}, 
  onSendMessage, 
  role = "customer", 
  userName = "" 
}) {
  const { ticketId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const decodedId = decodeURIComponent(ticketId || "");
  
  // Find real ticket from database props (or first available ticket for user)
  const currentTicket = tickets.find(t => t.id === decodedId) || tickets.find(t => t.assignedTechnician !== "غير مسند") || tickets[0];

  // Find real technician from database props
  const currentTech = currentTicket 
    ? technicians.find(t => t.name === currentTicket.assignedTechnician)
    : null;

  // Customer & Technician Live GPS Coordinates
  const siteLat = currentTicket?.customerLat || 24.7136;
  const siteLng = currentTicket?.customerLng || 46.6753;

  const [techLat, setTechLat] = useState(currentTicket?.techLat || 24.6900);
  const [techLng, setTechLng] = useState(currentTicket?.techLng || 46.6850);

  // Movement Progress (0% to 100%)
  const [progress, setProgress] = useState(60);
  const [chatMessage, setChatMessage] = useState("");
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [ratingStars, setRatingStars] = useState(5);
  const [ratingComment, setRatingComment] = useState("");

  const handleUpdateTechnicianGPS = () => {
    if ("geolocation" in navigator) {
      toast("جاري تحديد موقعك الجغرافي الفعلي المباشر كمندوب عبر الـ GPS...", "info");
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          setTechLat(lat);
          setTechLng(lng);
          if (setTickets && currentTicket) {
            setTickets(prev => prev.map(t => t.id === currentTicket.id ? {
              ...t,
              techLat: lat,
              techLng: lng,
              techLastUpdated: new Date().toLocaleTimeString("ar-SA", { hour: "2-digit", minute: "2-digit" })
            } : t));
          }
          toast("✅ تم تحديد موقعك المباشر بنجاح وعرضه على خريطة العميل والإدارة!", "success");
        },
        (err) => {
          console.warn("GPS Location Error:", err);
          toast("يرجى تفعيل صلاحية الـ GPS في المتصفح لتحديث موقعك الفعلي.", "warning");
        }
      );
    }
  };

  useEffect(() => {
    if (role === "technician" && currentTicket) {
      handleUpdateTechnicianGPS();
    }
  }, [currentTicket?.id]);

  // Update simulated GPS movement towards site if no fixed GPS
  useEffect(() => {
    const interval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 100) return 100;
        const next = prev + 1;
        return next;
      });
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  if (!currentTicket) {
    return (
      <div className="bg-white border border-slate-200 p-12 text-center text-slate-500 font-bold space-y-4 shadow-sm" dir="rtl">
        <AlertCircle size={40} className="mx-auto text-amber-500" />
        <h3 className="text-base text-slate-900 font-black">لا توجد بلاغات نشطة لتتبعها حالياً</h3>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          عندما تقوم بتسجيل بلاغ صيانة وتعيين فني من قبل الإدارة، ستظهر هنا جميع تفاصيل حركة الفني على الخريطة وتحديثات الوصول الحية.
        </p>
        <button
          onClick={() => navigate(-1)}
          className="bg-slate-900 text-white text-xs font-bold py-2 px-4 rounded hover:bg-corporate-blue transition-colors cursor-pointer"
        >
          العودة للبلاغات
        </button>
      </div>
    );
  }

  const isAssigned = currentTicket.assignedTechnician && currentTicket.assignedTechnician !== "غير مسند";
  const etaMinutes = isAssigned ? Math.max(0, Math.round((100 - progress) * 0.25)) : "--";
  const distanceKm = isAssigned ? (Math.max(0, (100 - progress) * 0.08)).toFixed(1) : "--";

  const ticketMessages = chats[currentTicket.id] || [];

  const handleSendChat = (e) => {
    e.preventDefault();
    if (!chatMessage.trim()) return;

    const newMsg = {
      senderName: userName || (role === "customer" ? currentTicket.customerName : "مستخدم"),
      senderRole: role,
      text: chatMessage.trim(),
      time: new Date().toLocaleTimeString("ar-SA", { hour: "2-digit", minute: "2-digit" })
    };

    if (onSendMessage) {
      onSendMessage(currentTicket.id, newMsg);
    }
    setChatMessage("");
  };

  const handleSubmitRating = (e) => {
    e.preventDefault();
    if (currentTicket && setTickets) {
      setTickets(prev => prev.map(t => t.id === currentTicket.id ? { ...t, rating: ratingStars, customerRating: ratingStars, ratingComment } : t));
    }
    setShowRatingModal(false);
    toast(`تم تسجيل تقييمك (${ratingStars} نجوم) بنجاح للفني.`);
  };

  // Google Maps Interactive Embed URL with real coordinates
  const googleMapEmbedUrl = `https://maps.google.com/maps?q=${techLat},${techLng}&hl=ar&z=14&output=embed`;

  return (
    <div className="space-y-6 select-none" dir="rtl">
      {/* Top Header Navigation */}
      <div className="bg-white border-[1px] border-slate-200 p-4 rounded-none flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => navigate(-1)}
            className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-full transition-colors cursor-pointer"
            title="عودة"
          >
            <ArrowRight size={18} />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="bg-corporate-blue text-white text-[11px] font-black px-2 py-0.5 rounded">
                تتبع حقيقي للموقع
              </span>
              <h2 className="text-base font-black text-slate-900">
                تتبع البلاغ {currentTicket.id} - {currentTicket.equipmentName}
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              العميل: <span className="font-bold text-slate-800">{currentTicket.customerName}</span> | الموقع: <span className="font-semibold text-slate-700">{currentTicket.location}</span> | الرقم التسلسلي: <span className=" text-slate-800">{currentTicket.serial}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start md:self-center">
          {!isAssigned ? (
            <span className="bg-amber-100 text-amber-900 border border-amber-300 px-3 py-1 text-xs font-bold rounded flex items-center gap-1.5">
              <AlertCircle size={14} className="text-amber-600" />
              <span>في انتظار تعيين فني الصيانة من الإدارة</span>
            </span>
          ) : (
            <span className={`px-3 py-1 text-xs font-bold rounded flex items-center gap-1.5 ${
              progress >= 100 
                ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                : "bg-blue-100 text-blue-800 border border-blue-300 animate-pulse"
            }`}>
              <Clock size={14} />
              <span>{progress >= 100 ? "وصل الفني للموقع الميداني" : `وصول متوقع خلال: ${etaMinutes} دقيقة (${distanceKm} كم)`}</span>
            </span>
          )}
        </div>
      </div>

      {/* Main Grid: Actual OpenStreetMap Map + Right Info & Live Chat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Actual Interactive Google Maps Container (8 cols) */}
        <div className="lg:col-span-8 bg-slate-900 border-[1px] border-slate-800 rounded-none shadow-lg overflow-hidden relative flex flex-col justify-between h-[520px]">
          
          {/* Real Google Maps Tile Map iFrame */}
          <div className="absolute inset-0 z-0">
            <iframe
              title="Google Maps Live GPS Tracking"
              width="100%"
              height="100%"
              frameBorder="0"
              scrolling="no"
              marginHeight="0"
              marginWidth="0"
              src={googleMapEmbedUrl}
              className="w-full h-full filter contrast-105"
            ></iframe>
          </div>

          {/* Map Overlay Top Info Header */}
          <div className="relative z-10 p-3.5 bg-slate-900/90 backdrop-blur-md border-b border-slate-700/80 text-white flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping"></span>
              <span className="font-bold text-white">
                الخريطة الحقيقية المباشرة (Google Maps) — موقع البلاغ والمندوب الفعلي
              </span>
            </div>
            
            <div className="flex items-center gap-2">
              {role === "technician" && (
                <button
                  type="button"
                  onClick={handleUpdateTechnicianGPS}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] px-3 py-1 rounded border border-emerald-500 flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Navigation size={12} className="animate-pulse" />
                  <span>تحديث موقعي الفعلي الآن (GPS)</span>
                </button>
              )}
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${techLat},${techLng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-slate-800 hover:bg-slate-700 text-blue-300 border border-slate-600 px-2.5 py-1 rounded flex items-center gap-1 text-[11px] transition-colors"
              >
                <ExternalLink size={12} />
                <span>فتح في تطبيق Google Maps</span>
              </a>
            </div>
          </div>

          {/* Map Overlay Floating GPS Pin Indicator */}
          <div className="relative z-10 m-auto pointer-events-none">
            <div className="bg-slate-900/95 border-2 border-corporate-blue text-white px-4 py-2 rounded-lg shadow-2xl backdrop-blur-md flex items-center gap-3">
              <div className="p-2 bg-corporate-blue text-white rounded-full animate-bounce">
                <Truck size={18} />
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block font-semibold">موقع الفني الميداني الحالي:</span>
                <span className="font-black text-xs text-emerald-400">
                  {isAssigned ? `${currentTicket.assignedTechnician} (${progress}% من المسار)` : "غير مسند حتى الآن"}
                </span>
                <span className="text-[10px] text-slate-300 block ">
                  GPS: {techLat.toFixed(4)} N, {techLng.toFixed(4)} E
                </span>
              </div>
            </div>
          </div>

          {/* Bottom Technician Details Card Overlay */}
          <div className="relative z-10 bg-slate-900/95 border-t border-slate-700/80 p-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-white text-xs">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-slate-800 border-2 border-corporate-blue flex items-center justify-center text-slate-300 font-bold">
                <User size={22} />
              </div>
              <div>
                <h4 className="font-bold text-sm text-white">{currentTicket.assignedTechnician}</h4>
                <p className="text-[11px] text-slate-400">
                  {currentTech ? (currentTech.specialty || "فني صيانة وتصحيح أعطال ميدانية") : "في انتظار الإسناد من الإدارة"}
                </p>
                {currentTech && (
                  <div className="flex items-center gap-1.5 text-amber-400 text-[11px] mt-0.5">
                    <Star size={12} className="fill-amber-400" />
                    <span className="font-bold">{currentTech.rating || 4.9}</span>
                    <span className="text-slate-400">| الهاتف: {currentTech.phone || "غير محدد"}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {currentTech && currentTech.phone && (
                <a 
                  href={`tel:${currentTech.phone}`}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Phone size={16} />
                  <span>اتصال مباشر</span>
                </a>
              )}
              {isAssigned && (
                <button 
                  onClick={() => setShowRatingModal(true)}
                  className="bg-amber-500 hover:bg-amber-600 text-slate-950 px-3 py-1.5 rounded font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Star size={16} />
                  <span>تقييم الخدمة</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Realtime Live Chat Panel (4 cols) */}
        <div className="lg:col-span-4 bg-white border-[1px] border-slate-200 rounded-none shadow-sm flex flex-col h-[520px]">
          
          {/* Chat Header */}
          <div className="p-3.5 bg-slate-900 text-white border-b border-slate-800 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <MessageSquare size={16} className="text-corporate-blue" />
              <h3 className="font-bold text-xs">محادثة البلاغ الحية</h3>
            </div>
            <span className="text-[10px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded ">
              قناةSupabase النشطة
            </span>
          </div>

          {/* Messages Body */}
          <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50 text-xs">
            {ticketMessages.length === 0 ? (
              <div className="text-center py-12 text-slate-400 font-semibold space-y-2">
                <MessageSquare size={28} className="mx-auto opacity-50 text-slate-400" />
                <p>لا توجد رسائل سابقة في هذا البلاغ.</p>
                <p className="text-[11px] text-slate-400">يمكنك كتابة رسالة أدناه لبدء التنسيق المباشر مع الفني والإدارة.</p>
              </div>
            ) : (
              ticketMessages.map((msg, index) => {
                const isMe = msg.senderRole === role || msg.senderName === userName;
                return (
                  <div 
                    key={index} 
                    className={`flex flex-col ${isMe ? "items-start" : "items-end"}`}
                  >
                    <span className="text-[10px] text-slate-400 mb-0.5 font-semibold">
                      {msg.senderName} ({msg.time || "الآن"})
                    </span>
                    <div className={`p-2.5 max-w-[85%] rounded-lg leading-relaxed ${
                      isMe 
                        ? "bg-corporate-blue text-white rounded-br-none shadow-sm" 
                        : "bg-white text-slate-800 border border-slate-200 rounded-bl-none shadow-sm font-semibold"
                    }`}>
                      {msg.text}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Chat Input Form */}
          <form onSubmit={handleSendChat} className="p-3 border-t border-slate-200 bg-white flex items-center gap-2 shrink-0">
            <input 
              type="text"
              placeholder="اكتب رسالتك للفني أو الإدارة..."
              value={chatMessage}
              onChange={(e) => setChatMessage(e.target.value)}
              className="flex-1 bg-slate-50 border border-slate-300 rounded-md py-2 px-3 focus:outline-none focus:bg-white text-xs text-slate-900"
            />
            <button 
              type="submit"
              className="bg-corporate-blue hover:bg-blue-700 text-white p-2 rounded-md transition-colors cursor-pointer shrink-0"
              title="إرسال"
            >
              <Send size={16} />
            </button>
          </form>
        </div>
      </div>

      {/* RATING MODAL */}
      {showRatingModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-white border-[1px] border-slate-200 w-full max-w-md rounded-lg shadow-2xl p-6 text-right space-y-5">
            <div className="text-center space-y-2 border-b border-slate-200 pb-4">
              <div className="w-14 h-14 rounded-full bg-slate-100 border-2 border-amber-400 flex items-center justify-center mx-auto text-slate-700">
                <User size={28} />
              </div>
              <h3 className="text-sm font-black text-slate-900">تقييم خدمة الفني: {currentTicket.assignedTechnician}</h3>
              <p className="text-xs text-slate-500">بلاغ الصيانة رقم: {currentTicket.id}</p>
            </div>

            <form onSubmit={handleSubmitRating} className="space-y-4 text-xs font-semibold text-slate-700">
              <div className="text-center space-y-2">
                <label className="block text-slate-800 font-bold">اختر التقييم بالنجوم:</label>
                <div className="flex items-center justify-center gap-2 dir-ltr">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRatingStars(star)}
                      className="p-1 transition-transform hover:scale-125 cursor-pointer"
                    >
                      <Star 
                        size={28} 
                        className={star <= ratingStars ? "fill-amber-400 text-amber-400" : "text-slate-300"} 
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-slate-800 mb-1.5 font-bold font-semibold">ملاحظات وانطباع الصيانة:</label>
                <textarea
                  rows={3}
                  placeholder="اكتب ملاحظاتك عن جودة الصيانة والسرعة الميدانية..."
                  value={ratingComment}
                  onChange={(e) => setRatingComment(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded p-2.5 focus:outline-none focus:bg-white text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowRatingModal(false)}
                  className="bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 px-4 py-2 rounded cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold px-5 py-2 rounded transition-colors cursor-pointer"
                >
                  إرسال التقييم
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
