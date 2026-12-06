import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ClipboardCheck, UserPlus, Car, AlertTriangle } from "lucide-react";
import { useLanguage } from "../i18n/LanguageContext";
import { supabase } from "../lib/supabase";

type PeriodKey = "today" | "7d" | "30d";

interface DailyTripRow {
  day_date: string;
  trip_count: number;
}

interface OldestPendingRow {
  id: string;
  user_role: string;
  submitted_at: string;
  user_name: string;
}

interface RecentLogRow {
  id: string;
  action: string;
  entity_type: string | null;
  occurred_at: string;
  metadata: Record<string, unknown> | null;
  actor_name: string;
}

interface DashboardOverviewData {
  pending_count: number;
  pending_over_24h: number;
  verified_drivers: number;
  verified_week: number;
  trips_today: number;
  active_trips: number;
  open_reports: number;
  daily_trips: DailyTripRow[];
  oldest_pending: OldestPendingRow[];
  decisions: {
    approved: number;
    resubmission: number;
    rejected: number;
  };
  recent_logs: RecentLogRow[];
}

function formatNumber(value: number, isAr: boolean): string {
  return value.toLocaleString(isAr ? "ar-EG" : "en-US");
}

function formatRelativeTime(isoDate: string, isAr: boolean): string {
  const diffMs = Math.max(0, Date.now() - new Date(isoDate).getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return isAr ? "الآن" : "Just now";
  if (mins < 60) {
    return isAr ? `منذ ${formatNumber(mins, true)} دقيقة` : `${mins} mins ago`;
  }
  const hours = Math.floor(mins / 60);
  if (hours < 24) {
    return isAr
      ? `منذ ${formatNumber(hours, true)} ساعة`
      : `${hours} hours ago`;
  }
  const days = Math.floor(hours / 24);
  return isAr ? `منذ ${formatNumber(days, true)} يوم` : `${days} days ago`;
}

export default function DashboardPage() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";
  const [period, setPeriod] = useState<PeriodKey>("7d");
  const [overview, setOverview] = useState<DashboardOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const daysCount = period === "today" ? 1 : period === "7d" ? 7 : 30;

  useEffect(() => {
    let active = true;
    const id = window.setTimeout(() => {
      if (!active) return;
      setLoading(true);
      setErrorMsg(null);

      supabase
        .rpc("get_admin_dashboard_overview", { p_days: daysCount })
        .then(({ data, error }) => {
          if (!active) return;
          if (error) {
            setErrorMsg(error.message);
            setOverview(null);
          } else if (data) {
            setOverview(data as DashboardOverviewData);
          }
          setLoading(false);
        });
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(id);
    };
  }, [daysCount]);

  const periods: { key: PeriodKey; label: string }[] = [
    { key: "today", label: isAr ? "اليوم" : "Today" },
    { key: "7d", label: isAr ? "٧ أيام" : "7 Days" },
    { key: "30d", label: isAr ? "٣٠ يوم" : "30 Days" },
  ];

  const pendingCount = overview?.pending_count ?? 0;
  const pendingOver24h = overview?.pending_over_24h ?? 0;
  const verifiedDrivers = overview?.verified_drivers ?? 0;
  const verifiedWeek = overview?.verified_week ?? 0;
  const tripsToday = overview?.trips_today ?? 0;
  const activeTrips = overview?.active_trips ?? 0;
  const openReports = overview?.open_reports ?? 0;

  const kpis = [
    {
      title: isAr ? "طلبات في انتظار المراجعة" : "Pending Review Requests",
      value: formatNumber(pendingCount, isAr),
      sub: isAr
        ? `${formatNumber(pendingOver24h, true)} منها أقدم من ٢٤ ساعة`
        : `${pendingOver24h} older than 24 hours`,
      icon: ClipboardCheck,
      valueClass: "text-[#0B1736]",
      iconClass: "text-[#0B1736]",
    },
    {
      title: isAr ? "سائقون معتمدون" : "Verified Drivers",
      value: formatNumber(verifiedDrivers, isAr),
      sub: isAr
        ? `+${formatNumber(verifiedWeek, true)} هذا الأسبوع`
        : `+${verifiedWeek} this week`,
      icon: UserPlus,
      valueClass: "text-[#0B1736]",
      iconClass: "text-[#0B1736]",
    },
    {
      title: isAr ? "رحلات اليوم" : "Today's Trips",
      value: formatNumber(tripsToday, isAr),
      sub: isAr
        ? `${formatNumber(activeTrips, true)} جارية الآن`
        : `${activeTrips} active now`,
      icon: Car,
      valueClass: "text-[#0B1736]",
      iconClass: "text-[#0B1736]",
    },
    {
      title: isAr ? "بلاغات مفتوحة" : "Open Reports",
      value: formatNumber(openReports, isAr),
      sub:
        openReports > 0
          ? isAr
            ? "تتطلب المتابعة"
            : "Requires attention"
          : isAr
            ? "لا توجد بلاغات مفتوحة"
            : "No open reports",
      icon: AlertTriangle,
      valueClass: openReports > 0 ? "text-[#DC2626]" : "text-[#0B1736]",
      iconClass: openReports > 0 ? "text-[#DC2626]" : "text-[#0B1736]",
    },
  ];

  const rawDailyTrips = overview?.daily_trips ?? [];
  const totalPeriodTrips = rawDailyTrips.reduce(
    (sum, item) => sum + (item.trip_count ?? 0),
    0,
  );
  const maxTrips = Math.max(...rawDailyTrips.map((item) => item.trip_count), 1);

  const dailyTrips = rawDailyTrips.map((row, idx) => {
    const dateObj = new Date(`${row.day_date}T00:00:00`);
    const dayLabel =
      rawDailyTrips.length <= 7
        ? new Intl.DateTimeFormat(isAr ? "ar-EG" : "en-US", {
            weekday: "short",
          }).format(dateObj)
        : new Intl.DateTimeFormat(isAr ? "ar-EG" : "en-US", {
            day: "numeric",
          }).format(dateObj);

    return {
      key: row.day_date,
      day: dayLabel,
      count: row.trip_count,
      display: formatNumber(row.trip_count, isAr),
      highlight: idx === rawDailyTrips.length - 1,
    };
  });

  const waitingList = (overview?.oldest_pending ?? []).map((item) => {
    const cleanName = item.user_name?.trim() || (isAr ? "مستخدم" : "User");
    const roleLabel =
      item.user_role === "driver"
        ? isAr
          ? "سائق"
          : "Driver"
        : isAr
          ? "راكب"
          : "Passenger";

    return {
      id: item.id,
      initial: cleanName.charAt(0),
      name: cleanName,
      meta: `${roleLabel} • ${formatRelativeTime(item.submitted_at, isAr)}`,
      badge: isAr ? "للمراجعة" : "For Review",
      badgeClass: "bg-[#FEF3C7] text-[#B45309]",
    };
  });

  const approvedCount = overview?.decisions?.approved ?? 0;
  const resubmissionCount = overview?.decisions?.resubmission ?? 0;
  const rejectedCount = overview?.decisions?.rejected ?? 0;
  const totalDecisions = approvedCount + resubmissionCount + rejectedCount;

  const toPercent = (count: number) =>
    totalDecisions === 0 ? 0 : Math.round((count / totalDecisions) * 100);

  const approvedPct = toPercent(approvedCount);
  const resubmissionPct = toPercent(resubmissionCount);
  const rejectedPct = toPercent(rejectedCount);

  const reviewOutcomes = [
    {
      label: isAr ? "اعتُمد من أول مرة" : "Approved on first try",
      percentText: isAr
        ? `٪${formatNumber(approvedPct, true)}`
        : `${approvedPct}%`,
      percent: approvedPct,
      barClass: "bg-[#0B1736]",
    },
    {
      label: isAr ? "طُلبت إعادة تصوير" : "Re-upload requested",
      percentText: isAr
        ? `٪${formatNumber(resubmissionPct, true)}`
        : `${resubmissionPct}%`,
      percent: resubmissionPct,
      barClass: "bg-[#F59E0B]",
    },
    {
      label: isAr ? "رُفض" : "Rejected",
      percentText: isAr
        ? `٪${formatNumber(rejectedPct, true)}`
        : `${rejectedPct}%`,
      percent: rejectedPct,
      barClass: "bg-[#DC2626]",
    },
  ];

  const recentDecisions = (overview?.recent_logs ?? []).map((log) => {
    const meta = log.metadata ?? {};
    const decision = typeof meta.decision === "string" ? meta.decision : "";
    const targetName =
      (typeof meta.target_name === "string" && meta.target_name) ||
      (typeof meta.user_name === "string" && meta.user_name) ||
      (typeof meta.driver_name === "string" && meta.driver_name) ||
      log.entity_type ||
      "";

    let badge = log.action;
    let badgeClass = "bg-slate-100 text-slate-700";

    if (decision === "approved") {
      badge = isAr ? "اعتماد" : "Approved";
      badgeClass = "bg-[#DCFCE7] text-[#15803D]";
    } else if (decision === "needs_resubmission") {
      badge = isAr ? "إعادة تصوير" : "Re-upload";
      badgeClass = "bg-[#FEF3C7] text-[#B45309]";
    } else if (decision === "rejected") {
      badge = isAr ? "رفض" : "Rejected";
      badgeClass = "bg-[#FEE2E2] text-[#DC2626]";
    } else if (log.action === "driver_suspended") {
      badge = isAr ? "إيقاف سائق" : "Suspended";
      badgeClass = "bg-[#FEE2E2] text-[#DC2626]";
    } else if (log.action === "tariff_updated") {
      badge = isAr ? "تحديث تعريفة" : "Tariff Updated";
      badgeClass = "bg-[#E0E7FF] text-[#3730A3]";
    }

    return {
      id: log.id,
      reviewer: log.actor_name,
      target: targetName,
      badge,
      badgeClass,
    };
  });

  const chartTitle =
    period === "today"
      ? isAr
        ? "رحلات اليوم"
        : "Today's Trips"
      : period === "7d"
        ? isAr
          ? "الرحلات آخر ٧ أيام"
          : "Trips Last 7 Days"
        : isAr
          ? "الرحلات آخر ٣٠ يوم"
          : "Trips Last 30 Days";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1736]">
            {isAr ? "نظرة عامة" : "Overview"}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {isAr
              ? "أرقام اليوم لمحافظة الدقهلية"
              : "Today's metrics for Dakahlia Governorate"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {periods.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setPeriod(item.key)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                period === item.key
                  ? "bg-[#0B1736] text-white"
                  : "bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-50"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.title}
              className="bg-white rounded-2xl border border-slate-100 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">
                  {kpi.title}
                </span>
                <div className="w-9 h-9 rounded-xl bg-[#F4F6FA] flex items-center justify-center shrink-0">
                  <Icon className={`w-4 h-4 ${kpi.iconClass}`} />
                </div>
              </div>

              <div className={`text-3xl font-bold mt-3 ${kpi.valueClass}`}>
                {loading ? "—" : kpi.value}
              </div>

              <div className="text-[11px] text-slate-400 mt-1.5">{kpi.sub}</div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-100 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#0B1736]">{chartTitle}</h2>
            <span className="px-3 py-1 rounded-full bg-[#F4F6FA] text-[11px] font-semibold text-slate-600">
              {isAr
                ? `إجمالي ${formatNumber(totalPeriodTrips, true)} رحلة`
                : `Total ${formatNumber(totalPeriodTrips, false)} trips`}
            </span>
          </div>

          {dailyTrips.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-xs text-slate-400">
              {loading
                ? isAr
                  ? "جاري تحميل البيانات..."
                  : "Loading data..."
                : isAr
                  ? "لا توجد رحلات مسجلة في هذه الفترة"
                  : "No trips recorded in this period"}
            </div>
          ) : (
            <div
              style={{
                gridTemplateColumns: `repeat(${dailyTrips.length}, minmax(0, 1fr))`,
              }}
              className="mt-8 pt-2 grid gap-1.5 sm:gap-3 items-end h-48"
            >
              {dailyTrips.map((bar) => {
                const heightPercent =
                  bar.count === 0
                    ? 4
                    : Math.max(8, Math.round((bar.count / maxTrips) * 100));
                return (
                  <div
                    key={bar.key}
                    title={`${bar.day}: ${bar.display}`}
                    className="flex flex-col items-center h-full justify-end"
                  >
                    {dailyTrips.length <= 10 && (
                      <span className="text-[11px] font-semibold text-slate-500 mb-1.5">
                        {bar.display}
                      </span>
                    )}
                    <div className="w-full max-w-[34px] h-36 flex items-end justify-center">
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className={`w-full rounded-t-lg transition-all ${
                          bar.count === 0
                            ? "bg-slate-200"
                            : bar.highlight
                              ? "bg-[#F59E0B]"
                              : "bg-[#0B1736]"
                        }`}
                      />
                    </div>
                    <span className="text-[10px] sm:text-[11px] text-slate-400 mt-2.5 truncate max-w-full">
                      {bar.day}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-100 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-bold text-[#0B1736]">
              {isAr ? "الأقدم انتظارًا" : "Longest Waiting"}
            </h2>
            <Link
              to="/queue"
              className="text-xs font-semibold text-[#1D4ED8] hover:underline"
            >
              {isAr ? "عرض الكل" : "View All"}
            </Link>
          </div>

          {waitingList.length === 0 ? (
            <div className="my-auto py-8 text-center text-xs text-slate-400">
              {loading
                ? isAr
                  ? "جاري التحميل..."
                  : "Loading..."
                : isAr
                  ? "لا توجد طلبات معلقة حالياً"
                  : "No pending requests right now"}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 my-auto">
              {waitingList.map((item) => (
                <Link
                  key={item.id}
                  to={`/review/${item.id}`}
                  className="py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3 hover:bg-slate-50/70 rounded-xl px-1.5 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-[#DCE4F9] text-[#0B1736] text-xs font-bold flex items-center justify-center shrink-0">
                      {item.initial}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#0B1736] truncate">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                        {item.meta}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold shrink-0 ${item.badgeClass}`}
                  >
                    {item.badge}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-100 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <h2 className="text-sm font-bold text-[#0B1736] mb-5">
            {isAr
              ? "نتائج المراجعة آخر ٣٠ يوم"
              : "Review Outcomes (Last 30 Days)"}
          </h2>

          <div className="space-y-4">
            {reviewOutcomes.map((row) => (
              <div key={row.label}>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-medium text-slate-600">
                    {row.label}
                  </span>
                  <span className="font-bold text-[#0B1736]">
                    {row.percentText}
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    style={{ width: `${row.percent}%` }}
                    className={`h-full rounded-full ${row.barClass}`}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-100 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col justify-between">
          <h2 className="text-sm font-bold text-[#0B1736] mb-3">
            {isAr ? "آخر القرارات" : "Recent Decisions"}
          </h2>

          {recentDecisions.length === 0 ? (
            <div className="my-auto py-8 text-center text-xs text-slate-400">
              {loading
                ? isAr
                  ? "جاري التحميل..."
                  : "Loading..."
                : isAr
                  ? "لا توجد قرارات مسجلة بعد"
                  : "No decisions logged yet"}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 my-auto">
              {recentDecisions.map((dec) => (
                <div
                  key={dec.id}
                  className="py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                >
                  <div className="text-xs truncate">
                    <span className="font-bold text-[#0B1736]">
                      {dec.reviewer}
                    </span>
                    {dec.target && (
                      <span className="text-slate-400"> • {dec.target}</span>
                    )}
                  </div>

                  <span
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold shrink-0 ${dec.badgeClass}`}
                  >
                    {dec.badge}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
