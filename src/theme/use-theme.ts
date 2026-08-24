import { useColorScheme, StyleSheet } from 'react-native';
import type { ImageStyle, TextStyle, ViewStyle } from 'react-native';

import { themes, type Theme } from './tokens';

export type { Theme } from './tokens';

/** The active palette. Follows the system appearance via `userInterfaceStyle: automatic`. */
export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? themes.dark : themes.light;
}

type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

/**
 * Two levels of cache, keyed on the factory identity and then the scheme, so a
 * screen's stylesheet is built at most twice for the whole app rather than once
 * per mount. That only holds if the factory is defined at module scope — an
 * inline arrow would be a new key on every render and defeat both levels.
 */
const styleCache = new WeakMap<object, Map<Theme['scheme'], unknown>>();

export function useThemedStyles<T extends NamedStyles<T>>(
  factory: (theme: Theme) => T,
): T {
  const theme = useTheme();

  let bySchemeCache = styleCache.get(factory);
  if (!bySchemeCache) {
    bySchemeCache = new Map();
    styleCache.set(factory, bySchemeCache);
  }

  const cached = bySchemeCache.get(theme.scheme);
  if (cached) return cached as T;

  const created = StyleSheet.create(factory(theme));
  bySchemeCache.set(theme.scheme, created);

  return created;
}
