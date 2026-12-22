import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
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
