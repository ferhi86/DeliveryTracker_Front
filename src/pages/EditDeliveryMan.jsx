import { useState, useEffect, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import TopBar from "./TopBar";
import SideBar from "./SideBar";
import { useTheme } from "../context/ThemeContext.jsx";

const API_BASE = import.meta.env.VITE_API_BASE;

const VEHICLE_TYPES = [
  {
    value: "MOTORCYCLE",
    label: "Motorcycle",
    icon: "M5 17a2 2 0 100 4 2 2 0 000-4zm14 0a2 2 0 100 4 2 2 0 000-4zM5 17V9l4-5h4l3 5h3v8",
  },
  {
    value: "CAR",
    label: "Car",
    icon: "M5 17h14M5 17a2 2 0 104 0M5 17v-5l2-5h10l2 5v5M15 17a2 2 0 104 0",
  },
  {
    value: "VAN",
    label: "Van",
    icon: "M3 17h2m0 0a2 2 0 104 0m-4 0V8a1 1 0 011-1h7l4 4h3a1 1 0 011 1v5m-16 0h10m0 0a2 2 0 104 0h2",
  },
  {
    value: "BICYCLE",
    label: "Bicycle",
    icon: "M5 19a3 3 0 100-6 3 3 0 000 6zm14 0a3 3 0 100-6 3 3 0 000 6zM5 16l4-7h5l3 7M9 9h5",
  },
  {
    value: "ON_FOOT",
    label: "On foot",
    icon: "M13 7a2 2 0 11-4 0 2 2 0 014 0zM9.5 11l-2 9m5.5-9l1 4m0 0l3 4m-3-4l-3 2m3-2l2-5-3-1-3 2-2 1",
  },
];

const STATUS_OPTIONS = [
  { value: "ACTIVE", label: "Active", color: "#22c55e" },
  { value: "ON_DELIVERY", label: "On delivery", color: "#F5A623" },
  { value: "OFFLINE", label: "Offline", color: "#ef4444" },
];

export default function EditDeliveryMan() {
  const navigate = useNavigate();
  const { id } = useParams();
  const token = localStorage.getItem("token");
  const headers = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  const { darkMode, setDarkMode } = useTheme();

  // ── Form state ────────────────────────────────────────────────────────────
  const [form, setForm] = useState({
    fullName: "",
    cin: "",
    phoneNumber: "",
    vehicleId: "",
    governorateId: "",
  });
  const [selectedDelegationIds, setSelectedDelegationIds] = useState([]);

  // ── Reference data ────────────────────────────────────────────────────────
  const [governorates, setGovernorates] = useState([]);
  const [delegations, setDelegations] = useState([]);
  const [loadingGov, setLoadingGov] = useState(true);
  const [loadingDelegations, setLoadingDeleg] = useState(false);
  const [delegationSearch, setDelegationSearch] = useState("");

  // ── Record loading state ────────────────────────────────────────────────
  const [loadingRecord, setLoadingRecord] = useState(true);
  const [loadError, setLoadError] = useState("");

  // Keeps the delegation-reset logic from wiping out the record's existing
  // regions the first time the governorateId gets populated from the fetch.
  const initialLoadRef = useRef(true);

  // ── Submission state ──────────────────────────────────────────────────────
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  })();

  // ── Fetch governorates once ───────────────────────────────────────────────
  useEffect(() => {
    if (!token) {
      navigate("/login");
      return;
    }
    fetch(`${API_BASE}/api/governorates`, { headers })
      .then((r) => {
        if (r.status === 401 || r.status === 403) {
          navigate("/login");
          return [];
        }
        return r.json();
      })
      .then((data) => setGovernorates(data || []))
      .catch(() => setGovernorates([]))
      .finally(() => setLoadingGov(false));
  }, []);

  // ── Fetch the delivery man being edited ───────────────────────────────────
  useEffect(() => {
    if (!token) return;
    setLoadingRecord(true);
    setLoadError("");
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
      .then((dm) => {
        if (!dm) return;
        setForm({
          fullName: dm.fullName || "",
          cin: dm.cin || "",
          phoneNumber: dm.phoneNumber || "",
          vehicleId: dm.vehicleId || "",
          governorateId:
            dm.governorate?.id != null ? String(dm.governorate.id) : "",
        });
        setSelectedDelegationIds((dm.delegations || []).map((d) => d.id));
      })
      .catch((err) =>
        setLoadError(err.message || "Could not load this delivery man."),
      )
      .finally(() => setLoadingRecord(false));
  }, [id]);

  // ── Fetch delegations whenever governorate changes ───────────────────────
  useEffect(() => {
    if (!form.governorateId) {
      setDelegations([]);
      if (!initialLoadRef.current) setSelectedDelegationIds([]);
      return;
    }
    setLoadingDeleg(true);
    // Only reset picks when the governorate is changed by hand — not on the
    // very first load, where governorateId gets set from the fetched record
    // and selectedDelegationIds already holds that record's real regions.
    if (!initialLoadRef.current) {
      setSelectedDelegationIds([]);
    }
    fetch(`${API_BASE}/api/delegations?governorateId=${form.governorateId}`, {
      headers,
    })
      .then((r) => r.json())
      .then((data) => setDelegations(Array.isArray(data) ? data : []))
      .catch(() => setDelegations([]))
      .finally(() => {
        setLoadingDeleg(false);
        initialLoadRef.current = false;
      });
  }, [form.governorateId]);

  // ── Handlers ──────────────────────────────────────────────────────────────
  const handleChange = (e) =>
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const toggleDelegation = (id) => {
    setSelectedDelegationIds((prev) =>
      prev.includes(id) ? prev.filter((d) => d !== id) : [...prev, id],
    );
  };

  const filteredDelegations = delegations.filter((d) =>
    d.name.toLowerCase().includes(delegationSearch.toLowerCase()),
  );

  const selectedGovernorate = governorates.find(
    (g) => String(g.id) === String(form.governorateId),
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.governorateId) {
      setError("Please select a governorate");
      return;
    }
    if (selectedDelegationIds.length === 0) {
      setError("Please select at least one region");
      return;
    }
    if (!form.vehicleId) {
      setError("Please select a vehicle type");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        id: Number(id),
        fullName: form.fullName,
        cin: form.cin,
        phoneNumber: form.phoneNumber,
        vehicleId: form.vehicleId,
        governorate: { id: Number(form.governorateId) },
        delegations: selectedDelegationIds.map((did) => ({ id: Number(did) })),
      };

      const res = await fetch(`${API_BASE}/api/delivery-men/${id}`, {
        method: "PUT",
        headers,
        body: JSON.stringify(payload),
      });

      const text = await res.text();
      if (!res.ok)
        throw new Error(text || `Update failed (HTTP ${res.status})`);

      setSuccess(true);
      setTimeout(() => navigate("/manage"), 1200);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // ── Theme ──────────────────────────────────────────────────────────────────
  const panelBg = darkMode ? "#0B1929" : "#ffffff";
  const pageBg = darkMode ? "#060f1a" : "#f0f4f8";
  const textPrimary = darkMode ? "#f8fafc" : "#0B1929";
  const textMuted = darkMode ? "#8FA3B1" : "#64748b";
  const border = darkMode ? "#1E3448" : "#e2e8f0";
  const inputBg = darkMode ? "#0d1f30" : "#f8fafc";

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

        {/* ── Main form area ── */}
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-2xl mx-auto px-8 py-10">
            {/* Back link */}
            <button
              onClick={() => navigate("/manage")}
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
              Back to Manage
            </button>

            {/* Heading */}
            <div className="mb-8">
              <h1
                className="text-3xl font-bold leading-tight"
                style={{ fontFamily: "'Syne', sans-serif", color: textPrimary }}
              >
                Edit delivery man.
              </h1>
              <p className="text-sm mt-2" style={{ color: textMuted }}>
                Update this team member's details and working zone
              </p>
            </div>

            {/* Record loading / error states */}
            {loadingRecord && (
              <div
                className="mb-6 px-4 py-6 rounded-2xl border flex items-center justify-center gap-2.5"
                style={{ background: panelBg, borderColor: border }}
              >
                <div className="w-4 h-4 border-2 border-[#F5A623] border-t-transparent rounded-full animate-spin" />
                <span className="text-sm" style={{ color: textMuted }}>
                  Loading delivery man...
                </span>
              </div>
            )}
            {!loadingRecord && loadError && (
              <div className="mb-6 px-4 py-3.5 bg-red-50 border border-red-200 rounded-2xl">
                <p className="text-sm text-red-600">{loadError}</p>
              </div>
            )}

            {/* Success banner */}
            {success && (
              <div className="mb-6 px-4 py-3.5 bg-green-50 border border-green-200 rounded-2xl flex items-center gap-2.5">
                <svg
                  className="w-5 h-5 text-green-600 flex-shrink-0"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <p className="text-sm text-green-700 font-medium">
                  Delivery man updated successfully. Redirecting...
                </p>
              </div>
            )}

            {/* Error banner */}
            {error && (
              <div className="mb-6 px-4 py-3.5 bg-red-50 border border-red-200 rounded-2xl">
                <p className="text-sm text-red-600">{error}</p>
              </div>
            )}

            {!loadingRecord && !loadError && (
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* ── Section: Personal info ── */}
                <div
                  className="rounded-2xl border p-6"
                  style={{ background: panelBg, borderColor: border }}
                >
                  <h2
                    className="text-sm font-semibold mb-4 flex items-center gap-2"
                    style={{ color: textPrimary }}
                  >
                    <svg
                      className="w-4 h-4 text-[#F5A623]"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                      />
                    </svg>
                    Personal information
                  </h2>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="col-span-2">
                      <label
                        className="block text-xs font-medium mb-1.5"
                        style={{ color: textMuted }}
                      >
                        Full name
                      </label>
                      <input
                        type="text"
                        name="fullName"
                        value={form.fullName}
                        onChange={handleChange}
                        required
                        placeholder="e.g. Ferhi Youssef"
                        className="w-full px-4 py-2.5 rounded-xl border text-sm focus:outline-none focus:border-[#F5A623] focus:ring-2 focus:ring-[#F5A623]/20 transition"
                        style={{
                          background: inputBg,
                          borderColor: border,
                          color: textPrimary,
                        }}
                      />
                    </div>

                    <div>
                      <label
                        className="block text-xs font-medium mb-1.5"
                        style={{ color: textMuted }}
                      >
                        CIN
                      </label>
                      <input
                        type="text"
                        name="cin"
                        value={form.cin}
                        onChange={handleChange}
                        required
                        maxLength={8}
                        placeholder="06111111"
                        className="w-full px-4 py-2.5 rounded-xl border text-sm font-mono focus:outline-none focus:border-[#F5A623] focus:ring-2 focus:ring-[#F5A623]/20 transition"
                        style={{
                          background: inputBg,
                          borderColor: border,
                          color: textPrimary,
                        }}
                      />
                    </div>

                    <div>
                      <label
                        className="block text-xs font-medium mb-1.5"
                        style={{ color: textMuted }}
                      >
                        Phone number
                      </label>
                      <input
                        type="tel"
                        name="phoneNumber"
                        value={form.phoneNumber}
                        onChange={handleChange}
                        required
                        placeholder="+216111222"
                        className="w-full px-4 py-2.5 rounded-xl border text-sm font-mono focus:outline-none focus:border-[#F5A623] focus:ring-2 focus:ring-[#F5A623]/20 transition"
                        style={{
                          background: inputBg,
                          borderColor: border,
                          color: textPrimary,
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div
                  className="rounded-2xl border p-6"
                  style={{ background: panelBg, borderColor: border }}
                >
                  <h2
                    className="text-sm font-semibold mb-4 flex items-center gap-2"
                    style={{ color: textPrimary }}
                  >
                    <svg
                      className="w-4 h-4 text-[#F5A623]"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M8 17a2 2 0 11-4 0 2 2 0 014 0zm12 0a2 2 0 11-4 0 2 2 0 014 0zM4 17V8a1 1 0 011-1h7l4 4h3a1 1 0 011 1v5"
                      />
                    </svg>
                    Vehicle
                  </h2>

                  {/* Vehicle type cards */}
                  <label
                    className="block text-xs font-medium mb-2"
                    style={{ color: textMuted }}
                  >
                    Vehicle type
                  </label>
                  <div className="grid grid-cols-5 gap-2 mb-5">
                    {VEHICLE_TYPES.map((v) => {
                      const isSelected = form.vehicleId === v.value;
                      return (
                        <button
                          key={v.value}
                          type="button"
                          onClick={() =>
                            setForm((p) => ({ ...p, vehicleId: v.value }))
                          }
                          className="flex flex-col items-center gap-1.5 py-3 rounded-xl border transition"
                          style={{
                            background: isSelected ? "#F5A623" : inputBg,
                            borderColor: isSelected ? "#F5A623" : border,
                          }}
                        >
                          <svg
                            className="w-5 h-5"
                            fill="none"
                            stroke={isSelected ? "#0B1929" : textMuted}
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={1.5}
                              d={v.icon}
                            />
                          </svg>
                          <span
                            className="text-[9px] font-medium text-center leading-tight"
                            style={{
                              color: isSelected ? "#0B1929" : textMuted,
                            }}
                          >
                            {v.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* ── Section: Work zone ── */}
                <div
                  className="rounded-2xl border p-6"
                  style={{ background: panelBg, borderColor: border }}
                >
                  <h2
                    className="text-sm font-semibold mb-4 flex items-center gap-2"
                    style={{ color: textPrimary }}
                  >
                    <svg
                      className="w-4 h-4 text-[#F5A623]"
                      fill="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
                    </svg>
                    Work zone
                  </h2>

                  {/* Governorate select */}
                  <label
                    className="block text-xs font-medium mb-1.5"
                    style={{ color: textMuted }}
                  >
                    Governorate
                  </label>
                  <div className="relative mb-5">
                    <select
                      name="governorateId"
                      value={form.governorateId}
                      onChange={handleChange}
                      disabled={loadingGov}
                      required
                      className="w-full appearance-none px-4 py-2.5 pr-10 rounded-xl border text-sm focus:outline-none focus:border-[#F5A623] focus:ring-2 focus:ring-[#F5A623]/20 transition disabled:opacity-50"
                      style={{
                        background: inputBg,
                        borderColor: border,
                        color: textPrimary,
                      }}
                    >
                      <option value="">
                        {loadingGov
                          ? "Loading governorates..."
                          : "Select a governorate"}
                      </option>
                      {governorates.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                    <svg
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none"
                      style={{ color: textMuted }}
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
                  </div>

                  {/* Delegations multi-select */}
                  <label
                    className="flex items-center justify-between text-xs font-medium mb-1.5"
                    style={{ color: textMuted }}
                  >
                    <span>Regions covered</span>
                    {selectedDelegationIds.length > 0 && (
                      <span className="text-[#F5A623]">
                        {selectedDelegationIds.length} selected
                      </span>
                    )}
                  </label>

                  {!form.governorateId ? (
                    <div
                      className="rounded-xl border border-dashed px-4 py-6 text-center text-xs"
                      style={{ borderColor: border, color: textMuted }}
                    >
                      Select a governorate first to see available regions
                    </div>
                  ) : (
                    <div
                      className="rounded-xl border overflow-hidden"
                      style={{ borderColor: border }}
                    >
                      {/* Search within delegations */}
                      <div
                        className="p-2.5"
                        style={{
                          background: inputBg,
                          borderBottom: `1px solid ${border}`,
                        }}
                      >
                        <div className="relative">
                          <svg
                            className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5"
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
                            placeholder={`Search in ${selectedGovernorate?.name || ""}...`}
                            value={delegationSearch}
                            onChange={(e) =>
                              setDelegationSearch(e.target.value)
                            }
                            className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs border focus:outline-none focus:border-[#F5A623] transition"
                            style={{
                              background: panelBg,
                              borderColor: border,
                              color: textPrimary,
                            }}
                          />
                        </div>
                      </div>

                      {/* Delegation checkboxes */}
                      <div className="max-h-56 overflow-y-auto p-2">
                        {loadingDelegations ? (
                          <div className="flex items-center justify-center py-8">
                            <div className="w-5 h-5 border-2 border-[#F5A623] border-t-transparent rounded-full animate-spin" />
                          </div>
                        ) : filteredDelegations.length === 0 ? (
                          <p
                            className="text-xs text-center py-6"
                            style={{ color: textMuted }}
                          >
                            No regions found
                          </p>
                        ) : (
                          <div className="grid grid-cols-2 gap-1">
                            {filteredDelegations.map((d) => {
                              const isChecked = selectedDelegationIds.includes(
                                d.id,
                              );
                              return (
                                <label
                                  key={d.id}
                                  className="flex items-center gap-2 px-2.5 py-2 rounded-lg cursor-pointer transition"
                                  style={{
                                    background: isChecked
                                      ? darkMode
                                        ? "#1E3448"
                                        : "#fef3e2"
                                      : "transparent",
                                  }}
                                >
                                  <div
                                    className="w-4 h-4 rounded flex items-center justify-center flex-shrink-0 border-2 transition"
                                    style={{
                                      borderColor: isChecked
                                        ? "#F5A623"
                                        : border,
                                      background: isChecked
                                        ? "#F5A623"
                                        : "transparent",
                                    }}
                                    onClick={() => toggleDelegation(d.id)}
                                  >
                                    {isChecked && (
                                      <svg
                                        className="w-2.5 h-2.5"
                                        fill="none"
                                        stroke="#0B1929"
                                        viewBox="0 0 24 24"
                                      >
                                        <path
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          strokeWidth={3}
                                          d="M5 13l4 4L19 7"
                                        />
                                      </svg>
                                    )}
                                  </div>
                                  <span
                                    className="text-xs truncate"
                                    style={{
                                      color: isChecked
                                        ? textPrimary
                                        : textMuted,
                                    }}
                                    onClick={() => toggleDelegation(d.id)}
                                  >
                                    {d.name}
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Selected chips preview */}
                  {selectedDelegationIds.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {selectedDelegationIds.map((delegId) => {
                        const d = delegations.find((x) => x.id === delegId);
                        if (!d) return null;
                        return (
                          <span
                            key={delegId}
                            className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium"
                            style={{
                              background: darkMode ? "#1E3448" : "#fef3e2",
                              color: "#F5A623",
                            }}
                          >
                            {d.name}
                            <button
                              type="button"
                              onClick={() => toggleDelegation(delegId)}
                              className="hover:opacity-70"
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
                                  d="M6 18L18 6M6 6l12 12"
                                />
                              </svg>
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* ── Submit row ── */}
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => navigate("/manage")}
                    className="flex-1 py-3.5 rounded-2xl text-sm font-semibold border transition"
                    style={{ borderColor: border, color: textPrimary }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-[2] py-3.5 rounded-2xl text-sm font-semibold bg-[#0B1929] text-white hover:bg-[#F5A623] hover:text-[#0B1929] transition-colors duration-200 disabled:opacity-50"
                  >
                    {submitting ? "Saving..." : "Save changes"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
