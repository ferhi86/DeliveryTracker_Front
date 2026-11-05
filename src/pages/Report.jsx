import { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import TopBar from "./TopBar";
import SideBar from "./SideBar";
import { useTheme } from "../context/ThemeContext.jsx";
import {
  MapContainer,
  TileLayer,
  Polyline,
  CircleMarker,
  useMap,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import emblem from "../assets/icons/emblem.svg";
const API_BASE = import.meta.env.VITE_API_BASE;

// ── Call type visual config (same palette as CallLogsPage) ───────────────────
const CALL_TYPES = {
  INCOMING: {
    label: "Incoming",
    color: "#22c55e",
    bg: "rgba(34,197,94,0.12)",
    icon: "M7 7l10 10M17 7v10H7",
  },
  OUTGOING: {
    label: "Outgoing",
    color: "#3b82f6",
    bg: "rgba(59,130,246,0.12)",
    icon: "M17 7L7 17M7 7v10h10",
  },
  MISSED: {
    label: "Missed",
    color: "#ef4444",
    bg: "rgba(239,68,68,0.12)",
    icon: "M6 18L18 6M6 6l12 12",
  },
  REJECTED: {
    label: "Rejected",
    color: "#f97316",
    bg: "rgba(249,115,22,0.12)",
    icon: "M18.364 5.636a9 9 0 11-12.728 0M12 3v9",
  },
  VOICEMAIL: {
    label: "Voicemail",
    color: "#a855f7",
    bg: "rgba(168,85,247,0.12)",
    icon: "M12 18.5a4 4 0 100-8 4 4 0 000 8zm0 0v2m-6-9a6 6 0 1112 0",
  },
};
const callTypeMeta = (type) =>
  CALL_TYPES[type] || {
    label: type || "Unknown",
    color: "#8FA3B1",
    bg: "rgba(143,163,177,0.12)",
    icon: "M12 9v3m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  };

const AMBER = "#F5A623";
const NAVY = "#0B1929";

// ── Helpers ──────────────────────────────────────────────────────────────────
const formatDuration = (seconds) => {
  const s = Number(seconds) || 0;
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem > 0 ? `${m}m ${rem}s` : `${m}m`;
};

const formatLongDuration = (totalSeconds) => {
  const s = Math.max(0, Math.round(totalSeconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return `${s}s`;
};

const fmtDate = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "—";
const fmtTime = (iso) =>
  iso
    ? new Date(iso).toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";
const fmtDay = (dayStr) =>
  new Date(dayStr + "T00:00:00").toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

const inRange = (iso, from, to) => {
  if (!iso) return true;
  const day = iso.slice(0, 10);
  if (from && day < from) return false;
  if (to && day > to) return false;
  return true;
};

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

function FitBounds({ points }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) map.setView(points[0], 14);
    else map.fitBounds(L.latLngBounds(points), { padding: [24, 24] });
  }, [points, map]);
  return null;
}

// ═══════════════════════════════════════════════════════════════════════════
//  REPORT PAGE
// ═══════════════════════════════════════════════════════════════════════════
export default function Report() {
  const navigate = useNavigate();
  const token = localStorage.getItem("token");
  const headers = { Authorization: `Bearer ${token}` };
  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  })();

  const { darkMode, setDarkMode } = useTheme();

  // ── Form state ─────────────────────────────────────────────────────────────
  const [reportType, setReportType] = useState("CALLS"); // "CALLS" | "LOCATIONS"
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [search, setSearch] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedDM, setSelectedDM] = useState(null);

  // ── Data ───────────────────────────────────────────────────────────────────
  const [deliveryMen, setDeliveryMen] = useState([]);
  const [loadingDMs, setLoadingDMs] = useState(true);
  const [calls, setCalls] = useState([]);
  const [locations, setLocations] = useState([]);
  const [loadingData, setLoadingData] = useState(false);
  const [error, setError] = useState("");

  const generatedAt = useRef(new Date());

  // ── Load delivery men for the search bar ──────────────────────────────────
  useEffect(() => {
    if (!token) {
      navigate("/login");
      return;
    }
    fetch(`${API_BASE}/api/delivery-men`, { headers })
      .then((r) => {
        if (r.status === 401 || r.status === 403) {
          navigate("/login");
          return null;
        }
        if (!r.ok)
          throw new Error(`Failed to load delivery men (HTTP ${r.status})`);
        return r.json();
      })
      .then((list) => list && setDeliveryMen(Array.isArray(list) ? list : []))
      .catch((e) => setError(e.message))
      .finally(() => setLoadingDMs(false));
  }, []);

  // ── Load the dataset for the selected delivery man + report type ──────────
  useEffect(() => {
    if (!selectedDM?.phoneNumber) return;
    const phone = encodeURIComponent(selectedDM.phoneNumber);
    const url =
      reportType === "CALLS"
        ? `${API_BASE}/api/delivery-men/${phone}/call-logs`
        : `${API_BASE}/api/delivery-men/${phone}/locations`;

    setLoadingData(true);
    setError("");
    fetch(url, { headers })
      .then((r) => {
        if (r.status === 401 || r.status === 403) {
          navigate("/login");
          return null;
        }
        if (!r.ok)
          throw new Error(
            `Failed to load ${reportType === "CALLS" ? "call logs" : "locations"} (HTTP ${r.status})`,
          );
        return r.json();
      })
      .then((data) => {
        if (data === null) return;
        const list = Array.isArray(data) ? data : [];
        if (reportType === "CALLS") setCalls(list);
        else setLocations(list);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoadingData(false));
  }, [selectedDM, reportType]);

  // ── Theme (page chrome only — the report sheet is always white for print) ──
  const panelBg = darkMode ? NAVY : "#ffffff";
  const pageBg = darkMode ? "#060f1a" : "#f0f4f8";
  const textPrimary = darkMode ? "#f8fafc" : NAVY;
  const textMuted = darkMode ? "#8FA3B1" : "#64748b";
  const border = darkMode ? "#1E3448" : "#e2e8f0";
  const inputBg = darkMode ? "#0d1f30" : "#f8fafc";

  // ── Search suggestions ────────────────────────────────────────────────────
  const suggestions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return deliveryMen.slice(0, 8);
    return deliveryMen
      .filter(
        (dm) =>
          dm.fullName?.toLowerCase().includes(q) || dm.phoneNumber?.includes(q),
      )
      .slice(0, 8);
  }, [search, deliveryMen]);

  const pickDM = (dm) => {
    setSelectedDM(dm);
    setSearch("");
    setDropdownOpen(false);
  };

  // ── Call-log report data ──────────────────────────────────────────────────
  const filteredCalls = useMemo(
    () =>
      calls
        .filter((c) => inRange(c.calledAt, dateFrom, dateTo))
        .sort((a, b) => new Date(b.calledAt) - new Date(a.calledAt)),
    [calls, dateFrom, dateTo],
  );

  const callStats = useMemo(() => {
    const byType = {};
    let totalDuration = 0;
    filteredCalls.forEach((c) => {
      byType[c.callType] = (byType[c.callType] || 0) + 1;
      totalDuration += Number(c.durationSeconds) || 0;
    });
    return { total: filteredCalls.length, byType, totalDuration };
  }, [filteredCalls]);

  // ── Location report data ──────────────────────────────────────────────────
  const filteredLocations = useMemo(
    () =>
      locations
        .filter((l) => inRange(l.recordedAt, dateFrom, dateTo))
        .sort((a, b) => new Date(a.recordedAt) - new Date(b.recordedAt)),
    [locations, dateFrom, dateTo],
  );

  const dailyRows = useMemo(() => {
    const byDay = new Map();
    filteredLocations.forEach((l) => {
      const day = l.recordedAt.slice(0, 10);
      if (!byDay.has(day)) byDay.set(day, []);
      byDay.get(day).push(l);
    });
    return [...byDay.entries()].map(([day, pts]) => {
      let km = 0;
      for (let i = 1; i < pts.length; i++) {
        km += haversineKm(
          pts[i - 1].latitude,
          pts[i - 1].longitude,
          pts[i].latitude,
          pts[i].longitude,
        );
      }
      const first = pts[0].recordedAt;
      const last = pts[pts.length - 1].recordedAt;
      return {
        day,
        pings: pts.length,
        km,
        first,
        last,
        seconds: (new Date(last) - new Date(first)) / 1000,
        positions: pts.map((p) => [p.latitude, p.longitude]),
      };
    });
  }, [filteredLocations]);

  const locStats = useMemo(() => {
    const km = dailyRows.reduce((s, d) => s + d.km, 0);
    return {
      pings: filteredLocations.length,
      km,
      days: dailyRows.length,
      avgKm: dailyRows.length ? km / dailyRows.length : 0,
      first: filteredLocations[0]?.recordedAt,
      last: filteredLocations[filteredLocations.length - 1]?.recordedAt,
    };
  }, [filteredLocations, dailyRows]);

  const allPositions = useMemo(
    () => filteredLocations.map((l) => [l.latitude, l.longitude]),
    [filteredLocations],
  );

  const periodLabel =
    dateFrom || dateTo
      ? `${dateFrom ? fmtDay(dateFrom) : "Beginning"} → ${dateTo ? fmtDay(dateTo) : "Today"}`
      : "All time";

  const reportTitle =
    reportType === "CALLS" ? "Call Logs Report" : "Locations Report";

  const handlePrint = () => {
    const prevTitle = document.title;
    document.title = `${reportTitle} - ${selectedDM?.fullName || ""}`.trim();
    window.print();
    document.title = prevTitle;
  };

  const hasData =
    reportType === "CALLS"
      ? filteredCalls.length > 0
      : filteredLocations.length > 0;

  return (
    <div
      className="print-reset flex flex-col h-screen w-screen overflow-hidden"
      style={{ fontFamily: "'Inter', sans-serif", background: pageBg }}
    >
      {/* ══════════════ TOP BAR ══════════════ */}

      <TopBar panelBg={panelBg} border={border} />

      <div className="print-reset flex flex-1 overflow-hidden">
        {/* ── Left sidebar ── */}

        <SideBar />

        {/* ── Main content ── */}

        <div className="print-reset flex-1 overflow-y-auto">
          <div className="max-w-5xl mx-auto px-8 py-10">
            {/* Heading */}
            <div className="no-print mb-8">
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
              <h1
                className="text-3xl font-bold leading-tight"
                style={{ fontFamily: "'Syne', sans-serif", color: textPrimary }}
              >
                Reports
              </h1>
              <p className="text-sm mt-2" style={{ color: textMuted }}>
                Generate a printable call logs or locations report for a
                delivery man.
              </p>
            </div>

            {/* ══════════ FORM ══════════ */}
            <div
              className="no-print rounded-2xl border p-5 mb-6 flex flex-col gap-5"
              style={{ background: panelBg, borderColor: border }}
            >
              {/* Report type */}
              <div>
                <p
                  className="text-[11px] font-medium mb-2"
                  style={{ color: textMuted }}
                >
                  Report type
                </p>
                <div className="flex flex-wrap gap-3">
                  {[
                    { value: "CALLS", label: "Call logs" },
                    { value: "LOCATIONS", label: "Locations" },
                  ].map((opt) => {
                    const active = reportType === opt.value;
                    return (
                      <label
                        key={opt.value}
                        className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl border cursor-pointer text-sm font-medium transition"
                        style={{
                          background: active
                            ? "rgba(245,166,35,0.10)"
                            : inputBg,
                          borderColor: active ? AMBER : border,
                          color: active ? AMBER : textPrimary,
                        }}
                      >
                        <input
                          type="radio"
                          name="reportType"
                          value={opt.value}
                          checked={active}
                          onChange={() => setReportType(opt.value)}
                          className="w-4 h-4 cursor-pointer accent-[#F5A623]"
                        />
                        {opt.label}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-end gap-3">
                {/* From */}
                <div className="flex-1 min-w-[160px]">
                  <label
                    className="block text-[11px] font-medium mb-1.5"
                    style={{ color: textMuted }}
                  >
                    From
                  </label>
                  <input
                    type="date"
                    value={dateFrom}
                    max={dateTo || undefined}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border text-sm focus:outline-none focus:border-[#F5A623] focus:ring-2 focus:ring-[#F5A623]/20 transition"
                    style={{
                      background: inputBg,
                      borderColor: border,
                      color: textPrimary,
                    }}
                  />
                </div>
                {/* To */}
                <div className="flex-1 min-w-[160px]">
                  <label
                    className="block text-[11px] font-medium mb-1.5"
                    style={{ color: textMuted }}
                  >
                    To
                  </label>
                  <input
                    type="date"
                    value={dateTo}
                    min={dateFrom || undefined}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border text-sm focus:outline-none focus:border-[#F5A623] focus:ring-2 focus:ring-[#F5A623]/20 transition"
                    style={{
                      background: inputBg,
                      borderColor: border,
                      color: textPrimary,
                    }}
                  />
                </div>

                {/* Delivery man search */}
                <div className="flex-[2] min-w-[240px] relative">
                  <label
                    className="block text-[11px] font-medium mb-1.5"
                    style={{ color: textMuted }}
                  >
                    Delivery man
                  </label>
                  {selectedDM ? (
                    <div
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border"
                      style={{ background: inputBg, borderColor: AMBER }}
                    >
                      <div className="min-w-0">
                        <p
                          className="text-sm font-semibold truncate"
                          style={{ color: textPrimary }}
                        >
                          {selectedDM.fullName}
                        </p>
                        <p
                          className="text-[10px] font-mono"
                          style={{ color: textMuted }}
                        >
                          {selectedDM.phoneNumber}
                        </p>
                      </div>
                      <button
                        onClick={() => setSelectedDM(null)}
                        className="w-6 h-6 rounded-md flex items-center justify-center transition hover:bg-[#F5A623]/10 flex-shrink-0"
                        style={{ color: textMuted }}
                        aria-label="Clear delivery man"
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
                            d="M6 18L18 6M6 6l12 12"
                          />
                        </svg>
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="relative">
                        <svg
                          className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5"
                          style={{ color: textMuted }}
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                          />
                        </svg>
                        <input
                          type="text"
                          placeholder={
                            loadingDMs
                              ? "Loading..."
                              : "Search by name or phone number..."
                          }
                          value={search}
                          onChange={(e) => {
                            setSearch(e.target.value);
                            setDropdownOpen(true);
                          }}
                          onFocus={() => setDropdownOpen(true)}
                          onBlur={() => setDropdownOpen(false)}
                          className="w-full pl-8 pr-3 py-2 rounded-xl border text-sm focus:outline-none focus:border-[#F5A623] focus:ring-2 focus:ring-[#F5A623]/20 transition"
                          style={{
                            background: inputBg,
                            borderColor: border,
                            color: textPrimary,
                          }}
                        />
                      </div>
                      {dropdownOpen && (
                        <div
                          className="absolute left-0 right-0 top-full mt-1 rounded-xl border shadow-xl overflow-hidden z-50 max-h-64 overflow-y-auto"
                          style={{ background: panelBg, borderColor: border }}
                        >
                          {suggestions.length === 0 ? (
                            <p
                              className="px-3 py-3 text-xs"
                              style={{ color: textMuted }}
                            >
                              No delivery man found
                            </p>
                          ) : (
                            suggestions.map((dm) => (
                              <button
                                key={dm.id}
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  pickDM(dm);
                                }}
                                className="w-full text-left px-3 py-2.5 transition hover:bg-[#F5A623]/10"
                                style={{ borderBottom: `1px solid ${border}` }}
                              >
                                <p
                                  className="text-sm font-medium"
                                  style={{ color: textPrimary }}
                                >
                                  {dm.fullName}
                                </p>
                                <p
                                  className="text-[10px] font-mono"
                                  style={{ color: textMuted }}
                                >
                                  {dm.phoneNumber}
                                </p>
                              </button>
                            ))
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {(dateFrom || dateTo) && (
                  <button
                    onClick={() => {
                      setDateFrom("");
                      setDateTo("");
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-medium border transition hover:opacity-80"
                    style={{ borderColor: border, color: textMuted }}
                  >
                    Clear dates
                  </button>
                )}
              </div>
            </div>

            {error && (
              <div className="no-print mb-6 px-4 py-3.5 bg-red-50 border border-red-200 rounded-2xl">
                <p className="text-sm text-red-600">{error}</p>
              </div>
            )}

            {/* ══════════ REPORT AREA ══════════ */}
            {!selectedDM ? (
              <div
                className="no-print rounded-2xl border border-dashed flex flex-col items-center justify-center py-20 gap-2"
                style={{ borderColor: border }}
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
                    d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
                <p className="text-sm" style={{ color: textMuted }}>
                  Select a delivery man to generate the report
                </p>
              </div>
            ) : loadingData ? (
              <div className="no-print flex items-center justify-center py-20">
                <div className="w-6 h-6 border-2 border-[#F5A623] border-t-transparent rounded-full animate-spin" />
              </div>
            ) : (
              <>
                <div className="no-print flex items-center justify-between mb-3">
                  <p className="text-xs" style={{ color: textMuted }}>
                    {reportTitle} · {periodLabel}
                  </p>
                  <button
                    onClick={handlePrint}
                    disabled={!hasData}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
                    style={{ background: AMBER, color: NAVY }}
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
                        d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
                      />
                    </svg>
                    Print report
                  </button>
                </div>

                {/* ── The printable sheet (always white, independent of dark mode) ── */}
                <div
                  id="print-area"
                  className="rounded-2xl border overflow-hidden"
                  style={{
                    background: "#ffffff",
                    borderColor: "#e2e8f0",
                    color: NAVY,
                  }}
                >
                  <SheetHeader
                    title={reportTitle}
                    period={periodLabel}
                    generatedAt={generatedAt.current}
                    by={user.username || "Manager"}
                  />

                  {!hasData ? (
                    <div className="py-20 text-center">
                      <p className="text-sm text-slate-500">
                        No {reportType === "CALLS" ? "calls" : "location data"}{" "}
                        found for this period.
                      </p>
                    </div>
                  ) : reportType === "CALLS" ? (
                    <CallsReport
                      dm={selectedDM}
                      calls={filteredCalls}
                      stats={callStats}
                    />
                  ) : (
                    <LocationsReport
                      dm={selectedDM}
                      stats={locStats}
                      dailyRows={dailyRows}
                      allPositions={allPositions}
                    />
                  )}

                  <div className="px-8 py-4 text-[10px] text-slate-400 flex justify-between border-t border-slate-100">
                    <span>DeliveryTracker · {reportTitle}</span>
                    <span>
                      {selectedDM.fullName} · {selectedDM.phoneNumber}
                    </span>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Print stylesheet: only the report sheet is printed */}
      <style>{`
        @media print {
          @page { size: A4; margin: 10mm; }
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          body * { visibility: hidden !important; }
          #print-area, #print-area * { visibility: visible !important; }
          #print-area {
            position: absolute !important; left: 0; top: 0; width: 100% !important;
            border: none !important; border-radius: 0 !important; box-shadow: none !important;
          }
          .no-print { display: none !important; }
          .print-reset { height: auto !important; overflow: visible !important; }
          .avoid-break, #print-area tr { break-inside: avoid; }
          #print-area thead { display: table-header-group; }
          .leaflet-control-container { display: none !important; }
        }
      `}</style>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
//  Report sheet pieces
// ═══════════════════════════════════════════════════════════════════════════
function SheetHeader({ title, period, generatedAt, by }) {
  return (
    <div
      className="flex items-center justify-between px-8 py-5"
      style={{ background: NAVY }}
    >
      <div className="flex items-center gap-3">
        <div
          className="w-[80px] h-[80px] rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: AMBER }}
        >
          <svg className="w-full h-full" viewBox="0 0 512 512">
            <image href={emblem} width="512" height="512" />
          </svg>
        </div>
        <div>
          <p
            className="text-white font-bold text-lg leading-tight"
            style={{ fontFamily: "'Syne', sans-serif" }}
          >
            {title}
          </p>
          <p className="text-[11px]" style={{ color: "#8FA3B1" }}>
            Period: {period}
          </p>
        </div>
      </div>
      <div className="text-right">
        <p className="text-[10px]" style={{ color: "#8FA3B1" }}>
          Generated
        </p>
        <p className="text-xs font-semibold" style={{ color: AMBER }}>
          {generatedAt.toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          })}{" "}
          ·{" "}
          {generatedAt.toLocaleTimeString("en-GB", {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </p>
        <p className="text-[10px]" style={{ color: "#8FA3B1" }}>
          by {by}
        </p>
      </div>
    </div>
  );
}

function SectionTitle({ children }) {
  return (
    <p
      className="text-[11px] font-bold uppercase tracking-wider mb-3"
      style={{ color: "#64748b" }}
    >
      {children}
    </p>
  );
}

function DMInfo({ dm }) {
  const rows = [
    { label: "Name", value: dm.fullName },
    { label: "CIN", value: dm.cin },
    { label: "Tel", value: dm.phoneNumber, mono: true },
    { label: "Vehicle", value: dm.vehicleId },
    { label: "Governorate", value: dm.governorate?.name },
  ].filter((r) => r.value);

  return (
    <div className="rounded-xl border border-slate-200 p-5 h-full avoid-break">
      <SectionTitle>Delivery man</SectionTitle>
      <div className="flex flex-col gap-3">
        {rows.map((r) => (
          <div key={r.label}>
            <p className="text-[10px] text-slate-400">{r.label}</p>
            <p
              className={`text-sm font-semibold ${r.mono ? "font-mono" : ""}`}
              style={{ color: NAVY }}
            >
              {r.value}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── CALL LOGS REPORT ─────────────────────────────────────────────────────────
function CallsReport({ dm, calls, stats }) {
  const typeKeys = Object.keys(CALL_TYPES).filter(
    (t) => t !== "VOICEMAIL" || stats.byType.VOICEMAIL,
  );
  const extraTypes = Object.keys(stats.byType).filter((t) => !CALL_TYPES[t]);

  return (
    <div className="p-8 flex flex-col gap-6">
      {/* Part 1 + 2 + 3 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* 1 — Numbers */}
        <div className="rounded-xl border border-slate-200 p-5 avoid-break">
          <SectionTitle>Total calls</SectionTitle>
          <p
            className="text-4xl font-bold mb-5"
            style={{ fontFamily: "'Syne', sans-serif", color: NAVY }}
          >
            {stats.total}
          </p>
          <div className="grid grid-cols-2 gap-3">
            {[...typeKeys, ...extraTypes].map((t) => {
              const meta = callTypeMeta(t);
              return (
                <div
                  key={t}
                  className="rounded-lg px-3 py-2"
                  style={{ background: meta.bg }}
                >
                  <p className="text-[10px] font-medium text-slate-500">
                    {meta.label}
                  </p>
                  <p
                    className="text-lg font-bold"
                    style={{
                      color: meta.color,
                      fontFamily: "'Syne', sans-serif",
                    }}
                  >
                    {stats.byType[t] || 0}
                  </p>
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500 mt-4">
            Total talk time:{" "}
            <span className="font-semibold" style={{ color: NAVY }}>
              {formatLongDuration(stats.totalDuration)}
            </span>
          </p>
        </div>

        {/* 2 — Donut */}
        <div className="rounded-xl border border-slate-200 p-5 avoid-break">
          <SectionTitle>Calls by type</SectionTitle>
          <DonutChart byType={stats.byType} total={stats.total} />
        </div>

        {/* 3 — Delivery man */}
        <DMInfo dm={dm} />
      </div>

      {/* 4 — History */}
      <div>
        <SectionTitle>Call history ({calls.length})</SectionTitle>
        <div className="rounded-xl border border-slate-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ background: NAVY }}>
                {["Tel number", "Date", "Time", "Type", "Duration"].map(
                  (h, i) => (
                    <th
                      key={h}
                      className={`px-4 py-2.5 text-[11px] font-semibold text-white ${i === 4 ? "text-right" : "text-left"}`}
                    >
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {calls.map((c, i) => {
                const meta = callTypeMeta(c.callType);
                return (
                  <tr
                    key={c.id ?? i}
                    className="border-t border-slate-100"
                    style={{ background: i % 2 ? "#f8fafc" : "#ffffff" }}
                  >
                    <td
                      className="px-4 py-2 font-mono text-xs font-semibold"
                      style={{ color: NAVY }}
                    >
                      {c.phoneNumber}
                    </td>
                    <td className="px-4 py-2 text-xs text-slate-600">
                      {fmtDate(c.calledAt)}
                    </td>
                    <td className="px-4 py-2 text-xs text-slate-600">
                      {fmtTime(c.calledAt)}
                    </td>
                    <td className="px-4 py-2">
                      <span
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold"
                        style={{ background: meta.bg, color: meta.color }}
                      >
                        <svg
                          className="w-3 h-3"
                          fill="none"
                          stroke={meta.color}
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2.5}
                            d={meta.icon}
                          />
                        </svg>
                        {meta.label}
                      </span>
                    </td>
                    <td
                      className="px-4 py-2 text-xs text-right font-medium"
                      style={{ color: NAVY }}
                    >
                      {formatDuration(c.durationSeconds)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ── Donut chart (inline SVG, prints crisply) ─────────────────────────────────
function DonutChart({ byType, total }) {
  const size = 150;
  const stroke = 26;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;

  const entries = Object.entries(byType).filter(([, n]) => n > 0);
  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          style={{ transform: "rotate(-90deg)" }}
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth={stroke}
          />
          {total > 0 &&
            entries.map(([type, n]) => {
              const len = (n / total) * c;
              const el = (
                <circle
                  key={type}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  fill="none"
                  stroke={callTypeMeta(type).color}
                  strokeWidth={stroke}
                  strokeDasharray={`${len} ${c - len}`}
                  strokeDashoffset={-offset}
                />
              );
              offset += len;
              return el;
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <p
            className="text-xl font-bold"
            style={{ fontFamily: "'Syne', sans-serif", color: NAVY }}
          >
            {total}
          </p>
          <p className="text-[9px] text-slate-400">calls</p>
        </div>
      </div>

      <div className="w-full flex flex-col gap-1.5">
        {entries.map(([type, n]) => {
          const meta = callTypeMeta(type);
          return (
            <div
              key={type}
              className="flex items-center justify-between text-[11px]"
            >
              <div className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-sm"
                  style={{ background: meta.color }}
                />
                <span className="text-slate-600">{meta.label}</span>
              </div>
              <span className="font-semibold" style={{ color: NAVY }}>
                {n}{" "}
                <span className="text-slate-400 font-normal">
                  ({Math.round((n / total) * 100)}%)
                </span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── LOCATIONS REPORT ─────────────────────────────────────────────────────────
function LocationsReport({ dm, stats, dailyRows, allPositions }) {
  const maxKm = Math.max(...dailyRows.map((d) => d.km), 0.1);

  return (
    <div className="p-8 flex flex-col gap-6">
      {/* Summary + delivery man */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-2 rounded-xl border border-slate-200 p-5 avoid-break">
          <SectionTitle>Activity summary</SectionTitle>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "Distance covered", value: `${stats.km.toFixed(1)} km` },
              { label: "Active days", value: stats.days },
              { label: "Avg. per day", value: `${stats.avgKm.toFixed(1)} km` },
              { label: "GPS pings", value: stats.pings },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-lg px-3 py-3"
                style={{ background: "#f8fafc" }}
              >
                <p className="text-[10px] font-medium text-slate-500 mb-1">
                  {s.label}
                </p>
                <p
                  className="text-lg font-bold"
                  style={{ color: NAVY, fontFamily: "'Syne', sans-serif" }}
                >
                  {s.value}
                </p>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-x-8 gap-y-1 mt-4 text-[11px] text-slate-500">
            <span>
              First ping:{" "}
              <span className="font-semibold" style={{ color: NAVY }}>
                {fmtDate(stats.first)} {fmtTime(stats.first)}
              </span>
            </span>
            <span>
              Last ping:{" "}
              <span className="font-semibold" style={{ color: NAVY }}>
                {fmtDate(stats.last)} {fmtTime(stats.last)}
              </span>
            </span>
          </div>
        </div>
        <DMInfo dm={dm} />
      </div>

      {/* Map */}
      <div className="avoid-break">
        <SectionTitle>Route overview</SectionTitle>
        <div
          className="rounded-xl border border-slate-200 overflow-hidden relative"
          style={{ height: 300 }}
        >
          <MapContainer
            center={[34.0, 9.0]}
            zoom={6}
            style={{ width: "100%", height: "100%" }}
            zoomControl={false}
            scrollWheelZoom={false}
            attributionControl={false}
          >
            <TileLayer url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png?key=cb1_3sg3_1_ef0db68aa72ee0bef74c9106" />

            {/*  <TileLayer url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png" />*/}

            <FitBounds points={allPositions} />
            {dailyRows.map((d) =>
              d.positions.length > 1 ? (
                <Polyline
                  key={d.day}
                  positions={d.positions}
                  color={AMBER}
                  weight={3}
                  opacity={0.85}
                />
              ) : null,
            )}
            {allPositions.length > 0 && (
              <>
                <CircleMarker
                  center={allPositions[0]}
                  radius={6}
                  pathOptions={{
                    color: "#fff",
                    weight: 2,
                    fillColor: "#22c55e",
                    fillOpacity: 1,
                  }}
                />
                <CircleMarker
                  center={allPositions[allPositions.length - 1]}
                  radius={6}
                  pathOptions={{
                    color: "#fff",
                    weight: 2,
                    fillColor: "#ef4444",
                    fillOpacity: 1,
                  }}
                />
              </>
            )}
          </MapContainer>
          <div className="absolute bottom-2 left-2 z-[1000] px-2.5 py-1.5 rounded-lg bg-white/95 border border-slate-200 flex items-center gap-3 text-[10px] text-slate-600">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-green-500" /> First ping
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-red-500" /> Last ping
            </span>
          </div>
        </div>
      </div>

      {/* Distance per day */}
      <div className="rounded-xl border border-slate-200 p-5 avoid-break">
        <SectionTitle>Distance per day (km)</SectionTitle>
        <div className="flex items-end gap-1.5" style={{ height: 120 }}>
          {dailyRows.map((d) => (
            <div
              key={d.day}
              className="flex-1 min-w-0 flex flex-col items-center justify-end h-full"
              title={`${fmtDay(d.day)} — ${d.km.toFixed(1)} km`}
            >
              <div
                className="w-full rounded-t"
                style={{
                  height: `${Math.max(4, (d.km / maxKm) * 100)}%`,
                  background: AMBER,
                }}
              />
            </div>
          ))}
        </div>
        <div className="flex justify-between mt-2 text-[10px] text-slate-400">
          <span>{fmtDay(dailyRows[0].day)}</span>
          <span>{fmtDay(dailyRows[dailyRows.length - 1].day)}</span>
        </div>
      </div>

      {/* Daily breakdown */}
      <div>
        <SectionTitle>Daily breakdown ({dailyRows.length} days)</SectionTitle>
        <div className="rounded-xl border border-slate-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ background: NAVY }}>
                {[
                  "Date",
                  "Start",
                  "End",
                  "Active time",
                  "GPS pings",
                  "Distance",
                ].map((h, i) => (
                  <th
                    key={h}
                    className={`px-4 py-2.5 text-[11px] font-semibold text-white ${i >= 4 ? "text-right" : "text-left"}`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...dailyRows].reverse().map((d, i) => (
                <tr
                  key={d.day}
                  className="border-t border-slate-100"
                  style={{ background: i % 2 ? "#f8fafc" : "#ffffff" }}
                >
                  <td
                    className="px-4 py-2 text-xs font-semibold"
                    style={{ color: NAVY }}
                  >
                    {fmtDay(d.day)}
                  </td>
                  <td className="px-4 py-2 text-xs text-slate-600">
                    {fmtTime(d.first)}
                  </td>
                  <td className="px-4 py-2 text-xs text-slate-600">
                    {fmtTime(d.last)}
                  </td>
                  <td className="px-4 py-2 text-xs text-slate-600">
                    {formatLongDuration(d.seconds)}
                  </td>
                  <td className="px-4 py-2 text-xs text-right text-slate-600">
                    {d.pings}
                  </td>
                  <td
                    className="px-4 py-2 text-xs text-right font-semibold"
                    style={{ color: NAVY }}
                  >
                    {d.km.toFixed(1)} km
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
