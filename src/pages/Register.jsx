import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

export default function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) =>
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("http://localhost:8080/api/users/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: form.username,
          email: form.email,
          password: form.password,
        }),
      });
      const data = await res.text();
      if (!res.ok) throw new Error(data || "Registration failed");
      navigate("/login");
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
        {/* Geometric shapes */}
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
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-9 h-9 bg-[#F5A623] rounded-lg flex items-center justify-center">
            <svg
              className="w-5 h-5 text-[#0B1929]"
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <path d="M1 3h15v13H1V3zm15 5h4l3 3v5h-7V8zM3 16a2 2 0 100 4 2 2 0 000-4zm14 0a2 2 0 100 4 2 2 0 000-4z" />
            </svg>
          </div>
          <span className="text-white font-semibold text-lg tracking-tight">
            DeliveryTracker
          </span>
        </div>

        {/* Center illustration */}
        <div className="relative z-10 flex flex-col items-center justify-center flex-1 py-12">
          {/* Route/Map illustration */}
          <svg viewBox="0 0 320 220" className="w-[320px]" fill="none">
            {/* Map grid lines */}
            <line
              x1="0"
              y1="60"
              x2="320"
              y2="60"
              stroke="#1E3448"
              strokeWidth="1"
            />
            <line
              x1="0"
              y1="120"
              x2="320"
              y2="120"
              stroke="#1E3448"
              strokeWidth="1"
            />
            <line
              x1="0"
              y1="180"
              x2="320"
              y2="180"
              stroke="#1E3448"
              strokeWidth="1"
            />
            <line
              x1="60"
              y1="0"
              x2="60"
              y2="220"
              stroke="#1E3448"
              strokeWidth="1"
            />
            <line
              x1="130"
              y1="0"
              x2="130"
              y2="220"
              stroke="#1E3448"
              strokeWidth="1"
            />
            <line
              x1="200"
              y1="0"
              x2="200"
              y2="220"
              stroke="#1E3448"
              strokeWidth="1"
            />
            <line
              x1="270"
              y1="0"
              x2="270"
              y2="220"
              stroke="#1E3448"
              strokeWidth="1"
            />

            {/* Route path */}
            <path
              d="M40 180 Q40 120 100 120 Q160 120 160 80 Q160 40 230 40 Q280 40 280 80"
              stroke="#F5A623"
              strokeWidth="2.5"
              strokeDasharray="6 3"
              opacity="0.8"
            />

            {/* Location pins */}
            {/* Start */}
            <circle cx="40" cy="180" r="8" fill="#F5A623" />
            <text
              x="40"
              y="184"
              textAnchor="middle"
              fill="#0B1929"
              fontSize="9"
              fontWeight="bold"
            >
              A
            </text>
            <circle cx="40" cy="180" r="14" fill="#F5A623" opacity="0.2" />

            {/* Waypoint 1 */}
            <circle
              cx="160"
              cy="80"
              r="6"
              fill="#2A4A65"
              stroke="#F5A623"
              strokeWidth="1.5"
            />
            <circle cx="160" cy="80" r="2" fill="#F5A623" />

            {/* End */}
            <circle
              cx="280"
              cy="80"
              r="8"
              fill="#0B1929"
              stroke="#F5A623"
              strokeWidth="2"
            />
            <text
              x="280"
              y="84"
              textAnchor="middle"
              fill="#F5A623"
              fontSize="9"
              fontWeight="bold"
            >
              B
            </text>
            <circle cx="280" cy="80" r="14" fill="#F5A623" opacity="0.15" />

            {/* Truck on route */}
            <g transform="translate(108, 104) rotate(-35)">
              <rect
                x="-12"
                y="-7"
                width="24"
                height="14"
                rx="2"
                fill="#F5A623"
              />
              <rect
                x="12"
                y="-4"
                width="10"
                height="8"
                rx="1"
                fill="#2A4A65"
                stroke="#F5A623"
                strokeWidth="0.5"
              />
              <circle
                cx="-6"
                cy="7"
                r="3"
                fill="#0B1929"
                stroke="#F5A623"
                strokeWidth="1"
              />
              <circle
                cx="8"
                cy="7"
                r="3"
                fill="#0B1929"
                stroke="#F5A623"
                strokeWidth="1"
              />
            </g>

            {/* Signal radius */}
            <circle
              cx="108"
              cy="100"
              r="22"
              stroke="#F5A623"
              strokeWidth="0.8"
              opacity="0.2"
              strokeDasharray="2 4"
            />
            <circle
              cx="108"
              cy="100"
              r="35"
              stroke="#F5A623"
              strokeWidth="0.5"
              opacity="0.1"
              strokeDasharray="2 6"
            />

            {/* Region labels */}
            <rect x="10" y="10" width="44" height="16" rx="3" fill="#1E3448" />
            <text x="32" y="22" textAnchor="middle" fill="#8FA3B1" fontSize="7">
              Tunis
            </text>

            <rect
              x="200"
              y="130"
              width="50"
              height="16"
              rx="3"
              fill="#1E3448"
            />
            <text
              x="225"
              y="142"
              textAnchor="middle"
              fill="#8FA3B1"
              fontSize="7"
            >
              Sfax
            </text>

            <rect x="235" y="10" width="60" height="16" rx="3" fill="#1E3448" />
            <text
              x="265"
              y="22"
              textAnchor="middle"
              fill="#8FA3B1"
              fontSize="7"
            >
              Sousse
            </text>
          </svg>

          <p className="text-[#8FA3B1] text-sm mt-8 text-center leading-relaxed max-w-xs">
            Manage your fleet across all 24 Tunisian governorates from a single
            dashboard.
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
      <div className="flex-1 flex flex-col items-center justify-center px-8 py-12 bg-white overflow-y-auto">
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
              Create account.
            </h1>
            <p className="text-[#8FA3B1] mt-2 text-sm">
              Register as a delivery manager
            </p>
          </div>

          {/* Error */}
          {error && (
            <div className="mb-5 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm">
              {error}
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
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

            {/* Email */}
            <div>
              <label className="block text-sm text-[#0B1929] font-medium mb-2">
                Email
              </label>
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                required
                placeholder="you@company.com"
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

            {/* Confirm password */}
            <div>
              <label className="block text-sm text-[#0B1929] font-medium mb-2">
                Confirm password
              </label>
              <input
                type="password"
                name="confirmPassword"
                value={form.confirmPassword}
                onChange={handleChange}
                required
                placeholder="••••••••"
                className="w-full px-4 py-3 rounded-2xl border border-[#D1DDE6] text-[#0B1929] placeholder-[#C0CDD6] text-sm focus:outline-none focus:border-[#F5A623] focus:ring-2 focus:ring-[#F5A623]/20 transition"
              />
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-[#0B1929] text-white rounded-2xl font-semibold text-sm hover:bg-[#F5A623] hover:text-[#0B1929] transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed mt-2"
            >
              {loading ? "Creating account..." : "Create account"}
            </button>
          </form>

          {/* Footer */}
          <p className="mt-6 text-xs text-[#8FA3B1] text-center">
            Already have an account?{" "}
            <Link
              to="/login"
              className="text-[#0B1929] font-medium hover:text-[#F5A623] transition"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
