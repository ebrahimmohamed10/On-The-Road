import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Bell,
  ClipboardCheck,
  Globe,
  Loader2,
  RefreshCw,
  RotateCcw,
  Route as RouteIcon,
  Search,
  UserCheck,
  X,
} from "lucide-react";
import { useLanguage } from "../../i18n/LanguageContext";
import { supabase } from "../../lib/supabase";

interface SearchResultItem {
  id: string;
  kind: "verification" | "driver" | "trip";
  title: string;
  subtitle: string;
  badge: string;
  badgeClass: string;
  to: string;
}

interface NotificationItem {
  id: string;
  kind: "verification" | "emergency" | "report" | "refund";
  title: string;
  subtitle: string;
  createdAt: string;
  to: string;
}

function toArabicDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
}

function formatRelativeTime(isoDate: string, isAr: boolean): string {
  const diffMs = Math.max(0, Date.now() - new Date(isoDate).getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return isAr ? "الآن" : "Just now";
  if (mins < 60) {
    return isAr ? `منذ ${toArabicDigits(mins)} دقيقة` : `${mins}m ago`;
  }
  const hours = Math.floor(mins / 60);
  if (hours < 24) {
    return isAr ? `منذ ${toArabicDigits(hours)} ساعة` : `${hours}h ago`;
  }
  const days = Math.floor(hours / 24);
  return isAr ? `منذ ${toArabicDigits(days)} يوم` : `${days}d ago`;
}

export function Topbar() {
  const { lang, toggleLang } = useLanguage();
  const navigate = useNavigate();
  const isAr = lang === "ar";

  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [results, setResults] = useState<SearchResultItem[]>([]);

  const [notifOpen, setNotifOpen] = useState(false);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [totalAlerts, setTotalAlerts] = useState(0);

  const searchBoxRef = useRef<HTMLDivElement>(null);
  const notifBoxRef = useRef<HTMLDivElement>(null);

  const todayLabel = new Intl.DateTimeFormat(isAr ? "ar-EG" : "en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchBoxRef.current && !searchBoxRef.current.contains(target)) {
        setSearchOpen(false);
      }
      if (notifBoxRef.current && !notifBoxRef.current.contains(target)) {
        setNotifOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSearchOpen(false);
        setNotifOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const loadNotifications = useCallback(async () => {
    setNotifLoading(true);

    const [vrRes, emgRes, repRes, refRes] = await Promise.all([
      supabase
        .from("verification_requests")
        .select("id, user_id, user_role, submitted_at", { count: "exact" })
        .in("status", ["submitted", "in_review"])
        .order("submitted_at", { ascending: false })
        .limit(4),
      supabase
        .from("emergency_incidents")
        .select("id, incident_type, reported_at", { count: "exact" })
        .in("status", ["open", "acknowledged"])
        .order("reported_at", { ascending: false })
        .limit(3),
      supabase
        .from("reports")
        .select("id, category, created_at", { count: "exact" })
        .in("status", ["open", "under_review"])
        .order("created_at", { ascending: false })
        .limit(3),
      supabase
        .from("refund_requests")
        .select("id, amount_minor, created_at", { count: "exact" })
        .eq("status", "open")
        .order("created_at", { ascending: false })
        .limit(3),
    ]);

    const vrRows = vrRes.data ?? [];
    const userIds = Array.from(new Set(vrRows.map((v) => v.user_id)));

    const { data: profiles } =
      userIds.length > 0
        ? await supabase.from("profiles").select("id, name").in("id", userIds)
        : { data: [] };

    const nameMap = new Map((profiles ?? []).map((p) => [p.id, p.name]));

    const combined: NotificationItem[] = [
      ...vrRows.map((v) => {
        const userName =
          nameMap.get(v.user_id)?.trim() || (isAr ? "مستخدم" : "User");
        const roleText =
          v.user_role === "driver"
            ? isAr
              ? "سائق"
              : "Driver"
            : isAr
              ? "راكب"
              : "Passenger";
        return {
          id: `vr-${v.id}`,
          kind: "verification" as const,
          title: isAr ? `طلب توثيق: ${userName}` : `Verification: ${userName}`,
          subtitle: roleText,
          createdAt: v.submitted_at,
          to: `/review/${v.id}`,
        };
      }),
      ...(emgRes.data ?? []).map((e) => ({
        id: `emg-${e.id}`,
        kind: "emergency" as const,
        title: isAr
          ? `بلاغ طوارئ: ${e.incident_type}`
          : `Emergency: ${e.incident_type}`,
        subtitle: isAr ? "يتطلب تدخلاً فورياً" : "Immediate attention",
        createdAt: e.reported_at,
        to: "/complaints",
      })),
      ...(repRes.data ?? []).map((r) => ({
        id: `rep-${r.id}`,
        kind: "report" as const,
        title: isAr ? `شكوى جديدة: ${r.category}` : `New Report: ${r.category}`,
        subtitle: isAr ? "بلاغات المستخدمين" : "User reports",
        createdAt: r.created_at,
        to: "/complaints",
      })),
      ...(refRes.data ?? []).map((rf) => {
        const egp = (Number(rf.amount_minor ?? 0) / 100).toFixed(0);
        return {
          id: `ref-${rf.id}`,
          kind: "refund" as const,
          title: isAr
            ? `طلب استرداد (${toArabicDigits(egp)} ج.م)`
            : `Refund Request (${egp} EGP)`,
          subtitle: isAr ? "المدفوعات والاسترداد" : "Payments & refunds",
          createdAt: rf.created_at,
          to: "/payments",
        };
      }),
    ].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    const total =
      (vrRes.count ?? 0) +
      (emgRes.count ?? 0) +
      (repRes.count ?? 0) +
      (refRes.count ?? 0);

    setNotifications(combined.slice(0, 8));
    setTotalAlerts(total);
    setNotifLoading(false);
  }, [isAr]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadNotifications();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadNotifications]);
  useEffect(() => {
    const channel = supabase
      .channel("topbar-alerts-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "verification_requests" },
        () => loadNotifications(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "emergency_incidents" },
        () => loadNotifications(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "reports" },
        () => loadNotifications(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "refund_requests" },
        () => loadNotifications(),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadNotifications]);
  useEffect(() => {
    const raw = query.trim();
    if (raw.length < 2) {
      const clearId = window.setTimeout(() => {
        setResults([]);
        setSearching(false);
      }, 0);
      return () => window.clearTimeout(clearId);
    }

    const sanitized = raw.replace(/[,%()]/g, " ").trim();
    if (!sanitized) {
      const clearId = window.setTimeout(() => {
        setResults([]);
        setSearching(false);
      }, 0);
      return () => window.clearTimeout(clearId);
    }

    let active = true;
    const startId = window.setTimeout(() => {
      if (active) setSearching(true);
    }, 0);

    const timer = window.setTimeout(async () => {
      const hexCandidate = sanitized.replace(/^#/, "").toLowerCase();
      const isHexPrefix = /^[0-9a-f]{4,36}$/.test(hexCandidate);

      const [privRes, profRes, tripsRes, hexTripsRes, hexVrRes] =
        await Promise.all([
          supabase
            .from("user_private_details")
            .select("user_id, full_legal_name, national_id, city")
            .or(
              `full_legal_name.ilike.%${sanitized}%,national_id.ilike.%${sanitized}%`,
            )
            .limit(6),
          supabase
            .from("profiles")
            .select("id, name, phone, car_plate")
            .or(
              `name.ilike.%${sanitized}%,phone.ilike.%${sanitized}%,car_plate.ilike.%${sanitized}%`,
            )
            .limit(6),
          supabase
            .from("trips")
            .select("id, origin_city, destination_city, departure_time, status")
            .or(
              `origin_city.ilike.%${sanitized}%,destination_city.ilike.%${sanitized}%`,
            )
            .order("departure_time", { ascending: false })
            .limit(5),
          isHexPrefix
            ? supabase
                .from("trips")
                .select(
                  "id, origin_city, destination_city, departure_time, status",
                )
                .order("departure_time", { ascending: false })
                .limit(100)
            : Promise.resolve({ data: [] }),
          isHexPrefix
            ? supabase
                .from("verification_requests")
                .select("id, user_id, user_role, status, submitted_at")
                .order("submitted_at", { ascending: false })
                .limit(100)
            : Promise.resolve({ data: [] }),
        ]);

      if (!active) return;

      const matchedHexVr = (hexVrRes.data ?? []).filter((vr) =>
        vr.id.toLowerCase().startsWith(hexCandidate),
      );

      const userIds = Array.from(
        new Set([
          ...(privRes.data ?? []).map((p) => p.user_id),
          ...(profRes.data ?? []).map((p) => p.id),
          ...matchedHexVr.map((v) => v.user_id),
        ]),
      );

      const [extraProfilesRes, extraPrivRes, vrByUserRes, dpByUserRes] =
        userIds.length > 0
          ? await Promise.all([
              supabase
                .from("profiles")
                .select("id, name, phone, car_plate")
                .in("id", userIds),
              supabase
                .from("user_private_details")
                .select("user_id, full_legal_name, national_id, city")
                .in("user_id", userIds),
              supabase
                .from("verification_requests")
                .select("id, user_id, user_role, status, submitted_at")
                .in("user_id", userIds)
                .order("submitted_at", { ascending: false }),
              supabase
                .from("driver_profiles")
                .select("id, user_id, status")
                .in("user_id", userIds),
            ])
          : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }];

      if (!active) return;

      const profileMap = new Map(
        (extraProfilesRes.data ?? []).map((p) => [p.id, p]),
      );
      const privateMap = new Map(
        (extraPrivRes.data ?? []).map((p) => [p.user_id, p]),
      );
      const vrMap = new Map<
        string,
        { id: string; user_role: string; status: string }
      >();
      for (const vr of [...matchedHexVr, ...(vrByUserRes.data ?? [])]) {
        if (!vrMap.has(vr.user_id)) {
          vrMap.set(vr.user_id, vr);
        }
      }
      const dpMap = new Map(
        (dpByUserRes.data ?? []).map((d) => [d.user_id, d]),
      );

      const items: SearchResultItem[] = [];

      for (const uid of userIds.slice(0, 6)) {
        const prof = profileMap.get(uid);
        const priv = privateMap.get(uid);
        const vr = vrMap.get(uid);
        const dp = dpMap.get(uid);

        const displayName =
          priv?.full_legal_name?.trim() ||
          prof?.name?.trim() ||
          (isAr ? "مستخدم" : "User");

        const metaParts = [
          priv?.national_id
            ? isAr
              ? `قومي: ${toArabicDigits(priv.national_id)}`
              : `ID: ${priv.national_id}`
            : null,
          prof?.phone ? (isAr ? toArabicDigits(prof.phone) : prof.phone) : null,
          prof?.car_plate || null,
        ].filter(Boolean);

        if (vr) {
          items.push({
            id: `vr-${vr.id}`,
            kind: "verification",
            title: displayName,
            subtitle:
              metaParts.join(" • ") || `#${vr.id.slice(0, 8).toUpperCase()}`,
            badge: isAr ? "ملف توثيق" : "Verification",
            badgeClass: "bg-[#FEF3C7] text-[#B45309]",
            to: `/review/${vr.id}`,
          });
        } else if (dp) {
          items.push({
            id: `dp-${dp.id}`,
            kind: "driver",
            title: displayName,
            subtitle: metaParts.join(" • ") || (isAr ? "سائق معتمد" : "Driver"),
            badge: isAr ? "سائق" : "Driver",
            badgeClass: "bg-[#DCFCE7] text-[#15803D]",
            to: "/drivers",
          });
        }
      }

      const tripMap = new Map<
        string,
        {
          id: string;
          origin_city: string;
          destination_city: string;
          departure_time: string;
          status: string;
        }
      >();
      for (const t of tripsRes.data ?? []) {
        tripMap.set(t.id, t);
      }
      if (isHexPrefix) {
        for (const t of hexTripsRes.data ?? []) {
          if (t.id.toLowerCase().startsWith(hexCandidate)) {
            tripMap.set(t.id, t);
          }
        }
      }

      for (const t of Array.from(tripMap.values()).slice(0, 5)) {
        const code = t.id.slice(0, 8).toUpperCase();
        const depDate = new Date(t.departure_time).toLocaleDateString(
          isAr ? "ar-EG" : "en-GB",
          { day: "numeric", month: "short" },
        );
        items.push({
          id: `tr-${t.id}`,
          kind: "trip",
          title: `${t.origin_city} ← ${t.destination_city}`,
          subtitle: `#${code} • ${depDate}`,
          badge: isAr ? "رحلة" : "Trip",
          badgeClass: "bg-[#EEF2FF] text-[#3730A3]",
          to: "/trips",
        });
      }

      setResults(items);
      setSearching(false);
    }, 300);

    return () => {
      active = false;
      window.clearTimeout(startId);
      window.clearTimeout(timer);
    };
  }, [query, isAr]);

  const handleSelectResult = (to: string) => {
    setSearchOpen(false);
    setQuery("");
    navigate(to);
  };

  const handleSelectNotification = (to: string) => {
    setNotifOpen(false);
    navigate(to);
  };

  const badgeCountLabel =
    totalAlerts > 99
      ? isAr
        ? "+٩٩"
        : "99+"
      : isAr
        ? toArabicDigits(totalAlerts)
        : String(totalAlerts);

  return (
    <header className="h-16 bg-white border-b border-slate-100 px-6 flex items-center justify-between gap-4 shrink-0 relative z-30">
      <div ref={searchBoxRef} className="relative w-full max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
        <input
          type="text"
          value={query}
          onFocus={() => setSearchOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setSearchOpen(true);
          }}
          placeholder={
            isAr
              ? "ابحث باسم أو رقم قومي أو رقم رحلة"
              : "Search by name, national ID, or trip ID"
          }
          className="w-full bg-[#F4F6FA] text-xs text-slate-800 placeholder:text-slate-400 rounded-xl ps-10 pe-9 py-2.5 outline-none focus:ring-2 focus:ring-[#0B1736]/10"
        />

        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setResults([]);
            }}
            className="absolute top-1/2 -translate-y-1/2 end-2.5 p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}

        {searchOpen && query.trim().length >= 2 && (
          <div className="absolute top-full mt-2 start-0 w-full bg-white rounded-2xl border border-slate-200/90 shadow-lg overflow-hidden z-40">
            {searching ? (
              <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{isAr ? "جاري البحث..." : "Searching..."}</span>
              </div>
            ) : results.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                {isAr ? "لا توجد نتائج مطابقة" : "No matching results"}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                {results.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectResult(item.to)}
                    className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors text-start cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-[#F4F6FA] text-[#0B1736] flex items-center justify-center shrink-0">
                        {item.kind === "verification" ? (
                          <ClipboardCheck className="w-4 h-4" />
                        ) : item.kind === "driver" ? (
                          <UserCheck className="w-4 h-4" />
                        ) : (
                          <RouteIcon className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#0B1736] truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate mt-0.5">
                          {item.subtitle}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${item.badgeClass}`}
                    >
                      {item.badge}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-3">
        <span className="text-xs text-slate-400 hidden sm:inline">
          {todayLabel}
        </span>

        <button
          type="button"
          onClick={toggleLang}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <Globe className="w-3.5 h-3.5 text-slate-400" />
          <span>{isAr ? "English" : "عربي"}</span>
        </button>

        <div ref={notifBoxRef} className="relative">
          <button
            type="button"
            onClick={() => {
              const next = !notifOpen;
              setNotifOpen(next);
              if (next) loadNotifications();
            }}
            className="relative w-9 h-9 rounded-full bg-[#F4F6FA] flex items-center justify-center text-slate-600 hover:bg-slate-200/70 transition-colors cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            {totalAlerts > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#F59E0B] text-[#0B1736] text-[10px] font-bold flex items-center justify-center absolute -top-1 -end-1">
                {badgeCountLabel}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute top-full mt-2 end-0 w-80 sm:w-96 bg-white rounded-2xl border border-slate-200/90 shadow-lg overflow-hidden z-40">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold text-[#0B1736]">
                    {isAr ? "التنبيهات والإجراءات المعلقة" : "Pending Alerts"}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {isAr
                      ? `${toArabicDigits(totalAlerts)} عنصر يتطلب المتابعة`
                      : `${totalAlerts} items requiring attention`}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={loadNotifications}
                  disabled={notifLoading}
                  title={isAr ? "تحديث" : "Refresh"}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-[#0B1736] hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${notifLoading ? "animate-spin" : ""}`}
                  />
                </button>
              </div>

              {notifications.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  {notifLoading
                    ? isAr
                      ? "جاري التحميل..."
                      : "Loading..."
                    : isAr
                      ? "لا توجد تنبيهات معلقة حالياً"
                      : "No pending alerts right now"}
                </div>
              ) : (
                <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                  {notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => handleSelectNotification(n.to)}
                      className="w-full px-4 py-3 flex items-start gap-3 hover:bg-slate-50 transition-colors text-start cursor-pointer"
                    >
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                          n.kind === "emergency"
                            ? "bg-[#FEE2E2] text-[#DC2626]"
                            : n.kind === "verification"
                              ? "bg-[#FEF3C7] text-[#B45309]"
                              : "bg-[#EEF2FF] text-[#3730A3]"
                        }`}
                      >
                        {n.kind === "verification" ? (
                          <ClipboardCheck className="w-4 h-4" />
                        ) : n.kind === "refund" ? (
                          <RotateCcw className="w-4 h-4" />
                        ) : (
                          <AlertTriangle className="w-4 h-4" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-bold text-[#0B1736] truncate">
                          {n.title}
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 mt-0.5">
                          <span className="truncate">{n.subtitle}</span>
                          <span className="shrink-0">
                            {formatRelativeTime(n.createdAt, isAr)}
                          </span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
