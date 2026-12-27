// Tailwind CSS 4 reads its theme from `app/globals.css` by default. This file
// is loaded there through `@config` so `ink`, `action` and `refusal` exist as
// named theme tokens for `@apply` and for editors that inspect a JS config.
const config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        background: '#EAF2EF',
        surface: '#F7FAF8',
        'surface-raised': '#FFFFFF',
        ink: {
          DEFAULT: '#12312B',
          muted: '#4A645F',
          faint: '#6C837E',
        },
        line: {
          DEFAULT: '#C6D8D3',
          strong: '#9EBAB3',
        },
        action: {
          DEFAULT: '#0B6B57',
          strong: '#084F40',
          tint: '#DCEEE8',
          soft: '#EAF5F1',
        },
        'on-action': '#FFFFFF',
        'on-ink': '#EAF2EF',
        'on-ink-muted': '#A7C2BB',
        refusal: {
          DEFAULT: '#A3341F',
          tint: '#F4DFD9',
          soft: '#FBF1EE',
        },
        amber: '#E3A651',
        teal: '#3F9D8A',
      },
      fontFamily: {
        sans: ['var(--font-plex-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['var(--font-plex-mono)', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
}

export default config
