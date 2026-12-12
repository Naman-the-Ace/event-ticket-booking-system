/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Space Grotesk"', "ui-sans-serif", "system-ui", "sans-serif"],
        sans: ['"Plus Jakarta Sans"', "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        neo: "4px 4px 0px #000000",
        "neo-lg": "6px 6px 0px #000000",
        "neo-lime": "4px 4px 0px #A3E635",
        "neo-violet": "4px 4px 0px #A855F7",
      },
    },
  },
  plugins: [],
};
