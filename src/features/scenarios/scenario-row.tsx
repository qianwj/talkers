import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '@/theme/tokens';

import type { ScenarioPreview, ScenarioTone } from './types';

interface ScenarioRowProps {
  scenario: ScenarioPreview;
  onPress: () => void;
}

const toneStyles: Record<ScenarioTone, { background: string; foreground: string }> = {
  blue: { background: colors.blueSoft, foreground: colors.blue },
  green: { background: colors.greenSoft, foreground: colors.green },
  coral: { background: colors.coralSoft, foreground: colors.coral },
};

export function ScenarioRow({ scenario, onPress }: ScenarioRowProps) {
  const tone = toneStyles[scenario.tone];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`开始${scenario.title}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={[styles.icon, { backgroundColor: tone.background }]}> 
        <Ionicons name={scenario.icon} size={23} color={tone.foreground} />
      </View>
      <View style={styles.copy}>
        <View style={styles.titleLine}>
          <Text style={styles.title}>{scenario.title}</Text>
          <View style={[styles.difficulty, { backgroundColor: tone.background }]}> 
            <Text style={[styles.difficultyText, { color: tone.foreground }]}> 
              {scenario.difficulty}
            </Text>
          </View>
        </View>
        <Text numberOfLines={2} style={styles.description}>
          {scenario.description}
        </Text>
        <View style={styles.metaRow}>
          <View style={styles.metaItem}>
            <Ionicons name="time-outline" size={13} color={colors.muted} />
            <Text style={styles.metaText}>{scenario.duration}</Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="sparkles-outline" size={13} color={colors.muted} />
            <Text style={styles.metaText}>{scenario.skill}</Text>
          </View>
        </View>
      </View>
      <View style={styles.arrow}>
        <Ionicons name="arrow-forward" size={17} color={colors.ink} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 116,
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
  },
  pressed: {
    opacity: 0.76,
    transform: [{ scale: 0.995 }],
  },
  icon: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
  },
  copy: {
    flex: 1,
    marginHorizontal: spacing.md,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: 3,
  },
  title: {
    ...typography.title,
    color: colors.ink,
  },
  difficulty: {
    minHeight: 20,
    justifyContent: 'center',
    borderRadius: radii.sm,
    paddingHorizontal: 7,
  },
  difficultyText: {
    ...typography.label,
  },
  description: {
    ...typography.body,
    color: colors.muted,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: spacing.sm,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  metaText: {
    ...typography.caption,
    color: colors.muted,
  },
  arrow: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    backgroundColor: colors.canvas,
  },
});
