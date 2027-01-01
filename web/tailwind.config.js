/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Space Grotesk"', '"Plus Jakarta Sans"', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'sans-serif'],
        hand: ['"Caveat"', 'cursive'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      colors: {
        cream: '#FFFDF7',
        surface: '#FAF6EE',
        ink: '#111111',
        'neo-yellow': '#FFE14D',
        'pastel-yellow': '#FFF3B0',
        'pastel-lavender': '#E8E0FF',
        'pastel-sky': '#9CE0EE',
        'pastel-blush': '#FFE0E6',
        coral: '#F26A6A',
      },
    },
  },
  plugins: [],
};
