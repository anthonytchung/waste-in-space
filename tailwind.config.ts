import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#132437",
        muted: "#4e6277",
        paper: "#f8fbf7",
        navy: "#16324f",
        sky: "#4aa8ff",
        teal: "#0f9f9a",
        mint: "#58c27d",
        yellow: "#f7c948",
        coral: "#f36f5f",
        violet: "#7e5bef",
      },
      boxShadow: {
        kiosk: "0 22px 55px rgba(16, 37, 62, 0.16)",
      },
      fontFamily: {
        rounded: [
          "Inter",
          "ui-rounded",
          "SF Pro Rounded",
          "Avenir Next",
          "system-ui",
          "sans-serif",
        ],
      },
    },
  },
  plugins: [],
} satisfies Config;
