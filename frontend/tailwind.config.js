/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Brand palette — from CLAUDE.md §10
        ink:   '#14181F',
        paper: '#F7F7F5',
        teal: {
          DEFAULT: '#2E4B4F',
          light:   '#3D6B71',
          dark:    '#1E3337',
        },
        amber: {
          DEFAULT: '#C97A3F',
          light:   '#D9924F',
          dark:    '#A8632F',
        },
        slate: {
          DEFAULT: '#5B6470',
          light:   '#8A939E',
          lighter: '#E8EAED',
          dark:    '#3D444F',
        },
        // Semantic
        success: { DEFAULT: '#3D8B5E', light: '#EDF7F2', dark: '#2A6142' },
        error:   { DEFAULT: '#B93C3C', light: '#FCEAEA', dark: '#8B2C2C'  },
        warning: { DEFAULT: '#C97A3F', light: '#FDF3EB', dark: '#A8632F'  },
        info:    { DEFAULT: '#2E4B4F', light: '#EBF2F3', dark: '#1E3337'  },
      },

      fontFamily: {
        sans: ['"IBM Plex Sans"', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'Consolas', 'monospace'],
      },

      fontSize: {
        display:    ['1.75rem',   { lineHeight: '2rem',    fontWeight: '700' }],
        heading:    ['1.25rem',   { lineHeight: '1.5rem',  fontWeight: '600' }],
        subheading: ['1rem',      { lineHeight: '1.375rem',fontWeight: '600' }],
        body:       ['0.875rem',  { lineHeight: '1.375rem',fontWeight: '400' }],
        caption:    ['0.75rem',   { lineHeight: '1rem',    fontWeight: '400' }],
        data:       ['0.8125rem', { lineHeight: '1.25rem', fontWeight: '400' }],
      },

      borderRadius: {
        DEFAULT: '6px',
        sm:  '4px',
        md:  '6px',
        lg:  '10px',
        xl:  '14px',
      },

      boxShadow: {
        card:  '0 1px 3px 0 rgba(20,24,31,0.08), 0 1px 2px -1px rgba(20,24,31,0.06)',
        modal: '0 8px 32px 0 rgba(20,24,31,0.18)',
      },

      spacing: {
        sidebar:           '240px',
        'sidebar-icon':    '64px',
        topbar:            '56px',
        bottomnav:         '60px',
      },

      keyframes: {
        shimmer: {
          '0%':   { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0'  },
        },
        'fade-in': {
          from: { opacity: '0', transform: 'translateY(6px)' },
          to:   { opacity: '1', transform: 'translateY(0)'   },
        },
        'slide-in-right': {
          from: { opacity: '0', transform: 'translateX(16px)' },
          to:   { opacity: '1', transform: 'translateX(0)'    },
        },
        'scale-in': {
          from: { opacity: '0', transform: 'scale(0.96)' },
          to:   { opacity: '1', transform: 'scale(1)'    },
        },
      },

      animation: {
        shimmer:        'shimmer 1.8s ease-in-out infinite',
        'fade-in':      'fade-in 180ms ease-out both',
        'slide-in-right':'slide-in-right 200ms ease-out both',
        'scale-in':     'scale-in 180ms ease-out both',
      },
    },
  },
  plugins: [],
}
