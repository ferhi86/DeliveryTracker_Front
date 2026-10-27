import { createContext, useContext, useState, useEffect } from "react";

// 1. Initialize the context
const ThemeContext = createContext(null);

// 2. Create the provider component

export function ThemeProvider({ children }) {
  // Start from the saved value so dark mode survives page refresh

  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem("darkMode") === "true",
  );

  useEffect(() => {
    localStorage.setItem("darkMode", darkMode);
  }, [darkMode]);

  return (
    // Works on React 18 and 19. (React 19 also allows <ThemeContext value={...}>)
    <ThemeContext.Provider value={{ darkMode, setDarkMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

// 3. Custom hook used by every component
export function useTheme() {
  return useContext(ThemeContext);
}
