import { useNavigate } from "react-router-dom";

import { useTheme } from "../context/ThemeContext.jsx";

function SideBar() {
  const navigate = useNavigate();
  const { darkMode, setDarkMode } = useTheme();

  return (
    <aside
      className="flex flex-col items-center py-[300px] gap-6 w-14 flex-shrink-0"
      style={{ background: "#0B1929", borderRight: "1px solid #1E3448" }}
    >
      <button
        onClick={() => navigate("/dashboard")}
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
              d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
            />
          </svg>
        </div>
        <span className="text-[8px] text-[#8FA3B1] font-bold">Dashboard</span>
      </button>

      <div className="flex-1" />

      <button
        onClick={() => setDarkMode((v) => !v)}
        className="w-9 h-9 rounded-xl flex items-center justify-center bg-[#1E3448] hover:bg-[#F5A623]/10 transition"
        title="Toggle dark mode"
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
  );
}

export default SideBar;
