/**
 * Structural design tokens for the Lapor Bot design system.
 *
 * Single source of truth for: spacing, radius, typography, elevation, motion,
 * and the THEME ROLE NAME contract used by web components.
 *
 * Color VALUES for the light and dark themes live in ./tokens.css (one CSS
 * file, switched at runtime via [data-theme]). That file is the single source
 * for color; every variable block below points at the corresponding CSS
 * custom property name. If you rename a CSS custom property in tokens.css,
 * update `colorRole` here in the same change.
 *
 * The values that Tailwind actually consumes for radius, font stacks, border
 * width and shadows live in `apps/web/src/index.css` (`@theme`). The TS blocks
 * below document the same scale for readers and other platforms; when a value
 * changes, change it in that CSS file first.
 *
 * Design principles encoded here:
 * - Light is the default theme; dark is a first-class tuned theme.
 * - 4px spacing grid; generous gutters beat tight density on a leaderboard.
 * - Two workhorse faces: Space Grotesk (display + UI) and Space Mono (micro
 *   labels, data). Numbers use tabular lining numerals in table/stat contexts.
 * - Brutal flat surfaces: 2px ink borders and hard offset shadows (no blur),
 *   square controls, flat accent blocks. Never neon glow.
 * - Semantic color only (positive/warning/danger/info + medal ranks); the
 *   accent green carries brand identity. The flat brutal accents (yellow,
 *   pink, cyan, lime, orange, lavender, red) are decorative fills only.
 *   Widget colors must pass >= 4.5:1 contrast against their theme surface
 *   for text, >= 3:1 for large digits.
 */

export type ThemeName = "light" | "dark";

export const themeNames: ThemeName[] = ["light", "dark"];

/**
 * Theme variable role -> CSS custom property name. The web build maps these
 * into Tailwind theme namespaces (see apps/web/src/index.css).
 */
export const colorRole = {
  page: "--page",
  pageSunken: "--page-sunken",
  panel: "--panel",
  panelRaised: "--panel-raised",
  border: "--border",
  borderStrong: "--border-strong",
  borderSoft: "--border-soft",
  shadowInk: "--shadow-ink",
  scrim: "--scrim",
  onFill: "--on-fill",
  stripBg: "--strip-bg",
  stripFg: "--strip-fg",
  headerBg: "--header-bg",
  headerFg: "--header-fg",
  ink: "--ink",
  inkSoft: "--ink-soft",
  inkMuted: "--ink-muted",
  inkFaint: "--ink-faint",
  accent: "--accent",
  accentFg: "--accent-fg",
  accentSoft: "--accent-soft",
  positive: "--positive",
  positiveSoft: "--positive-soft",
  warning: "--warning",
  warningSoft: "--warning-soft",
  danger: "--danger",
  dangerSoft: "--danger-soft",
  info: "--info",
  infoSoft: "--info-soft",
  gold: "--gold",
  goldSoft: "--gold-soft",
  silver: "--silver",
  silverSoft: "--silver-soft",
  bronze: "--bronze",
  bronzeSoft: "--bronze-soft",
  yellow: "--yellow",
  pink: "--pink",
  cyan: "--cyan",
  lime: "--lime",
  orange: "--orange",
  lavender: "--lavender",
  red: "--red",
} as const;

/** rem-based spacing scale on a 4px grid. index 0..6 common. */
export const spacing = {
  0: "0px",
  1: "4px",
  2: "8px",
  3: "12px",
  4: "16px",
  5: "20px",
  6: "24px",
  8: "32px",
  10: "40px",
  12: "48px",
  16: "64px",
  20: "80px",
} as const;

/** Corner radius tokens. `xl` is reserved for full-bleed panels. */
export const radii = {
  none: "0px",
  sm: "2px",
  md: "4px",
  lg: "8px",
  xl: "12px",
  full: "9999px",
} as const;

export const typography = {
  fontFamily: {
    sans: [
      "Space Grotesk",
      "ui-sans-serif",
      "system-ui",
      "-apple-system",
      "Segoe UI",
      "Roboto",
      "sans-serif",
    ],
    mono: ["Space Mono", "ui-monospace", "Menlo", "Consolas", "monospace"],
  },
  /** px sizes: body stays >= 14px per readability goal. */
  size: {
    xs: 12,
    sm: 14,
    base: 16,
    lg: 18,
    xl: 20,
    "2xl": 24,
    "3xl": 30,
    "4xl": 36,
    "5xl": 44,
  },
  weight: { regular: 400, medium: 500, semibold: 600, bold: 700, extrabold: 800 },
  /** Stat numerals may use `stat` line-height for tight big-number stacks. */
  lineHeight: { tight: 1.25, snug: 1.37, normal: 1.5 },
} as const;

/** Hard offset elevation: solid block, never blurred. Color is --shadow-ink.
 *  Mirrors the `--shadow-*` tokens in apps/web/src/index.css. */
export const elevation = {
  none: "none",
  xs: "1px 1px 0 0 var(--shadow-ink)",
  sm: "2px 2px 0 0 var(--shadow-ink)",
  md: "4px 4px 0 0 var(--shadow-ink)",
  lg: "6px 6px 0 0 var(--shadow-ink)",
} as const;

export const motion = {
  fast: "150ms",
  base: "200ms",
  slow: "300ms",
  immediate: "0ms",
  /** Verified spring-out ease used by pop/scale entrances. */
  easeOut: "cubic-bezier(0.16, 1, 0.3, 1)",
};

/** Minimum control height for touch targets (WCAG 2.5.5 friendly). */
export const minTouchTarget = 44;
