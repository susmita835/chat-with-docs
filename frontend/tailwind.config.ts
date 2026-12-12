import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: { sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"] },
      colors: {
        ink: { 50: "#f6f8f8", 100: "#e9eeee", 200: "#d3dcdc", 400: "#7d8c8c", 600: "#46585a", 800: "#1c2b2d", 900: "#0f1b1d" },
        brand: { 50: "#f0fdfa", 100: "#ccfbf1", 200: "#99f6e4", 400: "#2dd4bf", 500: "#14b8a6", 600: "#0d9488", 700: "#0f766e" },
      },
      keyframes: {
        rise: { "0%": { opacity: "0", transform: "translateY(8px)" }, "100%": { opacity: "1", transform: "none" } },
        dot: { "0%,80%,100%": { opacity: ".2" }, "40%": { opacity: "1" } },
      },
      animation: { rise: "rise .35s ease-out both", dot: "dot 1.2s infinite" },
    },
  },
  plugins: [],
} satisfies Config;
