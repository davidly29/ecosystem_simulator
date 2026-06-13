/**
 * Tailwind consumes the design tokens (spec §4.1) via CSS custom properties so
 * tokens.ts → tokens.css is the single source of truth. Colours are RGB-channel
 * vars wrapped with <alpha-value> so opacity modifiers (bg-ink/10) work.
 * Backward-compatible aliases (water.light, plant, severity…) are kept so the
 * existing components need no churn.
 */
const c = (name) => `rgb(var(--color-${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // token names
        paper: c('paper'),
        surface: c('surface'),
        ink: c('ink'),
        inkMuted: c('ink-muted'),
        water500: c('water-500'),
        water300: c('water-300'),
        water700: c('water-700'),
        leaf500: c('leaf-500'),
        leaf300: c('leaf-300'),
        earth500: c('earth-500'),
        danger: c('danger'),
        warn: c('warn'),
        focus: c('focus'),
        // backward-compatible aliases (used across existing components)
        water: { DEFAULT: c('water-500'), light: c('water-300'), dark: c('water-700') },
        plant: { DEFAULT: c('leaf-500'), light: c('leaf-300') },
        earth: { DEFAULT: c('earth-500'), light: '#C9A876' },
        severity: { required: c('danger'), recommended: c('warn'), optional: '#9AA39C' },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Fraunces', 'Georgia', 'serif'],
      },
      borderRadius: {
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        pill: 'var(--radius-pill)',
      },
      transitionTimingFunction: {
        organic: 'var(--motion-ease)',
      },
      transitionDuration: {
        fast: '120ms',
        base: '220ms',
        slow: '420ms',
      },
    },
  },
  plugins: [],
};
