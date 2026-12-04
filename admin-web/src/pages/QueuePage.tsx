import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Download, Search, ChevronDown } from "lucide-react";
import { useLanguage } from "../i18n/LanguageContext";
import { supabase } from "../lib/supabase";

type FilterTab = "all" | "pending" | "drivers" | "passengers" | "resubmission";
type SortOrder = "oldest" | "newest";

interface QueueItem {
  id: string;
  userId: string;
  name: string;
  role: "driver" | "passenger";
  district: string;
  submittedAt: string;
  autoCheckAr: string;
  autoCheckEn: string;
  autoCheckVariant: "success" | "warning" | "indigo" | "danger";
  status: "review" | "reupload" | "approved" | "rejected";
}

function toArabicDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
}

function formatRelativeTime(isoDate: string, isAr: boolean): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) {
    return isAr ? `منذ ${toArabicDigits(mins)} دقيقة` : `${mins} mins ago`;
  }
  const hours = Math.floor(mins / 60);
  if (hours < 24) {
    return isAr ? `منذ ${toArabicDigits(hours)} ساعة` : `${hours} hrs ago`;
  }
  const days = Math.floor(hours / 24);
  if (days === 1) return isAr ? "أمس" : "Yesterday";
  if (days < 30) {
    return isAr ? `منذ ${toArabicDigits(days)} يوم` : `${days} days ago`;
  }
  return new Date(isoDate).toLocaleDateString(isAr ? "ar-EG" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function QueuePage() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";

  const [items, setItems] = useState<QueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [search, setSearch] = useState("");
  const [sortOrder, setSortOrder] = useState<SortOrder>("oldest");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  useEffect(() => {
    let active = true;

    async function loadQueue() {
      setLoading(true);
      setErrorMsg(null);

      const { data: requests, error } = await supabase
        .from("verification_requests")
        .select("id, user_id, user_role, status, submitted_at")
        .order("submitted_at", { ascending: true });

      if (!active) return;

      if (error) {
        setErrorMsg(error.message);
        setLoading(false);
        return;
      }

      const rows = requests ?? [];
      if (rows.length === 0) {
        setItems([]);
        setLoading(false);
        return;
      }

      const userIds = Array.from(new Set(rows.map((r) => r.user_id)));
      const requestIds = rows.map((r) => r.id);

      const [profilesRes, privateRes, checksRes] = await Promise.all([
        supabase.from("profiles").select("id, name, city").in("id", userIds),
        supabase
          .from("user_private_details")
          .select("user_id, full_legal_name, city")
          .in("user_id", userIds),
        supabase
          .from("verification_checks")
          .select("verification_request_id, result")
          .in("verification_request_id", requestIds),
      ]);

      if (!active) return;

      const profileMap = new Map(
        (profilesRes.data ?? []).map((p) => [p.id, p]),
      );
      const privateMap = new Map(
        (privateRes.data ?? []).map((p) => [p.user_id, p]),
      );
      const checksByReq = new Map<string, string[]>();
      for (const c of checksRes.data ?? []) {
        const list = checksByReq.get(c.verification_request_id) ?? [];
        list.push(c.result);
        checksByReq.set(c.verification_request_id, list);
      }

      const mapped: QueueItem[] = rows.map((r) => {
        const prof = profileMap.get(r.user_id);
        const priv = privateMap.get(r.user_id);
        const checkResults = checksByReq.get(r.id) ?? [];

        let autoCheckAr = "بانتظار الفحص الآلي";
        let autoCheckEn = "Pending auto check";
        let autoCheckVariant: QueueItem["autoCheckVariant"] = "indigo";

        if (checkResults.includes("failed")) {
          autoCheckAr = "يوجد عدم تطابق بالبيانات";
          autoCheckEn = "Data mismatch detected";
          autoCheckVariant = "danger";
        } else if (
          checkResults.includes("needs_human_review") ||
          checkResults.includes("error")
        ) {
          autoCheckAr = "يحتاج مراجعة يدوية";
          autoCheckEn = "Needs manual review";
          autoCheckVariant = "warning";
        } else if (
          checkResults.length > 0 &&
          checkResults.every((res) => res === "passed")
        ) {
          autoCheckAr = "كل البنود سليمة";
          autoCheckEn = "All checks passed";
          autoCheckVariant = "success";
        }

        let mappedStatus: QueueItem["status"] = "review";
        if (r.status === "approved") mappedStatus = "approved";
        else if (r.status === "rejected") mappedStatus = "rejected";
        else if (r.status === "needs_resubmission") mappedStatus = "reupload";

        return {
          id: r.id,
          userId: r.user_id,
          name:
            priv?.full_legal_name?.trim() ||
            prof?.name?.trim() ||
            (isAr ? "مستخدم بدون اسم" : "Unnamed User"),
          role: r.user_role === "driver" ? "driver" : "passenger",
          district:
            priv?.city?.trim() ||
            prof?.city?.trim() ||
            (isAr ? "غير محدد" : "Not specified"),
          submittedAt: r.submitted_at,
          autoCheckAr,
          autoCheckEn,
          autoCheckVariant,
          status: mappedStatus,
        };
      });

      setItems(mapped);
      setLoading(false);
    }

    loadQueue();
    return () => {
      active = false;
    };
  }, [isAr]);

  const fmtNum = (n: number) => (isAr ? toArabicDigits(n) : String(n));

  const counts = useMemo(() => {
    return {
      all: items.length,
      pending: items.filter((i) => i.status === "review").length,
      drivers: items.filter((i) => i.role === "driver").length,
      passengers: items.filter((i) => i.role === "passenger").length,
      resubmission: items.filter((i) => i.status === "reupload").length,
    };
  }, [items]);

  const tabs: { key: FilterTab; label: string }[] = [
    {
      key: "all",
      label: isAr ? `الكل ${fmtNum(counts.all)}` : `All ${counts.all}`,
    },
    {
      key: "pending",
      label: isAr
        ? `قيد المراجعة ${fmtNum(counts.pending)}`
        : `Pending ${counts.pending}`,
    },
    {
      key: "drivers",
      label: isAr
        ? `سائقون ${fmtNum(counts.drivers)}`
        : `Drivers ${counts.drivers}`,
    },
    {
      key: "passengers",
      label: isAr
        ? `ركاب ${fmtNum(counts.passengers)}`
        : `Passengers ${counts.passengers}`,
    },
    {
      key: "resubmission",
      label: isAr
        ? `إعادة تصوير ${fmtNum(counts.resubmission)}`
        : `Re-upload ${counts.resubmission}`,
    },
  ];

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = items.filter((item) => {
      if (activeTab === "pending" && item.status !== "review") return false;
      if (activeTab === "drivers" && item.role !== "driver") return false;
      if (activeTab === "passengers" && item.role !== "passenger") return false;
      if (activeTab === "resubmission" && item.status !== "reupload")
        return false;

      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.district.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      const tA = new Date(a.submittedAt).getTime();
      const tB = new Date(b.submittedAt).getTime();
      return sortOrder === "oldest" ? tA - tB : tB - tA;
    });
  }, [items, activeTab, search, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginatedItems = filteredItems.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  const startIndex =
    filteredItems.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endIndex = Math.min(currentPage * pageSize, filteredItems.length);

  const handleTabChange = (tab: FilterTab) => {
    setActiveTab(tab);
    setPage(1);
  };

  const handleExportCsv = () => {
    const headers = [
      "ID",
      "Name",
      "Type",
      "District",
      "SubmittedAt",
      "AutoCheck",
      "Status",
    ];
    const rows = filteredItems.map((item) => [
      item.id,
      `"${item.name.replace(/"/g, '""')}"`,
      item.role,
      `"${item.district.replace(/"/g, '""')}"`,
      item.submittedAt,
      isAr ? item.autoCheckAr : item.autoCheckEn,
      item.status,
    ]);
    const csv =
      "\uFEFF" + [headers, ...rows].map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "review-queue.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const autoCheckStyles: Record<QueueItem["autoCheckVariant"], string> = {
    success: "bg-[#DCFCE7] text-[#15803D]",
    warning: "bg-[#FEF3C7] text-[#B45309]",
    indigo: "bg-[#E0E7FF] text-[#3730A3]",
    danger: "bg-[#FEE2E2] text-[#DC2626]",
  };

  const statusMeta: Record<
    QueueItem["status"],
    { labelAr: string; labelEn: string; pillClass: string }
  > = {
    review: {
      labelAr: "للمراجعة",
      labelEn: "For Review",
      pillClass: "bg-[#FEF3C7] text-[#B45309]",
    },
    reupload: {
      labelAr: "إعادة تصوير",
      labelEn: "Needs Re-upload",
      pillClass: "bg-[#E0E7FF] text-[#3730A3]",
    },
    rejected: {
      labelAr: "مرفوض",
      labelEn: "Rejected",
      pillClass: "bg-[#FEE2E2] text-[#DC2626]",
    },
    approved: {
      labelAr: "معتمد",
      labelEn: "Approved",
      pillClass: "bg-[#DCFCE7] text-[#15803D]",
    },
  };

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1736]">
            {isAr ? "طلبات المراجعة" : "Review Queue"}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {isAr
              ? `${fmtNum(counts.pending)} حالة في انتظار قراركم`
              : `${counts.pending} cases awaiting your decision`}
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200/90 text-xs font-bold text-[#0B1736] hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-[#0B1736]" />
          <span>{isAr ? "تصدير" : "Export"}</span>
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Filter Pills + Search & Sort */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleTabChange(tab.key)}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === tab.key
                  ? "bg-[#0B1736] text-white"
                  : "bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-56 sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={isAr ? "ابحث في الطلبات" : "Search requests"}
              className="w-full bg-white border border-slate-200/80 text-xs text-slate-800 placeholder:text-slate-400 rounded-full ps-9 pe-4 py-2 outline-none focus:border-[#0B1736]/30"
            />
          </div>

          <button
            type="button"
            onClick={() =>
              setSortOrder((prev) => (prev === "oldest" ? "newest" : "oldest"))
            }
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-slate-200/80 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <span>
              {sortOrder === "oldest"
                ? isAr
                  ? "الأقدم أولاً"
                  : "Oldest first"
                : isAr
                  ? "الأحدث أولاً"
                  : "Newest first"}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-slate-400 font-medium">
                <th className="py-3.5 px-5 text-start font-medium">
                  {isAr ? "الاسم" : "Name"}
                </th>
                <th className="py-3.5 px-4 text-center font-medium">
                  {isAr ? "النوع" : "Type"}
                </th>
                <th className="py-3.5 px-4 text-center font-medium">
                  {isAr ? "المدينة" : "City"}
                </th>
                <th className="py-3.5 px-4 text-center font-medium">
                  {isAr ? "وصل" : "Arrived"}
                </th>
                <th className="py-3.5 px-4 text-center font-medium">
                  {isAr ? "الفحص الآلي" : "Auto Check"}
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
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    {isAr ? "جاري تحميل الطلبات..." : "Loading requests..."}
                  </td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    {isAr
                      ? "لا توجد طلبات مطابقة"
                      : "No matching requests found"}
                  </td>
                </tr>
              ) : (
                paginatedItems.map((item) => {
                  const st = statusMeta[item.status];
                  const isApproved = item.status === "approved";
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3.5 px-5 text-start font-bold text-[#0B1736] whitespace-nowrap">
                        {item.name}
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-[11px] font-semibold ${
                            item.role === "driver"
                              ? "bg-[#EEF2FF] text-[#3730A3]"
                              : "bg-[#F1F5F9] text-slate-600"
                          }`}
                        >
                          {item.role === "driver"
                            ? isAr
                              ? "سائق"
                              : "Driver"
                            : isAr
                              ? "راكب"
                              : "Passenger"}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center text-slate-600 whitespace-nowrap">
                        {item.district}
                      </td>

                      <td className="py-3.5 px-4 text-center text-slate-500 whitespace-nowrap">
                        {formatRelativeTime(item.submittedAt, isAr)}
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span
                          className={`inline-block px-3.5 py-1 rounded-full text-[11px] font-semibold ${
                            autoCheckStyles[item.autoCheckVariant]
                          }`}
                        >
                          {isAr ? item.autoCheckAr : item.autoCheckEn}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-[11px] font-semibold ${st.pillClass}`}
                        >
                          {isAr ? st.labelAr : st.labelEn}
                        </span>
                      </td>

                      <td className="py-3.5 px-5 text-end whitespace-nowrap">
                        <Link
                          to={`/review/${item.id}`}
                          className="text-xs font-bold text-[#1D4ED8] hover:text-[#1E40AF] hover:underline"
                        >
                          {isApproved
                            ? isAr
                              ? "عرض"
                              : "View"
                            : isAr
                              ? "مراجعة"
                              : "Review"}
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-5 py-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-slate-400">
            {isAr
              ? `عرض ${fmtNum(startIndex)} - ${fmtNum(endIndex)} من ${fmtNum(filteredItems.length)}`
              : `Showing ${startIndex} - ${endIndex} of ${filteredItems.length}`}
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3.5 py-1.5 rounded-full border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
            >
              {isAr ? "السابق" : "Previous"}
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pNum) => (
              <button
                key={pNum}
                type="button"
                onClick={() => setPage(pNum)}
                className={`w-7 h-7 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  currentPage === pNum
                    ? "bg-[#0B1736] text-white"
                    : "border border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                {fmtNum(pNum)}
              </button>
            ))}

            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3.5 py-1.5 rounded-full border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
            >
              {isAr ? "التالي" : "Next"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
