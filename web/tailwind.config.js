/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'sans-serif'],
        hand: ['"Caveat"', 'cursive'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      colors: {
        paper: '#FFFFFF',
        'paper-warm': '#FCFAF8',
        'paper-linen': '#F7F4F0',
        ink: '#18181B',
        slate: '#6E6E77',
        muted: '#9A9AA3',
        hairline: '#ECE8E2',
        'pastel-yellow': '#FFF4B8',
        'pastel-lavender': '#ECE6FF',
        'pastel-blush': '#FFE4E6',
        'pastel-mint': '#E8F8EF',
        coral: '#F26A6A',
      },
    },
  },
  plugins: [],
};
