import { useState } from "react";
import { Link } from "react-router-dom";
import { useTheme } from "../../context/ThemeContext";
import logo from "../../assets/icons/compact-on-dark.svg";
import LeftBar from "./LeftBar.jsx";

// ── Edit these with your real contact details ───────────────────────────────
const CONTACTS = [
  {
    key: "commercial",
    title: "Commercial support",
    desc: "Quotes, subscriptions, partnerships and billing.",
    email: "commercial@yourcompany.tn",
    phone: "+216 98 165 010",
    hours: "7d/7d · 24h/24h",
  },
  {
    key: "technical",
    title: "Technical support",
    desc: "App issues, tracking problems and account access.",
    email: "eng.ferhi.chawki@gmail.com",
    phone: "+216 55 201 323",
    hours: "7d/7d · 24h/24h",
  },
];

const API_URL = `${import.meta.env.VITE_API_URL}/api/contact`;
const MAX_MESSAGE = 2000;

// ── Illustration (original SVG: commercial + technical service agents) ──────
function ServiceIllustration() {
  return (
    <svg
      viewBox="0 0 480 260"
      className="w-full h-auto"
      role="img"
      aria-label="Commercial and technical service team"
    >
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0B1929" />
          <stop offset="1" stopColor="#14283d" />
        </linearGradient>
      </defs>
      <rect width="480" height="260" rx="18" fill="url(#bg)" />
      <circle cx="60" cy="40" r="90" fill="#F5A623" opacity="0.07" />
      <circle cx="440" cy="230" r="110" fill="#F5A623" opacity="0.06" />

      {/* Agent 1 – commercial */}
      <g transform="translate(95,0)">
        <path d="M0 250c0-48 32-78 70-78s70 30 70 78z" fill="#1E3448" />
        <path d="M52 172l18 28 18-28" fill="#F5A623" />
        <circle cx="70" cy="112" r="34" fill="#8FA3B1" />
        <path
          d="M34 108c0-28 16-42 36-42s36 14 36 42c-8-14-22-20-36-20s-28 6-36 20z"
          fill="#F5A623"
        />
        <path
          d="M30 112a40 40 0 0180 0"
          fill="none"
          stroke="#F5A623"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <rect x="22" y="104" width="10" height="22" rx="5" fill="#F5A623" />
        <rect x="108" y="104" width="10" height="22" rx="5" fill="#F5A623" />
        <path
          d="M30 124q8 26 40 26"
          fill="none"
          stroke="#F5A623"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>

      {/* Agent 2 – technical */}
      <g transform="translate(250,10)">
        <path d="M0 240c0-48 32-78 70-78s70 30 70 78z" fill="#1E3448" />
        <path d="M54 162h32v22H54z" fill="#8FA3B1" opacity="0.35" />
        <circle cx="70" cy="104" r="34" fill="#8FA3B1" />
        <path
          d="M36 98c2-24 16-36 34-36s32 12 34 36c-10-10-22-14-34-14s-24 4-34 14z"
          fill="#0B1929"
        />
        <path
          d="M30 104a40 40 0 0180 0"
          fill="none"
          stroke="#F5A623"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <rect x="22" y="96" width="10" height="22" rx="5" fill="#F5A623" />
        <rect x="108" y="96" width="10" height="22" rx="5" fill="#F5A623" />
        <path
          d="M30 116q8 26 40 26"
          fill="none"
          stroke="#F5A623"
          strokeWidth="3"
          strokeLinecap="round"
        />
        {/* gear */}
        <g
          transform="translate(112,150)"
          fill="none"
          stroke="#F5A623"
          strokeWidth="3"
        >
          <circle r="9" />
          <path
            d="M0-16v6M0 10v6M-16 0h6M10 0h6M-11-11l4 4M7 7l4 4M11-11l-4 4M-7 7l-4 4"
            strokeLinecap="round"
          />
        </g>
      </g>

      {/* Chat bubbles */}
      <g>
        <rect x="32" y="26" width="92" height="34" rx="12" fill="#F5A623" />
        <path d="M60 60l-8 12 22-12z" fill="#F5A623" />
        <rect
          x="42"
          y="38"
          width="48"
          height="5"
          rx="2.5"
          fill="#0B1929"
          opacity="0.7"
        />
        <rect
          x="42"
          y="48"
          width="32"
          height="5"
          rx="2.5"
          fill="#0B1929"
          opacity="0.5"
        />

        <rect
          x="356"
          y="30"
          width="96"
          height="34"
          rx="12"
          fill="#1E3448"
          stroke="#F5A623"
          strokeWidth="1.5"
        />
        <path
          d="M420 64l8 12-22-12z"
          fill="#1E3448"
          stroke="#F5A623"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <rect x="366" y="42" width="52" height="5" rx="2.5" fill="#F5A623" />
        <rect x="366" y="52" width="34" height="5" rx="2.5" fill="#8FA3B1" />
      </g>

      <text
        x="165"
        y="248"
        textAnchor="middle"
        fontSize="11"
        fill="#8FA3B1"
        fontFamily="Inter, sans-serif"
      >
        COMMERCIAL
      </text>
      <text
        x="320"
        y="248"
        textAnchor="middle"
        fontSize="11"
        fill="#8FA3B1"
        fontFamily="Inter, sans-serif"
      >
        TECHNICAL
      </text>
    </svg>
  );
}

const MailIcon = () => (
  <svg
    className="w-4 h-4"
    fill="none"
    stroke="currentColor"
    viewBox="0 0 24 24"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.6}
      d="M3 7l9 6 9-6M4 5h16a1 1 0 011 1v12a1 1 0 01-1 1H4a1 1 0 01-1-1V6a1 1 0 011-1z"
    />
  </svg>
);
const PhoneIcon = () => (
  <svg
    className="w-4 h-4"
    fill="none"
    stroke="currentColor"
    viewBox="0 0 24 24"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.6}
      d="M3 5a2 2 0 012-2h2.3a1 1 0 01.95.68l1.1 3.3a1 1 0 01-.5 1.2l-1.6.8a11 11 0 005.4 5.4l.8-1.6a1 1 0 011.2-.5l3.3 1.1a1 1 0 01.68.95V19a2 2 0 01-2 2A16 16 0 013 5z"
    />
  </svg>
);
const ClockIcon = () => (
  <svg
    className="w-4 h-4"
    fill="none"
    stroke="currentColor"
    viewBox="0 0 24 24"
  >
    <circle cx="12" cy="12" r="9" strokeWidth={1.6} />
    <path strokeLinecap="round" strokeWidth={1.6} d="M12 7v5l3 2" />
  </svg>
);

export default function ContactUs() {
  const { darkMode } = useTheme();

  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [errors, setErrors] = useState({});
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null); // { ok: boolean, text: string }

  // Theme tokens
  // ── Theme ──────────────────────────────────────────────────────────────────
  const panelBg = darkMode ? "#0B1929" : "#ffffff";
  const pageBg = darkMode ? "#060f1a" : "#f0f4f8";
  const cardBg = darkMode ? "#0B1929" : "#ffffff";
  const border = darkMode ? "#1E3448" : "#e2e8f0";
  const text = darkMode ? "#ffffff" : "#0B1929";
  const muted = "#8FA3B1";
  const inputBg = darkMode ? "#060f1a" : "#f8fafc";

  const inputStyle = (hasError) => ({
    background: inputBg,
    color: text,
    border: `1px solid ${hasError ? "#ef4444" : border}`,
  });

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = "Please enter your name.";
    if (!form.email.trim()) e.email = "Please enter your email.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      e.email = "This email address looks invalid.";
    if (!form.message.trim()) e.message = "Please write a message.";
    else if (form.message.length > MAX_MESSAGE)
      e.message = `Maximum ${MAX_MESSAGE} characters.`;
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setResult(null);
    if (!validate()) return;

    // honeypot: real people never fill this hidden field, bots do
    if (form.website) {
      setForm({ name: "", email: "", message: "", website: "" });
      setResult({
        ok: true,
        text: "Thank you! Your message was sent. We will get back to you shortly.",
      });
      return;
    }

    setSending(true);
    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim(),
          message: form.message.trim(),
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setForm({ name: "", email: "", message: "", website: "" });
      setResult({
        ok: true,
        text: "Thank you! Your message was sent. We will get back to you shortly.",
      });
    } catch (err) {
      console.error("[ContactPublic]", err);
      setResult({
        ok: false,
        text: "Sorry, your message could not be sent. Please try again or use the contacts on the right.",
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ background: pageBg }}>
      <header
        className="flex items-center justify-between px-4 h-12 flex-shrink-0"
        style={{ background: "#0B1929", borderBottom: "1px solid #1E3448" }}
      >
        <img
          src={logo}
          alt="DeliveryTracker"
          className="h-10 w-auto select-none"
          draggable={false}
        />
        <Link
          to="/login"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-[#1E3448] transition"
          style={{ color: "#F5A623" }}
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
              d="M19 12H5m6-6l-6 6 6 6"
            />
          </svg>
          Back to login
        </Link>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <LeftBar />
        <main className="flex-1 p-4 sm:p-6">
          <div className="max-w-6xl mx-auto">
            {/* Heading */}
            <div className="mb-6">
              <h1
                className="text-2xl font-bold"
                style={{ color: text, fontFamily: "Syne, sans-serif" }}
              >
                Contact us
              </h1>
              <p className="text-sm mt-1" style={{ color: muted }}>
                Need help or information? Account suspended or subscription
                ended? Write to us or call the right team directly.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* ── Form ─────────────────────────────────────────── */}
              <form
                onSubmit={handleSubmit}
                noValidate
                className="rounded-2xl p-6 shadow-sm self-start"
                style={{ background: cardBg, border: `1px solid ${border}` }}
              >
                <h2
                  className="text-base font-semibold mb-4"
                  style={{ color: text, fontFamily: "Syne, sans-serif" }}
                >
                  Send us a message
                </h2>

                {/* honeypot: hidden from people, bots fill it */}
                <input
                  name="website"
                  value={form.website}
                  onChange={handleChange}
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    left: "-9999px",
                    width: 1,
                    height: 1,
                    opacity: 0,
                  }}
                />

                <label className="block mb-4">
                  <span
                    className="text-xs font-medium"
                    style={{ color: muted }}
                  >
                    Name
                  </span>
                  <input
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    maxLength={100}
                    placeholder="Your full name"
                    className="mt-1 w-full rounded-lg px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#F5A623]/50"
                    style={inputStyle(errors.name)}
                  />
                  {errors.name && (
                    <span className="text-xs text-red-500">{errors.name}</span>
                  )}
                </label>

                <label className="block mb-4">
                  <span
                    className="text-xs font-medium"
                    style={{ color: muted }}
                  >
                    Email
                  </span>
                  <input
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder="you@example.com"
                    className="mt-1 w-full rounded-lg px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#F5A623]/50"
                    style={inputStyle(errors.email)}
                  />
                  {errors.email && (
                    <span className="text-xs text-red-500">{errors.email}</span>
                  )}
                </label>

                <label className="block mb-4">
                  <span
                    className="text-xs font-medium"
                    style={{ color: muted }}
                  >
                    Message
                  </span>
                  <textarea
                    name="message"
                    rows={6}
                    value={form.message}
                    onChange={handleChange}
                    placeholder="How can we help you?"
                    className="mt-1 w-full rounded-lg px-3 py-2.5 text-sm outline-none resize-none focus:ring-2 focus:ring-[#F5A623]/50"
                    style={inputStyle(errors.message)}
                  />
                  <div className="flex justify-between">
                    <span className="text-xs text-red-500">
                      {errors.message}
                    </span>
                    <span
                      className="text-xs"
                      style={{
                        color:
                          form.message.length > MAX_MESSAGE ? "#ef4444" : muted,
                      }}
                    >
                      {form.message.length}/{MAX_MESSAGE}
                    </span>
                  </div>
                </label>

                {result && (
                  <div
                    role="status"
                    className="mb-4 rounded-lg px-3 py-2.5 text-sm"
                    style={{
                      background: result.ok
                        ? "rgba(34,197,94,0.12)"
                        : "rgba(239,68,68,0.12)",
                      color: result.ok ? "#16a34a" : "#ef4444",
                      border: `1px solid ${result.ok ? "rgba(34,197,94,0.35)" : "rgba(239,68,68,0.35)"}`,
                    }}
                  >
                    {result.text}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={sending}
                  className="w-full flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition disabled:opacity-60"
                  style={{ background: "#F5A623", color: "#0B1929" }}
                >
                  {sending ? (
                    <>
                      <span className="w-4 h-4 rounded-full border-2 border-[#0B1929]/30 border-t-[#0B1929] animate-spin" />
                      Sending…
                    </>
                  ) : (
                    <>
                      Send message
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
                          d="M5 12h14m-6-6l6 6-6 6"
                        />
                      </svg>
                    </>
                  )}
                </button>
              </form>

              {/* ── Illustration + contacts ──────────────────────── */}
              <div className="flex flex-col gap-6">
                <div
                  className="rounded-2xl overflow-hidden shadow-sm"
                  style={{ border: `1px solid ${border}` }}
                >
                  <ServiceIllustration />
                </div>

                {CONTACTS.map((c) => (
                  <div
                    key={c.key}
                    className="rounded-2xl p-5 shadow-sm"
                    style={{
                      background: cardBg,
                      border: `1px solid ${border}`,
                    }}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className="w-1.5 h-5 rounded-full"
                        style={{ background: "#F5A623" }}
                      />
                      <h3
                        className="text-sm font-semibold"
                        style={{ color: text, fontFamily: "Syne, sans-serif" }}
                      >
                        {c.title}
                      </h3>
                    </div>
                    <p className="text-xs mb-3" style={{ color: muted }}>
                      {c.desc}
                    </p>

                    <ul className="space-y-2 text-sm" style={{ color: text }}>
                      <li className="flex items-center gap-2">
                        <span style={{ color: "#F5A623" }}>
                          <MailIcon />
                        </span>
                        <a
                          href={`mailto:${c.email}`}
                          className="hover:underline"
                        >
                          {c.email}
                        </a>
                      </li>
                      <li className="flex items-center gap-2">
                        <span style={{ color: "#F5A623" }}>
                          <PhoneIcon />
                        </span>
                        <a
                          href={`tel:${c.phone.replace(/\s/g, "")}`}
                          className="hover:underline"
                        >
                          {c.phone}
                        </a>
                      </li>
                      <li
                        className="flex items-center gap-2"
                        style={{ color: muted }}
                      >
                        <span style={{ color: "#F5A623" }}>
                          <ClockIcon />
                        </span>
                        {c.hours}
                      </li>
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
