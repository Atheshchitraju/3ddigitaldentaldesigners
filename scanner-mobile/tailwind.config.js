/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: [
    "./src/app/**/*.{js,jsx,ts,tsx}",
    "./src/components/**/*.{js,jsx,ts,tsx}",
    "./src/hooks/**/*.{js,jsx,ts,tsx}",
    "./src/services/**/*.{js,jsx,ts,tsx}",
    "./src/store/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        purple: {
          50: "#F6F0FA",
          100: "#E8DDF0",
          200: "#D2BDE0",
          300: "#B89DCB",
          400: "#9D7BB4",
          500: "#805A9C",
          600: "#603E7B",
          700: "#3C2056",
          800: "#230A43",
          900: "#1B0636",
        },
      },
    },
  },
  plugins: [],
};