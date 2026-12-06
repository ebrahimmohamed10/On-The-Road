import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Search } from "lucide-react";
import { useLanguage } from "../i18n/LanguageContext";
import { downloadCsv } from "../lib/exportCsv";
import { supabase } from "../lib/supabase";

type AuditFilter = "all" | "verification" | "admin" | "system";

interface AuditEntry {
  id: string;
  source: "verification" | "admin" | "system";
  actorName: string;
  actionLabel: string;
  targetType: string;
  targetId: string;
  notes: string;
  occurredAt: string;
}

function toArabicDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
}

function formatDateTime(iso: string, isAr: boolean): string {
  return new Date(iso).toLocaleString(isAr ? "ar-EG" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AuditPage() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";

  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [filter, setFilter] = useState<AuditFilter>("all");
  const [search, setSearch] = useState("");

  const loadAudit = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);

    const [reviewsRes, adminRes, sysRes] = await Promise.all([
      supabase
        .from("verification_reviews")
        .select(
          "id, reviewer_id, verification_request_id, vehicle_id, decision, reviewer_notes, decided_at",
        )
        .order("decided_at", { ascending: false })
        .limit(100),
      supabase
        .from("admin_actions")
        .select(
          "id, actor_id, action, target_type, target_id, details, occurred_at",
        )
        .order("occurred_at", { ascending: false })
        .limit(100),
      supabase
        .from("audit_log")
        .select(
          "id, actor_id, action, entity_type, entity_id, metadata, occurred_at",
        )
        .order("occurred_at", { ascending: false })
        .limit(100),
    ]);

    const firstErr = reviewsRes.error || adminRes.error || sysRes.error;
    if (firstErr) {
      setErrorMsg(firstErr.message);
      setLoading(false);
      return;
    }

    const actorIds = Array.from(
      new Set(
        [
          ...(reviewsRes.data ?? []).map((r) => r.reviewer_id),
          ...(adminRes.data ?? []).map((a) => a.actor_id),
          ...(sysRes.data ?? []).map((s) => s.actor_id),
        ].filter((v): v is string => Boolean(v)),
      ),
    );

    const { data: profiles } =
      actorIds.length > 0
        ? await supabase.from("profiles").select("id, name").in("id", actorIds)
        : { data: [] };

    const actorMap = new Map((profiles ?? []).map((p) => [p.id, p.name]));

    const decisionLabels: Record<string, { ar: string; en: string }> = {
      approved: { ar: "اعتماد طلب توثيق", en: "Verification Approved" },
      rejected: { ar: "رفض طلب توثيق", en: "Verification Rejected" },
      needs_resubmission: {
        ar: "طلب إعادة تصوير مستندات",
        en: "Re-upload Requested",
      },
    };

    const combined: AuditEntry[] = [
      ...(reviewsRes.data ?? []).map((r) => {
        const lbl = decisionLabels[r.decision] ?? {
          ar: r.decision,
          en: r.decision,
        };
        return {
          id: `rev-${r.id}`,
          source: "verification" as const,
          actorName:
            actorMap.get(r.reviewer_id) || (isAr ? "مراجع" : "Reviewer"),
          actionLabel: isAr ? lbl.ar : lbl.en,
          targetType: r.vehicle_id ? "vehicle" : "verification_request",
          targetId: (r.vehicle_id || r.verification_request_id || "").slice(
            0,
            8,
          ),
          notes: r.reviewer_notes || "—",
          occurredAt: r.decided_at,
        };
      }),
      ...(adminRes.data ?? []).map((a) => ({
        id: `adm-${a.id}`,
        source: "admin" as const,
        actorName: actorMap.get(a.actor_id) || (isAr ? "مدير النظام" : "Admin"),
        actionLabel: a.action,
        targetType: a.target_type,
        targetId: (a.target_id || "").slice(0, 8),
        notes: a.details ? JSON.stringify(a.details) : "—",
        occurredAt: a.occurred_at,
      })),
      ...(sysRes.data ?? []).map((s) => ({
        id: `sys-${s.id}`,
        source: "system" as const,
        actorName: s.actor_id
          ? actorMap.get(s.actor_id) || (isAr ? "مستخدم" : "User")
          : isAr
            ? "النظام"
            : "System",
        actionLabel: s.action,
        targetType: s.entity_type,
        targetId: (s.entity_id || "").slice(0, 8),
        notes: s.metadata ? JSON.stringify(s.metadata) : "—",
        occurredAt: s.occurred_at,
      })),
    ].sort(
      (a, b) =>
        new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime(),
    );

    setEntries(combined);
    setLoading(false);
  }, [isAr]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadAudit();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadAudit]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (filter !== "all" && e.source !== filter) return false;
      if (!q) return true;
      return (
        e.actorName.toLowerCase().includes(q) ||
        e.actionLabel.toLowerCase().includes(q) ||
        e.notes.toLowerCase().includes(q) ||
        e.targetId.toLowerCase().includes(q)
      );
    });
  }, [entries, filter, search]);

  const fmtNum = (n: number | string) => (isAr ? toArabicDigits(n) : String(n));

  const handleExportCsv = () => {
    const dateTag = new Date().toISOString().slice(0, 10);
    const sourceLabels: Record<
      AuditEntry["source"],
      { ar: string; en: string }
    > = {
      verification: { ar: "قرارات التوثيق", en: "Verification" },
      admin: { ar: "إجراءات الإدارة", en: "Admin Action" },
      system: { ar: "سجل النظام", en: "System Log" },
    };

    downloadCsv(
      `audit_log_${filter}_${dateTag}.csv`,
      [
        {
          header: isAr ? "التوقيت" : "Timestamp",
          accessor: (e) => new Date(e.occurredAt).toLocaleString("en-GB"),
        },
        {
          header: isAr ? "المصدر" : "Source",
          accessor: (e) =>
            isAr ? sourceLabels[e.source].ar : sourceLabels[e.source].en,
        },
        {
          header: isAr ? "القائم بالإجراء" : "Actor",
          accessor: (e) => e.actorName,
        },
        {
          header: isAr ? "القرار / الإجراء" : "Action",
          accessor: (e) => e.actionLabel,
        },
        {
          header: isAr ? "الهدف" : "Target",
          accessor: (e) => `${e.targetType} #${e.targetId.toUpperCase()}`,
        },
        {
          header: isAr ? "التفاصيل / الملاحظات" : "Details",
          accessor: (e) => e.notes,
        },
      ],
      filtered,
    );
  };

  const tabs: { key: AuditFilter; label: string }[] = [
    { key: "all", label: isAr ? "الكل" : "All" },
    {
      key: "verification",
      label: isAr ? "قرارات التوثيق" : "Verification Decisions",
    },
    { key: "admin", label: isAr ? "إجراءات الإدارة" : "Admin Actions" },
    { key: "system", label: isAr ? "سجل النظام" : "System Log" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1736]">
            {isAr ? "سجل القرارات" : "Audit Log"}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {isAr
              ? `سجل تدقيق كامل لجميع قرارات المراجعة والإدارة (${fmtNum(filtered.length)} سجل)`
              : `Complete audit trail of reviewer and admin decisions (${filtered.length} records)`}
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filtered.length === 0}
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

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setFilter(t.key)}
              className={`px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
                filter === t.key
                  ? "bg-[#0B1736] text-white"
                  : "bg-white text-slate-600 border border-slate-200/80"
              }`}
            >
              {t.label}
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
              isAr ? "ابحث باسم المراجع أو الإجراء" : "Search actor or action"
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
                  {isAr ? "القائم بالإجراء" : "Actor"}
                </th>
                <th className="py-3.5 px-4 text-center font-medium">
                  {isAr ? "القرار / الإجراء" : "Action"}
                </th>
                <th className="py-3.5 px-4 text-center font-medium">
                  {isAr ? "الهدف" : "Target"}
                </th>
                <th className="py-3.5 px-4 text-center font-medium">
                  {isAr ? "التفاصيل / الملاحظات" : "Details"}
                </th>
                <th className="py-3.5 px-5 text-end font-medium">
                  {isAr ? "التوقيت" : "Timestamp"}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    {isAr ? "جاري تحميل السجل..." : "Loading audit log..."}
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    {isAr ? "لا توجد سجلات مطابقة" : "No matching records"}
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-5 font-bold text-[#0B1736] whitespace-nowrap">
                      {item.actorName}
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <span
                        className={`inline-block px-3 py-1 rounded-full text-[11px] font-semibold ${
                          item.source === "verification"
                            ? "bg-[#EEF2FF] text-[#3730A3]"
                            : item.source === "admin"
                              ? "bg-[#FEF3C7] text-[#B45309]"
                              : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {item.actionLabel}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center text-slate-500 font-mono text-[11px]">
                      {item.targetType} #{item.targetId.toUpperCase()}
                    </td>
                    <td className="py-3.5 px-4 text-center text-slate-600 max-w-xs truncate">
                      {item.notes}
                    </td>
                    <td className="py-3.5 px-5 text-end text-slate-500 whitespace-nowrap">
                      {formatDateTime(item.occurredAt, isAr)}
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
