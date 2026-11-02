import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";

import { useTheme } from "../../context/ThemeContext";
import logo from "../../assets/icons/compact-on-dark.svg"; // adjust the paths to your folders

// Backend base URL: set VITE_API_URL in .env for production
const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8080";
const ACCOUNTS = "/api/admin/accounts";

const NAVY = "#0B1929";
const AMBER = "#F5A623";

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

async function api(path = "", options = {}) {
  const token = localStorage.getItem("token");
  const res = await fetch(`${API_BASE}${ACCOUNTS}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let data = text;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    /* plain-text answer */
  }
  if (!res.ok) {
    const msg =
      typeof data === "string" && data
        ? data
        : data?.error || data?.message || `Request failed (${res.status})`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return data;
}

const pad = (n) => String(n).padStart(2, "0");
const toISODate = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function parseDate(s) {
  if (!s) return null;
  const [y, m, d] = String(s).slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}

function fmtDate(s) {
  const d = s ? new Date(String(s).length === 10 ? parseDate(s) : s) : null;
  if (!d || isNaN(d)) return "—";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function daysLeft(end) {
  const d = parseDate(end);
  if (!d) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((d - today) / 86400000);
}

function statusOf(a) {
  if (!a.enabled) return "suspended";
  const left = daysLeft(a.subscriptionEndsAt);
  if (left !== null && left < 0) return "expired";
  return "active";
}

function addMonths(baseISO, months) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let base = parseDate(baseISO);
  if (!base || base < today) base = today;
  const d = new Date(base);
  d.setMonth(d.getMonth() + months);
  return toISODate(d);
}

function generatePassword(len = 12) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#$%";
  const arr = new Uint32Array(len);
  crypto.getRandomValues(arr);
  return Array.from(arr, (n) => chars[n % chars.length]).join("");
}

/* ------------------------------------------------------------------ */
/* small UI pieces                                                     */
/* ------------------------------------------------------------------ */

const ICONS = {
  search: "M21 21l-4.3-4.3M17 10.5a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z",
  plus: "M12 5v14M5 12h14",
  edit: "M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4",
  key: "M15 7a4 4 0 11-3.9 4.9L3 20v-3l2-2h2v-2l2.1-2.1A4 4 0 0115 7zM16 9h.01",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  x: "M6 6l12 12M18 6L6 18",
  sun: "M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4M12 8a4 4 0 100 8 4 4 0 000-8z",
  moon: "M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z",
  out: "M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z",
  copy: "M8 8h11v12H8zM5 16V4h11",
  refresh:
    "M4 12a8 8 0 0114-5.3L20 9M20 4v5h-5M20 12a8 8 0 01-14 5.3L4 15M4 20v-5h5",
  users:
    "M16 11a3 3 0 100-6 3 3 0 000 6zM8 12a3 3 0 100-6 3 3 0 000 6zM2 20a6 6 0 0112 0M14 20a6 6 0 018 0",
  check: "M5 13l4 4L19 7",
  pause: "M8 5v14M16 5v14",
  clock: "M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
};

function Icon({ name, className = "w-4 h-4" }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

function Switch({ checked, onChange, disabled, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className="relative inline-flex h-5 w-9 flex-shrink-0 items-center rounded-full transition disabled:opacity-50"
      style={{ background: checked ? AMBER : "#5B6F80" }}
    >
      <span
        className="inline-block h-4 w-4 rounded-full bg-white shadow transition-transform"
        style={{ transform: `translateX(${checked ? 18 : 2}px)` }}
      />
    </button>
  );
}

const BADGES = {
  active: {
    label: "Active",
    bg: "rgba(34,197,94,.14)",
    fg: "#16A34A",
    dot: "#22C55E",
  },
  suspended: {
    label: "Suspended",
    bg: "rgba(239,68,68,.14)",
    fg: "#DC2626",
    dot: "#EF4444",
  },
  expired: {
    label: "Expired",
    bg: "rgba(245,166,35,.16)",
    fg: "#C9780D",
    dot: AMBER,
  },
};

function StatusBadge({ status }) {
  const b = BADGES[status];
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold"
      style={{ background: b.bg, color: b.fg }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full"
        style={{ background: b.dot }}
      />
      {b.label}
    </span>
  );
}

function Avatar({ name, size = 36 }) {
  return (
    <div
      className="flex items-center justify-center rounded-xl font-bold flex-shrink-0 select-none"
      style={{
        width: size,
        height: size,
        color: NAVY,
        fontSize: size * 0.4,
        background: "linear-gradient(135deg,#FFC857,#F5A623 55%,#E08A12)",
        fontFamily: "Syne, Inter, sans-serif",
      }}
    >
      {(name || "?").trim().charAt(0).toUpperCase()}
    </div>
  );
}

function Modal({ title, subtitle, onClose, children, C, wide }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[3000] flex items-center justify-center p-4"
      style={{ background: "rgba(3,10,18,.65)", backdropFilter: "blur(2px)" }}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={`w-full ${wide ? "max-w-xl" : "max-w-md"} rounded-2xl border shadow-2xl max-h-[92vh] overflow-y-auto`}
        style={{ background: C.panel, borderColor: C.border, color: C.text }}
      >
        <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-3">
          <div>
            <h2
              className="text-lg font-bold"
              style={{ fontFamily: "Syne, Inter, sans-serif" }}
            >
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs mt-0.5" style={{ color: C.muted }}>
                {subtitle}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg hover:opacity-70"
            style={{ color: C.muted }}
          >
            <Icon name="x" />
          </button>
        </div>
        <div className="px-6 pb-6">{children}</div>
      </div>
    </div>
  );
}

function Field({ label, hint, children, C }) {
  return (
    <label className="block mb-4">
      <span
        className="block text-xs font-semibold mb-1.5"
        style={{ color: C.muted }}
      >
        {label}
      </span>
      {children}
      {hint && (
        <span className="block text-[11px] mt-1" style={{ color: C.muted }}>
          {hint}
        </span>
      )}
    </label>
  );
}

const inputCls =
  "w-full px-3 py-2.5 rounded-lg border text-sm outline-none focus:ring-2 focus:ring-[#F5A623]/50";
const inputStyle = (C) => ({
  background: C.input,
  borderColor: C.border,
  color: C.text,
});

function PrimaryButton({ children, ...p }) {
  return (
    <button
      {...p}
      className="px-4 py-2.5 rounded-lg text-sm font-semibold transition hover:brightness-105 disabled:opacity-50 disabled:cursor-not-allowed"
      style={{
        background: "linear-gradient(135deg,#FFC857,#F5A623 60%,#E08A12)",
        color: NAVY,
      }}
    >
      {children}
    </button>
  );
}

function GhostButton({ C, children, ...p }) {
  return (
    <button
      {...p}
      className="px-4 py-2.5 rounded-lg text-sm font-medium border transition hover:opacity-80"
      style={{ borderColor: C.border, color: C.text }}
    >
      {children}
    </button>
  );
}

function PasswordInput({ value, onChange, C, autoFocus, placeholder }) {
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState(false);
  return (
    <div>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <input
            type={show ? "text" : "password"}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            autoFocus={autoFocus}
            autoComplete="new-password"
            placeholder={placeholder || "Minimum 8 characters"}
            className={inputCls + " pr-9"}
            style={inputStyle(C)}
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label="Show or hide password"
            className="absolute right-2.5 top-1/2 -translate-y-1/2"
            style={{ color: C.muted }}
          >
            <Icon name="eye" />
          </button>
        </div>
        <button
          type="button"
          onClick={() => {
            onChange(generatePassword());
            setShow(true);
          }}
          title="Generate a strong password"
          className="px-3 rounded-lg border text-xs font-semibold hover:opacity-80"
          style={{ borderColor: C.border, color: AMBER }}
        >
          Generate
        </button>
        <button
          type="button"
          disabled={!value}
          title="Copy"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            } catch {
              /* ignore */
            }
          }}
          className="px-3 rounded-lg border hover:opacity-80 disabled:opacity-40"
          style={{ borderColor: C.border, color: copied ? "#22C55E" : C.muted }}
        >
          <Icon name={copied ? "check" : "copy"} />
        </button>
      </div>
      <PasswordStrength value={value} C={C} />
    </div>
  );
}

function PasswordStrength({ value, C }) {
  if (!value) return null;
  let score = 0;
  if (value.length >= 8) score++;
  if (value.length >= 12) score++;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score++;
  if (/\d/.test(value) && /[^A-Za-z0-9]/.test(value)) score++;
  const labels = ["Too weak", "Weak", "Fair", "Good", "Strong"];
  const colors = ["#EF4444", "#EF4444", AMBER, "#84CC16", "#22C55E"];
  return (
    <div className="mt-2 flex items-center gap-2">
      <div className="flex gap-1 flex-1">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className="h-1 flex-1 rounded-full"
            style={{ background: i < score ? colors[score] : C.border }}
          />
        ))}
      </div>
      <span className="text-[11px]" style={{ color: colors[score] }}>
        {labels[score]}
      </span>
    </div>
  );
}

function SubscriptionPicker({ value, onChange, C }) {
  const left = daysLeft(value);
  return (
    <Field
      label="Subscription end date"
      C={C}
      hint={
        !value
          ? "No expiry: the account works until you suspend it."
          : left < 0
            ? `Expired ${Math.abs(left)} day(s) ago`
            : `${left} day(s) remaining`
      }
    >
      <input
        type="date"
        value={value || ""}
        onChange={(e) => onChange(e.target.value || null)}
        className={inputCls}
        style={inputStyle(C)}
      />
      <div className="flex flex-wrap gap-1.5 mt-2">
        {[
          ["+1 month", 1],
          ["+3 months", 3],
          ["+6 months", 6],
          ["+1 year", 12],
        ].map(([l, m]) => (
          <button
            key={l}
            type="button"
            onClick={() => onChange(addMonths(value, m))}
            className="px-2.5 py-1 rounded-md text-[11px] font-medium border hover:opacity-80"
            style={{ borderColor: C.border, color: C.text }}
          >
            {l}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onChange(null)}
          className="px-2.5 py-1 rounded-md text-[11px] font-medium border hover:opacity-80"
          style={{ borderColor: C.border, color: C.muted }}
        >
          No expiry
        </button>
      </div>
    </Field>
  );
}

/* ------------------------------------------------------------------ */
/* forms                                                               */
/* ------------------------------------------------------------------ */

function AccountForm({ mode, initial, onSubmit, onCancel, C }) {
  const [f, setF] = useState({
    username: initial?.username || "",
    email: initial?.email || "",
    password: "",
    enabled: initial?.enabled ?? true,
    subscriptionEndsAt: initial?.subscriptionEndsAt || null,
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    if (!f.username.trim()) return setErr("Account name is required");
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim()))
      return setErr("A valid email is required");
    if (mode === "create" && f.password.length < 8)
      return setErr("Password must be at least 8 characters");
    setBusy(true);
    try {
      await onSubmit(f);
    } catch (ex) {
      setErr(ex.message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit}>
      <Field
        label="Account (company) name"
        C={C}
        hint="Used by the client to sign in. Max 100 characters."
      >
        <input
          autoFocus
          value={f.username}
          maxLength={100}
          onChange={(e) => set("username")(e.target.value)}
          className={inputCls}
          style={inputStyle(C)}
          placeholder="e.g. Express Livraison"
        />
      </Field>
      <Field label="Email" C={C}>
        <input
          type="email"
          value={f.email}
          maxLength={150}
          onChange={(e) => set("email")(e.target.value)}
          className={inputCls}
          style={inputStyle(C)}
          placeholder="contact@company.tn"
        />
      </Field>
      {mode === "create" && (
        <Field
          label="Initial password"
          C={C}
          hint="Give it to the client through a safe channel; they can change it afterwards."
        >
          <PasswordInput value={f.password} onChange={set("password")} C={C} />
        </Field>
      )}
      <SubscriptionPicker
        value={f.subscriptionEndsAt}
        onChange={set("subscriptionEndsAt")}
        C={C}
      />
      {mode === "edit" && (
        <div
          className="flex items-center justify-between rounded-lg border px-3 py-2.5 mb-4"
          style={{ borderColor: C.border, background: C.panel2 }}
        >
          <div>
            <div className="text-sm font-semibold">Account enabled</div>
            <div className="text-[11px]" style={{ color: C.muted }}>
              Disabled accounts cannot sign in.
            </div>
          </div>
          <Switch
            checked={f.enabled}
            onChange={() => set("enabled")(!f.enabled)}
            label="Account enabled"
          />
        </div>
      )}
      {err && (
        <p className="text-sm mb-3" style={{ color: "#EF4444" }}>
          {err}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <GhostButton C={C} type="button" onClick={onCancel}>
          Cancel
        </GhostButton>
        <PrimaryButton type="submit" disabled={busy}>
          {busy
            ? "Saving…"
            : mode === "create"
              ? "Create account"
              : "Save changes"}
        </PrimaryButton>
      </div>
    </form>
  );
}

function ResetPasswordForm({ account, onSubmit, onCancel, C }) {
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    if (pw.length < 8) return setErr("Password must be at least 8 characters");
    setBusy(true);
    try {
      await onSubmit(pw);
    } catch (ex) {
      setErr(ex.message);
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit}>
      <p className="text-sm mb-4" style={{ color: C.muted }}>
        The current password stops working immediately. Copy the new one and
        send it to the client through a safe channel. It cannot be shown again.
      </p>
      <Field label="New password" C={C}>
        <PasswordInput value={pw} onChange={setPw} C={C} autoFocus />
      </Field>
      {err && (
        <p className="text-sm mb-3" style={{ color: "#EF4444" }}>
          {err}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <GhostButton C={C} type="button" onClick={onCancel}>
          Cancel
        </GhostButton>
        <PrimaryButton type="submit" disabled={busy}>
          {busy ? "Saving…" : "Reset password"}
        </PrimaryButton>
      </div>
    </form>
  );
}

function DeleteForm({ account, onSubmit, onCancel, C }) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const ok = typed.trim() === account.username;
  const submit = async (e) => {
    e.preventDefault();
    if (!ok) return;
    setBusy(true);
    try {
      await onSubmit();
    } catch (ex) {
      setErr(ex.message);
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit}>
      <div
        className="rounded-lg border px-3 py-2.5 mb-4 text-sm"
        style={{
          borderColor: "rgba(239,68,68,.4)",
          background: "rgba(239,68,68,.08)",
          color: "#EF4444",
        }}
      >
        This permanently deletes the account <b>and all of its data</b>:
        delivery men, locations and call logs. This cannot be undone. To keep
        the data, suspend the account instead.
      </div>
      <Field label={`Type "${account.username}" to confirm`} C={C}>
        <input
          autoFocus
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          className={inputCls}
          style={inputStyle(C)}
        />
      </Field>
      {err && (
        <p className="text-sm mb-3" style={{ color: "#EF4444" }}>
          {err}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <GhostButton C={C} type="button" onClick={onCancel}>
          Cancel
        </GhostButton>
        <button
          type="submit"
          disabled={!ok || busy}
          className="px-4 py-2.5 rounded-lg text-sm font-semibold text-white disabled:opacity-40 disabled:cursor-not-allowed"
          style={{ background: "#DC2626" }}
        >
          {busy ? "Deleting…" : "Delete permanently"}
        </button>
      </div>
    </form>
  );
}

function DetailsView({ account, onEdit, onReset, C }) {
  const left = daysLeft(account.subscriptionEndsAt);
  const rows = [
    ["Account ID", `#${account.id}`],
    ["Account name", account.username],
    ["Email", account.email],
    ["Role", account.role],
    ["Created on", fmtDate(account.createdAt)],
    [
      "Subscription ends",
      account.subscriptionEndsAt
        ? fmtDate(account.subscriptionEndsAt)
        : "No expiry",
    ],
    [
      "Time remaining",
      left === null
        ? "Unlimited"
        : left < 0
          ? `Expired ${Math.abs(left)} day(s) ago`
          : `${left} day(s)`,
    ],
  ];
  return (
    <div>
      <div className="flex items-center gap-3 mb-4">
        <Avatar name={account.username} size={48} />
        <div className="min-w-0">
          <div
            className="font-bold truncate"
            style={{ fontFamily: "Syne, Inter, sans-serif" }}
          >
            {account.username}
          </div>
          <StatusBadge status={statusOf(account)} />
        </div>
      </div>
      <dl
        className="rounded-xl border divide-y"
        style={{ borderColor: C.border }}
      >
        {rows.map(([k, v]) => (
          <div
            key={k}
            className="flex justify-between gap-4 px-4 py-2.5 text-sm"
            style={{ borderColor: C.border }}
          >
            <dt style={{ color: C.muted }}>{k}</dt>
            <dd className="font-medium text-right break-all">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="flex justify-end gap-2 mt-5">
        <GhostButton C={C} onClick={onReset}>
          Reset password
        </GhostButton>
        <PrimaryButton onClick={onEdit}>Edit account</PrimaryButton>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* page                                                                */
/* ------------------------------------------------------------------ */

export default function AdminPanel() {
  const { darkMode, setDarkMode } = useTheme();
  const navigate = useNavigate();
  const navigateRef = useRef(navigate); // keeps logout/load stable between renders
  navigateRef.current = navigate;

  const C = useMemo(
    () =>
      darkMode
        ? {
            page: "#060F1A",
            panel: "#0B1929",
            panel2: "#0F2236",
            border: "#1E3448",
            text: "#E6EEF5",
            muted: "#8FA3B1",
            input: "#0F2236",
          }
        : {
            page: "#F0F4F8",
            panel: "#FFFFFF",
            panel2: "#F7F9FB",
            border: "#E2E8F0",
            text: "#0B1929",
            muted: "#5B6F80",
            input: "#FFFFFF",
          },
    [darkMode],
  );

  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("newest");
  const [modal, setModal] = useState(null); // { type, account? }
  const [toast, setToast] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const notify = useCallback((msg, kind = "ok") => {
    setToast({ msg, kind });
    setTimeout(() => setToast(null), 3200);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem("role");
    navigateRef.current("/login", { replace: true });
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api("?q=");
      setAccounts(Array.isArray(data) ? data : []);
      setError(null);
    } catch (e) {
      if (e.status === 401) return logout();
      setError(e);
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    load();
  }, [load]);

  const closeModal = () => setModal(null);

  /* ---- actions ---- */
  const createAccount = async (f) => {
    await api("", {
      method: "POST",
      body: JSON.stringify({
        username: f.username.trim(),
        email: f.email.trim(),
        password: f.password,
        subscriptionEndsAt: f.subscriptionEndsAt,
      }),
    });
    closeModal();
    notify("Account created");
    load();
  };

  const updateAccount = async (id, f) => {
    await api(`/${id}`, {
      method: "PUT",
      body: JSON.stringify({
        username: f.username.trim(),
        email: f.email.trim(),
        enabled: f.enabled,
        subscriptionEndsAt: f.subscriptionEndsAt,
      }),
    });
    closeModal();
    notify("Account updated");
    load();
  };

  const toggleEnabled = async (a) => {
    setBusyId(a.id);
    try {
      await api(`/${a.id}`, {
        method: "PUT",
        body: JSON.stringify({
          username: a.username,
          email: a.email,
          enabled: !a.enabled,
          subscriptionEndsAt: a.subscriptionEndsAt || null,
        }),
      });
      setAccounts((list) =>
        list.map((x) => (x.id === a.id ? { ...x, enabled: !a.enabled } : x)),
      );
      notify(a.enabled ? `${a.username} suspended` : `${a.username} enabled`);
    } catch (e) {
      notify(e.message, "err");
    } finally {
      setBusyId(null);
    }
  };

  const resetPassword = async (id, password) => {
    await api(`/${id}/password`, {
      method: "PUT",
      body: JSON.stringify({ password }),
    });
    closeModal();
    notify("Password reset");
  };

  const deleteAccount = async (id) => {
    await api(`/${id}`, { method: "DELETE" });
    closeModal();
    notify("Account deleted");
    load();
  };

  /* ---- derived data ---- */
  const stats = useMemo(() => {
    const s = { total: accounts.length, active: 0, suspended: 0, attention: 0 };
    accounts.forEach((a) => {
      const st = statusOf(a);
      if (st === "active") s.active++;
      if (st === "suspended") s.suspended++;
      const left = daysLeft(a.subscriptionEndsAt);
      if (st === "expired" || (st === "active" && left !== null && left <= 30))
        s.attention++;
    });
    return s;
  }, [accounts]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = accounts.filter((a) => {
      if (filter !== "all" && statusOf(a) !== filter) return false;
      if (!q) return true;
      return (
        a.username?.toLowerCase().includes(q) ||
        a.email?.toLowerCase().includes(q)
      );
    });
    const far = new Date(8640000000000000);
    list = [...list].sort((a, b) => {
      if (sort === "name") return a.username.localeCompare(b.username);
      if (sort === "end")
        return (
          (parseDate(a.subscriptionEndsAt) || far) -
          (parseDate(b.subscriptionEndsAt) || far)
        );
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });
    return list;
  }, [accounts, query, filter, sort]);

  const forbidden = error && error.status === 403;

  /* ---- render ---- */
  return (
    <div
      className="min-h-screen"
      style={{
        background: C.page,
        color: C.text,
        fontFamily: "Inter, sans-serif",
      }}
    >
      {/* header */}
      <header
        className="no-print flex items-center justify-between px-4 h-12 sticky top-0 z-[2000]"
        style={{ background: NAVY, borderBottom: "1px solid #1E3448" }}
      >
        <div className="flex items-center gap-3">
          <img
            src={logo}
            alt="DeliveryTracker"
            className="h-10 w-auto select-none"
            draggable={false}
          />
          <span
            className="hidden sm:inline-block px-2 py-0.5 rounded-md text-[10px] font-bold tracking-widest"
            style={{ background: "rgba(245,166,35,.15)", color: AMBER }}
          >
            ADMIN CONSOLE
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setDarkMode(!darkMode)}
            aria-label="Toggle dark mode"
            className="p-2 rounded-lg hover:bg-[#1E3448] transition"
            style={{ color: "#8FA3B1" }}
          >
            <Icon name={darkMode ? "sun" : "moon"} />
          </button>
          <button
            onClick={logout}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-[#1E3448] transition"
            style={{ color: "#8FA3B1" }}
          >
            <Icon name="out" className="w-3.5 h-3.5" /> Sign out
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        {/* title */}
        <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
          <div>
            <h1
              className="text-2xl font-bold"
              style={{ fontFamily: "Syne, Inter, sans-serif" }}
            >
              Client accounts
            </h1>
            <p className="text-sm mt-1" style={{ color: C.muted }}>
              Create, suspend and renew the manager accounts that use the
              platform.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={load}
              aria-label="Refresh"
              title="Refresh"
              className="p-2.5 rounded-lg border hover:opacity-80"
              style={{
                borderColor: C.border,
                color: C.muted,
                background: C.panel,
              }}
            >
              <Icon name="refresh" />
            </button>
            <PrimaryButton onClick={() => setModal({ type: "create" })}>
              <span className="inline-flex items-center gap-1.5">
                <Icon name="plus" /> New account
              </span>
            </PrimaryButton>
          </div>
        </div>

        {forbidden ? (
          <div
            className="rounded-2xl border p-10 text-center"
            style={{ background: C.panel, borderColor: C.border }}
          >
            <h2 className="text-lg font-bold mb-1">Access denied</h2>
            <p className="text-sm" style={{ color: C.muted }}>
              This page is only available to the platform administrator.
            </p>
          </div>
        ) : (
          <>
            {/* stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
              {[
                ["Total accounts", stats.total, "users", AMBER],
                ["Active", stats.active, "check", "#22C55E"],
                ["Suspended", stats.suspended, "pause", "#EF4444"],
                ["Renewal needed", stats.attention, "clock", "#E08A12"],
              ].map(([label, value, icon, color]) => (
                <div
                  key={label}
                  className="rounded-2xl border p-4 flex items-center gap-3"
                  style={{ background: C.panel, borderColor: C.border }}
                >
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: `${color}22`, color }}
                  >
                    <Icon name={icon} className="w-5 h-5" />
                  </div>
                  <div>
                    <div
                      className="text-2xl font-bold leading-none"
                      style={{ fontFamily: "Syne, Inter, sans-serif" }}
                    >
                      {value}
                    </div>
                    <div className="text-xs mt-1" style={{ color: C.muted }}>
                      {label}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* toolbar */}
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <div className="relative flex-1 min-w-[220px]">
                <span
                  className="absolute left-3 top-1/2 -translate-y-1/2"
                  style={{ color: C.muted }}
                >
                  <Icon name="search" />
                </span>
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by name or email"
                  className={inputCls + " pl-9"}
                  style={{ ...inputStyle(C), background: C.panel }}
                />
              </div>
              <div
                className="flex rounded-lg border overflow-hidden"
                style={{ borderColor: C.border, background: C.panel }}
              >
                {[
                  ["all", "All"],
                  ["active", "Active"],
                  ["suspended", "Suspended"],
                  ["expired", "Expired"],
                ].map(([k, l]) => (
                  <button
                    key={k}
                    onClick={() => setFilter(k)}
                    className="px-3 py-2 text-xs font-semibold transition"
                    style={
                      filter === k
                        ? { background: AMBER, color: NAVY }
                        : { color: C.muted }
                    }
                  >
                    {l}
                  </button>
                ))}
              </div>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="px-3 py-2.5 rounded-lg border text-xs font-medium outline-none"
                style={{
                  background: C.panel,
                  borderColor: C.border,
                  color: C.text,
                }}
              >
                <option value="newest">Newest first</option>
                <option value="name">Name A–Z</option>
                <option value="end">Subscription end</option>
              </select>
            </div>

            {/* table */}
            <div
              className="rounded-2xl border overflow-hidden"
              style={{ background: C.panel, borderColor: C.border }}
            >
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr
                      className="text-left text-[11px] uppercase tracking-wider"
                      style={{ color: C.muted, background: C.panel2 }}
                    >
                      <th className="px-4 py-3 font-semibold">Account</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">
                        Subscription end
                      </th>
                      <th className="px-4 py-3 font-semibold hidden md:table-cell">
                        Created
                      </th>
                      <th className="px-4 py-3 font-semibold text-center">
                        Enabled
                      </th>
                      <th className="px-4 py-3 font-semibold text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading && (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-12 text-center"
                          style={{ color: C.muted }}
                        >
                          Loading accounts…
                        </td>
                      </tr>
                    )}
                    {!loading && error && !forbidden && (
                      <tr>
                        <td colSpan={6} className="px-4 py-12 text-center">
                          <div
                            className="font-semibold mb-1"
                            style={{ color: "#EF4444" }}
                          >
                            Could not load the accounts
                          </div>
                          <div
                            className="text-xs mb-3"
                            style={{ color: C.muted }}
                          >
                            {error.message}
                          </div>
                          <GhostButton C={C} onClick={load}>
                            Try again
                          </GhostButton>
                        </td>
                      </tr>
                    )}
                    {!loading && !error && visible.length === 0 && (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-12 text-center"
                          style={{ color: C.muted }}
                        >
                          {accounts.length === 0
                            ? "No client accounts yet. Create the first one."
                            : "No account matches your search."}
                        </td>
                      </tr>
                    )}
                    {!loading &&
                      !error &&
                      visible.map((a) => {
                        const st = statusOf(a);
                        const left = daysLeft(a.subscriptionEndsAt);
                        return (
                          <tr
                            key={a.id}
                            className="border-t hover:brightness-[.98] cursor-pointer"
                            style={{ borderColor: C.border }}
                            onClick={() =>
                              setModal({ type: "details", account: a })
                            }
                          >
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <Avatar name={a.username} />
                                <div className="min-w-0">
                                  <div className="font-semibold truncate">
                                    {a.username}
                                  </div>
                                  <div
                                    className="text-xs truncate"
                                    style={{ color: C.muted }}
                                  >
                                    {a.email}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <StatusBadge status={st} />
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <div className="font-medium">
                                {a.subscriptionEndsAt
                                  ? fmtDate(a.subscriptionEndsAt)
                                  : "No expiry"}
                              </div>
                              {left !== null && (
                                <div
                                  className="text-xs"
                                  style={{
                                    color:
                                      left < 0
                                        ? "#EF4444"
                                        : left <= 30
                                          ? "#E08A12"
                                          : C.muted,
                                  }}
                                >
                                  {left < 0
                                    ? `expired ${Math.abs(left)}d ago`
                                    : left === 0
                                      ? "ends today"
                                      : `${left} days left`}
                                </div>
                              )}
                            </td>
                            <td
                              className="px-4 py-3 whitespace-nowrap hidden md:table-cell"
                              style={{ color: C.muted }}
                            >
                              {fmtDate(a.createdAt)}
                            </td>
                            <td
                              className="px-4 py-3"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="flex justify-center">
                                <Switch
                                  checked={a.enabled}
                                  disabled={busyId === a.id}
                                  onChange={() => toggleEnabled(a)}
                                  label={`Enable ${a.username}`}
                                />
                              </div>
                            </td>
                            <td
                              className="px-4 py-3"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="flex justify-end gap-1">
                                <IconBtn
                                  C={C}
                                  title="Edit"
                                  icon="edit"
                                  onClick={() =>
                                    setModal({ type: "edit", account: a })
                                  }
                                />
                                <IconBtn
                                  C={C}
                                  title="Reset password"
                                  icon="key"
                                  onClick={() =>
                                    setModal({ type: "reset", account: a })
                                  }
                                />
                                <IconBtn
                                  C={C}
                                  title="Delete"
                                  icon="trash"
                                  danger
                                  onClick={() =>
                                    setModal({ type: "delete", account: a })
                                  }
                                />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
              {!loading && !error && (
                <div
                  className="px-4 py-2.5 text-xs border-t"
                  style={{ borderColor: C.border, color: C.muted }}
                >
                  Showing {visible.length} of {accounts.length} account
                  {accounts.length === 1 ? "" : "s"}
                </div>
              )}
            </div>
          </>
        )}
      </main>

      {/* modals */}
      {modal?.type === "create" && (
        <Modal
          title="New client account"
          subtitle="The client signs in with the account name and password."
          onClose={closeModal}
          C={C}
        >
          <AccountForm
            mode="create"
            onSubmit={createAccount}
            onCancel={closeModal}
            C={C}
          />
        </Modal>
      )}
      {modal?.type === "edit" && (
        <Modal
          title="Edit account"
          subtitle={modal.account.username}
          onClose={closeModal}
          C={C}
        >
          <AccountForm
            mode="edit"
            initial={modal.account}
            onSubmit={(f) => updateAccount(modal.account.id, f)}
            onCancel={closeModal}
            C={C}
          />
        </Modal>
      )}
      {modal?.type === "reset" && (
        <Modal
          title="Reset password"
          subtitle={modal.account.username}
          onClose={closeModal}
          C={C}
        >
          <ResetPasswordForm
            account={modal.account}
            onSubmit={(pw) => resetPassword(modal.account.id, pw)}
            onCancel={closeModal}
            C={C}
          />
        </Modal>
      )}
      {modal?.type === "delete" && (
        <Modal
          title="Delete account"
          subtitle={modal.account.username}
          onClose={closeModal}
          C={C}
        >
          <DeleteForm
            account={modal.account}
            onSubmit={() => deleteAccount(modal.account.id)}
            onCancel={closeModal}
            C={C}
          />
        </Modal>
      )}
      {modal?.type === "details" && (
        <Modal title="Account details" onClose={closeModal} C={C}>
          <DetailsView
            account={modal.account}
            C={C}
            onEdit={() => setModal({ type: "edit", account: modal.account })}
            onReset={() => setModal({ type: "reset", account: modal.account })}
          />
        </Modal>
      )}

      {/* toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[4000] px-4 py-2.5 rounded-lg text-sm font-medium shadow-xl"
          style={{
            background: toast.kind === "err" ? "#DC2626" : NAVY,
            color: "#fff",
            border: `1px solid ${toast.kind === "err" ? "#DC2626" : "#1E3448"}`,
          }}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}

function IconBtn({ icon, title, onClick, danger, C }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className="p-2 rounded-lg transition hover:opacity-100 opacity-80"
      style={{ color: danger ? "#EF4444" : C.muted }}
      onMouseEnter={(e) =>
        (e.currentTarget.style.background = danger
          ? "rgba(239,68,68,.12)"
          : "rgba(245,166,35,.12)")
      }
      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
    >
      <Icon name={icon} />
    </button>
  );
}
