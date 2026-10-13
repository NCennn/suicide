/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./src/**/*.{vue,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: {
          light: "#FBF4FF",
          100: "#F5E6FF",
          200: "#ECD0FF",
          300: "#DEACFF",
          400: "#C977FF",
          500: "#B544FF",
          600: "#A31FFF",
          DEFAULT: "#9916EF",
          800: "#7712B7",
          900: "#621093",
          950: "#44006E"
        },
        secondary: {
          light: "#FFF2F2",
          100: "#FFE1E1",
          200: "#FFC8C8",
          300: "#FF8B8B",
          400: "#FD6C6C",
          DEFAULT: "#F53E3E",
          600: "#E22020",
          700: "#BE1717",
          800: "#9D1717",
          900: "#821A1A",
          950: "#470808"
        },
        neutral: {
          light: "#F6F6F6",
          100: "#E7E7E7",
          200: "#D1D1D1",
          300: "#B0B0B0",
          400: "#888888",
          500: "#6D6D6D",
          600: "#5D5D5D",
          700: "#4F4F4F",
          800: "#454545",
          900: "#3D3D3D",
          950: "#262626"
        },
        danger: "#EA4646",
        dangerLight: "#FEF2F2",
        success: "#34BD4B",
        successLight: "#F1FCF2",
        warning: "#F5C619",
        warningLight: "#FEFCE8",
        info: "#4B67FF",
        infoLight: "#ECF4FF"
      },
      fontFamily: {
        sans: ["Poppins", "sans-serif"]
      },
      // Skala tipografi Docs/DESIGN.md §4.2: [size, { lineHeight, letterSpacing, fontWeight }]
      fontSize: {
        "display-lg": ["64px", { lineHeight: "72px", letterSpacing: "0", fontWeight: "400" }],
        "display-md": ["48px", { lineHeight: "56px", letterSpacing: "0", fontWeight: "400" }],
        "display-sm": ["40px", { lineHeight: "48px", letterSpacing: "0", fontWeight: "400" }],
        "headline-lg": ["32px", { lineHeight: "40px", letterSpacing: "0", fontWeight: "600" }],
        "headline-md": ["24px", { lineHeight: "36px", letterSpacing: "0", fontWeight: "600" }],
        "headline-sm": ["20px", { lineHeight: "32px", letterSpacing: "0", fontWeight: "600" }],
        "title-lg": ["20px", { lineHeight: "28px", letterSpacing: "0.4px", fontWeight: "500" }],
        "title-md": ["16px", { lineHeight: "24px", letterSpacing: "0.16px", fontWeight: "700" }],
        "title-sm": ["14px", { lineHeight: "20px", letterSpacing: "0.12px", fontWeight: "700" }],
        "label-lg": ["16px", { lineHeight: "24px", letterSpacing: "0.2px", fontWeight: "500" }],
        "label-md": ["14px", { lineHeight: "20px", letterSpacing: "0.4px", fontWeight: "500" }],
        "label-sm": ["12px", { lineHeight: "16px", letterSpacing: "0.6px", fontWeight: "500" }],
        "body-lg": ["16px", { lineHeight: "24px", letterSpacing: "0", fontWeight: "400" }],
        "body-md": ["14px", { lineHeight: "20px", letterSpacing: "0.08px", fontWeight: "400" }],
        "body-sm": ["12px", { lineHeight: "16px", letterSpacing: "0.2px", fontWeight: "400" }]
      },
      // Dua tingkat radius: kontrol (tombol, input) dan permukaan (kartu, panel)
      borderRadius: {
        control: "12px",
        surface: "16px"
      },
      maxWidth: {
        page: "72rem",
        reading: "42rem"
      }
    }
  },
  plugins: []
};
