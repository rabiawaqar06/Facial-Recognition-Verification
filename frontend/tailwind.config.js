/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        widget: {
          // Dark, macOS-style surface tones (Control Center / Notification
          // Center panels) instead of a bright gradient card.
          bg1: "#1c1c1e",
          bg2: "#28282c",
          panel: "#232326",
          accent: "#0a84ff", // Apple system blue
        },
      },
      borderRadius: {
        card: "20px",
      },
      boxShadow: {
        floating: "0 24px 70px -12px rgba(0,0,0,0.65), 0 4px 16px rgba(0,0,0,0.35)",
      },
      keyframes: {
        "toast-in": {
          "0%": { transform: "translateY(-8px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        "pulse-soft": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.55" },
        },
      },
      animation: {
        "toast-in": "toast-in 0.25s ease-out",
        "pulse-soft": "pulse-soft 2s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
