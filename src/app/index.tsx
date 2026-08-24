import { Image } from 'expo-image';
import { type Href, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { PressableScale } from '@/components/pressable-scale';
import { ScenarioRow } from '@/features/scenarios/scenario-row';
import { previewScenarios } from '@/features/scenarios/scenarios';
import {
  getProviderOption,
  getProviderSettings,
  type ProviderSettings,
} from '@/lib/provider-settings';
import { useTheme, useThemedStyles, type Theme } from '@/theme/use-theme';
import { continuous, layout, numeric, radii, spacing, typography } from '@/theme/tokens';

const makeStyles = (theme: Theme) =>
  ({
    safeArea: { flex: 1, backgroundColor: theme.colors.canvas },
    scrollContent: {
      flexGrow: 1,
      paddingHorizontal: layout.gutter,
      paddingTop: spacing.md,
      paddingBottom: spacing.xxxl,
    },
    shell: { width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      marginBottom: spacing.xl,
    },
    logo: { width: 40, height: 40, borderRadius: radii.md, ...continuous },
    brand: { ...typography.brand, color: theme.colors.text },
    subtitle: { ...typography.caption, color: theme.colors.textTertiary },
    modelStatus: {
      minHeight: 64,
      flexDirection: 'row',
      alignItems: 'center',
      paddingLeft: spacing.lg,
      paddingRight: spacing.md,
      borderRadius: radii.lg,
      backgroundColor: theme.colors.surface,
      marginBottom: spacing.lg,
      ...continuous,
      ...theme.elevation.card,
    },
    modelStatusIcon: {
      width: 34,
      height: 34,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radii.pill,
      backgroundColor: theme.colors.warnSoft,
    },
    modelStatusIconReady: { backgroundColor: theme.colors.accentSoft },
    modelStatusCopy: { flex: 1, marginHorizontal: spacing.md },
    modelStatusLabel: { ...typography.caption, color: theme.colors.textTertiary },
    modelStatusValue: { ...typography.bodyStrong, color: theme.colors.text, marginTop: 1 },
    focusBand: {
      padding: spacing.xl,
      borderRadius: radii.xl,
      backgroundColor: theme.colors.hero,
      marginBottom: spacing.xxl,
      overflow: 'hidden',
      ...continuous,
    },
    focusTopLine: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.xl,
    },
    focusLabelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    focusIcon: {
      width: 32,
      height: 32,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radii.pill,
      backgroundColor: theme.colors.heroRaised,
    },
    focusLabel: { ...typography.bodyStrong, color: theme.colors.onHero },
    focusCount: { ...typography.caption, ...numeric, color: theme.colors.onHeroMuted },
    focusTitle: { ...typography.display, color: theme.colors.onHero },
    focusDescription: {
      ...typography.body,
      color: theme.colors.onHeroMuted,
      marginTop: spacing.md,
    },
    focusBottomLine: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.lg,
      marginTop: spacing.xl,
    },
    progressTrack: {
      height: 4,
      flex: 1,
      borderRadius: radii.pill,
      backgroundColor: theme.colors.heroRaised,
      overflow: 'hidden',
    },
    progressValue: {
      width: 4,
      height: '100%',
      borderRadius: radii.pill,
      backgroundColor: theme.colors.accentBright,
    },
    startButton: {
      minHeight: 40,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
      paddingHorizontal: spacing.lg,
      borderRadius: radii.pill,
      backgroundColor: theme.colors.accentBright,
    },
    startButtonText: { ...typography.bodyStrong, color: theme.colors.onAccent },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
      marginBottom: spacing.md,
      paddingHorizontal: spacing.xs,
    },
    sectionTitle: { ...typography.heading, color: theme.colors.text },
    languageControl: {
      minHeight: 26,
      justifyContent: 'center',
      paddingHorizontal: spacing.md,
      borderRadius: radii.pill,
      backgroundColor: theme.colors.accentSoft,
    },
    languageText: { ...typography.captionStrong, color: theme.colors.accent },
    // One grouped card; ScenarioRow draws its own hairline between siblings.
    scenarioList: {
      borderRadius: radii.lg,
      backgroundColor: theme.colors.surface,
      overflow: 'hidden',
      ...continuous,
      ...theme.elevation.card,
    },
    privacyText: {
      ...typography.caption,
      color: theme.colors.textTertiary,
      textAlign: 'center',
      marginTop: spacing.xl,
    },
  }) as const;

export default function HomeScreen() {
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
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
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.shell}>
          <View style={styles.header}>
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

          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="配置 AI 模型"
            onPress={() => router.push('/settings' as Href)}
            scaleTo={0.985}
            haptic="selection"
            style={styles.modelStatus}
          >
            <View style={[styles.modelStatusIcon, providerSettings && styles.modelStatusIconReady]}>
              <Icon
                name={providerSettings ? 'check' : 'key'}
                size={18}
                color={providerSettings ? theme.colors.accent : theme.colors.warn}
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
            <Icon name="forward" size={16} color={theme.colors.textTertiary} />
          </PressableScale>

          <View style={styles.focusBand}>
            <View style={styles.focusTopLine}>
              <View style={styles.focusLabelRow}>
                <View style={styles.focusIcon}>
                  <Icon name="headphones" size={17} color={theme.colors.accentBright} />
                </View>
                <Text style={styles.focusLabel}>今日练习</Text>
              </View>
              <Text style={styles.focusCount}>0 / 10 分钟</Text>
            </View>

            <Text style={styles.focusTitle}>先开口{'\n'}再慢慢说得更好</Text>
            <Text style={styles.focusDescription}>从一段轻松的自由对话开始今天的练习。</Text>

            <View style={styles.focusBottomLine}>
              <View style={styles.progressTrack}>
                <View style={styles.progressValue} />
              </View>
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel="开始自由对话"
                onPress={() => openScenario('free-chat')}
                scaleTo={0.95}
                haptic="medium"
                style={styles.startButton}
              >
                <Icon name="play" size={14} color={theme.colors.onAccent} />
                <Text style={styles.startButtonText}>开始</Text>
              </PressableScale>
            </View>
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>练习场景</Text>
            <View style={styles.languageControl}>
              <Text style={styles.languageText}>English</Text>
            </View>
          </View>

          <View style={styles.scenarioList}>
            {previewScenarios.map((scenario, index) => (
              <ScenarioRow
                key={scenario.slug}
                scenario={scenario}
                isLast={index === previewScenarios.length - 1}
                onPress={() => openScenario(scenario.slug)}
              />
            ))}
          </View>

          <Text style={styles.privacyText}>练习记录仅保存在这台设备</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
