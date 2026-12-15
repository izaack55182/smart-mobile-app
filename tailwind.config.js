/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        background: '#ffffff',
        foreground: '#111111',
        muted: '#6b7280',
        border: '#e5e7eb',
        primary: '#111111',
        'primary-foreground': '#ffffff',
        destructive: '#b00020',
      },
    },
  },
  plugins: [],
};
