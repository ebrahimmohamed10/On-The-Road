import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type SyntheticEvent,
} from "react";
import {
  Building2,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  X,
  XCircle,
} from "lucide-react";
import { useLanguage } from "../i18n/LanguageContext";
import { supabase } from "../lib/supabase";
import { HierarchyPanel } from "../components/locations/HierarchyPanel";

interface CityRow {
  id: string;
  code: string;
  name_ar: string;
  name_en: string;
  is_active: boolean;
  created_at: string;
}

interface ApprovedStopRow {
  id: string;
  city_id: string;
  code: string;
  name_ar: string;
  name_en: string;
  stop_kind: string;
  location: unknown;
  is_active: boolean;
  created_at: string;
}

interface LatLng {
  lat: number;
  lng: number;
}

function parsePointLocation(raw: unknown): LatLng | null {
  if (!raw) return null;

  if (typeof raw === "object" && raw !== null) {
    const obj = raw as { coordinates?: unknown };
    if (Array.isArray(obj.coordinates) && obj.coordinates.length >= 2) {
      const lng = Number(obj.coordinates[0]);
      const lat = Number(obj.coordinates[1]);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        return { lat, lng };
      }
    }
    return null;
  }

  if (typeof raw === "string") {
    const trimmed = raw.trim();
    const wktMatch = trimmed.match(
      /POINT\s*\(\s*([+-]?\d+(?:\.\d+)?)\s+([+-]?\d+(?:\.\d+)?)\s*\)/i,
    );
    if (wktMatch) {
      const lng = Number(wktMatch[1]);
      const lat = Number(wktMatch[2]);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        return { lat, lng };
      }
    }

    if (/^[0-9a-fA-F]{42,50}$/.test(trimmed)) {
      const byteLen = trimmed.length / 2;
      const bytes = new Uint8Array(byteLen);
      for (let i = 0; i < byteLen; i += 1) {
        bytes[i] = parseInt(trimmed.slice(i * 2, i * 2 + 2), 16);
      }
      const view = new DataView(bytes.buffer);
      const littleEndian = bytes[0] === 1;
      const offset = byteLen === 25 ? 9 : 5;
      if (offset + 16 <= byteLen) {
        const lng = view.getFloat64(offset, littleEndian);
        const lat = view.getFloat64(offset + 8, littleEndian);
        if (
          Number.isFinite(lat) &&
          Number.isFinite(lng) &&
          Math.abs(lat) <= 90 &&
          Math.abs(lng) <= 180
        ) {
          return { lat, lng };
        }
      }
    }
  }

  return null;
}

function toArabicDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
}

export default function LocationsPage() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";

  const [cities, setCities] = useState<CityRow[]>([]);
  const [stops, setStops] = useState<ApprovedStopRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedCityId, setSelectedCityId] = useState<string>("all");
  const [kindFilter, setKindFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [cityModalOpen, setCityModalOpen] = useState(false);
  const [editingCity, setEditingCity] = useState<CityRow | null>(null);
  const [cityCode, setCityCode] = useState("");
  const [cityNameAr, setCityNameAr] = useState("");
  const [cityNameEn, setCityNameEn] = useState("");
  const [cityActive, setCityActive] = useState(true);

  const [stopModalOpen, setStopModalOpen] = useState(false);
  const [editingStop, setEditingStop] = useState<ApprovedStopRow | null>(null);
  const [stopCityId, setStopCityId] = useState("");
  const [stopCode, setStopCode] = useState("");
  const [stopNameAr, setStopNameAr] = useState("");
  const [stopNameEn, setStopNameEn] = useState("");
  const [stopKind, setStopKind] = useState("both");
  const [stopLat, setStopLat] = useState("");
  const [stopLng, setStopLng] = useState("");
  const [stopActive, setStopActive] = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);

    const [citiesRes, stopsRes] = await Promise.all([
      supabase
        .from("cities")
        .select("id, code, name_ar, name_en, is_active, created_at")
        .order("name_ar", { ascending: true }),
      supabase
        .from("approved_stops")
        .select(
          "id, city_id, code, name_ar, name_en, stop_kind, location, is_active, created_at",
        )
        .order("created_at", { ascending: false }),
    ]);

    if (citiesRes.error) {
      setErrorMsg(citiesRes.error.message);
    } else {
      setCities(citiesRes.data ?? []);
    }

    if (stopsRes.error) {
      setErrorMsg(stopsRes.error.message);
    } else {
      setStops(stopsRes.data ?? []);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void fetchData();
    }, 0);
    return () => window.clearTimeout(id);
  }, [fetchData]);

  const cityMap = useMemo(() => {
    return new Map(cities.map((c) => [c.id, c]));
  }, [cities]);

  const stopCountByCity = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of stops) {
      counts.set(s.city_id, (counts.get(s.city_id) ?? 0) + 1);
    }
    return counts;
  }, [stops]);

  const filteredStops = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return stops.filter((s) => {
      if (selectedCityId !== "all" && s.city_id !== selectedCityId) {
        return false;
      }
      if (kindFilter !== "all" && s.stop_kind !== kindFilter) {
        return false;
      }
      if (!q) return true;
      const city = cityMap.get(s.city_id);
      return (
        s.name_ar.toLowerCase().includes(q) ||
        s.name_en.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        (city?.name_ar.toLowerCase().includes(q) ?? false) ||
        (city?.name_en.toLowerCase().includes(q) ?? false)
      );
    });
  }, [stops, selectedCityId, kindFilter, searchQuery, cityMap]);

  const openAddCity = () => {
    setEditingCity(null);
    setCityCode("");
    setCityNameAr("");
    setCityNameEn("");
    setCityActive(true);
    setCityModalOpen(true);
  };

  const openEditCity = (city: CityRow) => {
    setEditingCity(city);
    setCityCode(city.code);
    setCityNameAr(city.name_ar);
    setCityNameEn(city.name_en);
    setCityActive(city.is_active);
    setCityModalOpen(true);
  };

  const handleSaveCity = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!cityCode.trim() || !cityNameAr.trim() || !cityNameEn.trim()) return;

    setSaving(true);
    setErrorMsg(null);

    const payload = {
      code: cityCode.trim().toUpperCase(),
      name_ar: cityNameAr.trim(),
      name_en: cityNameEn.trim(),
      is_active: cityActive,
      updated_at: new Date().toISOString(),
    };

    const { error } = editingCity
      ? await supabase.from("cities").update(payload).eq("id", editingCity.id)
      : await supabase.from("cities").insert(payload);

    setSaving(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setCityModalOpen(false);
    fetchData();
  };

  const handleToggleCityActive = async (city: CityRow) => {
    const { error } = await supabase
      .from("cities")
      .update({
        is_active: !city.is_active,
        updated_at: new Date().toISOString(),
      })
      .eq("id", city.id);

    if (error) {
      setErrorMsg(error.message);
      return;
    }
    fetchData();
  };

  const openAddStop = () => {
    setEditingStop(null);
    setStopCityId(
      selectedCityId !== "all" ? selectedCityId : (cities[0]?.id ?? ""),
    );
    setStopCode("");
    setStopNameAr("");
    setStopNameEn("");
    setStopKind("both");
    setStopLat("");
    setStopLng("");
    setStopActive(true);
    setStopModalOpen(true);
  };

  const openEditStop = (stop: ApprovedStopRow) => {
    const coords = parsePointLocation(stop.location);
    setEditingStop(stop);
    setStopCityId(stop.city_id);
    setStopCode(stop.code);
    setStopNameAr(stop.name_ar);
    setStopNameEn(stop.name_en);
    setStopKind(stop.stop_kind || "both");
    setStopLat(coords ? String(coords.lat) : "");
    setStopLng(coords ? String(coords.lng) : "");
    setStopActive(stop.is_active);
    setStopModalOpen(true);
  };

  const handleSaveStop = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (
      !stopCityId ||
      !stopCode.trim() ||
      !stopNameAr.trim() ||
      !stopNameEn.trim()
    ) {
      return;
    }

    const latNum = Number(stopLat);
    const lngNum = Number(stopLng);
    const hasValidCoords =
      stopLat.trim() !== "" &&
      stopLng.trim() !== "" &&
      Number.isFinite(latNum) &&
      Number.isFinite(lngNum) &&
      Math.abs(latNum) <= 90 &&
      Math.abs(lngNum) <= 180;

    setSaving(true);
    setErrorMsg(null);

    const payload: Record<string, unknown> = {
      city_id: stopCityId,
      code: stopCode.trim().toUpperCase(),
      name_ar: stopNameAr.trim(),
      name_en: stopNameEn.trim(),
      stop_kind: stopKind,
      is_active: stopActive,
      updated_at: new Date().toISOString(),
    };

    if (hasValidCoords) {
      payload.location = `SRID=4326;POINT(${lngNum} ${latNum})`;
    }

    const { error } = editingStop
      ? await supabase
          .from("approved_stops")
          .update(payload)
          .eq("id", editingStop.id)
      : await supabase.from("approved_stops").insert(payload);

    setSaving(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setStopModalOpen(false);
    fetchData();
  };

  const handleToggleStopActive = async (stop: ApprovedStopRow) => {
    const { error } = await supabase
      .from("approved_stops")
      .update({
        is_active: !stop.is_active,
        updated_at: new Date().toISOString(),
      })
      .eq("id", stop.id);

    if (error) {
      setErrorMsg(error.message);
      return;
    }
    fetchData();
  };

  const formatStopKind = (kind: string) => {
    if (kind === "pickup") return isAr ? "نقطة انطلاق" : "Pickup";
    if (kind === "dropoff") return isAr ? "نقطة نزول" : "Dropoff";
    if (kind === "both") return isAr ? "انطلاق ونزول" : "Pickup & Dropoff";
    return kind;
  };

  const activeCitiesCount = cities.filter((c) => c.is_active).length;
  const activeStopsCount = stops.filter((s) => s.is_active).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#0B1736]">
            {isAr ? "إدارة المدن والمواقف المعتمدة" : "Cities & Approved Stops"}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {isAr
              ? "تحديد المحافظات ونقاط التجمع المعتمدة وإحداثياتها الجغرافية على التطبيق"
              : "Manage supported cities, official pickup/dropoff hubs, and GPS coordinates"}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
            />
            <span>{isAr ? "تحديث" : "Refresh"}</span>
          </button>

          <button
            type="button"
            onClick={openAddCity}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#0B1736]/15 bg-white text-xs font-bold text-[#0B1736] hover:bg-slate-50 cursor-pointer"
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>{isAr ? "إضافة مدينة" : "Add City"}</span>
          </button>

          <button
            type="button"
            onClick={openAddStop}
            disabled={cities.length === 0}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B1736] text-white text-xs font-bold hover:bg-[#142552] disabled:opacity-40 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAr ? "إضافة موقف معتمد" : "Add Approved Stop"}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="bg-[#FEE2E2] border border-red-200 text-[#B91C1C] text-xs px-4 py-3 rounded-2xl">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-100">
          <div className="text-xs text-slate-400">
            {isAr ? "إجمالي المدن" : "Total Cities"}
          </div>
          <div className="text-2xl font-bold text-[#0B1736] mt-1">
            {isAr ? toArabicDigits(cities.length) : cities.length}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-100">
          <div className="text-xs text-slate-400">
            {isAr ? "المدن المفعّلة" : "Active Cities"}
          </div>
          <div className="text-2xl font-bold text-[#15803D] mt-1">
            {isAr ? toArabicDigits(activeCitiesCount) : activeCitiesCount}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-100">
          <div className="text-xs text-slate-400">
            {isAr ? "إجمالي المواقف" : "Total Approved Stops"}
          </div>
          <div className="text-2xl font-bold text-[#0B1736] mt-1">
            {isAr ? toArabicDigits(stops.length) : stops.length}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-100">
          <div className="text-xs text-slate-400">
            {isAr ? "المواقف النشطة" : "Active Stops"}
          </div>
          <div className="text-2xl font-bold text-[#B45309] mt-1">
            {isAr ? toArabicDigits(activeStopsCount) : activeStopsCount}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-100 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0B1736]">
              {isAr ? "المدن المدعومة" : "Supported Cities"}
            </h2>
            <span className="text-[11px] text-slate-400">
              {isAr ? toArabicDigits(cities.length) : cities.length}
            </span>
          </div>

          <div className="space-y-2 max-h-[520px] overflow-y-auto">
            <button
              type="button"
              onClick={() => setSelectedCityId("all")}
              className={`w-full px-3.5 py-2.5 rounded-xl flex items-center justify-between text-xs font-semibold transition-colors cursor-pointer ${
                selectedCityId === "all"
                  ? "bg-[#0B1736] text-white"
                  : "bg-[#F4F6FA] text-slate-700 hover:bg-slate-200/70"
              }`}
            >
              <span>{isAr ? "جميع المدن" : "All Cities"}</span>
              <span className="text-[11px] opacity-80">
                {isAr ? toArabicDigits(stops.length) : stops.length}
              </span>
            </button>

            {cities.map((city) => {
              const count = stopCountByCity.get(city.id) ?? 0;
              const isSelected = selectedCityId === city.id;
              return (
                <div
                  key={city.id}
                  className={`p-3 rounded-xl border transition-colors ${
                    isSelected
                      ? "border-[#0B1736] bg-[#0B1736]/5"
                      : "border-slate-100 bg-white hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedCityId(city.id)}
                      className="text-start flex-1 min-w-0 cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#0B1736] truncate">
                          {isAr ? city.name_ar : city.name_en}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[10px] font-mono text-slate-600">
                          {city.code}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {isAr ? city.name_en : city.name_ar} •{" "}
                        {isAr
                          ? `${toArabicDigits(count)} موقف`
                          : `${count} stops`}
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleCityActive(city)}
                        title={
                          city.is_active
                            ? isAr
                              ? "تعطيل المدينة"
                              : "Disable city"
                            : isAr
                              ? "تفعيل المدينة"
                              : "Enable city"
                        }
                        className={`p-1.5 rounded-lg cursor-pointer ${
                          city.is_active
                            ? "text-[#15803D] hover:bg-green-50"
                            : "text-slate-400 hover:bg-slate-100"
                        }`}
                      >
                        {city.is_active ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : (
                          <XCircle className="w-4 h-4" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditCity(city)}
                        title={isAr ? "تعديل" : "Edit"}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-[#0B1736] hover:bg-slate-100 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-100 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isAr
                    ? "ابحث باسم الموقف أو الكود أو المدينة..."
                    : "Search stop name, code, or city..."
                }
                className="w-full bg-[#F4F6FA] text-xs text-slate-800 placeholder:text-slate-400 rounded-xl ps-9 pe-3 py-2 outline-none"
              />
            </div>

            <select
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value)}
              className="bg-[#F4F6FA] text-xs font-semibold text-slate-700 rounded-xl px-3 py-2 outline-none"
            >
              <option value="all">
                {isAr ? "كل أنواع المواقف" : "All Stop Types"}
              </option>
              <option value="both">
                {isAr ? "انطلاق ونزول" : "Pickup & Dropoff"}
              </option>
              <option value="pickup">
                {isAr ? "نقطة انطلاق فقط" : "Pickup Only"}
              </option>
              <option value="dropoff">
                {isAr ? "نقطة نزول فقط" : "Dropoff Only"}
              </option>
            </select>
          </div>

          {loading ? (
            <div className="py-16 flex items-center justify-center gap-2 text-xs text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{isAr ? "جاري تحميل المواقف..." : "Loading stops..."}</span>
            </div>
          ) : filteredStops.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-400">
              {isAr
                ? "لا توجد مواقف مطابقة للفلتر الحالي"
                : "No approved stops match the current filter"}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-400">
                    <th className="py-3 px-3 text-start">
                      {isAr ? "الموقف" : "Stop"}
                    </th>
                    <th className="py-3 px-3 text-start">
                      {isAr ? "المدينة" : "City"}
                    </th>
                    <th className="py-3 px-3 text-start">
                      {isAr ? "النوع" : "Type"}
                    </th>
                    <th className="py-3 px-3 text-start">
                      {isAr ? "الإحداثيات" : "Coordinates"}
                    </th>
                    <th className="py-3 px-3 text-start">
                      {isAr ? "الحالة" : "Status"}
                    </th>
                    <th className="py-3 px-3 text-end">
                      {isAr ? "إجراءات" : "Actions"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredStops.map((stop) => {
                    const city = cityMap.get(stop.city_id);
                    const coords = parsePointLocation(stop.location);
                    return (
                      <tr key={stop.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-3">
                          <div className="font-bold text-[#0B1736]">
                            {isAr ? stop.name_ar : stop.name_en}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {isAr ? stop.name_en : stop.name_ar} •{" "}
                            <span className="font-mono">{stop.code}</span>
                          </div>
                        </td>

                        <td className="py-3 px-3 text-slate-700 font-medium">
                          {city ? (isAr ? city.name_ar : city.name_en) : "—"}
                        </td>

                        <td className="py-3 px-3">
                          <span className="px-2.5 py-1 rounded-full bg-[#EEF2FF] text-[#3730A3] text-[11px] font-semibold">
                            {formatStopKind(stop.stop_kind)}
                          </span>
                        </td>

                        <td className="py-3 px-3">
                          {coords ? (
                            <a
                              href={`https://www.google.com/maps?q=${coords.lat},${coords.lng}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-mono text-[#0B1736] hover:underline"
                            >
                              <MapPin className="w-3.5 h-3.5 text-[#F59E0B]" />
                              <span>
                                {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
                              </span>
                              <ExternalLink className="w-3 h-3 text-slate-400" />
                            </a>
                          ) : (
                            <span className="text-[11px] text-slate-400">
                              {isAr ? "غير محددة" : "Not set"}
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3">
                          <button
                            type="button"
                            onClick={() => handleToggleStopActive(stop)}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                              stop.is_active
                                ? "bg-[#DCFCE7] text-[#15803D]"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {stop.is_active
                              ? isAr
                                ? "مفعّل"
                                : "Active"
                              : isAr
                                ? "معطّل"
                                : "Disabled"}
                          </button>
                        </td>

                        <td className="py-3 px-3 text-end">
                          <button
                            type="button"
                            onClick={() => openEditStop(stop)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-[#0B1736] hover:bg-slate-100 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {cityModalOpen && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0B1736]">
                {editingCity
                  ? isAr
                    ? "تعديل بيانات المدينة"
                    : "Edit City"
                  : isAr
                    ? "إضافة مدينة جديدة"
                    : "Add New City"}
              </h3>
              <button
                type="button"
                onClick={() => setCityModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCity} className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  {isAr ? "كود المدينة (مثال: CAI, MNS)" : "City Code"}
                </label>
                <input
                  type="text"
                  required
                  value={cityCode}
                  onChange={(e) => setCityCode(e.target.value)}
                  placeholder="MNS"
                  className="w-full bg-[#F4F6FA] rounded-xl px-3 py-2 text-xs outline-none font-mono uppercase"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  {isAr ? "الاسم بالعربية" : "Arabic Name"}
                </label>
                <input
                  type="text"
                  required
                  value={cityNameAr}
                  onChange={(e) => setCityNameAr(e.target.value)}
                  placeholder="المنصورة"
                  className="w-full bg-[#F4F6FA] rounded-xl px-3 py-2 text-xs outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  {isAr ? "الاسم بالإنجليزية" : "English Name"}
                </label>
                <input
                  type="text"
                  required
                  value={cityNameEn}
                  onChange={(e) => setCityNameEn(e.target.value)}
                  placeholder="Mansoura"
                  className="w-full bg-[#F4F6FA] rounded-xl px-3 py-2 text-xs outline-none"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cityActive}
                  onChange={(e) => setCityActive(e.target.checked)}
                />
                <span>
                  {isAr
                    ? "تفعيل المدينة في التطبيق"
                    : "City is active in the app"}
                </span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setCityModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  {isAr ? "إلغاء" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-[#0B1736] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  {saving
                    ? isAr
                      ? "جاري الحفظ..."
                      : "Saving..."
                    : isAr
                      ? "حفظ"
                      : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {stopModalOpen && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0B1736]">
                {editingStop
                  ? isAr
                    ? "تعديل الموقف المعتمد"
                    : "Edit Approved Stop"
                  : isAr
                    ? "إضافة موقف معتمد"
                    : "Add Approved Stop"}
              </h3>
              <button
                type="button"
                onClick={() => setStopModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveStop} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    {isAr ? "المدينة" : "City"}
                  </label>
                  <select
                    required
                    value={stopCityId}
                    onChange={(e) => setStopCityId(e.target.value)}
                    className="w-full bg-[#F4F6FA] rounded-xl px-3 py-2 text-xs outline-none"
                  >
                    {cities.map((c) => (
                      <option key={c.id} value={c.id}>
                        {isAr ? c.name_ar : c.name_en}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    {isAr ? "كود الموقف" : "Stop Code"}
                  </label>
                  <input
                    type="text"
                    required
                    value={stopCode}
                    onChange={(e) => setStopCode(e.target.value)}
                    placeholder="MNS-UNIV"
                    className="w-full bg-[#F4F6FA] rounded-xl px-3 py-2 text-xs outline-none font-mono uppercase"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    {isAr ? "اسم الموقف بالعربية" : "Arabic Stop Name"}
                  </label>
                  <input
                    type="text"
                    required
                    value={stopNameAr}
                    onChange={(e) => setStopNameAr(e.target.value)}
                    placeholder="بوابة جامعة المنصورة"
                    className="w-full bg-[#F4F6FA] rounded-xl px-3 py-2 text-xs outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    {isAr ? "اسم الموقف بالإنجليزية" : "English Stop Name"}
                  </label>
                  <input
                    type="text"
                    required
                    value={stopNameEn}
                    onChange={(e) => setStopNameEn(e.target.value)}
                    placeholder="Mansoura University Gate"
                    className="w-full bg-[#F4F6FA] rounded-xl px-3 py-2 text-xs outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  {isAr ? "نوع الموقف" : "Stop Type"}
                </label>
                <select
                  value={stopKind}
                  onChange={(e) => setStopKind(e.target.value)}
                  className="w-full bg-[#F4F6FA] rounded-xl px-3 py-2 text-xs outline-none"
                >
                  <option value="both">
                    {isAr ? "نقطة انطلاق ونزول" : "Pickup & Dropoff"}
                  </option>
                  <option value="pickup">
                    {isAr ? "نقطة انطلاق فقط" : "Pickup Only"}
                  </option>
                  <option value="dropoff">
                    {isAr ? "نقطة نزول فقط" : "Dropoff Only"}
                  </option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    {isAr ? "خط العرض (Latitude)" : "Latitude"}
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={stopLat}
                    onChange={(e) => setStopLat(e.target.value)}
                    placeholder="31.0409"
                    className="w-full bg-[#F4F6FA] rounded-xl px-3 py-2 text-xs outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    {isAr ? "خط الطول (Longitude)" : "Longitude"}
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={stopLng}
                    onChange={(e) => setStopLng(e.target.value)}
                    placeholder="31.3807"
                    className="w-full bg-[#F4F6FA] rounded-xl px-3 py-2 text-xs outline-none font-mono"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={stopActive}
                  onChange={(e) => setStopActive(e.target.checked)}
                />
                <span>
                  {isAr ? "تفعيل الموقف للحجز" : "Stop is active for booking"}
                </span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setStopModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  {isAr ? "إلغاء" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-[#0B1736] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  {saving
                    ? isAr
                      ? "جاري الحفظ..."
                      : "Saving..."
                    : isAr
                      ? "حفظ"
                      : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <HierarchyPanel cities={cities} />
    </div>
  );
}
