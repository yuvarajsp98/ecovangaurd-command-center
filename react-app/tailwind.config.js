/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        display: ['Outfit', 'Hanken Grotesk', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['Hanken Grotesk', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['Reddit Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      colors: {
        cobalt: {
          DEFAULT: '#0037B0',
          container: '#1D4ED8',
          canvas: '#FAF8FF',
          surface: '#F3F2FE',
          tint: '#EDEDF9',
          outline: '#C4C5D7',
          ink: '#1A1B23',
          muted: '#434655',
        },
        solar: {
          DEFAULT: '#805600',
          container: '#FEB63C',
        },
        obsidian: {
          950: '#090D16',
          900: '#0E1422',
          850: '#111827',
          800: '#172033',
          700: '#1F2937',
        },
        safety: {
          orange: '#F97316',
          amber: '#B45309',
          emerald: '#0F766E',
          cyan: '#0037B0',
          crimson: '#BA1A1A',
        },
      },
      borderRadius: {
        card: '10px',
        control: '6px',
      },
      boxShadow: {
        'glow-orange': '0 0 24px rgba(249, 115, 22, 0.35)',
        'glow-emerald': '0 0 18px rgba(16, 185, 129, 0.32)',
        'glow-crimson': '0 0 22px rgba(239, 68, 68, 0.45)',
        'glow-cyan': '0 0 18px rgba(6, 182, 212, 0.28)',
      },
      animation: {
        'pulse-ring': 'pulseRing 1.8s cubic-bezier(0.215, 0.61, 0.355, 1) infinite',
        'strobe': 'strobe 0.65s steps(2, start) infinite',
        'flow-dash': 'flowDash 1.4s linear infinite',
      },
      keyframes: {
        pulseRing: {
          '0%': { transform: 'scale(0.85)', opacity: '0.9' },
          '70%, 100%': { transform: 'scale(2.15)', opacity: '0' },
        },
        strobe: {
          '0%, 49%': { opacity: '1' },
          '50%, 100%': { opacity: '0.18' },
        },
        flowDash: {
          '0%': { strokeDashoffset: '24' },
          '100%': { strokeDashoffset: '0' },
        },
      },
    },
  },
  plugins: [],
};
