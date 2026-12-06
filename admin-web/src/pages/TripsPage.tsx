import { useCallback, useEffect, useMemo, useState } from "react";
import { Calendar, Download, Radio, Search, Users, X } from "lucide-react";
import { useLanguage } from "../i18n/LanguageContext";
import { downloadCsv } from "../lib/exportCsv";
import { supabase } from "../lib/supabase";
import { LiveTripTrackerModal } from "../components/trips/LiveTripTrackerModal";

type TripFilter =
  | "all"
  | "published"
  | "in_progress"
  | "completed"
  | "cancelled";

interface TripBookingInfo {
  id: string;
  passengerName: string;
  pickupCity: string;
  dropoffCity: string;
  seatsBooked: number;
  priceEgp: number;
  status: string;
}

interface TripRow {
  id: string;
  code: string;
  driverId: string;
  driverName: string;
  driverPhone: string;
  originCity: string;
  destinationCity: string;
  departureTime: string;
  totalSeats: number;
  bookedSeats: number;
  status: string;
  cancellationReason: string | null;
  bookings: TripBookingInfo[];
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

export default function TripsPage() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";

  const [trips, setTrips] = useState<TripRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [filter, setFilter] = useState<TripFilter>("all");
  const [search, setSearch] = useState("");

  const [selectedTrip, setSelectedTrip] = useState<TripRow | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [liveTrackerOpen, setLiveTrackerOpen] = useState(false);

  const loadTrips = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);

    const { data: tripRows, error } = await supabase
      .from("trips")
      .select(
        "id, driver_id, origin_city, destination_city, departure_time, total_seats, status, cancellation_reason, created_at",
      )
      .order("departure_time", { ascending: false })
      .limit(150);

    if (error) {
      setErrorMsg(error.message);
      setLoading(false);
      return;
    }

    const rows = tripRows ?? [];
    if (rows.length === 0) {
      setTrips([]);
      setLoading(false);
      return;
    }

    const tripIds = rows.map((t) => t.id);
    const { data: bookingRows } = await supabase
      .from("bookings")
      .select(
        "id, trip_id, passenger_id, pickup_city, dropoff_city, seats_booked, total_price, total_price_minor, status",
      )
      .in("trip_id", tripIds);

    const userIds = Array.from(
      new Set([
        ...rows.map((t) => t.driver_id),
        ...(bookingRows ?? []).map((b) => b.passenger_id),
      ]),
    );

    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, name, phone")
      .in("id", userIds);

    const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));
    const bookingsByTrip = new Map<string, TripBookingInfo[]>();

    for (const b of bookingRows ?? []) {
      const passenger = profileMap.get(b.passenger_id);
      const priceEgp =
        b.total_price_minor !== null && b.total_price_minor !== undefined
          ? Number(b.total_price_minor) / 100
          : Number(b.total_price ?? 0);

      const list = bookingsByTrip.get(b.trip_id) ?? [];
      list.push({
        id: b.id,
        passengerName: passenger?.name || (isAr ? "راكب" : "Passenger"),
        pickupCity: b.pickup_city,
        dropoffCity: b.dropoff_city,
        seatsBooked: Number(b.seats_booked ?? 1),
        priceEgp,
        status: b.status,
      });
      bookingsByTrip.set(b.trip_id, list);
    }

    const mapped: TripRow[] = rows.map((t) => {
      const driver = profileMap.get(t.driver_id);
      const tripBookings = bookingsByTrip.get(t.id) ?? [];
      const activeSeats = tripBookings
        .filter((b) => ["pending", "confirmed", "completed"].includes(b.status))
        .reduce((acc, b) => acc + b.seatsBooked, 0);

      return {
        id: t.id,
        code: t.id.slice(0, 8).toUpperCase(),
        driverId: t.driver_id,
        driverName: driver?.name || (isAr ? "سائق" : "Driver"),
        driverPhone: driver?.phone || "—",
        originCity: t.origin_city,
        destinationCity: t.destination_city,
        departureTime: t.departure_time,
        totalSeats: Number(t.total_seats ?? 0),
        bookedSeats: activeSeats,
        status: t.status,
        cancellationReason: t.cancellation_reason,
        bookings: tripBookings,
      };
    });

    setTrips(mapped);
    setLoading(false);
  }, [isAr]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadTrips();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadTrips]);

  const counts = useMemo(() => {
    return {
      all: trips.length,
      published: trips.filter((t) => t.status === "published").length,
      in_progress: trips.filter((t) => t.status === "in_progress").length,
      completed: trips.filter((t) => t.status === "completed").length,
      cancelled: trips.filter((t) => t.status === "cancelled").length,
    };
  }, [trips]);

  const filteredTrips = useMemo(() => {
    const q = search.trim().toLowerCase();
    return trips.filter((t) => {
      if (filter !== "all" && t.status !== filter) return false;
      if (!q) return true;
      return (
        t.originCity.toLowerCase().includes(q) ||
        t.destinationCity.toLowerCase().includes(q) ||
        t.driverName.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q)
      );
    });
  }, [trips, filter, search]);

  const fmtNum = (n: number | string) => (isAr ? toArabicDigits(n) : String(n));

  const statusMeta: Record<string, { ar: string; en: string; cls: string }> = {
    draft: { ar: "مسودة", en: "Draft", cls: "bg-slate-100 text-slate-600" },
    published: {
      ar: "منشورة",
      en: "Published",
      cls: "bg-[#EEF2FF] text-[#3730A3]",
    },
    in_progress: {
      ar: "جارية الآن",
      en: "In Progress",
      cls: "bg-[#FEF3C7] text-[#B45309]",
    },
    completed: {
      ar: "مكتملة",
      en: "Completed",
      cls: "bg-[#DCFCE7] text-[#15803D]",
    },
    cancelled: {
      ar: "ملغاة",
      en: "Cancelled",
      cls: "bg-[#FEE2E2] text-[#DC2626]",
    },
  };

  const handleExportCsv = () => {
    const dateTag = new Date().toISOString().slice(0, 10);
    downloadCsv(
      `trips_${filter}_${dateTag}.csv`,
      [
        {
          header: isAr ? "كود الرحلة" : "Trip Code",
          accessor: (r) => r.code,
        },
        {
          header: isAr ? "معرف الرحلة" : "Trip ID",
          accessor: (r) => r.id,
        },
        {
          header: isAr ? "نقطة الانطلاق" : "Origin City",
          accessor: (r) => r.originCity,
        },
        {
          header: isAr ? "الوجهة" : "Destination City",
          accessor: (r) => r.destinationCity,
        },
        {
          header: isAr ? "السائق" : "Driver",
          accessor: (r) => r.driverName,
        },
        {
          header: isAr ? "هاتف السائق" : "Driver Phone",
          accessor: (r) => r.driverPhone,
        },
        {
          header: isAr ? "موعد التحرك" : "Departure Time",
          accessor: (r) => new Date(r.departureTime).toLocaleString("en-GB"),
        },
        {
          header: isAr ? "المقاعد المحجوزة" : "Booked Seats",
          accessor: (r) => r.bookedSeats,
        },
        {
          header: isAr ? "إجمالي المقاعد" : "Total Seats",
          accessor: (r) => r.totalSeats,
        },
        {
          header: isAr ? "إجمالي الإيراد (ج.م)" : "Revenue (EGP)",
          accessor: (r) =>
            r.bookings
              .filter((b) =>
                ["pending", "confirmed", "completed"].includes(b.status),
              )
              .reduce((sum, b) => sum + b.priceEgp, 0)
              .toFixed(2),
        },
        {
          header: isAr ? "الحالة" : "Status",
          accessor: (r) => {
            const st = statusMeta[r.status];
            return st ? (isAr ? st.ar : st.en) : r.status;
          },
        },
        {
          header: isAr ? "سبب الإلغاء" : "Cancellation Reason",
          accessor: (r) => r.cancellationReason ?? "",
        },
      ],
      filteredTrips,
    );
  };

  const handleAdminCancelTrip = async () => {
    if (!selectedTrip || !cancelReason.trim() || cancelling) return;
    setCancelling(true);
    setErrorMsg(null);

    const { data: userData } = await supabase.auth.getUser();
    const actorId = userData.user?.id ?? null;

    const { error } = await supabase
      .from("trips")
      .update({
        status: "cancelled",
        cancelled_by: actorId,
        cancelled_at: new Date().toISOString(),
        cancellation_reason: cancelReason.trim(),
      })
      .eq("id", selectedTrip.id);

    if (error) {
      setErrorMsg(error.message);
      setCancelling(false);
      return;
    }

    if (actorId) {
      await supabase.from("admin_actions").insert({
        actor_id: actorId,
        action: "trip_cancelled_by_admin",
        target_type: "trip",
        target_id: selectedTrip.id,
        details: {
          route: `${selectedTrip.originCity} -> ${selectedTrip.destinationCity}`,
          reason: cancelReason.trim(),
        },
      });
    }

    setCancelling(false);
    setSelectedTrip(null);
    setCancelReason("");
    await loadTrips();
  };

  const tabs: { key: TripFilter; label: string }[] = [
    {
      key: "all",
      label: isAr ? `الكل ${fmtNum(counts.all)}` : `All ${counts.all}`,
    },
    {
      key: "published",
      label: isAr
        ? `منشورة ${fmtNum(counts.published)}`
        : `Published ${counts.published}`,
    },
    {
      key: "in_progress",
      label: isAr
        ? `جارية ${fmtNum(counts.in_progress)}`
        : `In Progress ${counts.in_progress}`,
    },
    {
      key: "completed",
      label: isAr
        ? `مكتملة ${fmtNum(counts.completed)}`
        : `Completed ${counts.completed}`,
    },
    {
      key: "cancelled",
      label: isAr
        ? `ملغاة ${fmtNum(counts.cancelled)}`
        : `Cancelled ${counts.cancelled}`,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1736]">
            {isAr ? "الرحلات" : "Trips"}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {isAr
              ? `متابعة جميع الرحلات بين المحافظات (${fmtNum(counts.in_progress)} جارية حالياً)`
              : `Monitor intercity trips (${counts.in_progress} currently in progress)`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredTrips.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200/90 text-xs font-bold text-[#0B1736] hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isAr ? "تصدير CSV" : "Export CSV"}</span>
          </button>

          <button
            type="button"
            onClick={() => setLiveTrackerOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B1736] text-white text-xs font-bold hover:bg-[#142552] transition-colors cursor-pointer"
          >
            <Radio className="w-3.5 h-3.5 text-[#F59E0B] animate-pulse" />
            <span>{isAr ? "التتبع الحي (GPS)" : "Live GPS Tracker"}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700">
          {errorMsg}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                filter === tab.key
                  ? "bg-[#0B1736] text-white"
                  : "bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-50"
              }`}
            >
              {tab.label}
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
              isAr
                ? "ابحث بالمسار أو السائق أو رقم الرحلة"
                : "Search route, driver, ID"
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
                  {isAr ? "المسار" : "Route"}
                </th>
                <th className="py-3.5 px-4 text-center font-medium">
                  {isAr ? "السائق" : "Driver"}
                </th>
                <th className="py-3.5 px-4 text-center font-medium">
                  {isAr ? "موعد التحرك" : "Departure"}
                </th>
                <th className="py-3.5 px-4 text-center font-medium">
                  {isAr ? "المقاعد المحجوزة" : "Seats"}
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
                    {isAr ? "جاري تحميل الرحلات..." : "Loading trips..."}
                  </td>
                </tr>
              ) : filteredTrips.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    {isAr ? "لا توجد رحلات مطابقة" : "No matching trips found"}
                  </td>
                </tr>
              ) : (
                filteredTrips.map((tr) => {
                  const st = statusMeta[tr.status] ?? {
                    ar: tr.status,
                    en: tr.status,
                    cls: "bg-slate-100 text-slate-600",
                  };
                  return (
                    <tr
                      key={tr.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3.5 px-5 text-start">
                        <div className="font-bold text-[#0B1736]">
                          {tr.originCity} ← {tr.destinationCity}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          #{tr.code}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <div className="font-semibold text-slate-700">
                          {tr.driverName}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {fmtNum(tr.driverPhone)}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-center text-slate-600 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          {formatDateTime(tr.departureTime, isAr)}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 font-bold text-[#0B1736]">
                          <Users className="w-3.5 h-3.5 text-slate-400" />
                          {fmtNum(tr.bookedSeats)} / {fmtNum(tr.totalSeats)}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-[11px] font-semibold ${st.cls}`}
                        >
                          {isAr ? st.ar : st.en}
                        </span>
                      </td>

                      <td className="py-3.5 px-5 text-end whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setCancelReason("");
                            setSelectedTrip(tr);
                          }}
                          className="text-xs font-bold text-[#1D4ED8] hover:underline cursor-pointer"
                        >
                          {isAr ? "التفاصيل" : "Details"}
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

      {selectedTrip && (
        <div
          onClick={() => setSelectedTrip(null)}
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl w-full max-w-2xl p-5 shadow-xl space-y-4 max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#0B1736]">
                  {selectedTrip.originCity} ← {selectedTrip.destinationCity} (#
                  {selectedTrip.code})
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {selectedTrip.driverName} • {fmtNum(selectedTrip.driverPhone)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTrip(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedTrip.cancellationReason && (
              <div className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                <span className="font-bold">
                  {isAr ? "سبب الإلغاء: " : "Cancellation reason: "}
                </span>
                {selectedTrip.cancellationReason}
              </div>
            )}

            <div>
              <h4 className="text-xs font-bold text-[#0B1736] mb-2">
                {isAr
                  ? `الحجوزات المرتبطة (${fmtNum(selectedTrip.bookings.length)})`
                  : `Bookings (${selectedTrip.bookings.length})`}
              </h4>
              {selectedTrip.bookings.length === 0 ? (
                <p className="text-xs text-slate-400 py-3">
                  {isAr
                    ? "لا توجد حجوزات على هذه الرحلة"
                    : "No bookings on this trip"}
                </p>
              ) : (
                <div className="rounded-xl border border-slate-100 overflow-hidden">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-slate-50 text-slate-400 border-b border-slate-100">
                        <th className="py-2 px-3 text-start font-medium">
                          {isAr ? "الراكب" : "Passenger"}
                        </th>
                        <th className="py-2 px-3 text-center font-medium">
                          {isAr ? "الجزء" : "Segment"}
                        </th>
                        <th className="py-2 px-3 text-center font-medium">
                          {isAr ? "المقاعد" : "Seats"}
                        </th>
                        <th className="py-2 px-3 text-center font-medium">
                          {isAr ? "المبلغ" : "Amount"}
                        </th>
                        <th className="py-2 px-3 text-end font-medium">
                          {isAr ? "الحالة" : "Status"}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedTrip.bookings.map((bk) => (
                        <tr key={bk.id}>
                          <td className="py-2 px-3 font-semibold text-[#0B1736]">
                            {bk.passengerName}
                          </td>
                          <td className="py-2 px-3 text-center text-slate-600">
                            {bk.pickupCity} → {bk.dropoffCity}
                          </td>
                          <td className="py-2 px-3 text-center">
                            {fmtNum(bk.seatsBooked)}
                          </td>
                          <td className="py-2 px-3 text-center font-bold">
                            {fmtNum(bk.priceEgp.toFixed(0))}{" "}
                            {isAr ? "ج.م" : "EGP"}
                          </td>
                          <td className="py-2 px-3 text-end text-slate-600">
                            {bk.status}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {(selectedTrip.status === "published" ||
              selectedTrip.status === "in_progress") && (
              <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder={
                    isAr
                      ? "سبب إلغاء الرحلة إدارياً (مطلوب)"
                      : "Admin cancellation reason"
                  }
                  className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-xs outline-none focus:border-[#0B1736]/40"
                />
                <button
                  type="button"
                  disabled={!cancelReason.trim() || cancelling}
                  onClick={handleAdminCancelTrip}
                  className="px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-red-700 text-xs font-bold text-white disabled:opacity-40 cursor-pointer"
                >
                  {cancelling
                    ? isAr
                      ? "جاري الإلغاء..."
                      : "Cancelling..."
                    : isAr
                      ? "إلغاء الرحلة إدارياً"
                      : "Cancel Trip"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <LiveTripTrackerModal
        open={liveTrackerOpen}
        onClose={() => setLiveTrackerOpen(false)}
      />
    </div>
  );
}
