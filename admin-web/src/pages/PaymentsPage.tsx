import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Banknote,
  CheckCircle2,
  Clock,
  Download,
  RotateCcw,
  X,
} from "lucide-react";
import { useLanguage } from "../i18n/LanguageContext";
import { downloadCsv } from "../lib/exportCsv";
import { supabase } from "../lib/supabase";

interface PaymentRow {
  id: string;
  bookingId: string;
  payerName: string;
  payeeName: string;
  amountEgp: number;
  currency: string;
  status: string;
  createdAt: string;
}

interface RefundRow {
  id: string;
  paymentId: string;
  requesterName: string;
  amountEgp: number;
  reason: string;
  status: string;
  decisionNote: string | null;
  createdAt: string;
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

export default function PaymentsPage() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";

  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [refunds, setRefunds] = useState<RefundRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [tab, setTab] = useState<"payments" | "refunds">("payments");
  const [selectedRefund, setSelectedRefund] = useState<RefundRow | null>(null);
  const [decisionNote, setDecisionNote] = useState("");
  const [processing, setProcessing] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);

    const [payRes, refRes] = await Promise.all([
      supabase
        .from("simulated_payments")
        .select(
          "id, booking_id, payer_id, payee_id, amount_minor, currency, status, created_at",
        )
        .order("created_at", { ascending: false })
        .limit(150),
      supabase
        .from("refund_requests")
        .select(
          "id, simulated_payment_id, requester_id, amount_minor, reason, status, decision_note, created_at",
        )
        .order("created_at", { ascending: false }),
    ]);

    const firstErr = payRes.error || refRes.error;
    if (firstErr) {
      setErrorMsg(firstErr.message);
      setLoading(false);
      return;
    }

    const userIds = Array.from(
      new Set([
        ...(payRes.data ?? []).flatMap((p) => [p.payer_id, p.payee_id]),
        ...(refRes.data ?? []).map((r) => r.requester_id),
      ]),
    );

    const { data: profiles } =
      userIds.length > 0
        ? await supabase.from("profiles").select("id, name").in("id", userIds)
        : { data: [] };

    const nameMap = new Map((profiles ?? []).map((p) => [p.id, p.name]));

    setPayments(
      (payRes.data ?? []).map((p) => ({
        id: p.id,
        bookingId: p.booking_id,
        payerName: nameMap.get(p.payer_id) || (isAr ? "راكب" : "Rider"),
        payeeName: nameMap.get(p.payee_id) || (isAr ? "سائق" : "Driver"),
        amountEgp: Number(p.amount_minor ?? 0) / 100,
        currency: p.currency || "EGP",
        status: p.status,
        createdAt: p.created_at,
      })),
    );

    setRefunds(
      (refRes.data ?? []).map((r) => ({
        id: r.id,
        paymentId: r.simulated_payment_id,
        requesterName:
          nameMap.get(r.requester_id) || (isAr ? "مستخدم" : "User"),
        amountEgp: Number(r.amount_minor ?? 0) / 100,
        reason: r.reason,
        status: r.status,
        decisionNote: r.decision_note,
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
    const received = payments
      .filter((p) => p.status === "cash_received")
      .reduce((acc, p) => acc + p.amountEgp, 0);
    const due = payments
      .filter((p) => p.status === "cash_due")
      .reduce((acc, p) => acc + p.amountEgp, 0);
    const openRefunds = refunds.filter((r) => r.status === "open").length;
    return { received, due, openRefunds };
  }, [payments, refunds]);

  const fmtNum = (n: number | string) => (isAr ? toArabicDigits(n) : String(n));

  const paymentStatusMeta: Record<
    string,
    { ar: string; en: string; cls: string }
  > = {
    cash_due: {
      ar: "نقدية مستحقة",
      en: "Cash Due",
      cls: "bg-[#FEF3C7] text-[#B45309]",
    },
    cash_received: {
      ar: "تم التحصيل",
      en: "Cash Received",
      cls: "bg-[#DCFCE7] text-[#15803D]",
    },
    refund_requested: {
      ar: "مطلوب استرداد",
      en: "Refund Requested",
      cls: "bg-[#EEF2FF] text-[#3730A3]",
    },
    refund_simulated: {
      ar: "تم الاسترداد",
      en: "Refunded",
      cls: "bg-slate-100 text-slate-600",
    },
    voided: { ar: "ملغاة", en: "Voided", cls: "bg-[#FEE2E2] text-[#DC2626]" },
  };

  const handleExportCsv = () => {
    const dateTag = new Date().toISOString().slice(0, 10);

    if (tab === "payments") {
      downloadCsv(
        `payments_${dateTag}.csv`,
        [
          {
            header: isAr ? "معرف المعاملة" : "Payment ID",
            accessor: (r) => r.id,
          },
          {
            header: isAr ? "معرف الحجز" : "Booking ID",
            accessor: (r) => r.bookingId,
          },
          {
            header: isAr ? "الراكب (الدافع)" : "Payer",
            accessor: (r) => r.payerName,
          },
          {
            header: isAr ? "السائق (المستلم)" : "Payee",
            accessor: (r) => r.payeeName,
          },
          {
            header: isAr ? "المبلغ" : "Amount",
            accessor: (r) => r.amountEgp.toFixed(2),
          },
          {
            header: isAr ? "العملة" : "Currency",
            accessor: (r) => r.currency,
          },
          {
            header: isAr ? "الحالة" : "Status",
            accessor: (r) => {
              const st = paymentStatusMeta[r.status];
              return st ? (isAr ? st.ar : st.en) : r.status;
            },
          },
          {
            header: isAr ? "التاريخ" : "Created At",
            accessor: (r) => new Date(r.createdAt).toLocaleString("en-GB"),
          },
        ],
        payments,
      );
      return;
    }

    downloadCsv(
      `refund_requests_${dateTag}.csv`,
      [
        {
          header: isAr ? "معرف الطلب" : "Refund ID",
          accessor: (r) => r.id,
        },
        {
          header: isAr ? "معرف المعاملة" : "Payment ID",
          accessor: (r) => r.paymentId,
        },
        {
          header: isAr ? "مقدم الطلب" : "Requester",
          accessor: (r) => r.requesterName,
        },
        {
          header: isAr ? "المبلغ" : "Amount",
          accessor: (r) => r.amountEgp.toFixed(2),
        },
        {
          header: isAr ? "السبب" : "Reason",
          accessor: (r) => r.reason,
        },
        {
          header: isAr ? "الحالة" : "Status",
          accessor: (r) => r.status,
        },
        {
          header: isAr ? "ملاحظة القرار" : "Decision Note",
          accessor: (r) => r.decisionNote ?? "",
        },
        {
          header: isAr ? "التاريخ" : "Created At",
          accessor: (r) => new Date(r.createdAt).toLocaleString("en-GB"),
        },
      ],
      refunds,
    );
  };

  const handleRefundDecision = async (decision: "approved" | "rejected") => {
    if (!selectedRefund || processing) return;
    setProcessing(true);
    setErrorMsg(null);

    const { data: userData } = await supabase.auth.getUser();
    const actorId = userData.user?.id ?? null;

    const { error } = await supabase
      .from("refund_requests")
      .update({
        status: decision === "approved" ? "simulated" : "rejected",
        decision_note: decisionNote.trim() || null,
        decided_by: actorId,
        decided_at: new Date().toISOString(),
      })
      .eq("id", selectedRefund.id);

    if (error) {
      setErrorMsg(error.message);
      setProcessing(false);
      return;
    }

    if (decision === "approved") {
      await supabase
        .from("simulated_payments")
        .update({ status: "refund_simulated" })
        .eq("id", selectedRefund.paymentId);
    }

    if (actorId) {
      await supabase.from("admin_actions").insert({
        actor_id: actorId,
        action: `refund_request_${decision}`,
        target_type: "refund_request",
        target_id: selectedRefund.id,
        details: {
          amount_egp: selectedRefund.amountEgp,
          note: decisionNote.trim() || null,
        },
      });
    }

    setProcessing(false);
    setSelectedRefund(null);
    setDecisionNote("");
    await loadData();
  };

  const canExport =
    tab === "payments" ? payments.length > 0 : refunds.length > 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1736]">
            {isAr ? "المدفوعات" : "Payments & Refunds"}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {isAr
              ? "سجل تحصيلات الرحلات النقدية وطلبات الاسترداد"
              : "Cash trip settlements and passenger refund requests"}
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
          <div className="w-10 h-10 rounded-xl bg-[#DCFCE7] text-[#15803D] flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] text-slate-400">
              {isAr ? "إجمالي المحصّل" : "Total Received"}
            </div>
            <div className="text-lg font-bold text-[#0B1736]">
              {fmtNum(stats.received.toFixed(0))} {isAr ? "ج.م" : "EGP"}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#B45309] flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] text-slate-400">
              {isAr ? "مستحق التحصيل" : "Cash Due"}
            </div>
            <div className="text-lg font-bold text-[#0B1736]">
              {fmtNum(stats.due.toFixed(0))} {isAr ? "ج.م" : "EGP"}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] text-[#3730A3] flex items-center justify-center">
            <RotateCcw className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] text-slate-400">
              {isAr ? "طلبات استرداد مفتوحة" : "Open Refund Requests"}
            </div>
            <div className="text-lg font-bold text-[#0B1736]">
              {fmtNum(stats.openRefunds)}
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setTab("payments")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
            tab === "payments"
              ? "bg-[#0B1736] text-white"
              : "bg-white text-slate-600 border border-slate-200/80"
          }`}
        >
          <Banknote className="w-3.5 h-3.5" />
          <span>
            {isAr
              ? `المعاملات ${fmtNum(payments.length)}`
              : `Payments ${payments.length}`}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTab("refunds")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
            tab === "refunds"
              ? "bg-[#0B1736] text-white"
              : "bg-white text-slate-600 border border-slate-200/80"
          }`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>
            {isAr
              ? `طلبات الاسترداد ${fmtNum(refunds.length)}`
              : `Refund Requests ${refunds.length}`}
          </span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="overflow-x-auto">
          {tab === "payments" ? (
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-medium">
                  <th className="py-3.5 px-5 text-start font-medium">
                    {isAr ? "الراكب (الدافع)" : "Payer"}
                  </th>
                  <th className="py-3.5 px-4 text-center font-medium">
                    {isAr ? "السائق (المستلم)" : "Payee"}
                  </th>
                  <th className="py-3.5 px-4 text-center font-medium">
                    {isAr ? "المبلغ" : "Amount"}
                  </th>
                  <th className="py-3.5 px-4 text-center font-medium">
                    {isAr ? "التاريخ" : "Date"}
                  </th>
                  <th className="py-3.5 px-4 text-center font-medium">
                    {isAr ? "الحالة" : "Status"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-12 text-center text-slate-400"
                    >
                      {isAr ? "جاري التحميل..." : "Loading..."}
                    </td>
                  </tr>
                ) : payments.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-12 text-center text-slate-400"
                    >
                      {isAr
                        ? "لا توجد معاملات مالية مسجلة"
                        : "No payments recorded"}
                    </td>
                  </tr>
                ) : (
                  payments.map((p) => {
                    const st = paymentStatusMeta[p.status] ?? {
                      ar: p.status,
                      en: p.status,
                      cls: "bg-slate-100 text-slate-600",
                    };
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-5 font-bold text-[#0B1736]">
                          {p.payerName}
                        </td>
                        <td className="py-3.5 px-4 text-center text-slate-600">
                          {p.payeeName}
                        </td>
                        <td className="py-3.5 px-4 text-center font-bold text-[#0B1736]">
                          {fmtNum(p.amountEgp.toFixed(0))}{" "}
                          {isAr ? "ج.م" : p.currency}
                        </td>
                        <td className="py-3.5 px-4 text-center text-slate-500">
                          {formatDateTime(p.createdAt, isAr)}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span
                            className={`inline-block px-3 py-1 rounded-full text-[11px] font-semibold ${st.cls}`}
                          >
                            {isAr ? st.ar : st.en}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-medium">
                  <th className="py-3.5 px-5 text-start font-medium">
                    {isAr ? "مقدم الطلب" : "Requester"}
                  </th>
                  <th className="py-3.5 px-4 text-center font-medium">
                    {isAr ? "المبلغ" : "Amount"}
                  </th>
                  <th className="py-3.5 px-4 text-center font-medium">
                    {isAr ? "السبب" : "Reason"}
                  </th>
                  <th className="py-3.5 px-4 text-center font-medium">
                    {isAr ? "الحالة" : "Status"}
                  </th>
                  <th className="py-3.5 px-5 text-end font-medium" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {refunds.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-12 text-center text-slate-400"
                    >
                      {isAr ? "لا توجد طلبات استرداد" : "No refund requests"}
                    </td>
                  </tr>
                ) : (
                  refunds.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5 font-bold text-[#0B1736]">
                        {r.requesterName}
                      </td>
                      <td className="py-3.5 px-4 text-center font-bold text-[#0B1736]">
                        {fmtNum(r.amountEgp.toFixed(0))} {isAr ? "ج.م" : "EGP"}
                      </td>
                      <td className="py-3.5 px-4 text-center text-slate-600 max-w-xs truncate">
                        {r.reason}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-[11px] font-semibold ${
                            r.status === "open"
                              ? "bg-[#FEF3C7] text-[#B45309]"
                              : r.status === "rejected"
                                ? "bg-[#FEE2E2] text-[#DC2626]"
                                : "bg-[#DCFCE7] text-[#15803D]"
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-end">
                        {r.status === "open" && (
                          <button
                            type="button"
                            onClick={() => {
                              setDecisionNote("");
                              setSelectedRefund(r);
                            }}
                            className="text-xs font-bold text-[#1D4ED8] hover:underline cursor-pointer"
                          >
                            {isAr ? "مراجعة" : "Review"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {selectedRefund && (
        <div
          onClick={() => setSelectedRefund(null)}
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl w-full max-w-md p-5 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0B1736]">
                {isAr ? "قرار طلب الاسترداد" : "Refund Request Decision"}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedRefund(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600">
              {selectedRefund.requesterName} —{" "}
              <strong>
                {fmtNum(selectedRefund.amountEgp.toFixed(0))}{" "}
                {isAr ? "ج.م" : "EGP"}
              </strong>
              <br />
              <span className="text-slate-400">{selectedRefund.reason}</span>
            </p>

            <input
              type="text"
              value={decisionNote}
              onChange={(e) => setDecisionNote(e.target.value)}
              placeholder={
                isAr ? "ملاحظة القرار (اختياري)" : "Decision note (optional)"
              }
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs outline-none"
            />

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={processing}
                onClick={() => handleRefundDecision("rejected")}
                className="px-4 py-2 rounded-xl border border-[#FCA5A5] text-xs font-bold text-[#DC2626] hover:bg-red-50 cursor-pointer"
              >
                {isAr ? "رفض" : "Reject"}
              </button>
              <button
                type="button"
                disabled={processing}
                onClick={() => handleRefundDecision("approved")}
                className="px-5 py-2 rounded-xl bg-[#0B1736] hover:bg-[#142759] text-xs font-bold text-white cursor-pointer"
              >
                {isAr ? "اعتماد الاسترداد" : "Approve Refund"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
