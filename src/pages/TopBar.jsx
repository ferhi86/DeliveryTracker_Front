import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import logo from "../assets/icons/compact-on-dark.svg";

// Usage: <TopBar />   or   <TopBar darkMode={darkMode} />

function TopBar({ panelBg, border }) {
  const navigate = useNavigate();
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

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem("role");
    setMenuOpen(false);
    navigate("/login", { replace: true });
  };

  return (
    <header
      className="no-print relative flex items-center justify-between px-4 h-12 flex-shrink-0 z-[2000]"
      style={{ background: "#0B1929", borderBottom: "1px solid #1E3448" }}
    >
      {/* Brand + nav */}

      <img
        src={logo}
        alt="DeliveryTracker"
        className="h-12 w-auto select-none"
        draggable={false}
      />
      <button
        type="button"
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E3448] text-[#F5A623] text-xs font-medium hover:bg-[#F5A623]/10 transition"
        onClick={() => navigate("/manage")}
      >
        <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
          <path d="M1 3h15v13H1V3zm15 5h4l3 3v5h-7V8zM3 16a2 2 0 100 4 2 2 0 000-4zm14 0a2 2 0 100 4 2 2 0 000-4z" />
        </svg>
        Manage delivery men
      </button>

      <button
        type="button"
        className="flex items-center gap-1.5 px-3 py-1.5 ml-[700px] rounded-lg bg-[#1E3448] text-[#F5A623] text-xs font-medium hover:bg-[#F5A623]/10 transition"
        onClick={() => navigate("/contact")}
      >
        <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.6}
            d="M3 7l9 6 9-6M4 5h16a1 1 0 011 1v12a1 1 0 01-1 1H4a1 1 0 01-1-1V6a1 1 0 011-1z"
          />
        </svg>
        contact us
      </button>

      {/* User + logout */}
      <div className="flex items-center gap-3">
        <span className="text-[#8FA3B1] text-xs  font-bold hidden sm:block">
          {user.username.toUpperCase()}
        </span>
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="w-8 h-8 rounded-full bg-[#1E3448] border-2 border-[#F5A623] flex items-center justify-center cursor-pointer  hover:bg-[#F5A623]/10 transition"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
          >
            <svg
              className="w-4 h-4 text-[#8FA3B1]"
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
          </button>
          {menuOpen && (
            <div
              className="absolute right-0 top-full mt-2 w-36 rounded-xl border shadow-xl overflow-hidden"
              style={{ background: panelBg, borderColor: border }}
            >
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-red-500 hover:bg-red-50 transition"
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
                    d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                  />
                </svg>
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export default TopBar;
