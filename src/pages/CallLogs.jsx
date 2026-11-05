import { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import TopBar from "./TopBar.jsx";
import SideBar from "./SideBar.jsx";
import { useTheme } from "../context/ThemeContext.jsx";

const API_BASE = import.meta.env.VITE_API_BASE;
const PAGE_SIZE = 10; // call logs per tab

// ── Call type visual config ──────────────────────────────────────────────
const CALL_TYPES = {
  INCOMING: {
    label: "Incoming",
    color: "#22c55e",
    bg: "rgba(34,197,94,0.12)",
    icon: "M7 7l10 10M17 7v10H7", // arrow pointing in
  },
  OUTGOING: {
    label: "Outgoing",
    color: "#3b82f6",
    bg: "rgba(59,130,246,0.12)",
    icon: "M17 7L7 17M7 7v10h10", // arrow pointing out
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

const formatDuration = (seconds) => {
  const s = Number(seconds) || 0;
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem > 0 ? `${m}m ${rem}s` : `${m}m`;
};

const formatDateTime = (iso) => {
  if (!iso) return { date: "—", time: "—" };
  const d = new Date(iso);
  return {
    date: d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    time: d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }),
  };
};

const isWithinRange = (iso, fromDate, toDate) => {
  if (!iso) return true;
  const day = iso.slice(0, 10); // "YYYY-MM-DD"
  if (fromDate && day < fromDate) return false;
  if (toDate && day > toDate) return false;
  return true;
};

export default function CallLogs() {
  const navigate = useNavigate();
  const { id } = useParams();
  const token = localStorage.getItem("token");
  const headers = { Authorization: `Bearer ${token}` };
  const { darkMode, setDarkMode } = useTheme();

  const [deliveryMan, setDeliveryMan] = useState(null);
  const [loadingDM, setLoadingDM] = useState(true);

  const [calls, setCalls] = useState([]);
  const [loadingCalls, setLoadingCalls] = useState(true);
  const [error, setError] = useState("");

  // ── Filters ────────────────────────────────────────────────────────────
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [phoneFilter, setPhoneFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");

  // ── Pagination (current tab, 1-based) ────────────────────────────────────
  const [page, setPage] = useState(1);

  // ── Fetch the delivery man (for header context + phone number) ───────────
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

  // ── Fetch call logs once we know the delivery man's phone number ─────────
  useEffect(() => {
    if (!deliveryMan?.phoneNumber) return;
    setLoadingCalls(true);
    fetch(
      `${API_BASE}/api/delivery-men/${encodeURIComponent(deliveryMan.phoneNumber)}/call-logs`,
      {
        headers,
      },
    )
      .then((r) => {
        if (!r.ok)
          throw new Error(`Failed to load call logs (HTTP ${r.status})`);
        return r.json();
      })
      .then((data) => setCalls(Array.isArray(data) ? data : []))
      .catch((err) => setError(err.message || "Could not load call logs."))
      .finally(() => setLoadingCalls(false));
  }, [deliveryMan]);

  // ── Theme ──────────────────────────────────────────────────────────────
  const panelBg = darkMode ? "#0B1929" : "#ffffff";
  const pageBg = darkMode ? "#060f1a" : "#f0f4f8";
  const textPrimary = darkMode ? "#f8fafc" : "#0B1929";
  const textMuted = darkMode ? "#8FA3B1" : "#64748b";
  const border = darkMode ? "#1E3448" : "#e2e8f0";
  const inputBg = darkMode ? "#0d1f30" : "#f8fafc";
  const amber = "#F5A623";

  // ── Filtering + sorting ───────────────────────────────────────────────
  const filteredCalls = useMemo(() => {
    return calls
      .filter((c) => isWithinRange(c.calledAt, dateFrom, dateTo))
      .filter((c) =>
        phoneFilter
          ? (c.phoneNumber || "")
              .toLowerCase()
              .includes(phoneFilter.toLowerCase())
          : true,
      )
      .filter((c) => (typeFilter === "ALL" ? true : c.callType === typeFilter))
      .sort((a, b) => new Date(b.calledAt) - new Date(a.calledAt));
  }, [calls, dateFrom, dateTo, phoneFilter, typeFilter]);

  // ── Pagination ─────────────────────────────────────────────────────────
  const totalPages = Math.max(1, Math.ceil(filteredCalls.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedCalls = useMemo(
    () =>
      filteredCalls.slice(
        (currentPage - 1) * PAGE_SIZE,
        currentPage * PAGE_SIZE,
      ),
    [filteredCalls, currentPage],
  );

  // Back to the first tab whenever the filters change
  useEffect(() => {
    setPage(1);
  }, [dateFrom, dateTo, phoneFilter, typeFilter]);

  // Compact list of tab numbers: 1 … 4 5 6 … 12
  const pageTabs = useMemo(() => {
    if (totalPages <= 7)
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    const set = new Set([
      1,
      totalPages,
      currentPage - 1,
      currentPage,
      currentPage + 1,
    ]);
    const nums = [...set]
      .filter((n) => n >= 1 && n <= totalPages)
      .sort((a, b) => a - b);
    const out = [];
    nums.forEach((n, i) => {
      if (i > 0 && n - nums[i - 1] > 1) out.push("…");
      out.push(n);
    });
    return out;
  }, [totalPages, currentPage]);

  // ── Stats ──────────────────────────────────────────────────────────────
  const stats = useMemo(() => {
    const total = filteredCalls.length;
    const totalDuration = filteredCalls.reduce(
      (sum, c) => sum + (Number(c.durationSeconds) || 0),
      0,
    );
    const byType = filteredCalls.reduce((acc, c) => {
      acc[c.callType] = (acc[c.callType] || 0) + 1;
      return acc;
    }, {});
    return {
      total,
      avgDuration: total > 0 ? Math.round(totalDuration / total) : 0,
      totalDuration,
      byType,
    };
  }, [filteredCalls]);

  const clearFilters = () => {
    setDateFrom("");
    setDateTo("");
    setPhoneFilter("");
    setTypeFilter("ALL");
  };

  const hasActiveFilters =
    dateFrom || dateTo || phoneFilter || typeFilter !== "ALL";

  return (
    <div
      className="flex flex-col h-screen w-screen overflow-hidden"
      style={{ fontFamily: "'Inter', sans-serif", background: pageBg }}
    >
      {/* ══════════════ TOP BAR ══════════════ */}

      <TopBar panelBg={panelBg} border={border} />

      {/* ══════════════ BODY ══════════════ */}

      <div className="flex flex-1 overflow-hidden">
        {/* ── Left sidebar ── */}
        <SideBar />

        {/* ── Main content ── */}
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-5xl mx-auto px-8 py-10">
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
            <div className="mb-8 flex items-start justify-between flex-wrap gap-3">
              <div>
                <h1
                  className="text-3xl font-bold leading-tight"
                  style={{
                    fontFamily: "'Syne', sans-serif",
                    color: textPrimary,
                  }}
                >
                  Call history
                </h1>
                <p className="text-sm mt-2" style={{ color: textMuted }}>
                  {loadingDM
                    ? "Loading delivery man..."
                    : deliveryMan
                      ? `${deliveryMan.fullName} · ${deliveryMan.phoneNumber}`
                      : "Delivery man not found"}
                </p>
              </div>
            </div>

            {error && (
              <div className="mb-6 px-4 py-3.5 bg-red-50 border border-red-200 rounded-2xl">
                <p className="text-sm text-red-600">{error}</p>
              </div>
            )}

            {/* ── Stats row ── */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
              <StatCard
                label="Total calls"
                value={stats.total}
                textPrimary={textPrimary}
                textMuted={textMuted}
                panelBg={panelBg}
                border={border}
              />
              <StatCard
                label="Incoming"
                value={stats.byType.INCOMING || 0}
                accent={CALL_TYPES.INCOMING.color}
                textPrimary={textPrimary}
                textMuted={textMuted}
                panelBg={panelBg}
                border={border}
              />
              <StatCard
                label="Missed"
                value={stats.byType.MISSED || 0}
                accent={CALL_TYPES.MISSED.color}
                textPrimary={textPrimary}
                textMuted={textMuted}
                panelBg={panelBg}
                border={border}
              />
              <StatCard
                label="Rejected"
                value={stats.byType.REJECTED || 0}
                accent={CALL_TYPES.REJECTED.color}
                textPrimary={textPrimary}
                textMuted={textMuted}
                panelBg={panelBg}
                border={border}
              />
              <StatCard
                label="Outgoing"
                value={stats.byType.OUTGOING || 0}
                accent={CALL_TYPES.OUTGOING.color}
                textPrimary={textPrimary}
                textMuted={textMuted}
                panelBg={panelBg}
                border={border}
              />
              <StatCard
                label="Avg. duration"
                value={formatDuration(stats.avgDuration)}
                textPrimary={textPrimary}
                textMuted={textMuted}
                panelBg={panelBg}
                border={border}
              />
            </div>

            {/* ── Filters bar ── */}
            <div
              className="rounded-2xl border p-4 mb-5 flex flex-wrap items-end gap-3"
              style={{ background: panelBg, borderColor: border }}
            >
              {/* Date range filter */}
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

              {/* Phone filter */}
              <div className="flex-1 min-w-[180px]">
                <label
                  className="block text-[11px] font-medium mb-1.5"
                  style={{ color: textMuted }}
                >
                  Client phone number
                </label>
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
                    placeholder="Search phone number..."
                    value={phoneFilter}
                    onChange={(e) => setPhoneFilter(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 rounded-xl border text-sm focus:outline-none focus:border-[#F5A623] focus:ring-2 focus:ring-[#F5A623]/20 transition"
                    style={{
                      background: inputBg,
                      borderColor: border,
                      color: textPrimary,
                    }}
                  />
                </div>
              </div>

              {/* Call type filter */}
              <div className="flex-1 min-w-[160px]">
                <label
                  className="block text-[11px] font-medium mb-1.5"
                  style={{ color: textMuted }}
                >
                  Call type
                </label>
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="w-full appearance-none px-3 py-2 rounded-xl border text-sm focus:outline-none focus:border-[#F5A623] focus:ring-2 focus:ring-[#F5A623]/20 transition"
                  style={{
                    background: inputBg,
                    borderColor: border,
                    color: textPrimary,
                  }}
                >
                  <option value="ALL">All types</option>
                  {Object.keys(CALL_TYPES).map((t) => (
                    <option key={t} value={t}>
                      {CALL_TYPES[t].label}
                    </option>
                  ))}
                </select>
              </div>

              {hasActiveFilters && (
                <button
                  onClick={clearFilters}
                  className="px-4 py-2 rounded-xl text-xs font-medium border transition hover:opacity-80"
                  style={{ borderColor: border, color: textMuted }}
                >
                  Clear filters
                </button>
              )}
            </div>

            {/* ── Call logs list ── */}
            <div
              className="rounded-2xl border overflow-hidden"
              style={{ background: panelBg, borderColor: border }}
            >
              {loadingCalls ? (
                <div className="flex items-center justify-center py-16">
                  <div className="w-6 h-6 border-2 border-[#F5A623] border-t-transparent rounded-full animate-spin" />
                </div>
              ) : filteredCalls.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 gap-2">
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
                      d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"
                    />
                  </svg>
                  <p className="text-sm" style={{ color: textMuted }}>
                    {calls.length === 0
                      ? "No calls recorded yet"
                      : "No calls match these filters"}
                  </p>
                </div>
              ) : (
                <div className="divide-y" style={{ borderColor: border }}>
                  {pagedCalls.map((call) => {
                    const meta = callTypeMeta(call.callType);
                    const called = formatDateTime(call.calledAt);
                    return (
                      <div
                        key={call.id}
                        className="flex items-center gap-4 px-5 py-3.5 transition hover:bg-[#F5A623]/5"
                      >
                        {/* Icon */}
                        <div
                          className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
                          style={{ background: meta.bg }}
                        >
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            stroke={meta.color}
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d={meta.icon}
                            />
                          </svg>
                        </div>

                        {/* Phone + type */}
                        <div className="flex-1 min-w-0">
                          <p
                            className="text-sm font-semibold font-mono truncate"
                            style={{ color: textPrimary }}
                          >
                            {call.phoneNumber}
                          </p>
                          <span
                            className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold mt-0.5"
                            style={{ background: meta.bg, color: meta.color }}
                          >
                            {meta.label}
                          </span>
                        </div>

                        {/* Duration */}
                        <div className="text-right flex-shrink-0 w-20">
                          <p
                            className="text-xs font-medium"
                            style={{ color: textPrimary }}
                          >
                            {formatDuration(call.durationSeconds)}
                          </p>
                          <p
                            className="text-[10px]"
                            style={{ color: textMuted }}
                          >
                            duration
                          </p>
                        </div>

                        {/* Date / time */}
                        <div className="text-right flex-shrink-0 w-28">
                          <p
                            className="text-xs font-medium"
                            style={{ color: textPrimary }}
                          >
                            {called.date}
                          </p>
                          <p
                            className="text-[10px]"
                            style={{ color: textMuted }}
                          >
                            {called.time}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {!loadingCalls && filteredCalls.length > 0 && (
              <div className="mt-4 flex flex-col items-center gap-3">
                {totalPages > 1 && (
                  <div className="flex items-center gap-1.5 flex-wrap justify-center">
                    <button
                      onClick={() => setPage(currentPage - 1)}
                      disabled={currentPage === 1}
                      className="w-8 h-8 rounded-lg border flex items-center justify-center transition hover:bg-[#F5A623]/10 disabled:opacity-30 disabled:cursor-not-allowed"
                      style={{
                        background: panelBg,
                        borderColor: border,
                        color: textMuted,
                      }}
                      aria-label="Previous tab"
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

                    {pageTabs.map((n, i) =>
                      n === "…" ? (
                        <span
                          key={`gap-${i}`}
                          className="w-6 text-center text-xs"
                          style={{ color: textMuted }}
                        >
                          …
                        </span>
                      ) : (
                        <button
                          key={n}
                          onClick={() => setPage(n)}
                          className="min-w-[2rem] h-8 px-2 rounded-lg border text-xs font-semibold transition"
                          style={{
                            background: n === currentPage ? amber : panelBg,
                            borderColor: n === currentPage ? amber : border,
                            color: n === currentPage ? "#0B1929" : textPrimary,
                          }}
                        >
                          {n}
                        </button>
                      ),
                    )}

                    <button
                      onClick={() => setPage(currentPage + 1)}
                      disabled={currentPage === totalPages}
                      className="w-8 h-8 rounded-lg border flex items-center justify-center transition hover:bg-[#F5A623]/10 disabled:opacity-30 disabled:cursor-not-allowed"
                      style={{
                        background: panelBg,
                        borderColor: border,
                        color: textMuted,
                      }}
                      aria-label="Next tab"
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
                )}
                <p className="text-xs text-center" style={{ color: textMuted }}>
                  Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                  {Math.min(currentPage * PAGE_SIZE, filteredCalls.length)} of{" "}
                  {filteredCalls.length} calls
                  {filteredCalls.length !== calls.length &&
                    ` (${calls.length} total)`}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Small stat card ─────────────────────────────────────────────────────
function StatCard({
  label,
  value,
  accent,
  textPrimary,
  textMuted,
  panelBg,
  border,
}) {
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
        style={{
          color: accent || textPrimary,
          fontFamily: "'Syne', sans-serif",
        }}
      >
        {value}
      </p>
    </div>
  );
}
