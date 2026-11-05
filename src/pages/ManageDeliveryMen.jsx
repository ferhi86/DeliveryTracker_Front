import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import TopBar from "./TopBar.jsx";
import SideBar from "./SideBar.jsx";
import { useTheme } from "../context/ThemeContext.jsx";

const API_BASE = import.meta.env.VITE_API_BASE;

const statusColor = {
  ACTIVE: "#22c55e",
  ON_DELIVERY: "#F5A623",
  OFFLINE: "#ef4444",
};
const statusLabel = {
  ACTIVE: "Active",
  ON_DELIVERY: "On delivery",
  OFFLINE: "Inactive",
};

// Deterministic pastel color per person, based on their name
const AVATAR_PALETTE = [
  { bg: "#FDE8CC", fg: "#B4650A" }, // amber
  { bg: "#DCEAFB", fg: "#1D5FB4" }, // blue
  { bg: "#E3E1FB", fg: "#5B4FC7" }, // violet
  { bg: "#DDF3E4", fg: "#1F8A4C" }, // green
  { bg: "#FBE1E7", fg: "#C23B60" }, // rose
  { bg: "#E1F3F3", fg: "#1B8A8A" }, // teal
];
const avatarStyle = (name) => {
  const idx =
    name.split("").reduce((a, c) => a + c.charCodeAt(0), 0) %
    AVATAR_PALETTE.length;
  return AVATAR_PALETTE[idx];
};
const initials = (name) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

const PAGE_SIZE_OPTIONS = [10, 25, 50];

export default function ManageDeliveryMen() {
  const navigate = useNavigate();

  const { darkMode, setDarkMode } = useTheme();
  const [search, setSearch] = useState("");
  const [deliveryMen, setDeliveryMen] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [confirmDelete, setConfirmDelete] = useState(null); // holds delivery man being deleted
  const [deleting, setDeleting] = useState(false);
  const [openRegions, setOpenRegions] = useState(null); // id of row whose regions dropdown is open

  const getUser = () => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  };
  const user = getUser();
  const token = localStorage.getItem("token");
  const headers = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  // ── Fetch delivery men ────────────────────────────────────────────────────
  const fetchDeliveryMen = async () => {
    if (!token) {
      navigate("/login");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/delivery-men`, { headers });
      if (res.status === 401 || res.status === 403) {
        navigate("/login");
        return;
      }
      if (!res.ok)
        throw new Error(`Failed to load delivery men (HTTP ${res.status})`);
      const data = await res.json();
      setDeliveryMen(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDeliveryMen();
  }, []);

  // ── Search + pagination ───────────────────────────────────────────────────
  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return deliveryMen;
    return deliveryMen.filter(
      (dm) =>
        dm.fullName.toLowerCase().includes(q) || dm.phoneNumber.includes(q),
    );
  }, [deliveryMen, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageSafe = Math.min(page, totalPages);
  const pageItems = filtered.slice(
    (pageSafe - 1) * pageSize,
    pageSafe * pageSize,
  );

  useEffect(() => {
    setPage(1);
  }, [search, pageSize]);

  // ── Delete ─────────────────────────────────────────────────────────────────
  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(
        `${API_BASE}/api/delivery-men/${confirmDelete.id}`,
        {
          method: "DELETE",
          headers,
        },
      );
      if (!res.ok && res.status !== 204)
        throw new Error(`Delete failed (HTTP ${res.status})`);
      setDeliveryMen((prev) => prev.filter((d) => d.id !== confirmDelete.id));
      setConfirmDelete(null);
    } catch (err) {
      alert(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login");
  };

  // ── Theme ──────────────────────────────────────────────────────────────────
  const panelBg = darkMode ? "#0B1929" : "#ffffff";
  const pageBg = darkMode ? "#060f1a" : "#f0f4f8";
  const textPrimary = darkMode ? "#f8fafc" : "#0B1929";
  const textMuted = darkMode ? "#8FA3B1" : "#64748b";
  const border = darkMode ? "#1E3448" : "#e2e8f0";
  const rowHover = darkMode ? "#131f30" : "#f8fafc";
  const inputBg = darkMode ? "#0d1f30" : "#f8fafc";
  const headBg = darkMode ? "#0d1f30" : "#f8fafc";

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
        <div className="flex-1 flex flex-col overflow-hidden p-6 gap-4">
          {/* Header row — Add button + Search */}
          <div className="flex items-center justify-between flex-shrink-0 gap-4">
            <button
              onClick={() => navigate("/manage/add")}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B1929] text-white text-sm font-semibold hover:bg-[#F5A623] hover:text-[#0B1929] transition-colors"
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
                  d="M12 4v16m8-8H4"
                />
              </svg>
              Add Delivery Man
            </button>

            <div className="relative w-80">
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
                placeholder="Search by name or phone number..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm border focus:outline-none focus:border-[#F5A623] focus:ring-2 focus:ring-[#F5A623]/20 transition"
                style={{
                  background: panelBg,
                  borderColor: border,
                  color: textPrimary,
                }}
              />
            </div>
          </div>

          {/* Table card */}
          <div
            className="flex-1 flex flex-col overflow-hidden rounded-2xl border"
            style={{ background: panelBg, borderColor: border }}
          >
            {/* Loading */}
            {loading && (
              <div className="flex flex-col items-center justify-center flex-1 gap-3">
                <div className="w-7 h-7 border-2 border-[#F5A623] border-t-transparent rounded-full animate-spin" />
                <p className="text-sm" style={{ color: textMuted }}>
                  Loading delivery men...
                </p>
              </div>
            )}

            {/* Error */}
            {!loading && error && (
              <div className="flex flex-col items-center justify-center flex-1 gap-3">
                <p className="text-sm text-red-500">{error}</p>
                <button
                  onClick={fetchDeliveryMen}
                  className="text-xs text-[#F5A623] underline"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Table */}
            {!loading && !error && (
              <>
                <div className="flex-1 overflow-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr
                        style={{
                          background: headBg,
                          borderBottom: `1px solid ${border}`,
                        }}
                      >
                        <th className="w-10 px-4 py-3">
                          <input type="checkbox" className="rounded" />
                        </th>
                        {[
                          "Full Name",
                          "CIN",
                          "Phone Number",
                          "Governorate",
                          "Regions",
                          "Vehicle ID",
                          "Created At",
                          "Status",
                          "Last Activity",
                        ].map((h) => (
                          <th
                            key={h}
                            className="px-3 py-3 text-[11px] font-semibold uppercase tracking-wide whitespace-nowrap"
                            style={{ color: textMuted }}
                          >
                            {h}
                          </th>
                        ))}
                        <th
                          className="px-3 py-3 text-[11px] font-semibold uppercase tracking-wide text-right"
                          style={{ color: textMuted }}
                        >
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {pageItems.length === 0 ? (
                        <tr>
                          <td colSpan={10} className="text-center py-16">
                            <p className="text-sm" style={{ color: textMuted }}>
                              No delivery men found
                            </p>
                          </td>
                        </tr>
                      ) : (
                        pageItems.map((dm) => {
                          const av = avatarStyle(dm.fullName);
                          const regionNames = (
                            dm.delegations ||
                            dm.regions ||
                            []
                          ).map((r) => r.name);
                          const isRegionsOpen = openRegions === dm.id;

                          return (
                            <tr
                              key={dm.id}
                              className="transition-colors"
                              style={{ borderBottom: `1px solid ${border}` }}
                              onMouseEnter={(e) =>
                                (e.currentTarget.style.background = rowHover)
                              }
                              onMouseLeave={(e) =>
                                (e.currentTarget.style.background =
                                  "transparent")
                              }
                            >
                              <td className="px-4 py-3">
                                <input type="checkbox" className="rounded" />
                              </td>

                              {/* Name + avatar */}
                              <td className="px-3 py-3">
                                <div className="flex items-center gap-2.5">
                                  <div
                                    className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold flex-shrink-0"
                                    style={{ background: av.bg, color: av.fg }}
                                  >
                                    {initials(dm.fullName)}
                                  </div>
                                  <span
                                    className="text-sm font-medium whitespace-nowrap"
                                    style={{ color: textPrimary }}
                                  >
                                    {dm.fullName}
                                  </span>
                                </div>
                              </td>

                              <td
                                className="px-3 py-3 text-sm"
                                style={{ color: textMuted }}
                              >
                                {dm.cin}
                              </td>
                              <td
                                className="px-3 py-3 text-sm whitespace-nowrap"
                                style={{ color: textPrimary }}
                              >
                                {dm.phoneNumber}
                              </td>
                              <td
                                className="px-3 py-3 text-sm"
                                style={{ color: textPrimary }}
                              >
                                {dm.governorate?.name || "—"}
                              </td>

                              {/* Regions dropdown */}
                              <td className="px-3 py-3 relative">
                                {regionNames.length === 0 ? (
                                  <span
                                    className="text-sm"
                                    style={{ color: textMuted }}
                                  >
                                    —
                                  </span>
                                ) : (
                                  <button
                                    onClick={() =>
                                      setOpenRegions(
                                        isRegionsOpen ? null : dm.id,
                                      )
                                    }
                                    className="flex items-center gap-1 text-sm px-2 py-1 rounded-lg transition"
                                    style={{
                                      color: textPrimary,
                                      background: isRegionsOpen
                                        ? darkMode
                                          ? "#1E3448"
                                          : "#f1f5f9"
                                        : "transparent",
                                    }}
                                  >
                                    {regionNames.length} region
                                    {regionNames.length > 1 ? "s" : ""}
                                    <svg
                                      className={`w-3 h-3 transition-transform ${isRegionsOpen ? "rotate-180" : ""}`}
                                      fill="none"
                                      stroke="currentColor"
                                      viewBox="0 0 24 24"
                                    >
                                      <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M19 9l-7 7-7-7"
                                      />
                                    </svg>
                                  </button>
                                )}
                                {isRegionsOpen && (
                                  <div
                                    className="absolute z-20 top-9 left-2 min-w-[160px] rounded-xl border shadow-xl p-2"
                                    style={{
                                      background: panelBg,
                                      borderColor: border,
                                    }}
                                  >
                                    {regionNames.map((r) => (
                                      <div
                                        key={r}
                                        className="text-xs px-2 py-1.5 rounded-lg"
                                        style={{ color: textPrimary }}
                                      >
                                        {r}
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </td>

                              <td
                                className="px-3 py-3 text-sm"
                                style={{ color: textMuted }}
                              >
                                {dm.vehicleId || dm.vehicleType}
                              </td>
                              <td
                                className="px-3 py-3 text-sm whitespace-nowrap"
                                style={{ color: textMuted }}
                              >
                                {dm.createdAt
                                  ? new Date(dm.createdAt).toLocaleDateString()
                                  : "—"}
                              </td>

                              {/* Status */}
                              <td className="px-3 py-3">
                                <div className="flex items-center gap-1.5">
                                  <div
                                    className="w-2 h-2 rounded-full flex-shrink-0"
                                    style={{
                                      background: statusColor[dm.status],
                                    }}
                                  />
                                  <span
                                    className="text-sm"
                                    style={{ color: textPrimary }}
                                  >
                                    {statusLabel[dm.status]}
                                  </span>
                                </div>
                              </td>

                              {/* Last activity */}
                              <td
                                className="px-3 py-3 text-sm whitespace-nowrap"
                                style={{ color: textMuted }}
                              >
                                {dm.lastSeenAt
                                  ? new Date(dm.lastSeenAt).toLocaleString()
                                  : "—"}
                              </td>

                              {/* Actions */}
                              <td className="px-3 py-3">
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    onClick={() =>
                                      navigate(`/manage/edit/${dm.id}`)
                                    }
                                    className="w-7 h-7 rounded-lg flex items-center justify-center transition"
                                    style={{ color: textMuted }}
                                    onMouseEnter={(e) => {
                                      e.currentTarget.style.background =
                                        "#F5A623";
                                      e.currentTarget.style.color = "#0B1929";
                                    }}
                                    onMouseLeave={(e) => {
                                      e.currentTarget.style.background =
                                        "transparent";
                                      e.currentTarget.style.color = textMuted;
                                    }}
                                    title="Edit"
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
                                        d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                                      />
                                    </svg>
                                  </button>
                                  <button
                                    onClick={() => setConfirmDelete(dm)}
                                    className="w-7 h-7 rounded-lg flex items-center justify-center transition"
                                    style={{ color: textMuted }}
                                    onMouseEnter={(e) => {
                                      e.currentTarget.style.background =
                                        "#ef4444";
                                      e.currentTarget.style.color = "#fff";
                                    }}
                                    onMouseLeave={(e) => {
                                      e.currentTarget.style.background =
                                        "transparent";
                                      e.currentTarget.style.color = textMuted;
                                    }}
                                    title="Delete"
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
                                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                      />
                                    </svg>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination footer */}
                <div
                  className="flex items-center justify-between px-4 py-3 flex-shrink-0"
                  style={{ borderTop: `1px solid ${border}` }}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs" style={{ color: textMuted }}>
                      Rows per page
                    </span>
                    <select
                      value={pageSize}
                      onChange={(e) => setPageSize(Number(e.target.value))}
                      className="text-xs rounded-lg border px-2 py-1 focus:outline-none"
                      style={{
                        background: inputBg,
                        borderColor: border,
                        color: textPrimary,
                      }}
                    >
                      {PAGE_SIZE_OPTIONS.map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                    <span className="text-xs ml-2" style={{ color: textMuted }}>
                      {filtered.length === 0
                        ? "0"
                        : `${(pageSafe - 1) * pageSize + 1}-${Math.min(pageSafe * pageSize, filtered.length)}`}{" "}
                      of {filtered.length}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      disabled={pageSafe === 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="w-7 h-7 rounded-lg flex items-center justify-center disabled:opacity-30 transition"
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
                    {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                      const p = i + 1;
                      return (
                        <button
                          key={p}
                          onClick={() => setPage(p)}
                          className="w-7 h-7 rounded-lg text-xs font-medium transition"
                          style={{
                            background:
                              p === pageSafe ? "#F5A623" : "transparent",
                            color: p === pageSafe ? "#0B1929" : textMuted,
                          }}
                        >
                          {p}
                        </button>
                      );
                    })}
                    {totalPages > 5 && (
                      <span
                        className="text-xs px-1"
                        style={{ color: textMuted }}
                      >
                        ...
                      </span>
                    )}
                    {totalPages > 5 && (
                      <button
                        onClick={() => setPage(totalPages)}
                        className="w-7 h-7 rounded-lg text-xs font-medium transition"
                        style={{ color: textMuted }}
                      >
                        {totalPages}
                      </button>
                    )}
                    <button
                      disabled={pageSafe === totalPages}
                      onClick={() =>
                        setPage((p) => Math.min(totalPages, p + 1))
                      }
                      className="w-7 h-7 rounded-lg flex items-center justify-center disabled:opacity-30 transition"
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
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Delete confirmation modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div
            className="w-full max-w-sm rounded-2xl border p-6"
            style={{ background: panelBg, borderColor: border }}
          >
            <div className="w-11 h-11 rounded-full bg-red-100 flex items-center justify-center mb-4">
              <svg
                className="w-5 h-5 text-red-500"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"
                />
              </svg>
            </div>
            <h3
              className="text-base font-semibold mb-1"
              style={{ color: textPrimary }}
            >
              Delete {confirmDelete.fullName}?
            </h3>
            <p className="text-sm mb-6" style={{ color: textMuted }}>
              This will permanently remove this delivery man and all his
              location and call history. This action cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setConfirmDelete(null)}
                className="flex-1 py-2.5 rounded-xl text-sm font-medium border transition"
                style={{ borderColor: border, color: textPrimary }}
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-red-500 text-white hover:bg-red-600 transition disabled:opacity-50"
              >
                {deleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
