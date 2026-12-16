/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        stoneBg: '#F8F7F4',
        linenSurface: '#FFFFFF',
        linenBorder: '#E6E2DA',
        charcoal: '#1E2220',
        slateMuted: '#5C6460',
        studioSage: '#3A6B5C',
      },
    },
  },
  plugins: [],
};
