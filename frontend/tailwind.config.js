/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'Noto Sans Khmer', 'sans-serif'],
        serif: ['Playfair Display', 'Noto Serif Khmer', 'serif']
      },
      colors: {
        espresso: {
          50: '#faf7f5', 100: '#f3ece7', 200: '#e5d6cc', 300: '#d2b8a7',
          400: '#bc947b', 500: '#a87658', 600: '#986348', 700: '#7e503b',
          800: '#674334', 900: '#55382d', 950: '#2d1c15'
        },
        caramel: { 400: '#f59e0b', 500: '#d97706', 600: '#b45309' }
      },
      boxShadow: {
        '2xs': '0 1px 2px rgba(45,28,21,0.06)',
        xs: '0 1px 3px rgba(45,28,21,0.08)'
      }
    }
  },
  plugins: []
};
