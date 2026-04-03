/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      boxShadow: {
        glow: "0 0 0 1px rgba(255,255,255,0.05), 0 20px 80px rgba(15,23,42,0.18)",
      },
      backgroundImage: {
        "hero-gradient":
          "radial-gradient(circle at top, rgba(239, 68, 68, 0.15), transparent 30%), linear-gradient(180deg, #020617 0%, #0f172a 100%)",
      },
    },
  },
  plugins: [],
};