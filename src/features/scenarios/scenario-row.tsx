import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { PressableScale } from '@/components/pressable-scale';
import { useTheme, useThemedStyles, type Theme } from '@/theme/use-theme';
import { continuous, radii, spacing, typography } from '@/theme/tokens';

import type { ScenarioPreview } from './types';

interface ScenarioRowProps {
  scenario: ScenarioPreview;
  isLast?: boolean;
  onPress: () => void;
}

const makeStyles = (theme: Theme) => ({
  // Rows live inside one grouped card, so the row itself is transparent and
  // presses highlight the background the way a native list cell does.
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingLeft: spacing.lg,
    paddingRight: spacing.md,
  },
  icon: {
    width: 40,
    height: 40,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: radii.md,
    ...continuous,
  },
  copy: {
    flex: 1,
    paddingVertical: spacing.md,
    marginLeft: spacing.md,
    marginRight: spacing.sm,
  },
  copyDivided: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.colors.separator,
  },
  title: { ...typography.title, color: theme.colors.text },
  description: { ...typography.caption, color: theme.colors.textSecondary, marginTop: 2 },
  meta: { ...typography.caption, color: theme.colors.textTertiary, marginTop: spacing.xs },
});

export function ScenarioRow({ scenario, isLast = false, onPress }: ScenarioRowProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const tone = theme.tones[scenario.tone];

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`开始${scenario.title}`}
      onPress={onPress}
      scaleTo={0.99}
      haptic="selection"
      style={styles.row}
    >
      <View style={[styles.icon, { backgroundColor: tone.background }]}>
        <Icon name={scenario.icon} size={21} color={tone.foreground} />
      </View>
      <View style={[styles.copy, !isLast && styles.copyDivided]}>
        <Text style={styles.title}>{scenario.title}</Text>
        <Text numberOfLines={1} style={styles.description}>
          {scenario.description}
        </Text>
        <Text style={styles.meta}>
          {scenario.difficulty} · {scenario.duration} · {scenario.skill}
        </Text>
      </View>
      <Icon name="forward" color={theme.colors.textTertiary} size={16} />
    </PressableScale>
  );
}
