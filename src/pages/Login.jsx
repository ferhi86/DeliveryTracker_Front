import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import logo from "../assets/icons/logo-horizontal-on-dark.svg";

const API_BASE = import.meta.env.VITE_API_BASE;

export default function Login() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) =>
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  // The backend only returns a JWT; the username is its "sub" claim.
  const getUsernameFromToken = (token) => {
    try {
      const b64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
      return JSON.parse(atob(b64)).sub || null;
    } catch {
      return null;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/users/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const text = await res.text();

      if (!res.ok) {
        // show the backend's message (wrong password, inactive account...)
        let msg = "Login failed";
        try {
          msg = JSON.parse(text).error || msg;
        } catch {
          /* keep the default message */
        }
        throw new Error(msg);
      }

      let token;
      let userData = {};

      try {
        // JSON response like { token: "...", role: "ADMIN" }
        const { token: t, ...rest } = JSON.parse(text);
        token = t;
        userData = rest;
      } catch {
        // Backend returned a plain-string token
        token = text;
      }

      // Always keep a username: use the one from the backend if present,
      // otherwise the JWT's "sub" claim, otherwise what was typed in the form.
      userData.username =
        userData.username || getUsernameFromToken(token) || form.username;

      const role = userData.role || "MANAGER"; // "ADMIN" or "MANAGER"

      localStorage.setItem("token", token);
      localStorage.setItem("role", role);
      localStorage.setItem("user", JSON.stringify(userData)); // e.g. {"username":"ferhi","role":"ADMIN"}

      navigate(role === "ADMIN" ? "/admin" : "/dashboard", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen font-sans">
      {/* ── Left panel ── */}
      <div className="hidden lg:flex lg:w-[52%] bg-[#0B1929] flex-col justify-between p-12 relative overflow-hidden">
        {/* Geometric floating shapes */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-16 left-24 w-3 h-3 rounded-full border-2 border-[#F5A623] opacity-60" />
          <div className="absolute top-32 right-32 w-4 h-4 border-2 border-[#F5A623] rotate-45 opacity-40" />
          <div className="absolute top-20 right-48 w-px h-16 bg-[#F5A623] opacity-30" />
          <div className="absolute bottom-48 left-16 w-3 h-3 bg-[#F5A623] opacity-50" />
          <div className="absolute bottom-32 right-24 w-3 h-3 rounded-full border-2 border-[#F5A623] opacity-40" />
          <div className="absolute bottom-64 left-40 w-px h-12 bg-[#8FA3B1] opacity-30 rotate-12" />
          <div className="absolute top-1/2 right-16 w-2 h-2 bg-[#F5A623] opacity-60" />
          <div className="absolute top-1/3 left-12 w-4 h-4 border-2 border-[#8FA3B1] rotate-45 opacity-30" />
        </div>

        {/* Brand */}
        <div className="relative z-10 flex items-center">
          <img src={logo} alt="DeliveryTracker" className="h-[170px] w-auto" />
        </div>
        {/* Center illustration */}
        <div className="relative z-10 flex flex-col items-center justify-center flex-1 py-12">
          {/* Delivery truck SVG */}
          <svg viewBox="0 0 320 220" className="w-[340px]" fill="none">
            {/* Road */}
            <rect x="0" y="185" width="320" height="4" fill="#1E3448" rx="2" />
            <rect
              x="40"
              y="186"
              width="30"
              height="2"
              fill="#F5A623"
              opacity="0.5"
              rx="1"
            />
            <rect
              x="140"
              y="186"
              width="30"
              height="2"
              fill="#F5A623"
              opacity="0.5"
              rx="1"
            />
            <rect
              x="240"
              y="186"
              width="30"
              height="2"
              fill="#F5A623"
              opacity="0.5"
              rx="1"
            />

            {/* Truck body */}
            <rect
              x="20"
              y="120"
              width="180"
              height="65"
              rx="4"
              fill="#1E3448"
              stroke="#2A4A65"
              strokeWidth="1.5"
            />

            {/* Cab */}
            <rect
              x="190"
              y="135"
              width="90"
              height="50"
              rx="4"
              fill="#2A4A65"
              stroke="#3A6080"
              strokeWidth="1.5"
            />

            {/* Windshield */}
            <rect
              x="198"
              y="142"
              width="50"
              height="30"
              rx="3"
              fill="#0B1929"
              stroke="#F5A623"
              strokeWidth="1"
            />
            <line
              x1="222"
              y1="142"
              x2="222"
              y2="172"
              stroke="#F5A623"
              strokeWidth="0.8"
              opacity="0.5"
            />

            {/* Truck logo / stripe */}
            <rect
              x="20"
              y="148"
              width="180"
              height="3"
              fill="#F5A623"
              opacity="0.8"
            />

            {/* Truck brand text area */}
            <rect
              x="30"
              y="130"
              width="80"
              height="14"
              rx="2"
              fill="#F5A623"
              opacity="0.15"
            />
            <text
              x="70"
              y="141"
              textAnchor="middle"
              fill="#F5A623"
              fontSize="8"
              fontFamily="Inter"
              opacity="0.9"
            >
              DELIVERY TRACKER
            </text>

            {/* Door lines */}
            <line
              x1="110"
              y1="151"
              x2="110"
              y2="185"
              stroke="#2A4A65"
              strokeWidth="1.5"
            />
            <circle cx="105" cy="168" r="2" fill="#F5A623" opacity="0.7" />

            {/* Wheels */}
            <circle
              cx="60"
              cy="188"
              r="14"
              fill="#0B1929"
              stroke="#3A6080"
              strokeWidth="2"
            />
            <circle
              cx="60"
              cy="188"
              r="7"
              fill="#1E3448"
              stroke="#F5A623"
              strokeWidth="1.5"
            />
            <circle cx="60" cy="188" r="2" fill="#F5A623" />

            <circle
              cx="155"
              cy="188"
              r="14"
              fill="#0B1929"
              stroke="#3A6080"
              strokeWidth="2"
            />
            <circle
              cx="155"
              cy="188"
              r="7"
              fill="#1E3448"
              stroke="#F5A623"
              strokeWidth="1.5"
            />
            <circle cx="155" cy="188" r="2" fill="#F5A623" />

            <circle
              cx="245"
              cy="188"
              r="14"
              fill="#0B1929"
              stroke="#3A6080"
              strokeWidth="2"
            />
            <circle
              cx="245"
              cy="188"
              r="7"
              fill="#1E3448"
              stroke="#F5A623"
              strokeWidth="1.5"
            />
            <circle cx="245" cy="188" r="2" fill="#F5A623" />

            {/* Speed lines */}
            <line
              x1="0"
              y1="155"
              x2="15"
              y2="155"
              stroke="#F5A623"
              strokeWidth="1.5"
              opacity="0.4"
            />
            <line
              x1="0"
              y1="162"
              x2="10"
              y2="162"
              stroke="#F5A623"
              strokeWidth="1"
              opacity="0.3"
            />
            <line
              x1="0"
              y1="168"
              x2="18"
              y2="168"
              stroke="#F5A623"
              strokeWidth="1.5"
              opacity="0.2"
            />

            {/* GPS/Signal icon above truck */}
            <circle
              cx="100"
              cy="90"
              r="20"
              fill="#F5A623"
              opacity="0.1"
              stroke="#F5A623"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <circle cx="100" cy="90" r="5" fill="#F5A623" />
            <line
              x1="100"
              y1="85"
              x2="100"
              y2="70"
              stroke="#F5A623"
              strokeWidth="1.5"
              strokeDasharray="2 2"
              opacity="0.6"
            />
            <text
              x="100"
              y="67"
              textAnchor="middle"
              fill="#F5A623"
              fontSize="10"
              opacity="0.8"
            >
              ●
            </text>

            {/* Package boxes */}
            <rect
              x="40"
              y="100"
              width="22"
              height="20"
              rx="2"
              fill="#F5A623"
              opacity="0.7"
            />
            <line
              x1="40"
              y1="110"
              x2="62"
              y2="110"
              stroke="#0B1929"
              strokeWidth="1"
            />
            <line
              x1="51"
              y1="100"
              x2="51"
              y2="120"
              stroke="#0B1929"
              strokeWidth="1"
            />

            <rect
              x="68"
              y="104"
              width="18"
              height="16"
              rx="2"
              fill="#F5A623"
              opacity="0.5"
            />
          </svg>

          <p className="text-[#8FA3B1] text-sm mt-8 text-center leading-relaxed max-w-xs">
            Real-time tracking for every delivery.
            <br />
            Every call. Every route. Every moment.
          </p>
        </div>

        {/* Bottom stats */}
        <div className="relative z-10 flex gap-8">
          <div>
            <p className="text-[#F5A623] text-2xl font-bold">24</p>
            <p className="text-[#8FA3B1] text-xs mt-0.5">Governorates</p>
          </div>
          <div className="w-px bg-[#1E3448]" />
          <div>
            <p className="text-[#F5A623] text-2xl font-bold">260+</p>
            <p className="text-[#8FA3B1] text-xs mt-0.5">Regions covered</p>
          </div>
          <div className="w-px bg-[#1E3448]" />
          <div>
            <p className="text-[#F5A623] text-2xl font-bold">Live</p>
            <p className="text-[#8FA3B1] text-xs mt-0.5">GPS tracking</p>
          </div>
        </div>
      </div>

      {/* ── Right panel ── */}
      <div className="flex-1 flex flex-col items-center justify-center px-8 py-12 bg-white">
        {/* Mobile brand */}
        <div className="lg:hidden flex items-center gap-2 mb-10">
          <div className="w-8 h-8 bg-[#0B1929] rounded-lg flex items-center justify-center">
            <svg
              className="w-4 h-4 text-[#F5A623]"
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <path d="M1 3h15v13H1V3zm15 5h4l3 3v5h-7V8zM3 16a2 2 0 100 4 2 2 0 000-4zm14 0a2 2 0 100 4 2 2 0 000-4z" />
            </svg>
          </div>
          <span className="text-[#0B1929] font-semibold text-base">
            DeliveryTracker
          </span>
        </div>

        <div className="w-full max-w-sm">
          {/* Heading */}
          <div className="mb-8">
            <h1
              className="text-4xl font-bold text-[#0B1929] leading-tight"
              style={{ fontFamily: "'Syne', sans-serif" }}
            >
              Welcome back.
            </h1>
            <p className="text-[#8FA3B1] mt-2 text-sm">
              Sign in to your manager account
            </p>
          </div>

          {/* Error */}
          {error && (
            <div className="mb-5 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm">
              {error}
            </div>
          )}

          {/* Form */}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Username */}
            <div>
              <label className="block text-sm text-[#0B1929] font-medium mb-2">
                Username
              </label>
              <input
                type="text"
                name="username"
                value={form.username}
                onChange={handleChange}
                required
                placeholder="your username"
                className="w-full px-4 py-3 rounded-2xl border border-[#D1DDE6] text-[#0B1929] placeholder-[#C0CDD6] text-sm focus:outline-none focus:border-[#F5A623] focus:ring-2 focus:ring-[#F5A623]/20 transition"
              />
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm text-[#0B1929] font-medium mb-2">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  required
                  placeholder="••••••••"
                  className="w-full px-4 py-3 pr-11 rounded-2xl border border-[#D1DDE6] text-[#0B1929] placeholder-[#C0CDD6] text-sm focus:outline-none focus:border-[#F5A623] focus:ring-2 focus:ring-[#F5A623]/20 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8FA3B1] hover:text-[#0B1929] transition"
                >
                  {showPassword ? (
                    <svg
                      className="w-5 h-5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"
                      />
                    </svg>
                  ) : (
                    <svg
                      className="w-5 h-5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                      />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-[#0B1929] text-white rounded-2xl font-semibold text-sm hover:bg-[#F5A623] hover:text-[#0B1929] transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed mt-2"
            >
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>

          {/* Footer links */}

          <div className="mt-6 flex flex-col items-center gap-3">
            <p className="text-xs text-[#8FA3B1] hover:text-[#0B1929] transition underline underline-offset-2">
              Need help or info or register ?{"       "}
              <Link
                to="/help"
                className="text-[#F5A623] font-semibold hover:underline"
              >
                Contact us
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
