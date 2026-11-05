import { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import TopBar from "./TopBar.jsx";
import SideBar from "./SideBar.jsx";
import { useTheme } from "../context/ThemeContext.jsx";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  CircleMarker,
  useMap,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

// ── Fix leaflet default icon ──────────────────────────────────────────────
delete L.Icon.Default.prototype._getIconUrl;

// ── API base URL ───────────────────────────────────────────────────────────
const API_BASE = import.meta.env.VITE_API_BASE;

// ── Date helpers ───────────────────────────────────────────────────────────
const pad2 = (n) => String(n).padStart(2, "0");
const toDateStr = (d) =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const todayStr = () => toDateStr(new Date());

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const buildMonthMatrix = (year, month) => {
  const firstOfMonth = new Date(year, month, 1);
  // Monday-first offset: getDay() is 0=Sun..6=Sat
  const offset = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
};

const formatTime = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
};

const formatDuration = (totalSeconds) => {
  const s = Math.max(0, Math.round(totalSeconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return `${s}s`;
};

// Haversine distance in km between two lat/lng points
const haversineKm = (lat1, lon1, lat2, lon2) => {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

// ── Custom markers ──────────────────────────────────────────────────────────
const createFlagIcon = (color, glyphPath) =>
  L.divIcon({
    className: "",
    html: `
      <div style="
        width:32px;height:32px;border-radius:50%;
        background:#0B1929;border:2.5px solid ${color};
        display:flex;align-items:center;justify-content:center;
        box-shadow:0 2px 8px rgba(0,0,0,0.4);
      ">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="${glyphPath}" />
        </svg>
      </div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -18],
  });

const startIcon = createFlagIcon("#22c55e", "M5 3v18M5 5h12l-3 4 3 4H5");
const endIcon = createFlagIcon(
  "#ef4444",
  "M9 12l2 2 4-4m5 2a9 9 0 11-18 0 9 9 0 0118 0z",
);

// ── Fit-bounds helper ────────────────────────────────────────────────────────
function FitToRoute({ points }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView(points[0], 15, { animate: true });
    } else {
      map.fitBounds(L.latLngBounds(points), { padding: [48, 48] });
    }
  }, [points, map]);
  return null;
}

// ── Trip page ────────────────────────────────────────────────────────────────
export default function Trip() {
  const navigate = useNavigate();
  const { id } = useParams();
  const token = localStorage.getItem("token");
  const headers = { Authorization: `Bearer ${token}` };

  const { darkMode, setDarkMode } = useTheme();

  const [deliveryMan, setDeliveryMan] = useState(null);
  const [loadingDM, setLoadingDM] = useState(true);

  const [locations, setLocations] = useState([]);
  const [loadingLocations, setLoadingLocations] = useState(true);
  const [error, setError] = useState("");

  const [selectedDate, setSelectedDate] = useState(todayStr());
  const [viewMonth, setViewMonth] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  // ── Fetch the delivery man (header context + phone number) ───────────────
  useEffect(() => {
    if (!token) {
      navigate("/login");
      return;
    }
    setLoadingDM(true);
    fetch(`${API_BASE}/api/delivery-men/${id}`, { headers })
      .then((r) => {
        if (r.status === 401 || r.status === 403) {
          navigate("/login");
          return null;
        }
        if (!r.ok)
          throw new Error(`Failed to load delivery man (HTTP ${r.status})`);
        return r.json();
      })
      .then((dm) => setDeliveryMan(dm))
      .catch((err) => setError(err.message || "Could not load delivery man."))
      .finally(() => setLoadingDM(false));
  }, [id]);

  // ── Fetch full location history once we know the phone number ────────────
  useEffect(() => {
    if (!deliveryMan?.phoneNumber) return;
    setLoadingLocations(true);
    fetch(
      `${API_BASE}/api/delivery-men/${encodeURIComponent(deliveryMan.phoneNumber)}/locations`,
      {
        headers,
      },
    )
      .then((r) => {
        if (!r.ok)
          throw new Error(`Failed to load trip history (HTTP ${r.status})`);
        return r.json();
      })
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setLocations(list);
        // Default the calendar to the most recent day that actually has data
        if (list.length > 0) {
          const latest = [...list].sort(
            (a, b) => new Date(b.recordedAt) - new Date(a.recordedAt),
          )[0];
          const d = new Date(latest.recordedAt);
          setSelectedDate(toDateStr(d));
          setViewMonth({ year: d.getFullYear(), month: d.getMonth() });
        }
      })
      .catch((err) => setError(err.message || "Could not load trip history."))
      .finally(() => setLoadingLocations(false));
  }, [deliveryMan]);

  // ── Theme ──────────────────────────────────────────────────────────────
  const panelBg = darkMode ? "#0B1929" : "#ffffff";
  const pageBg = darkMode ? "#060f1a" : "#f0f4f8";
  const textPrimary = darkMode ? "#f8fafc" : "#0B1929";
  const textMuted = darkMode ? "#8FA3B1" : "#64748b";
  const border = darkMode ? "#1E3448" : "#e2e8f0";
  const inputBg = darkMode ? "#0d1f30" : "#f8fafc";
  const listHover = darkMode ? "#1E3448" : "#f8fafc";
  const amber = "#F5A623";

  // ── Which days actually have recorded pings ───────────────────────────────
  const daysWithData = useMemo(() => {
    const set = new Set();
    locations.forEach((loc) => {
      if (loc.recordedAt) set.add(loc.recordedAt.slice(0, 10));
    });
    return set;
  }, [locations]);

  // ── Points for the selected day, sorted chronologically ───────────────────
  const dayPoints = useMemo(() => {
    return locations
      .filter((loc) => (loc.recordedAt || "").slice(0, 10) === selectedDate)
      .sort((a, b) => new Date(a.recordedAt) - new Date(b.recordedAt));
  }, [locations, selectedDate]);

  const positions = useMemo(
    () => dayPoints.map((p) => [p.latitude, p.longitude]),
    [dayPoints],
  );

  // ── Trip stats for the selected day ───────────────────────────────────────
  const stats = useMemo(() => {
    if (dayPoints.length === 0) {
      return {
        distanceKm: 0,
        durationSeconds: 0,
        pointCount: 0,
        avgSpeedKmh: 0,
        start: null,
        end: null,
      };
    }
    let distanceKm = 0;
    for (let i = 1; i < dayPoints.length; i++) {
      distanceKm += haversineKm(
        dayPoints[i - 1].latitude,
        dayPoints[i - 1].longitude,
        dayPoints[i].latitude,
        dayPoints[i].longitude,
      );
    }
    const start = dayPoints[0].recordedAt;
    const end = dayPoints[dayPoints.length - 1].recordedAt;
    const durationSeconds = (new Date(end) - new Date(start)) / 1000;
    const avgSpeedKmh =
      durationSeconds > 0 ? distanceKm / (durationSeconds / 3600) : 0;
    return {
      distanceKm,
      durationSeconds,
      pointCount: dayPoints.length,
      avgSpeedKmh,
      start,
      end,
    };
  }, [dayPoints]);

  // ── Calendar navigation ────────────────────────────────────────────────────
  const goPrevMonth = () =>
    setViewMonth(({ year, month }) =>
      month === 0 ? { year: year - 1, month: 11 } : { year, month: month - 1 },
    );
  const goNextMonth = () =>
    setViewMonth(({ year, month }) =>
      month === 11 ? { year: year + 1, month: 0 } : { year, month: month + 1 },
    );

  const shiftSelectedDay = (deltaDays) => {
    const d = new Date(selectedDate + "T00:00:00");
    d.setDate(d.getDate() + deltaDays);
    const next = toDateStr(d);
    setSelectedDate(next);
    setViewMonth({ year: d.getFullYear(), month: d.getMonth() });
  };

  const weeks = useMemo(
    () => buildMonthMatrix(viewMonth.year, viewMonth.month),
    [viewMonth],
  );

  const selectedDateLabel = useMemo(() => {
    const d = new Date(selectedDate + "T00:00:00");
    return d.toLocaleDateString("en-GB", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  }, [selectedDate]);

  return (
    <div
      className="flex flex-col h-screen w-screen overflow-hidden"
      style={{ fontFamily: "'Inter', sans-serif", background: pageBg }}
    >
      {/* ══════════════ TOP BAR ══════════════ */}

      <TopBar panelBg={panelBg} border={border} />

      {/* ══════════════ BODY ══════════════ */}

      <div className="flex flex-1 overflow-hidden">
        {/* ── Left icon sidebar ── */}

        <SideBar />

        {/* ── Main content ── */}
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-7xl mx-auto px-8 py-10">
            {/* Back link */}
            <button
              onClick={() => navigate("/dashboard")}
              className="flex items-center gap-1.5 text-sm mb-6 transition hover:text-[#F5A623]"
              style={{ color: textMuted }}
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 19l-7-7 7-7"
                />
              </svg>
              Back to Dashboard
            </button>

            {/* Heading */}
            <div className="mb-8">
              <h1
                className="text-3xl font-bold leading-tight"
                style={{ fontFamily: "'Syne', sans-serif", color: textPrimary }}
              >
                Daily trip
              </h1>
              <p className="text-sm mt-2" style={{ color: textMuted }}>
                {loadingDM
                  ? "Loading delivery man..."
                  : deliveryMan
                    ? `${deliveryMan.fullName} · ${deliveryMan.phoneNumber}`
                    : "Delivery man not found"}
              </p>
            </div>

            {error && (
              <div className="mb-6 px-4 py-3.5 bg-red-50 border border-red-200 rounded-2xl">
                <p className="text-sm text-red-600">{error}</p>
              </div>
            )}

            {/* ── Stats row ── */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
              <StatCard
                label="Distance covered"
                value={`${stats.distanceKm.toFixed(1)} km`}
                textPrimary={textPrimary}
                textMuted={textMuted}
                panelBg={panelBg}
                border={border}
              />
              <StatCard
                label="Active duration"
                value={formatDuration(stats.durationSeconds)}
                textPrimary={textPrimary}
                textMuted={textMuted}
                panelBg={panelBg}
                border={border}
              />
              <StatCard
                label="GPS pings"
                value={stats.pointCount}
                textPrimary={textPrimary}
                textMuted={textMuted}
                panelBg={panelBg}
                border={border}
              />
              <StatCard
                label="Avg. speed"
                value={`${stats.avgSpeedKmh.toFixed(1)} km/h`}
                textPrimary={textPrimary}
                textMuted={textMuted}
                panelBg={panelBg}
                border={border}
              />
            </div>

            {/* ── Calendar + Map layout ── */}
            <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-5">
              {/* Calendar panel */}
              <div
                className="rounded-2xl border p-4 flex flex-col gap-4"
                style={{ background: panelBg, borderColor: border }}
              >
                {/* Month nav */}
                <div className="flex items-center justify-between">
                  <button
                    onClick={goPrevMonth}
                    className="w-7 h-7 rounded-lg flex items-center justify-center transition hover:bg-[#F5A623]/10"
                    style={{ color: textMuted }}
                  >
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M15 19l-7-7 7-7"
                      />
                    </svg>
                  </button>
                  <span
                    className="text-sm font-semibold"
                    style={{
                      color: textPrimary,
                      fontFamily: "'Syne', sans-serif",
                    }}
                  >
                    {MONTH_NAMES[viewMonth.month]} {viewMonth.year}
                  </span>
                  <button
                    onClick={goNextMonth}
                    className="w-7 h-7 rounded-lg flex items-center justify-center transition hover:bg-[#F5A623]/10"
                    style={{ color: textMuted }}
                  >
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 5l7 7-7 7"
                      />
                    </svg>
                  </button>
                </div>

                {/* Weekday labels */}
                <div className="grid grid-cols-7 gap-1">
                  {WEEKDAYS.map((w) => (
                    <div
                      key={w}
                      className="text-center text-[10px] font-medium"
                      style={{ color: textMuted }}
                    >
                      {w}
                    </div>
                  ))}
                </div>

                {/* Day grid */}
                <div className="flex flex-col gap-1">
                  {weeks.map((week, wi) => (
                    <div key={wi} className="grid grid-cols-7 gap-1">
                      {week.map((day, di) => {
                        if (!day) return <div key={di} />;
                        const dateStr = toDateStr(day);
                        const isSelected = dateStr === selectedDate;
                        const isToday = dateStr === todayStr();
                        const hasData = daysWithData.has(dateStr);
                        const isFuture = dateStr > todayStr();

                        return (
                          <button
                            key={di}
                            disabled={isFuture}
                            onClick={() => setSelectedDate(dateStr)}
                            className="relative aspect-square rounded-lg flex items-center justify-center text-xs font-medium transition disabled:opacity-30 disabled:cursor-not-allowed"
                            style={{
                              background: isSelected ? amber : "transparent",
                              color: isSelected
                                ? "#0B1929"
                                : isFuture
                                  ? textMuted
                                  : textPrimary,
                              border:
                                isToday && !isSelected
                                  ? `1.5px solid ${amber}`
                                  : "1.5px solid transparent",
                            }}
                            onMouseEnter={(e) => {
                              if (!isSelected && !isFuture)
                                e.currentTarget.style.background = listHover;
                            }}
                            onMouseLeave={(e) => {
                              if (!isSelected)
                                e.currentTarget.style.background =
                                  "transparent";
                            }}
                          >
                            {day.getDate()}
                            {hasData && !isSelected && (
                              <span
                                className="absolute bottom-0.5 w-1 h-1 rounded-full"
                                style={{ background: amber }}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>

                {/* Legend */}
                <div
                  className="flex items-center gap-2 pt-1"
                  style={{ borderTop: `1px solid ${border}` }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full mt-3"
                    style={{ background: amber }}
                  />
                  <span
                    className="text-[10px] pt-3"
                    style={{ color: textMuted }}
                  >
                    Day with recorded trip data
                  </span>
                </div>

                {/* Selected day + quick nav */}
                <div
                  className="rounded-xl p-3 flex items-center justify-between"
                  style={{ background: inputBg }}
                >
                  <button
                    onClick={() => shiftSelectedDay(-1)}
                    className="w-6 h-6 rounded-md flex items-center justify-center transition hover:bg-[#F5A623]/10"
                    style={{ color: textMuted }}
                  >
                    <svg
                      className="w-3.5 h-3.5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M15 19l-7-7 7-7"
                      />
                    </svg>
                  </button>
                  <div className="text-center px-2">
                    <p
                      className="text-[11px] font-semibold"
                      style={{ color: textPrimary }}
                    >
                      {selectedDateLabel}
                    </p>
                  </div>
                  <button
                    onClick={() => shiftSelectedDay(1)}
                    disabled={selectedDate >= todayStr()}
                    className="w-6 h-6 rounded-md flex items-center justify-center transition hover:bg-[#F5A623]/10 disabled:opacity-30 disabled:cursor-not-allowed"
                    style={{ color: textMuted }}
                  >
                    <svg
                      className="w-3.5 h-3.5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 5l7 7-7 7"
                      />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Map panel */}
              <div
                className="rounded-2xl border overflow-hidden relative"
                style={{
                  background: panelBg,
                  borderColor: border,
                  minHeight: 520,
                }}
              >
                {loadingLocations ? (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-6 h-6 border-2 border-[#F5A623] border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : dayPoints.length === 0 ? (
                  <div
                    className="absolute inset-0 flex flex-col items-center justify-center gap-2 z-[500]"
                    style={{ background: panelBg }}
                  >
                    <svg
                      className="w-10 h-10"
                      style={{ color: textMuted }}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7"
                      />
                    </svg>
                    <p className="text-sm" style={{ color: textMuted }}>
                      No trip recorded for {selectedDateLabel}
                    </p>
                  </div>
                ) : null}

                <MapContainer
                  center={[34.0, 9.0]}
                  zoom={6}
                  style={{ width: "100%", height: "100%", minHeight: 520 }}
                  zoomControl={false}
                >
                  {/*   
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                    url={
                      darkMode
                        ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                        : "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
                    }
                        
                  /> */}
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                    url={
                      darkMode
                        ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png?key=cb1_3sg3_1_ef0db68aa72ee0bef74c9106"
                        : "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png?key=cb1_3sg3_1_ef0db68aa72ee0bef74c9106"
                    }
                  />

                  <FitToRoute points={positions} />

                  {positions.length > 1 && (
                    <Polyline
                      positions={positions}
                      color={amber}
                      weight={4}
                      opacity={0.85}
                    />
                  )}

                  {/* Intermediate pings */}
                  {dayPoints.map((p, i) => (
                    <CircleMarker
                      key={i}
                      center={[p.latitude, p.longitude]}
                      radius={4}
                      pathOptions={{
                        color: "#0B1929",
                        weight: 1.5,
                        fillColor: amber,
                        fillOpacity: 0.9,
                      }}
                    >
                      <Popup>
                        <div style={{ fontSize: 12 }}>
                          <strong>{formatTime(p.recordedAt)}</strong>
                          <br />
                          {p.latitude.toFixed(5)}, {p.longitude.toFixed(5)}
                        </div>
                      </Popup>
                    </CircleMarker>
                  ))}

                  {/* Start / end flags */}
                  {dayPoints.length > 0 && (
                    <Marker position={positions[0]} icon={startIcon}>
                      <Popup>
                        <div style={{ fontSize: 12 }}>
                          <strong>Trip start</strong>
                          <br />
                          {formatTime(dayPoints[0].recordedAt)}
                        </div>
                      </Popup>
                    </Marker>
                  )}
                  {dayPoints.length > 1 && (
                    <Marker
                      position={positions[positions.length - 1]}
                      icon={endIcon}
                    >
                      <Popup>
                        <div style={{ fontSize: 12 }}>
                          <strong>Last known position</strong>
                          <br />
                          {formatTime(
                            dayPoints[dayPoints.length - 1].recordedAt,
                          )}
                        </div>
                      </Popup>
                    </Marker>
                  )}
                </MapContainer>

                {/* Day summary badge */}
                {dayPoints.length > 0 && (
                  <div
                    className="absolute top-4 left-4 px-3 py-2 rounded-xl z-[1000] flex items-center gap-3"
                    style={{
                      background: "#0B1929",
                      border: "1px solid #1E3448",
                    }}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-green-500" />
                      <span className="text-white text-xs font-semibold">
                        {formatTime(stats.start)}
                      </span>
                    </div>
                    <span className="text-[#8FA3B1] text-xs">→</span>
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-red-500" />
                      <span className="text-white text-xs font-semibold">
                        {formatTime(stats.end)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Small stat card ─────────────────────────────────────────────────────
function StatCard({ label, value, textPrimary, textMuted, panelBg, border }) {
  return (
    <div
      className="rounded-2xl border p-4"
      style={{ background: panelBg, borderColor: border }}
    >
      <p className="text-[11px] font-medium mb-1" style={{ color: textMuted }}>
        {label}
      </p>
      <p
        className="text-xl font-bold"
        style={{ color: textPrimary, fontFamily: "'Syne', sans-serif" }}
      >
        {value}
      </p>
    </div>
  );
}
