import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import {
  Platform,
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Sinking is quick and slightly damped; releasing settles without a visible bounce. */
const pressSpring = { damping: 20, stiffness: 480, mass: 0.4 };
const releaseSpring = { damping: 22, stiffness: 320, mass: 0.5 };

export type HapticStyle = 'none' | 'selection' | 'light' | 'medium' | 'success';

function tap(style: Exclude<HapticStyle, 'none'>) {
  if (Platform.OS === 'web') return;

  const result =
    style === 'selection'
      ? Haptics.selectionAsync()
      : style === 'success'
        ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
        : Haptics.impactAsync(
            style === 'medium'
              ? Haptics.ImpactFeedbackStyle.Medium
              : Haptics.ImpactFeedbackStyle.Light,
          );

  // Devices without a Taptic Engine reject rather than no-op.
  result.catch(() => {});
}

export interface PressableScaleProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  /**
   * How far the control sinks. Large cards need less travel than small buttons
   * to read as the same amount of movement.
   */
  scaleTo?: number;
  haptic?: HapticStyle;
  children?: ReactNode;
}

/**
 * The default press affordance: a spring-driven sink plus a haptic tap on
 * press-in, so the feedback lands at touch-down rather than on release.
 */
export function PressableScale({
  style,
  scaleTo = 0.96,
  haptic = 'light',
  disabled,
  onPressIn,
  onPressOut,
  children,
  ...rest
}: PressableScaleProps) {
  const progress = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - progress.value * (1 - scaleTo) }],
    opacity: 1 - progress.value * 0.06,
  }));

  const handlePressIn = (event: GestureResponderEvent) => {
    progress.value = withSpring(1, pressSpring);
    if (haptic !== 'none') tap(haptic);
    onPressIn?.(event);
  };

  const handlePressOut = (event: GestureResponderEvent) => {
    progress.value = withSpring(0, releaseSpring);
    onPressOut?.(event);
  };

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      onPressIn={disabled ? onPressIn : handlePressIn}
      onPressOut={disabled ? onPressOut : handlePressOut}
      style={[style, animatedStyle]}
    >
      {children}
    </AnimatedPressable>
  );
}
