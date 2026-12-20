/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        void: '#07070d',
        ink: { 900: '#0a0a14', 800: '#0f0f1c', 700: '#151527', 600: '#1d1d35', 500: '#2a2a48' },
        accent: 'rgb(var(--accent) / <alpha-value>)',
        accent2: 'rgb(var(--accent2) / <alpha-value>)',
        good: '#3df5a7',
        bad: '#ff4d6d',
        warn: '#ffb347',
      },
      fontFamily: {
        display: ['"Space Grotesk Variable"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono Variable"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 24px -4px rgb(var(--accent) / 0.55)',
        glow2: '0 0 24px -4px rgb(var(--accent2) / 0.55)',
      },
      keyframes: {
        caret: { '0%,100%': { opacity: '1' }, '50%': { opacity: '0.15' } },
        floaty: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-8px)' } },
        shake: {
          '0%,100%': { transform: 'translate(0,0)' },
          '25%': { transform: 'translate(-2px,1px)' },
          '50%': { transform: 'translate(2px,-1px)' },
          '75%': { transform: 'translate(-1px,-2px)' },
        },
      },
      animation: {
        caret: 'caret 1s ease-in-out infinite',
        floaty: 'floaty 5s ease-in-out infinite',
        shake: 'shake 0.18s linear infinite',
      },
    },
  },
  plugins: [],
}
