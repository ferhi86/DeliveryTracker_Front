/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy:  "#0B1929",
        amber: "#F5A623",
        slate: "#8FA3B1",
      },
      fontFamily: {
        sans:    ["Inter", "sans-serif"],
        display: ["Syne", "sans-serif"],
      },
    },
  },
  plugins: [],
}
