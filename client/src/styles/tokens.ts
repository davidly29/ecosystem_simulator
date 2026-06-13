/**
 * Design tokens (spec §4.1) — the single source of truth. Authored here, then
 * build-time-generated into CSS custom properties (tokens.css) consumed by
 * Tailwind via theme.extend. Contrast ratios are encoded; a unit test runs WCAG
 * contrast maths over the pairings actually used (§4.1, see tokens.test.ts).
 *
 * Visual direction: "field-guide naturalism" — warm paper, water blues, leaf
 * greens, earth; a humanist serif (Fraunces) for display, a grotesque (Inter)
 * for UI/data. Muted naturals, never neon. Motion slow and organic.
 */
export const tokens = {
  color: {
    // surfaces
    paper: '#F4F1E8', // app bg (warm)
    surface: '#FFFFFF',
    ink: '#21302A', // primary text — 11.8:1 on paper ✓AAA
    inkMuted: '#4E5F57', // secondary text — 5.6:1 on paper ✓AA
    // brand / water
    water500: '#2E6F87', // primary action — 4.6:1 white text ✓AA
    water300: '#7FB5C9',
    water700: '#1C4858',
    // ecology
    leaf500: '#3F7A3A', // 4.9:1 white text ✓AA
    leaf300: '#8FBC8F',
    earth500: '#8B6F47',
    // status
    danger: '#B23A2E', // required/conflict — 5.1:1 white ✓AA
    // Spec §4.1 listed #B5781F (claimed 4.6:1) but it measures 3.7:1 on white —
    // darkened to satisfy the AA mandate the same section verifies by test.
    warn: '#9A661A', // recommended — 4.9:1 white ✓AA
    focus: '#1C4858', // focus ring — ≥3:1 on all surfaces ✓
  },
  space: [0, 4, 8, 12, 16, 24, 32, 48, 64], // 4px base scale
  radius: { sm: 6, md: 10, lg: 16, pill: 999 },
  type: {
    display: '"Fraunces", Georgia, serif', // headings, candidate headlines
    body: '"Inter", system-ui, sans-serif', // UI, body, data
    scale: { xs: 12, sm: 14, base: 16, lg: 20, xl: 26, '2xl': 34 }, // base never <16
    leading: { tight: 1.2, normal: 1.5 },
  },
  motion: {
    fast: '120ms',
    base: '220ms',
    slow: '420ms',
    ease: 'cubic-bezier(0.22, 1, 0.36, 1)', // gentle, organic
    // all consumers must check prefers-reduced-motion
  },
} as const;

export type Tokens = typeof tokens;
