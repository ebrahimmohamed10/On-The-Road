import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Layers,
  Loader2,
  Plus,
  Power,
} from "lucide-react";
import { useLanguage } from "../../i18n/LanguageContext";
import { supabase } from "../../lib/supabase";

interface CityOption {
  id: string;
  name_ar: string;
  name_en: string;
}

interface CenterRow {
  id: string;
  city_id: string;
  code: string;
  name_ar: string;
  name_en: string;
  is_active: boolean;
}

interface VillageRow {
  id: string;
  center_id: string;
  code: string;
  name_ar: string;
  name_en: string;
  is_active: boolean;
}

export function HierarchyPanel({ cities }: { cities: CityOption[] }) {
  const { lang } = useLanguage();
  const isAr = lang === "ar";

  const [selectedCityId, setSelectedCityId] = useState<string>("");
  const [selectedCenterId, setSelectedCenterId] = useState<string>("");

  const [centers, setCenters] = useState<CenterRow[]>([]);
  const [villages, setVillages] = useState<VillageRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [migrationMissing, setMigrationMissing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [newCenterAr, setNewCenterAr] = useState("");
  const [newCenterEn, setNewCenterEn] = useState("");
  const [newVillageAr, setNewVillageAr] = useState("");
  const [newVillageEn, setNewVillageEn] = useState("");
  const [saving, setSaving] = useState(false);

  const activeCityId = selectedCityId || cities[0]?.id || "";

  const loadHierarchy = useCallback(async (cityId: string) => {
    if (!cityId) return;
    setLoading(true);
    setErrorMsg(null);

    const { data: centerData, error: centerErr } = await supabase
      .from("location_centers")
      .select("id, city_id, code, name_ar, name_en, is_active")
      .eq("city_id", cityId)
      .order("name_ar", { ascending: true });

    if (centerErr) {
      if (
        centerErr.message.includes("does not exist") ||
        centerErr.code === "42P01"
      ) {
        setMigrationMissing(true);
      } else {
        setErrorMsg(centerErr.message);
      }
      setCenters([]);
      setVillages([]);
      setLoading(false);
      return;
    }

    setMigrationMissing(false);
    const loadedCenters = (centerData ?? []) as CenterRow[];
    setCenters(loadedCenters);

    if (loadedCenters.length === 0) {
      setSelectedCenterId("");
      setVillages([]);
      setLoading(false);
      return;
    }

    const centerIds = loadedCenters.map((c) => c.id);
    const { data: villageData } = await supabase
      .from("location_villages")
      .select("id, center_id, code, name_ar, name_en, is_active")
      .in("center_id", centerIds)
      .order("name_ar", { ascending: true });

    setVillages((villageData ?? []) as VillageRow[]);
    setSelectedCenterId((prev) =>
      loadedCenters.some((c) => c.id === prev) ? prev : loadedCenters[0].id,
    );
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!activeCityId) return;
    const id = window.setTimeout(() => {
      void loadHierarchy(activeCityId);
    }, 0);
    return () => window.clearTimeout(id);
  }, [activeCityId, loadHierarchy]);

  const activeVillages = useMemo(
    () => villages.filter((v) => v.center_id === selectedCenterId),
    [villages, selectedCenterId],
  );

  const makeCode = (en: string, ar: string) => {
    const clean = en
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");
    if (clean) return clean;
    return `loc_${Math.abs(ar.split("").reduce((a, b) => a + b.charCodeAt(0), 0))}_${Date.now().toString(36)}`;
  };

  const handleAddCenter = async () => {
    if (!activeCityId || !newCenterAr.trim() || !newCenterEn.trim() || saving) {
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    const { error } = await supabase.from("location_centers").insert({
      city_id: activeCityId,
      code: makeCode(newCenterEn, newCenterAr),
      name_ar: newCenterAr.trim(),
      name_en: newCenterEn.trim(),
    });
    setSaving(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setNewCenterAr("");
    setNewCenterEn("");
    void loadHierarchy(activeCityId);
  };

  const handleAddVillage = async () => {
    if (
      !selectedCenterId ||
      !newVillageAr.trim() ||
      !newVillageEn.trim() ||
      saving
    ) {
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    const { error } = await supabase.from("location_villages").insert({
      center_id: selectedCenterId,
      code: makeCode(newVillageEn, newVillageAr),
      name_ar: newVillageAr.trim(),
      name_en: newVillageEn.trim(),
    });
    setSaving(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setNewVillageAr("");
    setNewVillageEn("");
    void loadHierarchy(activeCityId);
  };

  const toggleCenter = async (row: CenterRow) => {
    await supabase
      .from("location_centers")
      .update({ is_active: !row.is_active })
      .eq("id", row.id);
    void loadHierarchy(activeCityId);
  };

  const toggleVillage = async (row: VillageRow) => {
    await supabase
      .from("location_villages")
      .update({ is_active: !row.is_active })
      .eq("id", row.id);
    void loadHierarchy(activeCityId);
  };

  const ArrowIcon = isAr ? ChevronLeft : ChevronRight;

  return (
    <div className="bg-white rounded-2xl border border-slate-100 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[#0B1736]">
              {isAr
                ? "المواقع المترابطة (المحافظة ← المركز ← القرية)"
                : "3-Level Cascading Locations (Governorate → Center → Village)"}
            </h2>
            <p className="text-[11px] text-slate-500">
              {isAr
                ? "إدارة المراكز والقرى التابعة لكل مدينة/محافظة."
                : "Manage districts/centers and villages under each city."}
            </p>
          </div>
        </div>

        {cities.length > 0 && (
          <select
            value={activeCityId}
            onChange={(e) => setSelectedCityId(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[#0B1736] bg-white focus:outline-none focus:border-[#0B1736]"
          >
            {cities.map((c) => (
              <option key={c.id} value={c.id}>
                {isAr ? c.name_ar : c.name_en}
              </option>
            ))}
          </select>
        )}
      </div>

      {migrationMissing ? (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900 leading-relaxed">
          {isAr
            ? "جداول المراكز والقرى (location_centers, location_villages) جاهزة في ملف الـ migration: supabase/migrations/20261207200000_cascading_locations_hierarchy.sql — قم بتطبيقه على قاعدة البيانات لتفعيل هذه اللوحة."
            : "Center & village tables are ready in supabase/migrations/20261207200000_cascading_locations_hierarchy.sql. Apply the migration to enable this panel."}
        </div>
      ) : (
        <>
          {errorMsg && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          {loading ? (
            <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{isAr ? "جاري التحميل..." : "Loading..."}</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Centers Column */}
              <div className="border border-slate-100 rounded-xl p-4 space-y-3">
                <div className="text-xs font-bold text-[#0B1736]">
                  {isAr ? "2. المراكز / المدن التابعة" : "2. Centers / Districts"}
                </div>

                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={newCenterAr}
                    onChange={(e) => setNewCenterAr(e.target.value)}
                    placeholder={isAr ? "الاسم بالعربية" : "Arabic name"}
                    className="flex-1 min-w-[110px] rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={newCenterEn}
                    onChange={(e) => setNewCenterEn(e.target.value)}
                    placeholder={isAr ? "الاسم بالإنجليزية" : "English name"}
                    className="flex-1 min-w-[110px] rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => void handleAddCenter()}
                    disabled={saving || !newCenterAr.trim() || !newCenterEn.trim()}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B1736] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isAr ? "إضافة" : "Add"}</span>
                  </button>
                </div>

                <div className="space-y-1.5 max-h-60 overflow-y-auto">
                  {centers.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4 text-center">
                      {isAr ? "لا توجد مراكز مضافة بعد" : "No centers yet"}
                    </p>
                  ) : (
                    centers.map((c) => (
                      <div
                        key={c.id}
                        onClick={() => setSelectedCenterId(c.id)}
                        className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs cursor-pointer border ${
                          selectedCenterId === c.id
                            ? "border-[#0B1736] bg-[#0B1736]/5 font-semibold"
                            : "border-slate-100 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className={c.is_active ? "" : "line-through text-slate-400"}>
                            {isAr ? c.name_ar : c.name_en}
                          </span>
                          <ArrowIcon className="w-3.5 h-3.5 text-slate-400" />
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void toggleCenter(c);
                          }}
                          className={`p-1 rounded-md cursor-pointer ${
                            c.is_active ? "text-emerald-600" : "text-slate-400"
                          }`}
                          title={isAr ? "تفعيل/تعطيل" : "Toggle active"}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Villages Column */}
              <div className="border border-slate-100 rounded-xl p-4 space-y-3">
                <div className="text-xs font-bold text-[#0B1736]">
                  {isAr ? "3. القرى / المناطق التابعة" : "3. Villages / Areas"}
                </div>

                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={newVillageAr}
                    onChange={(e) => setNewVillageAr(e.target.value)}
                    placeholder={isAr ? "الاسم بالعربية" : "Arabic name"}
                    disabled={!selectedCenterId}
                    className="flex-1 min-w-[110px] rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs disabled:bg-slate-50"
                  />
                  <input
                    type="text"
                    value={newVillageEn}
                    onChange={(e) => setNewVillageEn(e.target.value)}
                    placeholder={isAr ? "الاسم بالإنجليزية" : "English name"}
                    disabled={!selectedCenterId}
                    className="flex-1 min-w-[110px] rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs disabled:bg-slate-50"
                  />
                  <button
                    type="button"
                    onClick={() => void handleAddVillage()}
                    disabled={
                      saving ||
                      !selectedCenterId ||
                      !newVillageAr.trim() ||
                      !newVillageEn.trim()
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B1736] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isAr ? "إضافة" : "Add"}</span>
                  </button>
                </div>

                <div className="space-y-1.5 max-h-60 overflow-y-auto">
                  {activeVillages.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4 text-center">
                      {isAr
                        ? "لا توجد قرى لهذا المركز"
                        : "No villages for this center"}
                    </p>
                  ) : (
                    activeVillages.map((v) => (
                      <div
                        key={v.id}
                        className="flex items-center justify-between px-3 py-2 rounded-lg text-xs border border-slate-100"
                      >
                        <span className={v.is_active ? "" : "line-through text-slate-400"}>
                          {isAr ? v.name_ar : v.name_en}
                        </span>
                        <button
                          type="button"
                          onClick={() => void toggleVillage(v)}
                          className={`p-1 rounded-md cursor-pointer ${
                            v.is_active ? "text-emerald-600" : "text-slate-400"
                          }`}
                          title={isAr ? "تفعيل/تعطيل" : "Toggle active"}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
