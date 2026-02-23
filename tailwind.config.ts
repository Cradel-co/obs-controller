import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Courier New', 'monospace'],
      },
      colors: {
        obs: {
          bg:      '#111118',
          panel:   '#181825',
          surface: '#1e1e2e',
          surface2:'#242436',
          border:  'rgba(255,255,255,0.05)',
        },
        brand: {
          50:  '#f0f4ff',
          100: '#e0e9ff',
          400: '#818cf8',
          500: '#6366f1',
          600: '#4f46e5',
          700: '#4338ca',
          900: '#1e1b4b',
        },
        live: {
          500: '#e94560',
          600: '#c73652',
        },
      },
      backdropBlur: {
        xs: '2px',
      },
      animation: {
        'slide-up':   'slideUp 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'slide-down': 'slideDown 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'fade-in':    'fadeIn 0.4s ease forwards',
        'glow':       'glow 2s ease-in-out infinite alternate',
        'flag-slide': 'flag-slide 0.7s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'live-pulse': 'live-pulse 1.5s ease-in-out infinite',
        'live-timer': 'live-timer 1s step-end infinite',
        'dot-blink':  'dot-blink 1.2s ease-in-out infinite',
      },
      keyframes: {
        slideUp: {
          '0%':   { transform: 'translateY(100%)', opacity: '0' },
          '100%': { transform: 'translateY(0)',    opacity: '1' },
        },
        slideDown: {
          '0%':   { transform: 'translateY(-20px)', opacity: '0' },
          '100%': { transform: 'translateY(0)',     opacity: '1' },
        },
        fadeIn: {
          '0%':   { opacity: '0' },
          '100%': { opacity: '1' },
        },
        glow: {
          '0%':   { boxShadow: '0 0 20px rgba(99,102,241,0.3)' },
          '100%': { boxShadow: '0 0 40px rgba(99,102,241,0.7)' },
        },
        'flag-slide': {
          '0%':   { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(0)' },
        },
        'live-pulse': {
          '0%, 100%': { boxShadow: '0 0 20px rgba(233,69,96,0.4)' },
          '50%':      { boxShadow: '0 0 50px rgba(233,69,96,0.8)' },
        },
        'live-timer': {
          '0%, 100%': { opacity: '1' },
          '50%':      { opacity: '0.4' },
        },
        'dot-blink': {
          '0%, 100%': { opacity: '1',   transform: 'scale(1)' },
          '50%':      { opacity: '0.3', transform: 'scale(0.7)' },
        },
      },
    },
  },
  plugins: [],
}

export default config
