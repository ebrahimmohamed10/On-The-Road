import { useCallback, useEffect, useState } from "react";
import {
  Car,
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  Radio,
  RefreshCw,
  X,
} from "lucide-react";
import { useLanguage } from "../../i18n/LanguageContext";
import { supabase } from "../../lib/supabase";

interface LiveTripTrackerModalProps {
  open: boolean;
  onClose: () => void;
  initialTripId?: string | null;
}

interface ActiveTripItem {
  id: string;
  driver_id: string;
  origin_city: string;
  destination_city: string;
  departure_time: string;
  status: string;
}

interface DriverInfo {
  id: string;
  name: string | null;
  phone: string | null;
  car_plate: string | null;
}

interface LocationPing {
  id: string;
  trip_id: string;
  driver_id: string;
  lat: number;
  lng: number;
  recorded_at: string;
}

function parseCoords(raw: unknown): { lat: number; lng: number } | null {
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
    const wkt = trimmed.match(
      /POINT\s*\(\s*([+-]?\d+(?:\.\d+)?)\s+([+-]?\d+(?:\.\d+)?)\s*\)/i,
    );
    if (wkt) {
      const lng = Number(wkt[1]);
      const lat = Number(wkt[2]);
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

function formatAgo(iso: string, isAr: boolean): string {
  const diffSec = Math.max(
    0,
    Math.floor((Date.now() - new Date(iso).getTime()) / 1000),
  );
  if (diffSec < 60) {
    return isAr ? `منذ ${diffSec} ثانية` : `${diffSec}s ago`;
  }
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) {
    return isAr ? `منذ ${mins} دقيقة` : `${mins}m ago`;
  }
  const hours = Math.floor(mins / 60);
  return isAr ? `منذ ${hours} ساعة` : `${hours}h ago`;
}

export function LiveTripTrackerModal({
  open,
  onClose,
  initialTripId,
}: LiveTripTrackerModalProps) {
  const { lang } = useLanguage();
  const isAr = lang === "ar";

  const [loading, setLoading] = useState(false);
  const [trips, setTrips] = useState<ActiveTripItem[]>([]);
  const [drivers, setDrivers] = useState(() => new Map<string, DriverInfo>());
  const [latestPings, setLatestPings] = useState(
    () => new Map<string, LocationPing>(),
  );
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);

  const loadLiveTrips = useCallback(async () => {
    setLoading(true);

    const { data: activeRows } = await supabase
      .from("trips")
      .select(
        "id, driver_id, origin_city, destination_city, departure_time, status",
      )
      .in("status", ["in_progress", "active", "started", "scheduled"])
      .order("departure_time", { ascending: false })
      .limit(30);

    const list = activeRows ?? [];
    setTrips(list);

    const driverIds = Array.from(
      new Set(list.map((t) => t.driver_id).filter(Boolean)),
    );
    const tripIds = list.map((t) => t.id);

    const [profilesRes, pingsRes] = await Promise.all([
      driverIds.length > 0
        ? supabase
            .from("profiles")
            .select("id, name, phone, car_plate")
            .in("id", driverIds)
        : Promise.resolve({ data: [] }),
      tripIds.length > 0
        ? supabase
            .from("trip_location_updates")
            .select("id, trip_id, driver_id, location, recorded_at")
            .in("trip_id", tripIds)
            .order("recorded_at", { ascending: false })
            .limit(120)
        : Promise.resolve({ data: [] }),
    ]);

    setDrivers(
      new Map((profilesRes.data ?? []).map((p) => [p.id, p as DriverInfo])),
    );

    const pingMap = new Map<string, LocationPing>();
    for (const row of pingsRes.data ?? []) {
      if (pingMap.has(row.trip_id)) continue;
      const coords = parseCoords(row.location);
      if (!coords) continue;
      pingMap.set(row.trip_id, {
        id: row.id,
        trip_id: row.trip_id,
        driver_id: row.driver_id,
        lat: coords.lat,
        lng: coords.lng,
        recorded_at: row.recorded_at,
      });
    }
    setLatestPings(pingMap);

    setSelectedTripId((prev) => {
      if (initialTripId && list.some((t) => t.id === initialTripId)) {
        return initialTripId;
      }
      if (prev && list.some((t) => t.id === prev)) {
        return prev;
      }
      return list[0]?.id ?? null;
    });

    setLoading(false);
  }, [initialTripId]);

  useEffect(() => {
    if (!open) return;
    const initId = window.setTimeout(() => {
      void loadLiveTrips();
    }, 0);

    const channel = supabase
      .channel("admin-live-trip-locations")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "trip_location_updates",
        },
        (payload) => {
          const row = payload.new as {
            id: string;
            trip_id: string;
            driver_id: string;
            location: unknown;
            recorded_at: string;
          };
          const coords = parseCoords(row.location);
          if (!coords) return;

          setLatestPings((prev) => {
            const next = new Map(prev);
            next.set(row.trip_id, {
              id: row.id,
              trip_id: row.trip_id,
              driver_id: row.driver_id,
              lat: coords.lat,
              lng: coords.lng,
              recorded_at: row.recorded_at,
            });
            return next;
          });
        },
      )
      .subscribe();

    return () => {
      window.clearTimeout(initId);
      supabase.removeChannel(channel);
    };
  }, [open, loadLiveTrips]);

  if (!open) return null;

  const selectedTrip = trips.find((t) => t.id === selectedTripId) ?? null;
  const selectedDriver = selectedTrip
    ? drivers.get(selectedTrip.driver_id)
    : undefined;
  const selectedPing = selectedTrip
    ? latestPings.get(selectedTrip.id)
    : undefined;

  const bboxDelta = 0.015;
  const osmUrl = selectedPing
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${selectedPing.lng - bboxDelta}%2C${selectedPing.lat - bboxDelta}%2C${selectedPing.lng + bboxDelta}%2C${selectedPing.lat + bboxDelta}&layer=mapnik&marker=${selectedPing.lat}%2C${selectedPing.lng}`
    : null;

  return (
    <div className="fixed inset-0 bg-black/45 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#DCFCE7] text-[#15803D] flex items-center justify-center">
              <Radio className="w-4 h-4 animate-pulse" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#0B1736]">
                {isAr
                  ? "التتبع الحي للرحلات الجارية"
                  : "Live Trip GPS Tracking"}
              </h2>
              <p className="text-[11px] text-slate-400">
                {isAr
                  ? "بث مباشر لإحداثيات السائقين من جدول تحديثات المواقع"
                  : "Real-time driver telemetry stream from trip location updates"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadLiveTrips}
              disabled={loading}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
              />
              <span>{isAr ? "تحديث" : "Refresh"}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          <div className="lg:col-span-5 border-e border-slate-100 overflow-y-auto p-4 space-y-2.5">
            {loading ? (
              <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{isAr ? "جاري التحميل..." : "Loading..."}</span>
              </div>
            ) : trips.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                {isAr
                  ? "لا توجد رحلات نشطة أو مجدولة حالياً"
                  : "No active or scheduled trips right now"}
              </div>
            ) : (
              trips.map((trip) => {
                const ping = latestPings.get(trip.id);
                const drv = drivers.get(trip.driver_id);
                const isSelected = trip.id === selectedTripId;

                return (
                  <button
                    key={trip.id}
                    type="button"
                    onClick={() => setSelectedTripId(trip.id)}
                    className={`w-full p-3.5 rounded-2xl border text-start transition-colors cursor-pointer ${
                      isSelected
                        ? "border-[#0B1736] bg-[#0B1736]/5"
                        : "border-slate-100 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#0B1736]">
                        {trip.origin_city} ← {trip.destination_city}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          ping
                            ? "bg-[#DCFCE7] text-[#15803D]"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {ping
                          ? isAr
                            ? "بث متصل"
                            : "GPS Live"
                          : isAr
                            ? "بدون إشارة"
                            : "No Signal"}
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-500 mt-1">
                      {drv?.name || (isAr ? "سائق" : "Driver")}{" "}
                      {drv?.car_plate ? `• ${drv.car_plate}` : ""}
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-slate-400 mt-2">
                      <span className="font-mono">
                        #{trip.id.slice(0, 8).toUpperCase()}
                      </span>
                      <span>
                        {ping
                          ? formatAgo(ping.recorded_at, isAr)
                          : new Date(trip.departure_time).toLocaleTimeString(
                              isAr ? "ar-EG" : "en-GB",
                              { hour: "2-digit", minute: "2-digit" },
                            )}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="lg:col-span-7 p-5 overflow-y-auto space-y-4">
            {!selectedTrip ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                {isAr
                  ? "اختر رحلة من القائمة لعرض موقعها المباشر"
                  : "Select a trip to inspect its live GPS location"}
              </div>
            ) : (
              <>
                <div className="bg-[#F4F6FA] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-[#0B1736]">
                      {selectedTrip.origin_city} ←{" "}
                      {selectedTrip.destination_city}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 mt-1">
                      <span className="inline-flex items-center gap-1">
                        <Car className="w-3.5 h-3.5 text-slate-400" />
                        {selectedDriver?.name || "—"}
                        {selectedDriver?.car_plate
                          ? ` (${selectedDriver.car_plate})`
                          : ""}
                      </span>
                      {selectedDriver?.phone && (
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Phone className="w-3.5 h-3.5 text-slate-400" />
                          {selectedDriver.phone}
                        </span>
                      )}
                    </div>
                  </div>

                  {selectedPing && (
                    <a
                      href={`https://www.google.com/maps?q=${selectedPing.lat},${selectedPing.lng}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1736] text-white text-xs font-bold hover:bg-[#142552]"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>
                        {isAr ? "فتح في خرائط جوجل" : "Open in Google Maps"}
                      </span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>

                {selectedPing && osmUrl ? (
                  <div className="space-y-3">
                    <div className="rounded-2xl overflow-hidden border border-slate-200 h-72 bg-slate-100">
                      <iframe
                        title="Live Driver Map"
                        src={osmUrl}
                        className="w-full h-full border-0"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 px-1">
                      <span className="inline-flex items-center gap-1.5 font-mono">
                        <MapPin className="w-3.5 h-3.5 text-[#F59E0B]" />
                        {selectedPing.lat.toFixed(6)},{" "}
                        {selectedPing.lng.toFixed(6)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {isAr ? "آخر تحديث:" : "Last ping:"}{" "}
                        {formatAgo(selectedPing.recorded_at, isAr)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="h-64 rounded-2xl border border-dashed border-slate-200 flex flex-col items-center justify-center text-center p-6">
                    <MapPin className="w-8 h-8 text-slate-300 mb-2" />
                    <p className="text-xs font-semibold text-slate-600">
                      {isAr
                        ? "لم يتم استلام إحداثيات GPS لهذه الرحلة بعد"
                        : "No GPS coordinates received for this trip yet"}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {isAr
                        ? "بمجرد بدء السائق للرحلة وإرسال الموقع ستظهر الخريطة هنا تلقائياً"
                        : "The live map will appear automatically once the driver sends location pings"}
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
