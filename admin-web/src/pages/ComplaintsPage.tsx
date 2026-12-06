import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, LifeBuoy, MessageSquareWarning, X } from "lucide-react";
import { useLanguage } from "../i18n/LanguageContext";
import { supabase } from "../lib/supabase";

type ComplaintSource = "reports" | "emergency" | "tickets";

interface UnifiedComplaint {
  id: string;
  source: ComplaintSource;
  title: string;
  description: string;
  reporterName: string;
  targetName: string | null;
  status: string;
  createdAt: string;
  resolutionNote: string | null;
}

function toArabicDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
}

function formatDateTime(iso: string, isAr: boolean): string {
  return new Date(iso).toLocaleString(isAr ? "ar-EG" : "en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ComplaintsPage() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";

  const [items, setItems] = useState<UnifiedComplaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeSource, setActiveSource] = useState<ComplaintSource>("reports");
  const [onlyOpen, setOnlyOpen] = useState(false);

  const [selected, setSelected] = useState<UnifiedComplaint | null>(null);
  const [note, setNote] = useState("");
  const [nextStatus, setNextStatus] = useState("resolved");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
      }
      setErrorMsg(null);

      const [reportsRes, emergencyRes, ticketsRes] = await Promise.all([
        supabase
          .from("reports")
          .select(
            "id, reporter_id, target_user_id, category, description, status, resolution_note, created_at",
          )
          .order("created_at", { ascending: false }),
        supabase
          .from("emergency_incidents")
          .select(
            "id, reporter_id, incident_type, details, status, resolution_note, reported_at",
          )
          .order("reported_at", { ascending: false }),
        supabase
          .from("support_tickets")
          .select(
            "id, user_id, category, subject, description, status, created_at",
          )
          .order("created_at", { ascending: false }),
      ]);

      const firstError =
        reportsRes.error || emergencyRes.error || ticketsRes.error;
      if (firstError) {
        setErrorMsg(firstError.message);
        setLoading(false);
        return;
      }

      const userIds = Array.from(
        new Set(
          [
            ...(reportsRes.data ?? []).flatMap((r) => [
              r.reporter_id,
              r.target_user_id,
            ]),
            ...(emergencyRes.data ?? []).map((e) => e.reporter_id),
            ...(ticketsRes.data ?? []).map((t) => t.user_id),
          ].filter((v): v is string => Boolean(v)),
        ),
      );

      const { data: profiles } =
        userIds.length > 0
          ? await supabase.from("profiles").select("id, name").in("id", userIds)
          : { data: [] };

      const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

      const unified: UnifiedComplaint[] = [
        ...(reportsRes.data ?? []).map((r) => ({
          id: r.id,
          source: "reports" as const,
          title: r.category,
          description: r.description,
          reporterName:
            profileMap.get(r.reporter_id)?.name || (isAr ? "مستخدم" : "User"),
          targetName: r.target_user_id
            ? profileMap.get(r.target_user_id)?.name || "—"
            : null,
          status: r.status,
          createdAt: r.created_at,
          resolutionNote: r.resolution_note,
        })),
        ...(emergencyRes.data ?? []).map((e) => ({
          id: e.id,
          source: "emergency" as const,
          title: e.incident_type,
          description: e.details || "—",
          reporterName:
            profileMap.get(e.reporter_id)?.name || (isAr ? "مستخدم" : "User"),
          targetName: null,
          status: e.status,
          createdAt: e.reported_at,
          resolutionNote: e.resolution_note,
        })),
        ...(ticketsRes.data ?? []).map((t) => ({
          id: t.id,
          source: "tickets" as const,
          title: `${t.subject} (${t.category})`,
          description: t.description,
          reporterName:
            profileMap.get(t.user_id)?.name || (isAr ? "مستخدم" : "User"),
          targetName: null,
          status: t.status,
          createdAt: t.created_at,
          resolutionNote: null,
        })),
      ];

      setItems(unified);
      setLoading(false);
    },
    [isAr],
  );

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadData]);

  useEffect(() => {
    const channel = supabase
      .channel("complaints-page-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "reports" },
        () => {
          loadData(true);
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "emergency_incidents" },
        () => {
          loadData(true);
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "support_tickets" },
        () => {
          loadData(true);
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadData]);

  const counts = useMemo(() => {
    return {
      reports: items.filter((i) => i.source === "reports").length,
      emergency: items.filter((i) => i.source === "emergency").length,
      tickets: items.filter((i) => i.source === "tickets").length,
    };
  }, [items]);

  const filtered = useMemo(() => {
    return items.filter((i) => {
      if (i.source !== activeSource) return false;
      if (onlyOpen && ["resolved", "dismissed", "closed"].includes(i.status)) {
        return false;
      }
      return true;
    });
  }, [items, activeSource, onlyOpen]);

  const fmtNum = (n: number | string) => (isAr ? toArabicDigits(n) : String(n));

  const statusPill = (status: string) => {
    if (["resolved", "closed"].includes(status)) {
      return {
        ar: "تم الحل",
        en: "Resolved",
        cls: "bg-[#DCFCE7] text-[#15803D]",
      };
    }
    if (status === "dismissed") {
      return {
        ar: "مرفوض / مغلق",
        en: "Dismissed",
        cls: "bg-slate-100 text-slate-600",
      };
    }
    if (["under_review", "acknowledged", "in_progress"].includes(status)) {
      return {
        ar: "قيد المتابعة",
        en: "In Review",
        cls: "bg-[#EEF2FF] text-[#3730A3]",
      };
    }
    return {
      ar: "مفتوح",
      en: "Open",
      cls: "bg-[#FEE2E2] text-[#DC2626]",
    };
  };

  const handleSaveResolution = async () => {
    if (!selected || saving) return;
    setSaving(true);
    setErrorMsg(null);

    const { data: userData } = await supabase.auth.getUser();
    const actorId = userData.user?.id ?? null;
    const nowIso = new Date().toISOString();

    let updateError: { message: string } | null;

    if (selected.source === "reports") {
      const { error } = await supabase
        .from("reports")
        .update({
          status: nextStatus,
          resolution_note: note.trim() || null,
          resolved_by: ["resolved", "dismissed"].includes(nextStatus)
            ? actorId
            : null,
          resolved_at: ["resolved", "dismissed"].includes(nextStatus)
            ? nowIso
            : null,
        })
        .eq("id", selected.id);
      updateError = error;
    } else if (selected.source === "emergency") {
      const { error } = await supabase
        .from("emergency_incidents")
        .update({
          status: nextStatus,
          resolution_note: note.trim() || null,
          resolved_by: nextStatus === "resolved" ? actorId : null,
          resolved_at: nextStatus === "resolved" ? nowIso : null,
        })
        .eq("id", selected.id);
      updateError = error;
    } else {
      const { error } = await supabase
        .from("support_tickets")
        .update({
          status: nextStatus,
          assigned_to: actorId,
          resolved_at: nextStatus === "resolved" ? nowIso : null,
          closed_at: nextStatus === "closed" ? nowIso : null,
        })
        .eq("id", selected.id);
      updateError = error;
    }

    if (updateError) {
      setErrorMsg(updateError.message);
      setSaving(false);
      return;
    }

    if (actorId) {
      await supabase.from("admin_actions").insert({
        actor_id: actorId,
        action: `${selected.source}_updated_${nextStatus}`,
        target_type: selected.source,
        target_id: selected.id,
        details: { note: note.trim() || null },
      });
    }

    setSaving(false);
    setSelected(null);
    setNote("");
    await loadData();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#0B1736]">
          {isAr ? "الشكاوى والبلاغات" : "Complaints & Reports"}
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          {isAr
            ? "إدارة بلاغات المستخدمين وحالات الطوارئ وتذاكر الدعم الفني"
            : "Manage user reports, emergency incidents, and support tickets"}
        </p>
      </div>

      {errorMsg && (
        <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700">
          {errorMsg}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveSource("reports")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
              activeSource === "reports"
                ? "bg-[#0B1736] text-white"
                : "bg-white text-slate-600 border border-slate-200/80"
            }`}
          >
            <MessageSquareWarning className="w-3.5 h-3.5" />
            <span>
              {isAr
                ? `البلاغات ${fmtNum(counts.reports)}`
                : `Reports ${counts.reports}`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSource("emergency")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
              activeSource === "emergency"
                ? "bg-[#DC2626] text-white"
                : "bg-white text-slate-600 border border-slate-200/80"
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>
              {isAr
                ? `الطوارئ ${fmtNum(counts.emergency)}`
                : `Emergency ${counts.emergency}`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSource("tickets")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
              activeSource === "tickets"
                ? "bg-[#0B1736] text-white"
                : "bg-white text-slate-600 border border-slate-200/80"
            }`}
          >
            <LifeBuoy className="w-3.5 h-3.5" />
            <span>
              {isAr
                ? `تذاكر الدعم ${fmtNum(counts.tickets)}`
                : `Support Tickets ${counts.tickets}`}
            </span>
          </button>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={onlyOpen}
            onChange={(e) => setOnlyOpen(e.target.checked)}
            className="rounded border-slate-300"
          />
          <span>
            {isAr ? "عرض الحالات المفتوحة فقط" : "Show open cases only"}
          </span>
        </label>
      </div>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-slate-400 font-medium">
                <th className="py-3.5 px-5 text-start font-medium">
                  {isAr ? "التصنيف / الموضوع" : "Category / Subject"}
                </th>
                <th className="py-3.5 px-4 text-center font-medium">
                  {isAr ? "مُقدّم البلاغ" : "Reporter"}
                </th>
                {activeSource === "reports" && (
                  <th className="py-3.5 px-4 text-center font-medium">
                    {isAr ? "المُبلّغ عنه" : "Reported User"}
                  </th>
                )}
                <th className="py-3.5 px-4 text-center font-medium">
                  {isAr ? "التوقيت" : "Time"}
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
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    {isAr ? "جاري التحميل..." : "Loading..."}
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    {isAr
                      ? "لا توجد سجلات في هذا القسم"
                      : "No records in this category"}
                  </td>
                </tr>
              ) : (
                filtered.map((item) => {
                  const pill = statusPill(item.status);
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3.5 px-5 text-start max-w-xs">
                        <div className="font-bold text-[#0B1736]">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">
                          {item.description}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <div className="font-semibold text-slate-700">
                          {item.reporterName}
                        </div>
                      </td>

                      {activeSource === "reports" && (
                        <td className="py-3.5 px-4 text-center text-slate-600">
                          {item.targetName || "—"}
                        </td>
                      )}

                      <td className="py-3.5 px-4 text-center text-slate-500 whitespace-nowrap">
                        {formatDateTime(item.createdAt, isAr)}
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-[11px] font-semibold ${pill.cls}`}
                        >
                          {isAr ? pill.ar : pill.en}
                        </span>
                      </td>

                      <td className="py-3.5 px-5 text-end whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setSelected(item);
                            setNote(item.resolutionNote ?? "");
                            setNextStatus("resolved");
                          }}
                          className="text-xs font-bold text-[#1D4ED8] hover:underline cursor-pointer"
                        >
                          {isAr ? "معالجة" : "Handle"}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <div
          onClick={() => setSelected(null)}
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl w-full max-w-lg p-5 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0B1736]">
                {selected.title}
              </h3>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 p-3.5 text-xs text-slate-700 leading-relaxed">
              {selected.description}
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-[#0B1736]">
                {isAr ? "تحديث الحالة" : "Update Status"}
              </label>
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs outline-none"
              >
                {selected.source === "reports" && (
                  <>
                    <option value="under_review">
                      {isAr ? "قيد المراجعة" : "Under Review"}
                    </option>
                    <option value="resolved">
                      {isAr ? "تم الحل" : "Resolved"}
                    </option>
                    <option value="dismissed">
                      {isAr ? "إغلاق / رفض" : "Dismissed"}
                    </option>
                  </>
                )}
                {selected.source === "emergency" && (
                  <>
                    <option value="acknowledged">
                      {isAr ? "تم الاستلام والمتابعة" : "Acknowledged"}
                    </option>
                    <option value="resolved">
                      {isAr ? "تم الحل" : "Resolved"}
                    </option>
                  </>
                )}
                {selected.source === "tickets" && (
                  <>
                    <option value="in_progress">
                      {isAr ? "قيد التنفيذ" : "In Progress"}
                    </option>
                    <option value="resolved">
                      {isAr ? "تم الحل" : "Resolved"}
                    </option>
                    <option value="closed">{isAr ? "مغلقة" : "Closed"}</option>
                  </>
                )}
              </select>
            </div>

            {selected.source !== "tickets" && (
              <div className="space-y-2">
                <label className="block text-xs font-bold text-[#0B1736]">
                  {isAr ? "ملاحظة القرار / الإجراء المتخذ" : "Resolution Note"}
                </label>
                <textarea
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={
                    isAr
                      ? "اكتب ملخص الإجراء المتخذ..."
                      : "Enter resolution details..."
                  }
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs outline-none focus:border-[#0B1736]/40"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveResolution}
                className="px-5 py-2 rounded-xl bg-[#0B1736] hover:bg-[#142759] text-xs font-bold text-white disabled:opacity-40 cursor-pointer"
              >
                {saving
                  ? isAr
                    ? "جاري الحفظ..."
                    : "Saving..."
                  : isAr
                    ? "حفظ التحديث"
                    : "Save Update"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
