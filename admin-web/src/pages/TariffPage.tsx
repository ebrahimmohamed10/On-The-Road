import { useCallback, useEffect, useState } from "react";
import { Lock, Plus, Trash2, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../i18n/LanguageContext";
import { supabase } from "../lib/supabase";

interface TierItem {
  range: string;
  base: number;
  perKm: number;
  pax2: number;
  pax3: number;
  price?: number;
}

interface TariffRow {
  id: string;
  governorate: string;
  effective_from: string;
  effective_to: string | null;
  is_current: boolean;
  tiers: unknown;
  model_factor_new: number;
  model_factor_old: number;
  service_fee_pct: number;
  traffic_share_pct: number;
  created_at: string;
}

function toArabicDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
}

function normalizeTiers(raw: unknown): TierItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item: Record<string, unknown>) => ({
    range: String(item.range ?? (item.max_km ? `0-${item.max_km}` : "0-5")),
    base: Number(item.base ?? 0),
    perKm: Number(item.perKm ?? item.per_km_egp ?? 0),
    pax2: Number(item.pax2 ?? 0.85),
    pax3: Number(item.pax3 ?? 0.9),
    ...(item.price !== undefined ? { price: Number(item.price) } : {}),
  }));
}

export default function TariffPage() {
  const { lang } = useLanguage();
  const { role } = useAuth();
  const isAr = lang === "ar";
  const isAdmin = role === "admin";

  const [tariffs, setTariffs] = useState<TariffRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [governorate, setGovernorate] = useState("الدقهلية");
  const [effectiveFrom, setEffectiveFrom] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [serviceFeePct, setServiceFeePct] = useState("10");
  const [trafficSharePct, setTrafficSharePct] = useState("3");
  const [modelFactorNew, setModelFactorNew] = useState("1");
  const [modelFactorOld, setModelFactorOld] = useState("0.9");
  const [tiersList, setTiersList] = useState<TierItem[]>([
    { range: "0-5", base: 6, perKm: 0, pax2: 0.85, pax3: 0.9 },
    { range: "5-15", base: 6, perKm: 1.2, pax2: 0.85, pax3: 0.9 },
    { range: "15-100", base: 8, perKm: 1.0, pax2: 0.85, pax3: 0.9 },
  ]);
  const [saving, setSaving] = useState(false);

  const loadTariffs = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);

    const { data, error } = await supabase
      .from("tariff_versions")
      .select(
        "id, governorate, effective_from, effective_to, is_current, tiers, model_factor_new, model_factor_old, service_fee_pct, traffic_share_pct, created_at",
      )
      .order("is_current", { ascending: false })
      .order("effective_from", { ascending: false });

    if (error) {
      setErrorMsg(error.message);
      setLoading(false);
      return;
    }

    setTariffs((data ?? []) as TariffRow[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadTariffs();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadTariffs]);

  const fmtNum = (n: number | string) => (isAr ? toArabicDigits(n) : String(n));

  const openCreateModal = () => {
    if (!isAdmin) return;
    const current = tariffs.find((t) => t.is_current) ?? tariffs[0];
    if (current) {
      setGovernorate(current.governorate);
      setServiceFeePct(String(current.service_fee_pct));
      setTrafficSharePct(String(current.traffic_share_pct));
      setModelFactorNew(String(current.model_factor_new));
      setModelFactorOld(String(current.model_factor_old));
      const parsed = normalizeTiers(current.tiers);
      if (parsed.length > 0) setTiersList(parsed);
    }
    setEffectiveFrom(new Date().toISOString().slice(0, 10));
    setShowCreate(true);
  };

  const updateTier = (index: number, field: keyof TierItem, value: string) => {
    setTiersList((prev) =>
      prev.map((row, i) => {
        if (i !== index) return row;
        if (field === "range") return { ...row, range: value };
        return { ...row, [field]: Number(value) || 0 };
      }),
    );
  };

  const addTierRow = () => {
    setTiersList((prev) => [
      ...prev,
      { range: "15-50", base: 8, perKm: 1, pax2: 0.85, pax3: 0.9 },
    ]);
  };

  const removeTierRow = (index: number) => {
    if (tiersList.length <= 1) return;
    setTiersList((prev) => prev.filter((_, i) => i !== index));
  };

  const handleCreateTariff = async () => {
    if (!governorate.trim() || saving || !isAdmin) return;

    setSaving(true);
    setErrorMsg(null);

    const { data: userData } = await supabase.auth.getUser();
    const actorId = userData.user?.id ?? null;

    await supabase
      .from("tariff_versions")
      .update({
        is_current: false,
        effective_to: effectiveFrom,
      })
      .eq("governorate", governorate.trim())
      .eq("is_current", true);

    const { data: inserted, error } = await supabase
      .from("tariff_versions")
      .insert({
        governorate: governorate.trim(),
        effective_from: effectiveFrom,
        is_current: true,
        tiers: tiersList,
        model_factor_new: Number(modelFactorNew),
        model_factor_old: Number(modelFactorOld),
        service_fee_pct: Number(serviceFeePct),
        traffic_share_pct: Number(trafficSharePct),
        created_by: actorId,
      })
      .select("id")
      .single();

    if (error) {
      setErrorMsg(error.message);
      setSaving(false);
      return;
    }

    if (actorId && inserted?.id) {
      await supabase.from("admin_actions").insert({
        actor_id: actorId,
        action: "tariff_version_created",
        target_type: "tariff_version",
        target_id: inserted.id,
        details: {
          governorate: governorate.trim(),
          service_fee_pct: Number(serviceFeePct),
          traffic_share_pct: Number(trafficSharePct),
        },
      });
    }

    setSaving(false);
    setShowCreate(false);
    await loadTariffs();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1736]">
            {isAr ? "التسعيرة" : "Tariff & Pricing"}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {isAr
              ? "إصدارات التعريفة المعتمدة حسب المحافظة ومعاملات الموديل ونسبة الخدمة"
              : "Governorate tariff versions, vehicle age factors, and service fees"}
          </p>
        </div>

        {isAdmin ? (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B1736] hover:bg-[#142759] text-xs font-bold text-white cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isAr ? "إصدار تسعيرة جديدة" : "New Tariff Version"}</span>
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 text-xs font-semibold text-slate-500">
            <Lock className="w-3.5 h-3.5" />
            <span>
              {isAr
                ? "للاطلاع فقط — التعديل لمدير النظام"
                : "View Only — Admin required"}
            </span>
          </span>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700">
          {errorMsg}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-slate-400 font-medium">
                <th className="py-3.5 px-5 text-start font-medium">
                  {isAr ? "المحافظة" : "Governorate"}
                </th>
                <th className="py-3.5 px-4 text-center font-medium">
                  {isAr ? "تاريخ السريان" : "Effective From"}
                </th>
                <th className="py-3.5 px-4 text-start font-medium">
                  {isAr ? "شرائح الكيلومتر" : "Distance Tiers"}
                </th>
                <th className="py-3.5 px-4 text-center font-medium">
                  {isAr ? "رسوم الخدمة" : "Service Fee"}
                </th>
                <th className="py-3.5 px-4 text-center font-medium">
                  {isAr ? "حصة المرور" : "Traffic Share"}
                </th>
                <th className="py-3.5 px-4 text-center font-medium">
                  {isAr ? "معامل الحديث / القديم" : "New / Old Factor"}
                </th>
                <th className="py-3.5 px-4 text-center font-medium">
                  {isAr ? "الحالة" : "Status"}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    {isAr ? "جاري تحميل التسعيرة..." : "Loading tariffs..."}
                  </td>
                </tr>
              ) : tariffs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    {isAr
                      ? "لا توجد إصدارات تسعيرة مسجلة"
                      : "No tariff versions found"}
                  </td>
                </tr>
              ) : (
                tariffs.map((t) => {
                  const tiers = normalizeTiers(t.tiers);
                  return (
                    <tr
                      key={t.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3.5 px-5 text-start font-bold text-[#0B1736] whitespace-nowrap">
                        {t.governorate}
                      </td>
                      <td className="py-3.5 px-4 text-center text-slate-600 whitespace-nowrap">
                        {fmtNum(t.effective_from)}
                        {t.effective_to ? ` → ${fmtNum(t.effective_to)}` : ""}
                      </td>
                      <td className="py-3.5 px-4 text-start">
                        {tiers.length === 0 ? (
                          <span className="text-slate-400">—</span>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {tiers.map((tier, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/70 text-[11px] text-slate-700"
                              >
                                <strong className="text-[#0B1736]">
                                  {fmtNum(tier.range)} {isAr ? "كم" : "km"}:
                                </strong>
                                <span>
                                  {isAr
                                    ? `أساسي ${fmtNum(tier.base)} ج.م`
                                    : `Base ${tier.base} EGP`}
                                </span>
                                {tier.perKm > 0 && (
                                  <span className="text-slate-500">
                                    {isAr
                                      ? `+ ${fmtNum(tier.perKm)}/كم`
                                      : `+ ${tier.perKm}/km`}
                                  </span>
                                )}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-center font-bold text-[#0B1736]">
                        {fmtNum(t.service_fee_pct)}٪
                      </td>
                      <td className="py-3.5 px-4 text-center text-slate-600">
                        {fmtNum(t.traffic_share_pct)}٪
                      </td>
                      <td className="py-3.5 px-4 text-center text-slate-600 whitespace-nowrap">
                        {fmtNum(t.model_factor_new)}x /{" "}
                        {fmtNum(t.model_factor_old)}x
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-[11px] font-semibold ${
                            t.is_current
                              ? "bg-[#DCFCE7] text-[#15803D]"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {t.is_current
                            ? isAr
                              ? "سارية حالياً"
                              : "Active"
                            : isAr
                              ? "مؤرشفة"
                              : "Archived"}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isAdmin && showCreate && (
        <div
          onClick={() => setShowCreate(false)}
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl w-full max-w-2xl p-5 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0B1736]">
                {isAr ? "إصدار تسعيرة جديدة" : "Create Tariff Version"}
              </h3>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-[#0B1736] mb-1">
                  {isAr ? "المحافظة" : "Governorate"}
                </label>
                <input
                  type="text"
                  value={governorate}
                  onChange={(e) => setGovernorate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-[#0B1736] mb-1">
                  {isAr ? "تاريخ السريان" : "Effective From"}
                </label>
                <input
                  type="date"
                  value={effectiveFrom}
                  onChange={(e) => setEffectiveFrom(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-[#0B1736] mb-1">
                  {isAr ? "نسبة رسوم الخدمة (%)" : "Service Fee (%)"}
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={serviceFeePct}
                  onChange={(e) => setServiceFeePct(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-[#0B1736] mb-1">
                  {isAr ? "حصة المرور (%)" : "Traffic Share (%)"}
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={trafficSharePct}
                  onChange={(e) => setTrafficSharePct(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-[#0B1736] mb-1">
                  {isAr ? "معامل السيارات الحديثة" : "New Vehicle Factor"}
                </label>
                <input
                  type="number"
                  step="0.05"
                  value={modelFactorNew}
                  onChange={(e) => setModelFactorNew(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-[#0B1736] mb-1">
                  {isAr ? "معامل السيارات القديمة" : "Old Vehicle Factor"}
                </label>
                <input
                  type="number"
                  step="0.05"
                  value={modelFactorOld}
                  onChange={(e) => setModelFactorOld(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none"
                />
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <label className="font-bold text-[#0B1736]">
                  {isAr ? "شرائح المسافة والتسعير" : "Distance & Pricing Tiers"}
                </label>
                <button
                  type="button"
                  onClick={addTierRow}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isAr ? "إضافة شريحة" : "Add Tier"}</span>
                </button>
              </div>

              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500 border-b border-slate-200">
                      <th className="py-2 px-2.5 text-start font-medium">
                        {isAr ? "المدى (كم)" : "Range (km)"}
                      </th>
                      <th className="py-2 px-2.5 text-center font-medium">
                        {isAr ? "الأساسي (ج.م)" : "Base (EGP)"}
                      </th>
                      <th className="py-2 px-2.5 text-center font-medium">
                        {isAr ? "سعر الكم" : "Per Km"}
                      </th>
                      <th className="py-2 px-2.5 text-center font-medium">
                        {isAr ? "معامل ٢ ركاب" : "2 Pax"}
                      </th>
                      <th className="py-2 px-2.5 text-center font-medium">
                        {isAr ? "معامل ٣ ركاب" : "3 Pax"}
                      </th>
                      <th className="py-2 px-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {tiersList.map((row, idx) => (
                      <tr key={idx}>
                        <td className="p-2">
                          <input
                            type="text"
                            value={row.range}
                            onChange={(e) =>
                              updateTier(idx, "range", e.target.value)
                            }
                            placeholder="0-5"
                            className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-center outline-none"
                          />
                        </td>
                        <td className="p-2 text-center">
                          <input
                            type="number"
                            step="0.5"
                            value={row.base}
                            onChange={(e) =>
                              updateTier(idx, "base", e.target.value)
                            }
                            className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-center outline-none"
                          />
                        </td>
                        <td className="p-2 text-center">
                          <input
                            type="number"
                            step="0.1"
                            value={row.perKm}
                            onChange={(e) =>
                              updateTier(idx, "perKm", e.target.value)
                            }
                            className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-center outline-none"
                          />
                        </td>
                        <td className="p-2 text-center">
                          <input
                            type="number"
                            step="0.05"
                            value={row.pax2}
                            onChange={(e) =>
                              updateTier(idx, "pax2", e.target.value)
                            }
                            className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-center outline-none"
                          />
                        </td>
                        <td className="p-2 text-center">
                          <input
                            type="number"
                            step="0.05"
                            value={row.pax3}
                            onChange={(e) =>
                              updateTier(idx, "pax3", e.target.value)
                            }
                            className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-center outline-none"
                          />
                        </td>
                        <td className="p-2 text-center">
                          <button
                            type="button"
                            disabled={tiersList.length <= 1}
                            onClick={() => removeTierRow(idx)}
                            className="p-1 text-slate-400 hover:text-[#DC2626] disabled:opacity-30 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleCreateTariff}
                className="px-5 py-2 rounded-xl bg-[#0B1736] hover:bg-[#142759] text-xs font-bold text-white disabled:opacity-40 cursor-pointer"
              >
                {saving
                  ? isAr
                    ? "جاري الحفظ..."
                    : "Saving..."
                  : isAr
                    ? "اعتماد الإصدار"
                    : "Publish Version"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
