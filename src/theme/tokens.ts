import type { TextStyle } from 'react-native';

export const colors = {
  canvas: '#F4F6F8',
  canvasRaised: '#EAEEF2',
  surface: '#FFFFFF',
  ink: '#161A22',
  inkRaised: '#252B36',
  muted: '#687386',
  mutedStrong: '#465164',
  border: '#DDE2E8',
  onDark: '#FFFFFF',
  onDarkMuted: '#B9C2CF',
  mint: '#70DBB4',
  green: '#147558',
  greenSoft: '#E3F3EC',
  blue: '#2367D1',
  blueSoft: '#E7EFFC',
  coral: '#E76F51',
  coralSoft: '#FBEAE5',
  amber: '#A96812',
  amberSoft: '#FAEED8',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 20,
  xl: 28,
  xxl: 40,
} as const;

export const radii = {
  sm: 6,
  md: 8,
} as const;

type Typography = Record<string, TextStyle>;

export const typography: Typography = {
  brand: {
    fontSize: 26,
    lineHeight: 31,
    fontWeight: '700',
    letterSpacing: 0,
  },
  heading: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
    letterSpacing: 0,
  },
  display: {
    fontSize: 28,
    lineHeight: 35,
    fontWeight: '700',
    letterSpacing: 0,
  },
  title: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
    letterSpacing: 0,
  },
  body: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
    letterSpacing: 0,
  },
  bodyStrong: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
    letterSpacing: 0,
  },
  caption: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '500',
    letterSpacing: 0,
  },
  label: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '700',
    letterSpacing: 0,
  },
  metric: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
    letterSpacing: 0,
  },
};
