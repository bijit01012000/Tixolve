/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // ── Surfaces (dark AI-native) ─────────────────────────────
        base:    '#0C0F14',  // app background — near-black, blue undertone
        surface: '#14181F',  // cards — the brand "ink" becomes the card surface
        raised:  '#1A2029',  // elevated: hovers, popovers, table headers
        ink:     '#090C10',  // deepest — sidebar shell

        // ── Text ──────────────────────────────────────────────────
        fg:      '#E9EBEE',  // primary text
        muted:   '#9AA3AF',  // secondary text
        faint:   '#666F7C',  // tertiary / disabled
        paper:   '#0C0F14',  // legacy alias → base (kept for compatibility)

        // ── Lines & overlays (no full white borders on dark) ───────
        hairline: 'rgba(255,255,255,0.08)',
        raise:    'rgba(255,255,255,0.05)',

        // ── Brand palette — CLAUDE.md §10, dark-tuned accent ─────
        teal: {
          DEFAULT: '#4CA5B0',  // accent brightened for dark surfaces
          light:   '#7BC7D2',  // hover / emphasis
          dark:    '#2E4B4F',  // original deep teal — fills, tiles
          ghost:   'rgba(76,165,176,0.12)', // tinted backgrounds
        },
        amber: {
          DEFAULT: '#E09656',  // status/priority accent, dark-tuned
          light:   '#F0B077',
          dark:    '#A8632F',
          ghost:   'rgba(224,150,86,0.12)',
        },

        // ── Neutral scale ────────────────────────────────────────
        slate: {
          DEFAULT: '#9AA3AF',
          light:   '#8A93A0',
          lighter: 'rgba(255,255,255,0.06)',
          dark:    '#3D444F',
        },

        // ── Semantic (dark-tuned: strong fg color + ghost bg) ─────
        success: {
          DEFAULT: '#4CAF7D',
          light:   'rgba(76,175,125,0.12)',
          dark:    '#2A6142',
        },
        error: {
          DEFAULT: '#E06C5F',
          light:   'rgba(224,108,95,0.12)',
          dark:    '#8B2C2C',
        },
        warning: {
          DEFAULT: '#E09656',
          light:   'rgba(224,150,86,0.12)',
          dark:    '#A8632F',
        },
        info: {
          DEFAULT: '#4CA5B0',
          light:   'rgba(76,165,176,0.12)',
          dark:    '#1E3337',
        },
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
        card:  '0 1px 2px 0 rgba(0,0,0,0.4), 0 4px 16px -4px rgba(0,0,0,0.5)',
        modal: '0 8px 32px 0 rgba(0,0,0,0.6)',
        pop:   '0 4px 24px -4px rgba(0,0,0,0.55)',
        glow:  '0 0 0 1px rgba(76,165,176,0.25), 0 0 24px -6px rgba(76,165,176,0.45)',
      },

      spacing: {
        sidebar:        '240px',
        'sidebar-icon': '64px',
        topbar:         '56px',
        bottomnav:      '60px',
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
        blink: {
          '0%, 100%': { opacity: '1' },
          '50%':      { opacity: '0' },
        },
        'pulse-dot': {
          '0%, 100%': { opacity: '1', transform: 'scale(1)' },
          '50%':      { opacity: '0.5', transform: 'scale(0.8)' },
        },
      },

      animation: {
        shimmer:         'shimmer 1.8s ease-in-out infinite',
        'fade-in':       'fade-in 180ms ease-out both',
        'slide-in-right':'slide-in-right 200ms ease-out both',
        'scale-in':      'scale-in 180ms ease-out both',
        blink:           'blink 1s step-end infinite',
        'pulse-dot':     'pulse-dot 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
