import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Car, Search, ShieldAlert, ShieldCheck, Star, X } from "lucide-react";
import { useLanguage } from "../i18n/LanguageContext";
import { supabase } from "../lib/supabase";

type DriverFilter = "all" | "approved" | "suspended" | "expiring";

interface DriverRow {
  id: string;
  userId: string;
  verificationRequestId: string | null;
  name: string;
  phone: string;
  city: string;
  nationalId: string;
  status: string;
  approvedAt: string | null;
  verifiedUntil: string | null;
  suspendedAt: string | null;
  suspensionReason: string | null;
  rating: number;
  tripsCount: number;
  carLabel: string;
  plate: string;
  seats: number | null;
}

function toArabicDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
}

function formatDate(iso: string | null, isAr: boolean): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(isAr ? "ar-EG" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function DriversPage() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";

  const [drivers, setDrivers] = useState<DriverRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [filter, setFilter] = useState<DriverFilter>("all");
  const [search, setSearch] = useState("");

  const [actionDriver, setActionDriver] = useState<DriverRow | null>(null);
  const [suspendReason, setSuspendReason] = useState("");
  const [savingAction, setSavingAction] = useState(false);

  const loadDrivers = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);

    const { data: dpRows, error } = await supabase
      .from("driver_profiles")
      .select(
        "id, user_id, verification_request_id, status, approved_at, verified_until, suspended_at, suspension_reason, created_at",
      )
      .in("status", ["approved", "suspended"])
      .order("approved_at", { ascending: false, nullsFirst: false });

    if (error) {
      setErrorMsg(error.message);
      setLoading(false);
      return;
    }

    const rows = dpRows ?? [];
    if (rows.length === 0) {
      setDrivers([]);
      setLoading(false);
      return;
    }

    const userIds = Array.from(new Set(rows.map((r) => r.user_id)));

    const [profilesRes, privateRes, vehiclesRes] = await Promise.all([
      supabase
        .from("profiles")
        .select(
          "id, name, phone, car_model, car_color, car_plate, rating, rating_avg, trips_count",
        )
        .in("id", userIds),
      supabase
        .from("user_private_details")
        .select("user_id, full_legal_name, national_id, city")
        .in("user_id", userIds),
      supabase
        .from("vehicles")
        .select(
          "owner_id, make, model, color, plate, manufacture_year, seats, status",
        )
        .in("owner_id", userIds)
        .order("created_at", { ascending: false }),
    ]);

    const profileMap = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));
    const privateMap = new Map(
      (privateRes.data ?? []).map((p) => [p.user_id, p]),
    );
    const vehicleMap = new Map<
      string,
      {
        make: string | null;
        model: string | null;
        color: string | null;
        plate: string | null;
        manufacture_year: number | null;
        seats: number | null;
      }
    >();
    for (const v of vehiclesRes.data ?? []) {
      if (!vehicleMap.has(v.owner_id)) {
        vehicleMap.set(v.owner_id, v);
      }
    }

    const mapped: DriverRow[] = rows.map((dp) => {
      const prof = profileMap.get(dp.user_id);
      const priv = privateMap.get(dp.user_id);
      const veh = vehicleMap.get(dp.user_id);

      const carParts = [
        veh?.make,
        veh?.model || prof?.car_model,
        veh?.manufacture_year ? String(veh.manufacture_year) : null,
        veh?.color || prof?.car_color,
      ].filter(Boolean);

      return {
        id: dp.id,
        userId: dp.user_id,
        verificationRequestId: dp.verification_request_id,
        name:
          priv?.full_legal_name?.trim() ||
          prof?.name?.trim() ||
          (isAr ? "سائق" : "Driver"),
        phone: prof?.phone?.trim() || "—",
        city: priv?.city?.trim() || (isAr ? "غير محدد" : "Not specified"),
        nationalId: priv?.national_id || "—",
        status: dp.status,
        approvedAt: dp.approved_at,
        verifiedUntil: dp.verified_until,
        suspendedAt: dp.suspended_at,
        suspensionReason: dp.suspension_reason,
        rating: Number(prof?.rating_avg ?? prof?.rating ?? 0),
        tripsCount: Number(prof?.trips_count ?? 0),
        carLabel: carParts.length > 0 ? carParts.join(" • ") : "—",
        plate: veh?.plate || prof?.car_plate || "—",
        seats: veh?.seats ?? null,
      };
    });

    setDrivers(mapped);
    setLoading(false);
  }, [isAr]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadDrivers();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadDrivers]);

  const [nowPlus30Days] = useState(
    () => Date.now() + 30 * 24 * 60 * 60 * 1000,
  );

  const counts = useMemo(() => {
    return {
      all: drivers.length,
      approved: drivers.filter((d) => d.status === "approved").length,
      suspended: drivers.filter((d) => d.status === "suspended").length,
      expiring: drivers.filter(
        (d) =>
          d.status === "approved" &&
          d.verifiedUntil &&
          new Date(d.verifiedUntil).getTime() <= nowPlus30Days,
      ).length,
    };
  }, [drivers, nowPlus30Days]);

  const filteredDrivers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return drivers.filter((d) => {
      if (filter === "approved" && d.status !== "approved") return false;
      if (filter === "suspended" && d.status !== "suspended") return false;
      if (
        filter === "expiring" &&
        !(
          d.status === "approved" &&
          d.verifiedUntil &&
          new Date(d.verifiedUntil).getTime() <= nowPlus30Days
        )
      ) {
        return false;
      }

      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.phone.toLowerCase().includes(q) ||
        d.plate.toLowerCase().includes(q) ||
        d.city.toLowerCase().includes(q)
      );
    });
  }, [drivers, filter, search, nowPlus30Days]);

  const fmtNum = (n: number | string) => (isAr ? toArabicDigits(n) : String(n));

  const handleToggleSuspension = async () => {
    if (!actionDriver || savingAction) return;
    const isSuspending = actionDriver.status === "approved";
    if (isSuspending && !suspendReason.trim()) return;

    setSavingAction(true);
    setErrorMsg(null);

    const { data: userData } = await supabase.auth.getUser();
    const actorId = userData.user?.id ?? null;

    const updates = isSuspending
      ? {
          status: "suspended",
          suspended_at: new Date().toISOString(),
          suspension_reason: suspendReason.trim(),
        }
      : {
          status: "approved",
          suspended_at: null,
          suspension_reason: null,
        };

    const { error } = await supabase
      .from("driver_profiles")
      .update(updates)
      .eq("id", actionDriver.id);

    if (error) {
      setErrorMsg(error.message);
      setSavingAction(false);
      return;
    }

    if (actorId) {
      await supabase.from("admin_actions").insert({
        actor_id: actorId,
        action: isSuspending ? "driver_suspended" : "driver_reactivated",
        target_type: "driver_profile",
        target_id: actionDriver.id,
        details: {
          driver_user_id: actionDriver.userId,
          driver_name: actionDriver.name,
          reason: isSuspending ? suspendReason.trim() : null,
        },
      });
    }

    setSavingAction(false);
    setActionDriver(null);
    setSuspendReason("");
    await loadDrivers();
  };

  const tabs: { key: DriverFilter; label: string }[] = [
    {
      key: "all",
      label: isAr ? `الكل ${fmtNum(counts.all)}` : `All ${counts.all}`,
    },
    {
      key: "approved",
      label: isAr
        ? `نشط ${fmtNum(counts.approved)}`
        : `Active ${counts.approved}`,
    },
    {
      key: "suspended",
      label: isAr
        ? `موقوف ${fmtNum(counts.suspended)}`
        : `Suspended ${counts.suspended}`,
    },
    {
      key: "expiring",
      label: isAr
        ? `تنتهي قريباً ${fmtNum(counts.expiring)}`
        : `Expiring Soon ${counts.expiring}`,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1736]">
            {isAr ? "السائقون المعتمدون" : "Approved Drivers"}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {isAr
              ? `${fmtNum(counts.approved)} سائق نشط • ${fmtNum(counts.suspended)} موقوف`
              : `${counts.approved} active drivers • ${counts.suspended} suspended`}
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700">
          {errorMsg}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                filter === tab.key
                  ? "bg-[#0B1736] text-white"
                  : "bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              isAr
                ? "ابحث بالاسم أو الهاتف أو اللوحة"
                : "Search name, phone, plate"
            }
            className="w-full bg-white border border-slate-200/80 text-xs text-slate-800 placeholder:text-slate-400 rounded-full ps-9 pe-4 py-2 outline-none focus:border-[#0B1736]/30"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-slate-400 font-medium">
                <th className="py-3.5 px-5 text-start font-medium">
                  {isAr ? "السائق" : "Driver"}
                </th>
                <th className="py-3.5 px-4 text-center font-medium">
                  {isAr ? "المدينة" : "City"}
                </th>
                <th className="py-3.5 px-4 text-center font-medium">
                  {isAr ? "المركبة واللوحة" : "Vehicle & Plate"}
                </th>
                <th className="py-3.5 px-4 text-center font-medium">
                  {isAr ? "التقييم والرحلات" : "Rating & Trips"}
                </th>
                <th className="py-3.5 px-4 text-center font-medium">
                  {isAr ? "ساري حتى" : "Verified Until"}
                </th>
                <th className="py-3.5 px-4 text-center font-medium">
                  {isAr ? "الحالة" : "Status"}
                </th>
                <th className="py-3.5 px-5 text-end font-medium">
                  {isAr ? "إجراءات" : "Actions"}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    {isAr
                      ? "جاري تحميل بيانات السائقين..."
                      : "Loading drivers..."}
                  </td>
                </tr>
              ) : filteredDrivers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    {isAr
                      ? "لا يوجد سائقون مطابقون"
                      : "No matching drivers found"}
                  </td>
                </tr>
              ) : (
                filteredDrivers.map((drv) => {
                  const isSuspended = drv.status === "suspended";
                  return (
                    <tr
                      key={drv.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3.5 px-5 text-start">
                        <div className="font-bold text-[#0B1736]">
                          {drv.name}
                        </div>
                        {drv.phone !== "—" && (
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {fmtNum(drv.phone)}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-center text-slate-600">
                        {drv.city}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <div className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
                          <Car className="w-3.5 h-3.5 text-slate-400" />
                          <span>{drv.carLabel}</span>
                        </div>
                        <div className="text-[11px] font-bold text-[#0B1736] mt-0.5">
                          {drv.plate}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <div className="inline-flex items-center gap-1 font-bold text-[#0B1736]">
                          <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                          <span>
                            {drv.rating > 0
                              ? fmtNum(drv.rating.toFixed(1))
                              : "—"}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {isAr
                            ? `${fmtNum(drv.tripsCount)} رحلة`
                            : `${drv.tripsCount} trips`}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-center text-slate-600 whitespace-nowrap">
                        {formatDate(drv.verifiedUntil, isAr)}
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-[11px] font-semibold ${
                            isSuspended
                              ? "bg-[#FEE2E2] text-[#DC2626]"
                              : "bg-[#DCFCE7] text-[#15803D]"
                          }`}
                        >
                          {isSuspended
                            ? isAr
                              ? "موقوف"
                              : "Suspended"
                            : isAr
                              ? "معتمد نشط"
                              : "Active"}
                        </span>
                        {isSuspended && drv.suspensionReason && (
                          <div className="text-[10px] text-red-500 mt-1 max-w-[160px] mx-auto truncate">
                            {drv.suspensionReason}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-5 text-end whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-3">
                          {drv.verificationRequestId && (
                            <Link
                              to={`/review/${drv.verificationRequestId}`}
                              className="text-xs font-bold text-[#1D4ED8] hover:underline"
                            >
                              {isAr ? "الملف" : "File"}
                            </Link>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setSuspendReason("");
                              setActionDriver(drv);
                            }}
                            className={`text-xs font-bold hover:underline cursor-pointer ${
                              isSuspended ? "text-[#15803D]" : "text-[#DC2626]"
                            }`}
                          >
                            {isSuspended
                              ? isAr
                                ? "إعادة تفعيل"
                                : "Reactivate"
                              : isAr
                                ? "إيقاف"
                                : "Suspend"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {actionDriver && (
        <div
          onClick={() => setActionDriver(null)}
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl w-full max-w-md p-5 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {actionDriver.status === "approved" ? (
                  <ShieldAlert className="w-5 h-5 text-[#DC2626]" />
                ) : (
                  <ShieldCheck className="w-5 h-5 text-[#15803D]" />
                )}
                <h3 className="text-sm font-bold text-[#0B1736]">
                  {actionDriver.status === "approved"
                    ? isAr
                      ? "إيقاف حساب السائق"
                      : "Suspend Driver Account"
                    : isAr
                      ? "إعادة تفعيل حساب السائق"
                      : "Reactivate Driver Account"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActionDriver(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600">
              {actionDriver.status === "approved"
                ? isAr
                  ? `سيتم إيقاف السائق "${actionDriver.name}" ومنعه مؤقتاً من نشر رحلات جديدة.`
                  : `Driver "${actionDriver.name}" will be suspended from publishing new trips.`
                : isAr
                  ? `سيتم إعادة تفعيل السائق "${actionDriver.name}" والسماح له بنشر الرحلات.`
                  : `Driver "${actionDriver.name}" will be reactivated.`}
            </p>

            {actionDriver.status === "approved" && (
              <input
                type="text"
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                placeholder={
                  isAr ? "اكتب سبب الإيقاف (مطلوب)" : "Enter suspension reason"
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs outline-none focus:border-[#0B1736]/40"
              />
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActionDriver(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="button"
                disabled={
                  savingAction ||
                  (actionDriver.status === "approved" && !suspendReason.trim())
                }
                onClick={handleToggleSuspension}
                className={`px-5 py-2 rounded-xl text-xs font-bold text-white disabled:opacity-40 cursor-pointer ${
                  actionDriver.status === "approved"
                    ? "bg-[#DC2626] hover:bg-red-700"
                    : "bg-[#0B1736] hover:bg-[#142759]"
                }`}
              >
                {savingAction
                  ? isAr
                    ? "جاري التنفيذ..."
                    : "Saving..."
                  : isAr
                    ? "تأكيد"
                    : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
