/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // 自定義精緻的深色/科技感調色盤 (符合 Web App Guidance)
        brand: {
          50: '#f4f6fb',
          100: '#e7edf7',
          200: '#c8d7ed',
          300: '#99b6dd',
          400: '#628ec9',
          500: '#3e70b0',
          600: '#2f5793',
          700: '#274777',
          800: '#243d64',
          900: '#213554',
          950: '#16233b',
        }
      }
    },
  },
  plugins: [],
}
