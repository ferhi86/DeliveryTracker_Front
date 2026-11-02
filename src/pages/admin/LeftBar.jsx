import { useNavigate } from "react-router-dom";

import { useTheme } from "../../context/ThemeContext.jsx";

function LeftBar() {
  const { darkMode, setDarkMode } = useTheme();

  return (
    <aside
      className="flex flex-col items-center py-[150px] gap-6 w-14 flex-shrink-0"
      style={{ background: "#0B1929", borderRight: "1px solid #1E3448" }}
    >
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

export default LeftBar;
