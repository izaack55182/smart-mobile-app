/** @type {import('tailwindcss').Config} */
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        background: token('background'),
        foreground: token('foreground'),
        card: { DEFAULT: token('card'), foreground: token('card-foreground'), interactive: token('card-interactive') },
        primary: { DEFAULT: token('primary'), foreground: token('primary-foreground') },
        secondary: { DEFAULT: token('secondary'), foreground: token('secondary-foreground') },
        muted: { DEFAULT: token('muted'), foreground: token('muted-foreground') },
        accent: { DEFAULT: token('accent'), foreground: token('accent-foreground') },
        destructive: { DEFAULT: token('destructive'), foreground: token('destructive-foreground') },
        popover: { DEFAULT: token('popover'), foreground: token('popover-foreground') },
        ring: token('ring'),
        border: token('border'),
        input: token('input'),
      },
      // Mismo radio base que la web (6px).
      borderRadius: { lg: '6px', md: '4px', sm: '2px' },
      // React Native no elige el peso por fontWeight con fuentes custom: un archivo por peso.
      // Los nombres deben coincidir con src/config/fonts.ts.
      fontFamily: {
        inter: ['Inter_400Regular'],
        'inter-medium': ['Inter_500Medium'],
        'inter-semibold': ['Inter_600SemiBold'],
        'inter-bold': ['Inter_700Bold'],
      },
      // Escala de la web (px, no rem: NativeWind usa rem de 14px).
      fontSize: {
        h1: ['36px', '40px'],
        h2: ['30px', '34px'],
        h3: ['24px', '32px'],
        h4: ['20px', '24px'],
        'body-lg': ['18px', '24px'],
        'body-md': ['16px', '22px'],
        'body-sm': ['14px', '20px'],
        'body-xs': ['12px', '16px'],
        button: ['14px', '20px'],
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};
