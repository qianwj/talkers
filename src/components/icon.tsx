import { Ionicons } from '@expo/vector-icons';
import { SymbolView, type SymbolWeight } from 'expo-symbols';
import type { SFSymbol } from 'sf-symbols-typescript';
import { Platform, type StyleProp, type ViewStyle } from 'react-native';

type IonName = keyof typeof Ionicons.glyphMap;

/**
 * One semantic name per concept, resolved to an SF Symbol on iOS and an Ionicon
 * everywhere else. Screens name the *meaning* ("back", "send") so the two
 * families can never drift out of sync at a call site.
 */
const icons = {
  back: { sf: 'chevron.backward', ion: 'chevron-back' },
  forward: { sf: 'chevron.forward', ion: 'chevron-forward' },
  close: { sf: 'xmark', ion: 'close' },
  check: { sf: 'checkmark', ion: 'checkmark' },
  send: { sf: 'arrow.up', ion: 'arrow-up' },
  mic: { sf: 'mic.fill', ion: 'mic' },
  micStop: { sf: 'stop.fill', ion: 'stop' },
  play: { sf: 'play.fill', ion: 'play' },
  headphones: { sf: 'headphones', ion: 'headset' },
  sparkles: { sf: 'sparkles', ion: 'sparkles' },
  clock: { sf: 'clock', ion: 'time-outline' },
  key: { sf: 'key.fill', ion: 'key-outline' },
  lock: { sf: 'lock.fill', ion: 'lock-closed' },
  tune: { sf: 'slider.horizontal.3', ion: 'options-outline' },
  warning: { sf: 'exclamationmark.triangle.fill', ion: 'warning' },
  alert: { sf: 'exclamationmark.circle.fill', ion: 'alert-circle' },
  eye: { sf: 'eye', ion: 'eye-outline' },
  eyeOff: { sf: 'eye.slash', ion: 'eye-off-outline' },

  // Scenario categories.
  briefcase: { sf: 'briefcase.fill', ion: 'briefcase-outline' },
  airplane: { sf: 'airplane', ion: 'airplane-outline' },
  chat: { sf: 'bubble.left.and.bubble.right.fill', ion: 'chatbubbles-outline' },
  volume: { sf: 'speaker.wave.2.fill', ion: 'volume-high-outline' },
  translate: { sf: 'character.bubble', ion: 'language-outline' },
  settings: { sf: 'gearshape.fill', ion: 'settings-outline' },

  // AI providers.
  providerChat: { sf: 'text.bubble.fill', ion: 'chatbubble-ellipses-outline' },
  providerSpark: { sf: 'sparkle', ion: 'sparkles-outline' },
  providerWand: { sf: 'wand.and.stars', ion: 'color-wand-outline' },
  providerLayers: { sf: 'square.stack.3d.up.fill', ion: 'layers-outline' },
  providerMoon: { sf: 'moon.fill', ion: 'moon-outline' },
  providerCompass: { sf: 'safari.fill', ion: 'compass-outline' },
  providerSchool: { sf: 'graduationcap.fill', ion: 'school-outline' },
  providerDesktop: { sf: 'desktopcomputer', ion: 'desktop-outline' },
  providerCode: { sf: 'chevron.left.forwardslash.chevron.right', ion: 'code-slash-outline' },
} satisfies Record<string, { sf: SFSymbol; ion: IonName }>;

export type IconName = keyof typeof icons;

interface IconProps {
  name: IconName;
  color: string;
  size?: number;
  weight?: SymbolWeight;
  style?: StyleProp<ViewStyle>;
}

export function Icon({ name, color, size = 20, weight = 'semibold', style }: IconProps) {
  const icon = icons[name];

  if (Platform.OS !== 'ios') {
    // Ionicons is Text-based; positioning comes from the wrapper, not style here.
    return <Ionicons name={icon.ion} size={size} color={color} />;
  }

  return (
    <SymbolView
      name={icon.sf}
      size={size}
      tintColor={color}
      weight={weight}
      // A native view has no intrinsic size in the RN layout pass, so the box
      // has to be stated or the symbol collapses to zero height.
      style={[{ width: size, height: size }, style]}
      fallback={<Ionicons name={icon.ion} size={size} color={color} />}
    />
  );
}
