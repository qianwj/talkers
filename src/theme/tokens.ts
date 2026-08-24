import type { TextStyle } from 'react-native';

/**
 * Theme-independent scales. Only colour and shadow change between schemes, so
 * everything below is shared and can stay in a plain `StyleSheet.create`.
 */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const layout = {
  gutter: 20,
  maxWidth: 720,
} as const;

export const radii = {
  xs: 8,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;

/** iOS squircles — apply alongside `borderRadius` on anything with a visible corner. */
export const continuous = { borderCurve: 'continuous' } as const;

type Typography = Record<string, TextStyle>;

/**
 * SF Pro wants negative tracking as size goes up and positive tracking on small
 * uppercase runs. Weight tops out at 600 except for display sizes.
 */
export const typography: Typography = {
  display: { fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: -0.7 },
  brand: { fontSize: 24, lineHeight: 29, fontWeight: '700', letterSpacing: -0.5 },
  heading: { fontSize: 20, lineHeight: 26, fontWeight: '700', letterSpacing: -0.4 },
  title: { fontSize: 16, lineHeight: 21, fontWeight: '600', letterSpacing: -0.2 },
  bodyStrong: { fontSize: 15, lineHeight: 21, fontWeight: '600', letterSpacing: -0.1 },
  body: { fontSize: 15, lineHeight: 21, fontWeight: '400', letterSpacing: -0.1 },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400', letterSpacing: 0 },
  captionStrong: { fontSize: 13, lineHeight: 18, fontWeight: '600', letterSpacing: 0 },
  /** Uppercase eyebrows only — the positive tracking is what makes them legible. */
  label: { fontSize: 11, lineHeight: 14, fontWeight: '600', letterSpacing: 0.7 },
  metric: {
    fontSize: 22,
    lineHeight: 27,
    fontWeight: '700',
    letterSpacing: -0.4,
    fontVariant: ['tabular-nums'],
  },
};

/** Mix into any style whose digits change in place, so nothing shifts. */
export const numeric: TextStyle = { fontVariant: ['tabular-nums'] };

/**
 * Colours are semantic rather than literal, because `ink` cannot mean both
 * "primary text" and "dark hero panel" once a dark scheme exists — in dark mode
 * those two move in opposite directions.
 *
 * All text pairings below clear WCAG AA (4.5:1) against their stated background.
 */
const lightTheme = {
  scheme: 'light' as 'light' | 'dark',
  colors: {
    canvas: '#F2F3F5',
    surface: '#FFFFFF',
    // Recessed fills that sit *on* a surface: composer, chips, icon wells.
    surfaceSunken: '#EDEFF2',

    text: '#16181D',
    textSecondary: '#4B5563',
    textTertiary: '#6B7280',

    border: '#E4E7EB',
    separator: 'rgba(22, 24, 29, 0.08)',

    // The high-contrast promo panel and everything printed on it.
    hero: '#16181D',
    heroRaised: '#282C35',
    onHero: '#FFFFFF',
    onHeroMuted: '#A8B1BE',

    accent: '#147558',
    onAccent: '#FFFFFF',
    accentSoft: '#E3F2EC',
    /** For accent marks on `hero` only — far too light to sit on `surface`. */
    accentBright: '#6FE3B4',

    bubbleUser: '#16181D',
    onBubbleUser: '#FFFFFF',

    warn: '#9A6011',
    warnSoft: '#FAEEDA',
    danger: '#C0472C',
    dangerSoft: '#FBEAE5',
  },
  /** Scenario icon tints — desaturated so they read as categories, not actions. */
  tones: {
    blue: { background: '#E8EEF7', foreground: '#3C6191' },
    green: { background: '#E3F2EC', foreground: '#2A7A5E' },
    coral: { background: '#F8EBE6', foreground: '#A85F45' },
  },
  /**
   * Deliberately un-annotated: a `ViewStyle` annotation widens the spread result
   * and breaks `TextInput`, which wants `TextStyle`.
   */
  elevation: {
    card: {
      boxShadow: '0px 1px 2px rgba(16, 24, 40, 0.05), 0px 4px 10px rgba(16, 24, 40, 0.05)',
      elevation: 1,
    },
    raised: {
      boxShadow: '0px 2px 4px rgba(16, 24, 40, 0.06), 0px 10px 24px rgba(16, 24, 40, 0.08)',
      elevation: 4,
    },
    bar: {
      boxShadow: '0px -1px 12px rgba(16, 24, 40, 0.06)',
      elevation: 8,
    },
  },
};

export type Theme = typeof lightTheme;
export type AppColors = Theme['colors'];
export type ToneName = keyof Theme['tones'];

/**
 * Dark mode inverts the elevation logic: shadows barely register on a dark
 * canvas, so separation comes from `surface` being *lighter* than `canvas`, and
 * the shadows shrink to a faint contact shadow.
 */
const darkTheme: Theme = {
  scheme: 'dark',
  colors: {
    canvas: '#0D0E11',
    surface: '#191B21',
    surfaceSunken: '#23262E',

    text: '#F2F3F5',
    textSecondary: '#A8B0BC',
    textTertiary: '#828A97',

    border: '#2A2E36',
    separator: 'rgba(255, 255, 255, 0.09)',

    hero: '#1F232C',
    heroRaised: '#2E333E',
    onHero: '#F2F3F5',
    onHeroMuted: '#9AA3B0',

    accent: '#4ADE9E',
    onAccent: '#0D0E11',
    accentSoft: '#163025',
    accentBright: '#4ADE9E',

    bubbleUser: '#255743',
    onBubbleUser: '#E6F6EE',

    warn: '#E0A94A',
    warnSoft: '#33280F',
    danger: '#F08A6C',
    dangerSoft: '#3A1F17',
  },
  tones: {
    blue: { background: '#1B2735', foreground: '#8FB4E0' },
    green: { background: '#142E24', foreground: '#67C79E' },
    coral: { background: '#33211B', foreground: '#D99578' },
  },
  elevation: {
    card: { boxShadow: '0px 1px 2px rgba(0, 0, 0, 0.40)', elevation: 1 },
    raised: { boxShadow: '0px 8px 24px rgba(0, 0, 0, 0.50)', elevation: 4 },
    bar: { boxShadow: '0px -1px 12px rgba(0, 0, 0, 0.50)', elevation: 8 },
  },
};

export const themes = { light: lightTheme, dark: darkTheme };

/**
 * Theme-independent press states. Scale + opacity together read as physical
 * sinking regardless of background colour, so these stay static.
 */
export const pressed = { opacity: 0.92, transform: [{ scale: 0.97 }] } as const;
export const pressedCard = { opacity: 0.96, transform: [{ scale: 0.985 }] } as const;

