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
      }
    }
  },
  plugins: []
};
