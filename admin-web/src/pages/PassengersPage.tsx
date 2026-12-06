import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Ban,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  Search,
  Star,
  Users,
  X,
} from "lucide-react";
import { useLanguage } from "../i18n/LanguageContext";
import { downloadCsv } from "../lib/exportCsv";
import { supabase } from "../lib/supabase";

interface PassengerRow {
  id: string;
  code: string;
  name: string;
  verificationStatus: string;
  ratingAvg: number;
  tripsCount: number;
  suspendedAt: string | null;
  suspensionReason: string | null;
  createdAt: string;
}

interface RatingRow {
  id: string;
  bookingId: string;
  reviewerName: string;
  revieweeName: string;
  score: number;
  comment: string;
  isVisible: boolean;
  createdAt: string;
}

function toArabicDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
}

function formatDate(iso: string, isAr: boolean): string {
  return new Date(iso).toLocaleDateString(isAr ? "ar-EG" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function PassengersPage() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";

  const [tab, setTab] = useState<"passengers" | "reviews">("passengers");
  const [passengers, setPassengers] = useState<PassengerRow[]>([]);
  const [ratings, setRatings] = useState<RatingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "suspended"
  >("all");
  const [visibilityFilter, setVisibilityFilter] = useState<
    "all" | "visible" | "hidden"
  >("all");
  const [search, setSearch] = useState("");

  const [suspendTarget, setSuspendTarget] = useState<PassengerRow | null>(null);
  const [suspendReason, setSuspendReason] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);

    const [passRes, reqRes, ratRes] = await Promise.all([
      supabase
        .from("profiles")
        .select(
          "id, name, role, verification_status, rating_avg, trips_count, suspended_at, suspension_reason, created_at",
        )
        .eq("role", "passenger")
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .from("verification_requests")
        .select("user_id")
        .eq("user_role", "passenger")
        .limit(200),
      supabase
        .from("ratings")
        .select(
          "id, booking_id, reviewer_id, reviewee_id, score, comment, is_visible, created_at",
        )
        .order("created_at", { ascending: false })
        .limit(200),
    ]);

    const firstErr = passRes.error || reqRes.error || ratRes.error;
    if (firstErr) {
      setErrorMsg(firstErr.message);
      setLoading(false);
      return;
    }

    const existingIds = new Set((passRes.data ?? []).map((p) => p.id));
    const missingPassengerIds = Array.from(
      new Set(
        (reqRes.data ?? [])
          .map((r) => r.user_id)
          .filter((id): id is string => Boolean(id) && !existingIds.has(id)),
      ),
    );

    const { data: reqProfiles } =
      missingPassengerIds.length > 0
        ? await supabase
            .from("profiles")
            .select(
              "id, name, role, verification_status, rating_avg, trips_count, suspended_at, suspension_reason, created_at",
            )
            .in("id", missingPassengerIds)
        : { data: [] };

    const combinedProfiles = [
      ...(passRes.data ?? []),
      ...(reqProfiles ?? []),
    ].sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );

    const ratingUserIds = Array.from(
      new Set(
        (ratRes.data ?? [])
          .flatMap((r) => [r.reviewer_id, r.reviewee_id])
          .filter((v): v is string => Boolean(v)),
      ),
    );

    const { data: extraProfiles } =
      ratingUserIds.length > 0
        ? await supabase
            .from("profiles")
            .select("id, name")
            .in("id", ratingUserIds)
        : { data: [] };

    const nameMap = new Map<string, string>();
    for (const p of combinedProfiles) {
      if (p.name) nameMap.set(p.id, p.name);
    }
    for (const p of extraProfiles ?? []) {
      if (p.name) nameMap.set(p.id, p.name);
    }

    setPassengers(
      combinedProfiles.map((p) => ({
        id: p.id,
        code: p.id.slice(0, 8).toUpperCase(),
        name: p.name?.trim() || (isAr ? "راكب" : "Passenger"),
        verificationStatus: p.verification_status || "unverified",
        ratingAvg: Number(p.rating_avg ?? 0),
        tripsCount: Number(p.trips_count ?? 0),
        suspendedAt: p.suspended_at ?? null,
        suspensionReason: p.suspension_reason ?? null,
        createdAt: p.created_at,
      })),
    );

    setRatings(
      (ratRes.data ?? []).map((r) => ({
        id: r.id,
        bookingId: r.booking_id,
        reviewerName: nameMap.get(r.reviewer_id) || (isAr ? "مستخدم" : "User"),
        revieweeName: nameMap.get(r.reviewee_id) || (isAr ? "مستخدم" : "User"),
        score: Number(r.score ?? 0),
        comment: r.comment || "—",
        isVisible: r.is_visible !== false,
        createdAt: r.created_at,
      })),
    );

    setLoading(false);
  }, [isAr]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadData]);

  const stats = useMemo(() => {
    const suspended = passengers.filter((p) => Boolean(p.suspendedAt)).length;
    const active = passengers.length - suspended;
    return {
      total: passengers.length,
      active,
      suspended,
    };
  }, [passengers]);

  const filteredPassengers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return passengers.filter((p) => {
      if (statusFilter === "active" && p.suspendedAt) return false;
      if (statusFilter === "suspended" && !p.suspendedAt) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q)
      );
    });
  }, [passengers, statusFilter, search]);

  const filteredRatings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ratings.filter((r) => {
      if (visibilityFilter === "visible" && !r.isVisible) return false;
      if (visibilityFilter === "hidden" && r.isVisible) return false;
      if (!q) return true;
      return (
        r.reviewerName.toLowerCase().includes(q) ||
        r.revieweeName.toLowerCase().includes(q) ||
        r.comment.toLowerCase().includes(q)
      );
    });
  }, [ratings, visibilityFilter, search]);

  const fmtNum = (n: number | string) => (isAr ? toArabicDigits(n) : String(n));

  const handleToggleSuspend = async (
    target: PassengerRow,
    suspend: boolean,
    reason?: string,
  ) => {
    if (saving) return;
    setSaving(true);
    setErrorMsg(null);

    const { data: userData } = await supabase.auth.getUser();
    const actorId = userData.user?.id ?? null;

    const { error } = await supabase
      .from("profiles")
      .update({
        suspended_at: suspend ? new Date().toISOString() : null,
        suspension_reason: suspend ? reason?.trim() || null : null,
      })
      .eq("id", target.id);

    if (error) {
      setErrorMsg(error.message);
      setSaving(false);
      return;
    }

    if (actorId) {
      await supabase.from("admin_actions").insert({
        actor_id: actorId,
        action: suspend ? "passenger_suspended" : "passenger_reactivated",
        target_type: "passenger",
        target_id: target.id,
        details: {
          name: target.name,
          reason: suspend ? reason?.trim() || null : null,
        },
      });
    }

    setSaving(false);
    setSuspendTarget(null);
    setSuspendReason("");
    await loadData();
  };

  const handleToggleRatingVisibility = async (rating: RatingRow) => {
    if (saving) return;
    setSaving(true);
    setErrorMsg(null);

    const nextVisible = !rating.isVisible;
    const { data: userData } = await supabase.auth.getUser();
    const actorId = userData.user?.id ?? null;

    const { error } = await supabase
      .from("ratings")
      .update({ is_visible: nextVisible })
      .eq("id", rating.id);

    if (error) {
      setErrorMsg(error.message);
      setSaving(false);
      return;
    }

    if (actorId) {
      await supabase.from("admin_actions").insert({
        actor_id: actorId,
        action: nextVisible ? "rating_unhidden" : "rating_hidden",
        target_type: "rating",
        target_id: rating.id,
        details: {
          reviewer: rating.reviewerName,
          reviewee: rating.revieweeName,
          score: rating.score,
        },
      });
    }

    setSaving(false);
    await loadData();
  };

  const handleExportCsv = () => {
    const dateTag = new Date().toISOString().slice(0, 10);

    if (tab === "passengers") {
      downloadCsv(
        `passengers_${dateTag}.csv`,
        [
          { header: isAr ? "الكود" : "Code", accessor: (r) => r.code },
          { header: isAr ? "الاسم" : "Name", accessor: (r) => r.name },
          {
            header: isAr ? "حالة التوثيق" : "Verification",
            accessor: (r) => r.verificationStatus,
          },
          {
            header: isAr ? "التقييم" : "Rating Avg",
            accessor: (r) => r.ratingAvg.toFixed(1),
          },
          {
            header: isAr ? "عدد الرحلات" : "Trips Count",
            accessor: (r) => r.tripsCount,
          },
          {
            header: isAr ? "حالة الحساب" : "Account Status",
            accessor: (r) =>
              r.suspendedAt
                ? isAr
                  ? "موقوف"
                  : "Suspended"
                : isAr
                  ? "نشط"
                  : "Active",
          },
          {
            header: isAr ? "سبب الإيقاف" : "Suspension Reason",
            accessor: (r) => r.suspensionReason ?? "",
          },
          {
            header: isAr ? "تاريخ التسجيل" : "Joined At",
            accessor: (r) => new Date(r.createdAt).toLocaleDateString("en-GB"),
          },
        ],
        filteredPassengers,
      );
      return;
    }

    downloadCsv(
      `ratings_${dateTag}.csv`,
      [
        {
          header: isAr ? "المُقيِّم" : "Reviewer",
          accessor: (r) => r.reviewerName,
        },
        {
          header: isAr ? "المُقيَّم" : "Reviewee",
          accessor: (r) => r.revieweeName,
        },
        { header: isAr ? "التقييم" : "Score", accessor: (r) => r.score },
        { header: isAr ? "التعليق" : "Comment", accessor: (r) => r.comment },
        {
          header: isAr ? "الظهور" : "Visibility",
          accessor: (r) =>
            r.isVisible
              ? isAr
                ? "ظاهر"
                : "Visible"
              : isAr
                ? "مخفي"
                : "Hidden",
        },
        {
          header: isAr ? "التاريخ" : "Date",
          accessor: (r) => new Date(r.createdAt).toLocaleDateString("en-GB"),
        },
      ],
      filteredRatings,
    );
  };

  const canExport =
    tab === "passengers"
      ? filteredPassengers.length > 0
      : filteredRatings.length > 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1736]">
            {isAr ? "الركاب والتقييمات" : "Passengers & Reviews"}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {isAr
              ? "متابعة حسابات الركاب وحظر المخالفين ومراجعة تقييمات الرحلات"
              : "Manage passenger accounts, suspensions, and trip ratings"}
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={!canExport}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200/90 text-xs font-bold text-[#0B1736] hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{isAr ? "تصدير CSV" : "Export CSV"}</span>
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-100 p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] text-[#3730A3] flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] text-slate-400">
              {isAr ? "إجمالي الركاب" : "Total Passengers"}
            </div>
            <div className="text-lg font-bold text-[#0B1736]">
              {fmtNum(stats.total)}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#DCFCE7] text-[#15803D] flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] text-slate-400">
              {isAr ? "حسابات نشطة" : "Active Accounts"}
            </div>
            <div className="text-lg font-bold text-[#0B1736]">
              {fmtNum(stats.active)}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#FEE2E2] text-[#DC2626] flex items-center justify-center">
            <Ban className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] text-slate-400">
              {isAr ? "حسابات موقوفة" : "Suspended Accounts"}
            </div>
            <div className="text-lg font-bold text-[#0B1736]">
              {fmtNum(stats.suspended)}
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setTab("passengers");
              setSearch("");
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
              tab === "passengers"
                ? "bg-[#0B1736] text-white"
                : "bg-white text-slate-600 border border-slate-200/80"
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>
              {isAr
                ? `الركاب ${fmtNum(passengers.length)}`
                : `Passengers ${passengers.length}`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTab("reviews");
              setSearch("");
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
              tab === "reviews"
                ? "bg-[#0B1736] text-white"
                : "bg-white text-slate-600 border border-slate-200/80"
            }`}
          >
            <Star className="w-3.5 h-3.5" />
            <span>
              {isAr
                ? `التقييمات ${fmtNum(ratings.length)}`
                : `Reviews ${ratings.length}`}
            </span>
          </button>

          {tab === "passengers" ? (
            <div className="flex items-center gap-1.5 ms-2">
              {(["all", "active", "suspended"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-semibold cursor-pointer ${
                    statusFilter === st
                      ? "bg-slate-800 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                  }`}
                >
                  {st === "all"
                    ? isAr
                      ? "الكل"
                      : "All"
                    : st === "active"
                      ? isAr
                        ? "نشط"
                        : "Active"
                      : isAr
                        ? "موقوف"
                        : "Suspended"}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 ms-2">
              {(["all", "visible", "hidden"] as const).map((vis) => (
                <button
                  key={vis}
                  type="button"
                  onClick={() => setVisibilityFilter(vis)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-semibold cursor-pointer ${
                    visibilityFilter === vis
                      ? "bg-slate-800 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                  }`}
                >
                  {vis === "all"
                    ? isAr
                      ? "الكل"
                      : "All"
                    : vis === "visible"
                      ? isAr
                        ? "ظاهر"
                        : "Visible"
                      : isAr
                        ? "مخفي"
                        : "Hidden"}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="relative w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              tab === "passengers"
                ? isAr
                  ? "ابحث باسم الراكب أو الكود"
                  : "Search passenger or code"
                : isAr
                  ? "ابحث بالاسم أو نص التعليق"
                  : "Search user or comment"
            }
            className="w-full bg-white border border-slate-200/80 text-xs text-slate-800 placeholder:text-slate-400 rounded-full ps-9 pe-4 py-2 outline-none focus:border-[#0B1736]/30"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="overflow-x-auto">
          {tab === "passengers" ? (
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-medium">
                  <th className="py-3.5 px-5 text-start font-medium">
                    {isAr ? "الراكب" : "Passenger"}
                  </th>
                  <th className="py-3.5 px-4 text-center font-medium">
                    {isAr ? "التقييم" : "Rating"}
                  </th>
                  <th className="py-3.5 px-4 text-center font-medium">
                    {isAr ? "الرحلات" : "Trips"}
                  </th>
                  <th className="py-3.5 px-4 text-center font-medium">
                    {isAr ? "تاريخ الانضمام" : "Joined"}
                  </th>
                  <th className="py-3.5 px-4 text-center font-medium">
                    {isAr ? "الحالة" : "Status"}
                  </th>
                  <th className="py-3.5 px-5 text-end font-medium" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-12 text-center text-slate-400"
                    >
                      {isAr ? "جاري التحميل..." : "Loading..."}
                    </td>
                  </tr>
                ) : filteredPassengers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-12 text-center text-slate-400"
                    >
                      {isAr
                        ? "لا توجد حسابات مطابقة"
                        : "No matching passengers"}
                    </td>
                  </tr>
                ) : (
                  filteredPassengers.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5 text-start">
                        <div className="font-bold text-[#0B1736]">{p.name}</div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          #{p.code}
                        </div>
                        {p.suspendedAt && p.suspensionReason && (
                          <div className="text-[11px] text-red-600 mt-0.5">
                            {p.suspensionReason}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                          <Star className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B]" />
                          {p.ratingAvg > 0
                            ? fmtNum(p.ratingAvg.toFixed(1))
                            : "—"}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center font-semibold text-slate-700">
                        {fmtNum(p.tripsCount)}
                      </td>

                      <td className="py-3.5 px-4 text-center text-slate-500 whitespace-nowrap">
                        {formatDate(p.createdAt, isAr)}
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {p.suspendedAt ? (
                          <span className="inline-block px-3 py-1 rounded-full text-[11px] font-semibold bg-[#FEE2E2] text-[#DC2626]">
                            {isAr ? "موقوف" : "Suspended"}
                          </span>
                        ) : (
                          <span className="inline-block px-3 py-1 rounded-full text-[11px] font-semibold bg-[#DCFCE7] text-[#15803D]">
                            {isAr ? "نشط" : "Active"}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-5 text-end whitespace-nowrap">
                        {p.suspendedAt ? (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleToggleSuspend(p, false)}
                            className="text-xs font-bold text-[#15803D] hover:underline disabled:opacity-40 cursor-pointer"
                          >
                            {isAr ? "إعادة تفعيل" : "Reactivate"}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setSuspendReason("");
                              setSuspendTarget(p);
                            }}
                            className="text-xs font-bold text-[#DC2626] hover:underline cursor-pointer"
                          >
                            {isAr ? "إيقاف الحساب" : "Suspend"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-medium">
                  <th className="py-3.5 px-5 text-start font-medium">
                    {isAr ? "المُقيِّم" : "Reviewer"}
                  </th>
                  <th className="py-3.5 px-4 text-center font-medium">
                    {isAr ? "المُقيَّم" : "Reviewee"}
                  </th>
                  <th className="py-3.5 px-4 text-center font-medium">
                    {isAr ? "التقييم" : "Score"}
                  </th>
                  <th className="py-3.5 px-4 text-center font-medium">
                    {isAr ? "التعليق" : "Comment"}
                  </th>
                  <th className="py-3.5 px-4 text-center font-medium">
                    {isAr ? "الظهور" : "Visibility"}
                  </th>
                  <th className="py-3.5 px-5 text-end font-medium" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-12 text-center text-slate-400"
                    >
                      {isAr ? "جاري التحميل..." : "Loading..."}
                    </td>
                  </tr>
                ) : filteredRatings.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-12 text-center text-slate-400"
                    >
                      {isAr ? "لا توجد تقييمات مطابقة" : "No matching reviews"}
                    </td>
                  </tr>
                ) : (
                  filteredRatings.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5 font-bold text-[#0B1736]">
                        {r.reviewerName}
                      </td>
                      <td className="py-3.5 px-4 text-center text-slate-700 font-semibold">
                        {r.revieweeName}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-flex items-center gap-1 font-bold text-[#0B1736]">
                          <Star className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B]" />
                          {fmtNum(r.score)} / {fmtNum(5)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center text-slate-600 max-w-xs truncate">
                        {r.comment}
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-[11px] font-semibold ${
                            r.isVisible
                              ? "bg-[#DCFCE7] text-[#15803D]"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {r.isVisible
                            ? isAr
                              ? "ظاهر"
                              : "Visible"
                            : isAr
                              ? "مخفي"
                              : "Hidden"}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-end whitespace-nowrap">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleToggleRatingVisibility(r)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] hover:underline disabled:opacity-40 cursor-pointer"
                        >
                          {r.isVisible ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" />
                              <span>{isAr ? "إخفاء" : "Hide"}</span>
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" />
                              <span>{isAr ? "إظهار" : "Show"}</span>
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {suspendTarget && (
        <div
          onClick={() => setSuspendTarget(null)}
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl w-full max-w-md p-5 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0B1736]">
                {isAr
                  ? `إيقاف حساب: ${suspendTarget.name}`
                  : `Suspend Account: ${suspendTarget.name}`}
              </h3>
              <button
                type="button"
                onClick={() => setSuspendTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <textarea
              rows={3}
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              placeholder={
                isAr
                  ? "اكتب سبب إيقاف حساب الراكب (مطلوب)..."
                  : "Enter suspension reason (required)..."
              }
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs outline-none focus:border-[#0B1736]/40"
            />

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSuspendTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="button"
                disabled={saving || !suspendReason.trim()}
                onClick={() =>
                  handleToggleSuspend(suspendTarget, true, suspendReason)
                }
                className="px-5 py-2 rounded-xl bg-[#DC2626] hover:bg-red-700 text-xs font-bold text-white disabled:opacity-40 cursor-pointer"
              >
                {saving
                  ? isAr
                    ? "جاري الإيقاف..."
                    : "Suspending..."
                  : isAr
                    ? "تأكيد الإيقاف"
                    : "Confirm Suspension"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
