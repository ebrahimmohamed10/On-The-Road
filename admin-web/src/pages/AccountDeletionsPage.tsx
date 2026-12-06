import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  Search,
  ShieldAlert,
  UserX,
  X,
  XCircle,
} from "lucide-react";
import { useLanguage } from "../i18n/LanguageContext";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";

type DeletionStatus =
  | "requested"
  | "processing"
  | "completed"
  | "rejected"
  | "cancelled";

interface DeletionRequestRow {
  id: string;
  user_id: string;
  status: DeletionStatus;
  requested_at: string;
  processed_at: string | null;
  created_at: string;
  updated_at: string;
}

interface ProfileMini {
  id: string;
  name: string | null;
  phone: string | null;
  role: string | null;
}

interface DeletionItem extends DeletionRequestRow {
  userName: string;
  userPhone: string;
  userRole: string;
}

type StatusFilter = "all" | DeletionStatus;

export default function AccountDeletionsPage() {
  const { lang } = useLanguage();
  const { role } = useAuth();
  const isAr = lang === "ar";
  const isAdmin = role === "admin";

  const [items, setItems] = useState<DeletionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");

  // Review modal state
  const [reviewTarget, setReviewTarget] = useState<{
    item: DeletionItem;
    approve: boolean;
  } | null>(null);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);

    const { data: reqRows, error } = await supabase
      .from("account_deletion_requests")
      .select(
        "id, user_id, status, requested_at, processed_at, created_at, updated_at",
      )
      .order("requested_at", { ascending: false })
      .limit(200);

    if (error) {
      setErrorMsg(error.message);
      setItems([]);
      setLoading(false);
      return;
    }

    const rows = (reqRows ?? []) as DeletionRequestRow[];
    const userIds = Array.from(new Set(rows.map((r) => r.user_id)));

    const profileMap = new Map<string, ProfileMini>();
    if (userIds.length > 0) {
      const { data: profData } = await supabase
        .from("profiles")
        .select("id, name, phone, role")
        .in("id", userIds);
      for (const p of (profData ?? []) as ProfileMini[]) {
        profileMap.set(p.id, p);
      }
    }

    const merged: DeletionItem[] = rows.map((r) => {
      const prof = profileMap.get(r.user_id);
      return {
        ...r,
        userName: prof?.name?.trim() || (isAr ? "مستخدم" : "User"),
        userPhone: prof?.phone?.trim() || "—",
        userRole: prof?.role || "passenger",
      };
    });

    setItems(merged);
    setLoading(false);
  }, [isAr]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadRequests();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadRequests]);

  const counts = useMemo(() => {
    return {
      all: items.length,
      requested: items.filter((i) => i.status === "requested").length,
      processing: items.filter((i) => i.status === "processing").length,
      completed: items.filter((i) => i.status === "completed").length,
      rejected: items.filter((i) => i.status === "rejected").length,
    };
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.userName.toLowerCase().includes(q) ||
        item.userPhone.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.user_id.toLowerCase().includes(q)
      );
    });
  }, [items, statusFilter, search]);

  const statusMeta = (status: DeletionStatus) => {
    switch (status) {
      case "requested":
        return {
          label: isAr ? "بانتظار المراجعة" : "Pending Review",
          cls: "bg-[#FEF3C7] text-[#B45309]",
          icon: Clock,
        };
      case "processing":
        return {
          label: isAr ? "قيد التنفيذ" : "Processing",
          cls: "bg-[#DBEAFE] text-[#1D4ED8]",
          icon: Loader2,
        };
      case "completed":
        return {
          label: isAr ? "تم الحذف" : "Completed",
          cls: "bg-[#DCFCE7] text-[#15803D]",
          icon: CheckCircle2,
        };
      case "rejected":
        return {
          label: isAr ? "مرفوض" : "Rejected",
          cls: "bg-[#FEE2E2] text-[#DC2626]",
          icon: XCircle,
        };
      case "cancelled":
        return {
          label: isAr ? "ملغي من المستخدم" : "Cancelled",
          cls: "bg-slate-100 text-slate-600",
          icon: XCircle,
        };
    }
  };

  const handleConfirmReview = async () => {
    if (!reviewTarget || submitting) return;
    setSubmitting(true);
    setBanner(null);

    const { error } = await supabase.rpc("review_account_deletion_request", {
      p_request_id: reviewTarget.item.id,
      p_approve: reviewTarget.approve,
      p_note: note.trim() || null,
    });

    setSubmitting(false);

    if (error) {
      setBanner({
        type: "error",
        text: error.message,
      });
      return;
    }

    setBanner({
      type: "success",
      text: reviewTarget.approve
        ? isAr
          ? "تمت الموافقة على طلب حذف الحساب وجدولة التنفيذ."
          : "Deletion request approved and queued for processing."
        : isAr
          ? "تم رفض طلب حذف الحساب."
          : "Deletion request rejected.",
    });
    setReviewTarget(null);
    setNote("");
    void loadRequests();
  };

  const formatDate = (iso: string | null) => {
    if (!iso) return "—";
    return new Date(iso).toLocaleString(isAr ? "ar-EG" : "en-GB", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#0B1736]">
            {isAr ? "طلبات حذف الحسابات" : "Account Deletion Requests"}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isAr
              ? "مراجعة طلبات إغلاق وحذف الحسابات وجدولة حذف مستندات الهوية وفق سياسة الاحتفاظ."
              : "Review user account closure requests and schedule identity document retention cleanup."}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadRequests()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>{isAr ? "تحديث" : "Refresh"}</span>
        </button>
      </div>

      {/* Role notice for non-admin reviewers */}
      {!isAdmin && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center gap-3 text-xs text-amber-900">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0" />
          <span>
            {isAr
              ? "عرض للقراءة فقط: الموافقة أو رفض طلبات حذف الحسابات متاح لمدير النظام (Administrator) فقط."
              : "Read-only view: Approving or rejecting account deletion requests requires the Administrator role."}
          </span>
        </div>
      )}

      {/* Feedback Banner */}
      {banner && (
        <div
          className={`rounded-2xl p-4 border flex items-center justify-between gap-3 text-xs font-medium ${
            banner.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="p-1 hover:opacity-70 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-100 p-4">
          <div className="text-xs text-slate-500">
            {isAr ? "بانتظار المراجعة" : "Pending Review"}
          </div>
          <div className="text-2xl font-bold text-[#B45309] mt-1">
            {counts.requested}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-100 p-4">
          <div className="text-xs text-slate-500">
            {isAr ? "قيد التنفيذ" : "Processing"}
          </div>
          <div className="text-2xl font-bold text-[#1D4ED8] mt-1">
            {counts.processing}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-100 p-4">
          <div className="text-xs text-slate-500">
            {isAr ? "مكتملة" : "Completed"}
          </div>
          <div className="text-2xl font-bold text-[#15803D] mt-1">
            {counts.completed}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-100 p-4">
          <div className="text-xs text-slate-500">
            {isAr ? "مرفوضة" : "Rejected"}
          </div>
          <div className="text-2xl font-bold text-[#DC2626] mt-1">
            {counts.rejected}
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-white rounded-2xl border border-slate-100 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ["all", isAr ? "الكل" : "All"],
              ["requested", isAr ? "بانتظار المراجعة" : "Pending"],
              ["processing", isAr ? "قيد التنفيذ" : "Processing"],
              ["completed", isAr ? "مكتمل" : "Completed"],
              ["rejected", isAr ? "مرفوض" : "Rejected"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === key
                  ? "bg-[#0B1736] text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              isAr ? "بحث بالاسم أو الهاتف..." : "Search name or phone..."
            }
            className="w-full ps-9 pe-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#0B1736]"
          />
        </div>
      </div>

      {/* Error */}
      {errorMsg && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
        {loading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-xs text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin text-[#0B1736]" />
            <span>{isAr ? "جاري تحميل الطلبات..." : "Loading requests..."}</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <UserX className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-600">
              {isAr
                ? "لا توجد طلبات حذف حسابات مطابقة"
                : "No matching deletion requests"}
            </p>
            <p className="text-xs text-slate-400">
              {isAr
                ? "ستظهر هنا أي طلبات يقدمها المستخدمون لإغلاق حساباتهم."
                : "User-submitted account closure requests will appear here."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-100 text-slate-500">
                <tr>
                  <th className="text-start py-3 px-4 font-semibold">
                    {isAr ? "المستخدم" : "User"}
                  </th>
                  <th className="text-start py-3 px-4 font-semibold">
                    {isAr ? "الدور" : "Role"}
                  </th>
                  <th className="text-start py-3 px-4 font-semibold">
                    {isAr ? "الحالة" : "Status"}
                  </th>
                  <th className="text-start py-3 px-4 font-semibold">
                    {isAr ? "تاريخ الطلب" : "Requested At"}
                  </th>
                  <th className="text-start py-3 px-4 font-semibold">
                    {isAr ? "تاريخ المعالجة" : "Processed At"}
                  </th>
                  <th className="text-end py-3 px-4 font-semibold">
                    {isAr ? "الإجراءات" : "Actions"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => {
                  const meta = statusMeta(item.status);
                  const Icon = meta.icon;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#0B1736]">
                          {item.userName}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          {item.userPhone}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-medium">
                          {item.userRole === "driver"
                            ? isAr
                              ? "سائق"
                              : "Driver"
                            : isAr
                              ? "راكب"
                              : "Passenger"}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-semibold ${meta.cls}`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">
                        {formatDate(item.requested_at)}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500">
                        {formatDate(item.processed_at)}
                      </td>
                      <td className="py-3.5 px-4 text-end">
                        {item.status === "requested" && isAdmin ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setNote("");
                                setReviewTarget({ item, approve: true });
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#DCFCE7] text-[#15803D] font-semibold hover:bg-emerald-200 cursor-pointer"
                            >
                              {isAr ? "موافقة" : "Approve"}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setNote("");
                                setReviewTarget({ item, approve: false });
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#FEE2E2] text-[#DC2626] font-semibold hover:bg-red-200 cursor-pointer"
                            >
                              {isAr ? "رفض" : "Reject"}
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-400 font-mono text-[11px]">
                            #{item.id.slice(0, 8)}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Confirmation Modal */}
      {reviewTarget && (
        <div className="fixed inset-0 bg-black/45 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#0B1736]">
                {reviewTarget.approve
                  ? isAr
                    ? "تأكيد الموافقة على حذف الحساب"
                    : "Confirm Account Deletion"
                  : isAr
                    ? "رفض طلب حذف الحساب"
                    : "Reject Deletion Request"}
              </h2>
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              {reviewTarget.approve
                ? isAr
                  ? `سيتم تعطيل حساب (${reviewTarget.item.userName}) وجدولة حذف مستندات الهوية وفق مدة الاحتفاظ المحددة في إعدادات النظام.`
                  : `This will queue (${reviewTarget.item.userName}) for auth deactivation and schedule identity document deletion per retention settings.`
                : isAr
                  ? `سيتم رفض طلب حذف حساب (${reviewTarget.item.userName}) وإبقاء الحساب نشطاً.`
                  : `This will reject the deletion request for (${reviewTarget.item.userName}) and keep the account active.`}
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {isAr ? "ملاحظة المراجع (اختياري)" : "Reviewer Note (optional)"}
              </label>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  isAr ? "أضف سبب القرار أو ملاحظة..." : "Add decision note..."
                }
                className="w-full rounded-xl border border-slate-200 p-3 text-xs focus:outline-none focus:border-[#0B1736]"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                disabled={submitting}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmReview()}
                disabled={submitting}
                className={`px-4 py-2 rounded-xl text-xs font-bold text-white inline-flex items-center gap-2 cursor-pointer ${
                  reviewTarget.approve
                    ? "bg-[#DC2626] hover:bg-red-700"
                    : "bg-[#0B1736] hover:bg-[#142552]"
                }`}
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {reviewTarget.approve
                    ? isAr
                      ? "تأكيد الحذف"
                      : "Approve Deletion"
                    : isAr
                      ? "تأكيد الرفض"
                      : "Confirm Reject"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
