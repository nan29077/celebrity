import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        gray: {
          50: "#faf8fa", 100: "#f5f2f6", 200: "#e7e2e8", 300: "#d6ced9",
          400: "#9b929f", 500: "#706775", 600: "#5c5360", 700: "#483f4b",
          800: "#372e39", 900: "#251f2a",
        },
        accent: {
          50: "#fff2f6", 100: "#ffe2ed", 200: "#ffc7d9", 300: "#ff9ab9",
          400: "#ff769e", 500: "#ff5789", 600: "#e83267", 700: "#bd1c50",
          800: "#9e1645", 900: "#85173e",
        },
        brand: {
          purple: "#7c3aed",
          pink: "#ee3569",
          yellow: "#facc15",
        },
      },
      fontFamily: {
        sans: [
          "Pretendard",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
      },
      keyframes: {
        "fade-in": {
          from: { opacity: "0", transform: "translateY(4px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.2s ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
