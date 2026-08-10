import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { type Href, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScenarioRow } from '@/features/scenarios/scenario-row';
import { previewScenarios } from '@/features/scenarios/scenarios';
import {
  getProviderOption,
  getProviderSettings,
  type ProviderSettings,
} from '@/lib/provider-settings';
import { colors, radii, spacing, typography } from '@/theme/tokens';

export default function HomeScreen() {
  const router = useRouter();
  const [providerSettings, setProviderSettings] = useState<ProviderSettings | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      getProviderSettings().then((settings) => {
        if (active) setProviderSettings(settings);
      });

      return () => {
        active = false;
      };
    }, []),
  );

  const openScenario = (scenario: string) => {
    router.push({ pathname: '/conversation', params: { scenario } });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.shell}>
          <View style={styles.header}>
            <View style={styles.brandLockup}>
              <Image
                accessibilityLabel="Talkers"
                contentFit="cover"
                source={require('../../assets/images/icon.png')}
                style={styles.logo}
              />
              <View>
                <Text style={styles.brand}>Talkers</Text>
                <Text style={styles.subtitle}>口语练习空间</Text>
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="AI 模型设置"
              onPress={() => router.push('/settings' as Href)}
              style={({ pressed }) => [
                styles.localBadge,
                pressed && styles.buttonPressed,
              ]}
            >
              <Ionicons name="settings-outline" size={16} color={colors.mutedStrong} />
              <Text style={styles.localBadgeText}>模型设置</Text>
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="配置 AI 模型"
            onPress={() => router.push('/settings' as Href)}
            style={({ pressed }) => [
              styles.modelStatus,
              pressed && styles.buttonPressed,
            ]}
          >
            <View
              style={[
                styles.modelStatusIcon,
                providerSettings && styles.modelStatusIconReady,
              ]}
            >
              <Ionicons
                name={providerSettings ? 'checkmark-circle' : 'key-outline'}
                size={19}
                color={providerSettings ? colors.green : colors.amber}
              />
            </View>
            <View style={styles.modelStatusCopy}>
              <Text style={styles.modelStatusLabel}>AI 模型</Text>
              <Text numberOfLines={1} style={styles.modelStatusValue}>
                {providerSettings
                  ? `${getProviderOption(providerSettings.provider).label} · ${providerSettings.model}`
                  : '未配置'}
              </Text>
            </View>
            <Text style={styles.modelStatusAction}>
              {providerSettings ? '管理' : '配置'}
            </Text>
            <Ionicons name="chevron-forward" size={17} color={colors.muted} />
          </Pressable>

          <View style={styles.focusBand}>
            <View style={styles.focusTopLine}>
              <View style={styles.focusLabelRow}>
                <View style={styles.focusIcon}>
                  <Ionicons name="headset" size={19} color={colors.mint} />
                </View>
                <Text style={styles.focusLabel}>今日练习</Text>
              </View>
              <Text style={styles.focusCount}>0 / 10 分钟</Text>
            </View>

            <Text style={styles.focusTitle}>先开口，再慢慢说得更好</Text>
            <Text style={styles.focusDescription}>
              从一段轻松的自由对话开始今天的练习。
            </Text>

            <View style={styles.focusBottomLine}>
              <View style={styles.progressTrack}>
                <View style={styles.progressValue} />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="开始自由对话"
                onPress={() => openScenario('free-chat')}
                style={({ pressed }) => [
                  styles.startButton,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Ionicons name="play" size={16} color={colors.ink} />
                <Text style={styles.startButtonText}>开始</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionEyebrow}>PRACTICE</Text>
              <Text style={styles.sectionTitle}>选择练习场景</Text>
            </View>
            <View style={styles.languageControl}>
              <View style={styles.languageDot} />
              <Text style={styles.languageText}>English</Text>
            </View>
          </View>

          <View style={styles.scenarioList}>
            {previewScenarios.map((scenario) => (
              <ScenarioRow
                key={scenario.slug}
                scenario={scenario}
                onPress={() => openScenario(scenario.slug)}
              />
            ))}
          </View>

          <View style={styles.privacyNote}>
            <Ionicons name="phone-portrait-outline" size={16} color={colors.muted} />
            <Text style={styles.privacyText}>练习记录仅保存在这台设备</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  shell: {
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  header: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  brandLockup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  logo: {
    width: 42,
    height: 42,
    borderRadius: radii.md,
  },
  brand: {
    ...typography.brand,
    color: colors.ink,
  },
  subtitle: {
    ...typography.caption,
    color: colors.muted,
    marginTop: -1,
  },
  localBadge: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
  },
  localBadgeText: {
    ...typography.caption,
    color: colors.mutedStrong,
  },
  modelStatus: {
    minHeight: 66,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    marginBottom: spacing.md,
  },
  modelStatusIcon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    backgroundColor: colors.amberSoft,
  },
  modelStatusIconReady: {
    backgroundColor: colors.greenSoft,
  },
  modelStatusCopy: {
    flex: 1,
    marginHorizontal: spacing.md,
  },
  modelStatusLabel: {
    ...typography.caption,
    color: colors.muted,
  },
  modelStatusValue: {
    ...typography.bodyStrong,
    color: colors.ink,
    marginTop: 1,
  },
  modelStatusAction: {
    ...typography.caption,
    color: colors.blue,
    marginRight: spacing.xs,
  },
  focusBand: {
    minHeight: 218,
    padding: spacing.lg,
    borderRadius: radii.md,
    backgroundColor: colors.ink,
    marginBottom: spacing.xxl,
    overflow: 'hidden',
  },
  focusTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  focusLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  focusIcon: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    backgroundColor: colors.inkRaised,
  },
  focusLabel: {
    ...typography.bodyStrong,
    color: colors.onDark,
  },
  focusCount: {
    ...typography.caption,
    color: colors.onDarkMuted,
  },
  focusTitle: {
    ...typography.display,
    color: colors.onDark,
    maxWidth: 500,
  },
  focusDescription: {
    ...typography.body,
    color: colors.onDarkMuted,
    marginTop: spacing.sm,
  },
  focusBottomLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  progressTrack: {
    height: 5,
    flex: 1,
    borderRadius: 3,
    backgroundColor: colors.inkRaised,
    overflow: 'hidden',
  },
  progressValue: {
    width: 4,
    height: '100%',
    backgroundColor: colors.mint,
  },
  startButton: {
    minWidth: 88,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: radii.md,
    backgroundColor: colors.mint,
  },
  startButtonText: {
    ...typography.bodyStrong,
    color: colors.ink,
  },
  buttonPressed: {
    opacity: 0.76,
    transform: [{ scale: 0.98 }],
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  sectionEyebrow: {
    ...typography.label,
    color: colors.blue,
    marginBottom: spacing.xs,
  },
  sectionTitle: {
    ...typography.heading,
    color: colors.ink,
  },
  languageControl: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    borderRadius: radii.md,
    backgroundColor: colors.blueSoft,
  },
  languageDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.blue,
  },
  languageText: {
    ...typography.caption,
    color: colors.blue,
  },
  scenarioList: {
    gap: spacing.sm,
  },
  privacyNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.xl,
  },
  privacyText: {
    ...typography.caption,
    color: colors.muted,
  },
});
