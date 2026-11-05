import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import TopBar from "./TopBar";
import { useTheme } from "../context/ThemeContext.jsx";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  useMap,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

// ── Fix leaflet default icon ──────────────────────────────────────────────────
delete L.Icon.Default.prototype._getIconUrl;

// ── API base URL ──────────────────────────────────────────────────────────────
const API_BASE = import.meta.env.VITE_API_BASE;

// ── Reverse geocode: coordinates → place name (Nominatim, free, no key) ──────
const geocodeCache = new Map();

const reverseGeocode = async (lat, lng) => {
  const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  if (geocodeCache.has(key)) return geocodeCache.get(key);
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
      { headers: { "Accept-Language": "en" } },
    );
    const data = await res.json();
    const { suburb, village, town, city, county, state } = data.address || {};
    const name =
      suburb ||
      village ||
      town ||
      city ||
      county ||
      state ||
      "Unknown location";
    geocodeCache.set(key, name);
    return name;
  } catch {
    return "Unknown location";
  }
};

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

// ── Custom truck marker icons by status ───────────────────────────────────────
const createTruckIcon = (status) => {
  const colors = { ACTIVE: "#22c55e", OFFLINE: "#ef4444" };
  const color = colors[status] || "#8FA3B1";
  return L.divIcon({
    className: "",
    html: `
      <div style="
        width:36px;height:36px;border-radius:50%;
        background:#0B1929;border:2.5px solid ${color};
        display:flex;align-items:center;justify-content:center;
        box-shadow:0 2px 8px rgba(0,0,0,0.4);
      ">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="${color}">
          <path d="M1 3h15v13H1V3zm15 5h4l3 3v5h-7V8zM3 16a2 2 0 100 4 2 2 0 000-4zm14 0a2 2 0 100 4 2 2 0 000-4z"/>
        </svg>
      </div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -20],
  });
};

// ── Status helpers ─────────────────────────────────────────────────────────────
// Status is computed by the server from the Android app's heartbeat (ACTIVE / OFFLINE)
const statusColor = { ACTIVE: "#22c55e", OFFLINE: "#ef4444" };
const statusLabel = { ACTIVE: "Active", OFFLINE: "Offline" };

// ── FlyTo helper ──────────────────────────────────────────────────────────────
function FlyTo({ lat, lng }) {
  const map = useMap();
  useEffect(() => {
    if (lat && lng) map.flyTo([lat, lng], 13, { duration: 1 });
  }, [lat, lng, map]);
  return null;
}

// ── Dashboard ─────────────────────────────────────────────────────────────────
export default function Dashboard() {
  const navigate = useNavigate();
  const { darkMode, setDarkMode } = useTheme();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);
  const [deliveryMen, setDeliveryMen] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [flyTarget, setFlyTarget] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  // Close the user menu when clicking anywhere outside it
  useEffect(() => {
    const onDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target))
        setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  // The login response only contains a JWT, so the username is read from its
  // payload ("sub" claim) when the stored user object has no username.
  const getUserFromStorage = () => {
    let stored = {};
    try {
      stored = JSON.parse(localStorage.getItem("user") || "{}") || {};
    } catch {
      /* ignore */
    }
    if (stored.username) return stored;
    try {
      const b64 = (localStorage.getItem("token") || "")
        .split(".")[1]
        .replace(/-/g, "+")
        .replace(/_/g, "/");
      const payload = JSON.parse(atob(b64));
      return { ...stored, username: payload.sub || payload.username };
    } catch {
      return stored;
    }
  };
  const user = getUserFromStorage();

  // ── Fetch all delivery men + latest location + reverse geocode ────────────
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/login");
      return;
    }

    const headers = { Authorization: `Bearer ${token}` };

    const fetchAll = async () => {
      setLoading(true);
      setError("");
      try {
        // Step 1 — get all delivery men
        const dmRes = await fetch(`${API_BASE}/api/delivery-men`, { headers });
        if (!dmRes.ok) {
          if (dmRes.status === 401 || dmRes.status === 403) {
            navigate("/login");
            return;
          }
          throw new Error(`Failed to load delivery men (HTTP ${dmRes.status})`);
        }
        const dmList = await dmRes.json();

        // Step 2 — for each delivery man: fetch latest location + reverse geocode
        // Space requests 1.1s apart to respect Nominatim rate limit
        const enriched = await Promise.all(
          dmList.map(async (dm, index) => {
            try {
              const locRes = await fetch(
                `${API_BASE}/api/delivery-men/${encodeURIComponent(dm.phoneNumber)}/location/latest`,
                { headers },
              );
              if (locRes.ok) {
                const loc = await locRes.json();
                // Stagger geocoding requests to avoid Nominatim rate limit
                await delay(index * 1100);
                const locationName = await reverseGeocode(
                  loc.latitude,
                  loc.longitude,
                );
                return {
                  ...dm,
                  lat: loc.latitude,
                  lng: loc.longitude,
                  lastSeen: loc.recordedAt,
                  currentLocation: locationName,
                };
              }
            } catch {
              // No location yet for this delivery man
            }
            return {
              ...dm,
              lat: null,
              lng: null,
              lastSeen: null,
              currentLocation: null,
            };
          }),
        );

        setDeliveryMen(enriched);
      } catch (err) {
        console.error("Dashboard fetch error:", err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchAll();
    const interval = setInterval(fetchAll, 30_000); // refresh every 30s
    return () => clearInterval(interval);
  }, [navigate]);

  // ── Helpers ───────────────────────────────────────────────────────────────
  const filtered = deliveryMen.filter((dm) => {
    const q = search.toLowerCase();
    return dm.fullName.toLowerCase().includes(q) || dm.phoneNumber.includes(q);
  });

  const handleSelect = (dm) => {
    setSelected((prev) => (prev?.id === dm.id ? null : dm));
    if (dm.lat && dm.lng) setFlyTarget({ lat: dm.lat, lng: dm.lng });
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setMenuOpen(false);
    navigate("/login", { replace: true });
  };

  // ── Theme vars ────────────────────────────────────────────────────────────
  const panelBg = darkMode ? "#0B1929" : "#ffffff";
  const textPrimary = darkMode ? "#f8fafc" : "#0B1929";
  const textMuted = darkMode ? "#8FA3B1" : "#64748b";
  const border = darkMode ? "#1E3448" : "#e2e8f0";
  const listHover = darkMode ? "#1E3448" : "#f8fafc";
  const listSelected = darkMode ? "#162436" : "#eff6ff";

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div
      className="flex flex-col h-screen w-screen overflow-hidden"
      style={{
        fontFamily: "'Inter', sans-serif",
        background: darkMode ? "#060f1a" : "#f0f4f8",
      }}
    >
      {/* ═══════════ TOP BAR ═══════════ */}

      <TopBar panelBg={panelBg} border={border} />

      {/* ═══════════ BODY ═══════════ */}
      <div className="flex flex-1 overflow-hidden">
        {/* ── Left sidebar ── */}
        <aside
          className="flex flex-col items-center py-[300px] gap-6 w-14 flex-shrink-0"
          style={{ background: "#0B1929", borderRight: "1px solid #1E3448" }}
        >
          <button
            onClick={() => navigate("/reports")}
            className="flex flex-col items-center gap-1 group"
          >
            <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-[#1E3448] group-hover:bg-[#F5A623]/10 transition">
              <svg
                className="w-5 h-5 text-[#F5A623]"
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
            </div>
            <span className="text-xs text-[#8FA3B1] font-bold">Report</span>
          </button>
          <div className="flex-1" />
          <button
            onClick={() => setDarkMode((v) => !v)}
            className="w-9 h-9 rounded-xl flex items-center justify-center bg-[#1E3448] hover:bg-[#F5A623]/10 transition"
          >
            {darkMode ? (
              <svg
                className="w-4 h-4 text-[#F5A623]"
                fill="currentColor"
                viewBox="0 0 24 24"
              >
                <path d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707m12.728 0l-.707-.707M6.343 6.343l-.707-.707M12 7a5 5 0 100 10A5 5 0 0012 7z" />
              </svg>
            ) : (
              <svg
                className="w-4 h-4 text-[#8FA3B1]"
                fill="currentColor"
                viewBox="0 0 24 24"
              >
                <path d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
              </svg>
            )}
          </button>
        </aside>

        {/* ── Delivery list panel ── */}
        <div
          className="w-72 flex-shrink-0 flex flex-col overflow-hidden"
          style={{ background: panelBg, borderRight: `1px solid ${border}` }}
        >
          {/* Search + stats */}
          <div
            className="p-3 flex-shrink-0"
            style={{ borderBottom: `1px solid ${border}` }}
          >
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
                placeholder="Search by name or phone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-2 rounded-xl text-xs border focus:outline-none focus:border-[#F5A623] focus:ring-1 focus:ring-[#F5A623]/20 transition"
                style={{
                  background: darkMode ? "#0d1f30" : "#f8fafc",
                  borderColor: border,
                  color: textPrimary,
                }}
              />
            </div>
            <div className="flex gap-3 mt-2.5">
              {[
                {
                  label: "Active",
                  count: deliveryMen.filter((d) => d.status === "ACTIVE")
                    .length,
                  color: "#22c55e",
                },
                {
                  label: "Offline",
                  count: deliveryMen.filter((d) => d.status !== "ACTIVE")
                    .length,
                  color: "#ef4444",
                },
              ].map(({ label, count, color }) => (
                <div key={label} className="flex items-center gap-1">
                  <div
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ background: color }}
                  />
                  <span className="text-[10px]" style={{ color: textMuted }}>
                    {count} {label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto">
            {/* Loading */}
            {loading && (
              <div className="flex flex-col items-center justify-center h-40 gap-3">
                <div className="w-6 h-6 border-2 border-[#F5A623] border-t-transparent rounded-full animate-spin" />
                <p className="text-xs" style={{ color: textMuted }}>
                  Loading delivery men...
                </p>
              </div>
            )}

            {/* Error */}
            {!loading && error && (
              <div className="mx-3 mt-3 px-3 py-3 rounded-xl bg-red-50 border border-red-200">
                <p className="text-xs text-red-600">{error}</p>
                <button
                  onClick={() => window.location.reload()}
                  className="mt-1 text-xs text-red-400 underline"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Empty */}
            {!loading && !error && filtered.length === 0 && (
              <div className="flex flex-col items-center justify-center h-40 gap-2">
                <svg
                  className="w-8 h-8"
                  style={{ color: textMuted }}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
                <p className="text-xs" style={{ color: textMuted }}>
                  No delivery men found
                </p>
              </div>
            )}

            {/* Delivery men list */}
            {!loading &&
              !error &&
              filtered.map((dm) => {
                const isSelected = selected?.id === dm.id;
                return (
                  <div
                    key={dm.id}
                    onClick={() => handleSelect(dm)}
                    className="cursor-pointer transition-all"
                    style={{
                      background: isSelected ? listSelected : "transparent",
                      borderLeft: isSelected
                        ? "3px solid #F5A623"
                        : "3px solid transparent",
                    }}
                  >
                    {/* Default row */}
                    <div
                      className="flex items-start gap-3 px-3 py-3"
                      style={{ borderBottom: `1px solid ${border}` }}
                      onMouseEnter={(e) =>
                        !isSelected &&
                        (e.currentTarget.parentElement.style.background =
                          listHover)
                      }
                      onMouseLeave={(e) =>
                        !isSelected &&
                        (e.currentTarget.parentElement.style.background =
                          "transparent")
                      }
                    >
                      {/* Truck icon + status dot */}
                      <div className="relative flex-shrink-0 mt-0.5">
                        <div
                          className="w-8 h-8 rounded-xl flex items-center justify-center"
                          style={{
                            background: darkMode ? "#1E3448" : "#f1f5f9",
                          }}
                        >
                          <svg
                            className="w-4 h-4"
                            style={{ color: statusColor[dm.status] }}
                            fill="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path d="M1 3h15v13H1V3zm15 5h4l3 3v5h-7V8zM3 16a2 2 0 100 4 2 2 0 000-4zm14 0a2 2 0 100 4 2 2 0 000-4z" />
                          </svg>
                        </div>
                        <div
                          className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2"
                          style={{
                            background: statusColor[dm.status],
                            borderColor: darkMode ? "#0B1929" : "#fff",
                          }}
                        />
                      </div>

                      {/* Name + current location */}
                      <div className="flex-1 min-w-0">
                        <p
                          className="text-sm font-semibold truncate"
                          style={{
                            color: isSelected ? "#F5A623" : textPrimary,
                          }}
                        >
                          {dm.fullName}
                        </p>
                        <div className="flex items-center gap-1 mt-0.5">
                          <svg
                            className="w-3 h-3 flex-shrink-0"
                            style={{ color: "#F5A623" }}
                            fill="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
                          </svg>
                          <span
                            className="text-[11px] truncate"
                            style={{ color: textMuted }}
                          >
                            {/* ✅ Show current location name, fall back to governorate */}
                            {dm.currentLocation ||
                              dm.governorate?.name ||
                              "No location yet"}
                          </span>
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className="flex flex-col gap-1 flex-shrink-0">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/calls/${dm.id}`);
                          }}
                          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-medium transition"
                          style={{
                            background: darkMode ? "#1E3448" : "#f1f5f9",
                            color: textMuted,
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = "#F5A623";
                            e.currentTarget.style.color = "#0B1929";
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = darkMode
                              ? "#1E3448"
                              : "#f1f5f9";
                            e.currentTarget.style.color = textMuted;
                          }}
                        >
                          <svg
                            className="w-3 h-3"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"
                            />
                          </svg>
                          Calls
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/trip/${dm.id}`);
                          }}
                          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-medium transition"
                          style={{
                            background: darkMode ? "#1E3448" : "#f1f5f9",
                            color: textMuted,
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = "#0B1929";
                            e.currentTarget.style.color = "#F5A623";
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = darkMode
                              ? "#1E3448"
                              : "#f1f5f9";
                            e.currentTarget.style.color = textMuted;
                          }}
                        >
                          <svg
                            className="w-3 h-3"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7"
                            />
                          </svg>
                          Trip
                        </button>
                      </div>
                    </div>

                    {/* Expanded detail — only when selected */}
                    {isSelected && (
                      <div
                        className="px-3 py-2.5"
                        style={{
                          background: darkMode ? "#0d1f30" : "#f8fafc",
                          borderBottom: `1px solid ${border}`,
                        }}
                      >
                        {[
                          {
                            label: "status",
                            value: statusLabel[dm.status],
                            valueColor: statusColor[dm.status],
                          },
                          { label: "phone", value: dm.phoneNumber },
                          { label: "CIN", value: dm.cin },
                          { label: "vehicle", value: dm.vehicleId },
                          { label: "governorate", value: dm.governorate?.name },
                          {
                            label: "current location",
                            value: dm.currentLocation || "No GPS yet",
                          },
                          {
                            label: "last seen",
                            value: dm.lastSeen
                              ? new Date(dm.lastSeen).toLocaleTimeString()
                              : "Never",
                          },
                        ].map(({ label, value, valueColor }) => (
                          <div
                            key={label}
                            className="flex items-start gap-2 py-0.5"
                          >
                            <span
                              className="text-[9px] w-24 flex-shrink-0 mt-0.5"
                              style={{ color: textMuted }}
                            >
                              {label}
                            </span>
                            <span
                              className="text-[11px] font-medium leading-tight"
                              style={{ color: valueColor || textPrimary }}
                            >
                              {value}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </div>

        {/* ── Map ── */}
        <div className="flex-1 relative overflow-hidden">
          <MapContainer
            center={[34.0, 9.0]}
            zoom={6}
            style={{ width: "100%", height: "100%" }}
            zoomControl={false}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url={
                darkMode
                  ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png?key=cb1_3sg3_1_ef0db68aa72ee0bef74c9106"
                  : "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png?key=cb1_3sg3_1_ef0db68aa72ee0bef74c9106"
              }
            />

            {flyTarget && <FlyTo lat={flyTarget.lat} lng={flyTarget.lng} />}

            {/* Markers — only delivery men with GPS */}
            {deliveryMen
              .filter((dm) => dm.lat && dm.lng)
              .map((dm) => (
                <Marker
                  key={dm.id}
                  position={[dm.lat, dm.lng]}
                  icon={createTruckIcon(dm.status)}
                  eventHandlers={{ click: () => handleSelect(dm) }}
                >
                  <Popup
                    className="delivery-popup"
                    closeButton={false}
                    minWidth={220}
                  >
                    <div
                      style={{
                        background: "#0B1929",
                        border: "1px solid #1E3448",
                        borderRadius: "12px",
                        padding: "14px",
                        fontFamily: "'Inter', sans-serif",
                        minWidth: "200px",
                      }}
                    >
                      {/* Popup header */}
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          marginBottom: 12,
                        }}
                      >
                        <div
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: 8,
                            background: "#1E3448",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <svg
                            style={{
                              width: 16,
                              height: 16,
                              color: statusColor[dm.status],
                            }}
                            fill="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path d="M1 3h15v13H1V3zm15 5h4l3 3v5h-7V8zM3 16a2 2 0 100 4 2 2 0 000-4zm14 0a2 2 0 100 4 2 2 0 000-4z" />
                          </svg>
                        </div>
                        <div>
                          <p
                            style={{
                              color: "#f8fafc",
                              fontWeight: 600,
                              fontSize: 13,
                              margin: 0,
                            }}
                          >
                            {dm.phoneNumber}
                          </p>
                          <p
                            style={{
                              color: "#8FA3B1",
                              fontSize: 10,
                              margin: 0,
                            }}
                          >
                            Vehicle: {dm.vehicleId}
                          </p>
                        </div>
                      </div>
                      <div
                        style={{
                          borderTop: "1px solid #1E3448",
                          marginBottom: 10,
                        }}
                      />
                      {[
                        {
                          label: "Full name",
                          value: dm.fullName,
                          valueColor: "#F5A623",
                        },
                        { label: "Phone", value: dm.phoneNumber },
                        { label: "Vehicle", value: dm.vehicleId },
                        {
                          label: "Current location",
                          value:
                            dm.currentLocation || dm.governorate?.name || "—",
                        },
                      ].map(({ label, value, valueColor }) => (
                        <div
                          key={label}
                          style={{
                            display: "flex",
                            alignItems: "flex-start",
                            gap: 8,
                            marginBottom: 6,
                          }}
                        >
                          <span
                            style={{
                              color: "#8FA3B1",
                              fontSize: 10,
                              width: 80,
                              flexShrink: 0,
                            }}
                          >
                            {label}
                          </span>
                          <span
                            style={{
                              color: valueColor || "#f8fafc",
                              fontSize: 11,
                              fontWeight: 500,
                            }}
                          >
                            {value}
                          </span>
                        </div>
                      ))}
                      {/* Status */}
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          marginTop: 10,
                        }}
                      >
                        <span
                          style={{ color: "#8FA3B1", fontSize: 10, width: 80 }}
                        >
                          Status
                        </span>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 5,
                          }}
                        >
                          <div
                            style={{
                              width: 8,
                              height: 8,
                              borderRadius: "50%",
                              background: statusColor[dm.status],
                            }}
                          />
                          <span
                            style={{
                              color: statusColor[dm.status],
                              fontSize: 11,
                              fontWeight: 600,
                            }}
                          >
                            {statusLabel[dm.status]}
                          </span>
                        </div>
                      </div>
                    </div>
                  </Popup>
                </Marker>
              ))}
          </MapContainer>

          {/* Map legend */}
          <div
            className="absolute bottom-4 right-4 flex flex-col gap-1.5 px-3 py-2.5 rounded-xl z-[1000]"
            style={{
              background: panelBg,
              border: `1px solid ${border}`,
              boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
            }}
          >
            {[
              { label: "Active", color: "#22c55e" },
              { label: "Offline", color: "#ef4444" },
            ].map(({ label, color }) => (
              <div key={label} className="flex items-center gap-2">
                <div
                  className="w-2 h-2 rounded-full"
                  style={{ background: color }}
                />
                <span className="text-[10px]" style={{ color: textMuted }}>
                  {label}
                </span>
              </div>
            ))}
          </div>

          {/* Total on map badge */}
          <div
            className="absolute top-4 right-4 px-3 py-1.5 rounded-xl z-[1000] flex items-center gap-2"
            style={{ background: "#0B1929", border: "1px solid #1E3448" }}
          >
            <svg
              className="w-3.5 h-3.5 text-[#F5A623]"
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <path d="M1 3h15v13H1V3zm15 5h4l3 3v5h-7V8zM3 16a2 2 0 100 4 2 2 0 000-4zm14 0a2 2 0 100 4 2 2 0 000-4z" />
            </svg>
            <span className="text-white text-xs font-semibold">
              {deliveryMen.filter((d) => d.lat && d.lng).length}
            </span>
            <span className="text-[#8FA3B1] text-[10px]">on map</span>
          </div>
        </div>
      </div>

      {/* Leaflet popup style override */}
      <style>{`
        .leaflet-popup-content-wrapper, .leaflet-popup-tip {
          background: transparent !important;
          box-shadow: none !important;
          padding: 0 !important;
        }
        .leaflet-popup-content { margin: 0 !important; }
        .delivery-popup .leaflet-popup-content-wrapper {
          border-radius: 12px !important;
          overflow: hidden;
        }
      `}</style>
    </div>
  );
}
