import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { PressableScale } from '@/components/pressable-scale';
import {
  clearProviderSettings,
  createProviderSettings,
  getProviderOption,
  getProviderSettings,
  providerOptions,
  saveProviderSettings,
  type ProviderId,
  type ProviderSettings,
} from '@/lib/provider-settings';
import { useTheme, useThemedStyles, type Theme } from '@/theme/use-theme';
import { continuous, layout, radii, spacing, typography } from '@/theme/tokens';

const providerIcons: Record<ProviderId, IconName> = {
  openai: 'providerChat',
  anthropic: 'providerSpark',
  gemini: 'providerWand',
  minimax: 'providerLayers',
  kimi: 'providerMoon',
  deepseek: 'providerCompass',
  qwen: 'providerSchool',
  ollama: 'providerDesktop',
  custom: 'providerCode',
};

const makeStyles = (theme: Theme) => ({
  safeArea: { flex: 1, backgroundColor: theme.colors.canvas },
  keyboardView: { flex: 1 },
  header: {
    minHeight: 56,
    justifyContent: 'center' as const,
    paddingHorizontal: layout.gutter,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.colors.separator,
    backgroundColor: theme.colors.surface,
  },
  headerShell: {
    width: '100%' as const,
    maxWidth: layout.maxWidth,
    minHeight: 56,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    alignSelf: 'center' as const,
  },
  // Rendered twice — once as the back button, once as an empty trailing spacer
  // so the title stays optically centred without measuring anything.
  headerButton: {
    width: 36,
    height: 36,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: radii.pill,
  },
  headerTitle: { ...typography.title, flex: 1, textAlign: 'center' as const, color: theme.colors.text },
  scrollContent: {
    paddingHorizontal: layout.gutter,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  shell: { width: '100%' as const, maxWidth: layout.maxWidth, alignSelf: 'center' as const },
  statusBand: {
    minHeight: 72,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: theme.colors.hero,
    ...continuous,
  },
  statusCopy: { flex: 1, marginRight: spacing.md },
  statusLabel: { ...typography.caption, color: theme.colors.onHeroMuted },
  statusValue: { ...typography.bodyStrong, color: theme.colors.onHero, marginTop: 2 },
  statusPill: {
    minHeight: 24,
    justifyContent: 'center' as const,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: theme.colors.heroRaised,
  },
  statusPillReady: { backgroundColor: theme.colors.accentBright },
  statusPillText: { ...typography.label, color: theme.colors.onHeroMuted },
  // accentBright is light mint in light, still mint in dark; onAccent is dark in
  // dark mode so the pill text stays legible on both.
  statusPillTextReady: { color: theme.colors.onAccent },
  // Grouped-form headers: one small muted line, replacing the eyebrow/title pair.
  sectionHeader: {
    ...typography.label,
    color: theme.colors.textTertiary,
    textTransform: 'uppercase' as const,
    marginTop: spacing.xl,
    marginBottom: spacing.md,
    marginLeft: spacing.xs,
  },
  sectionHeaderRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
  },
  optionalLabel: { ...typography.caption, color: theme.colors.textTertiary },
  providerGrid: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: spacing.sm },
  providerOption: {
    width: '48%' as const,
    minWidth: 150,
    minHeight: 62,
    flexGrow: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    padding: spacing.md,
    borderWidth: 1.5,
    borderColor: 'transparent' as const,
    borderRadius: radii.md,
    backgroundColor: theme.colors.surface,
    ...continuous,
    ...theme.elevation.card,
  },
  // Selected cards drop their shadow: tint + ring already reads as "chosen".
  providerOptionSelected: {
    borderColor: theme.colors.accent,
    backgroundColor: theme.colors.accentSoft,
    boxShadow: [] as [],
    elevation: 0,
  },
  providerIcon: {
    width: 32,
    height: 32,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: radii.pill,
    backgroundColor: theme.colors.surfaceSunken,
  },
  providerIconSelected: { backgroundColor: theme.colors.accent },
  providerCopy: { flex: 1, marginLeft: spacing.md },
  providerName: { ...typography.bodyStrong, color: theme.colors.text },
  providerNameSelected: { color: theme.colors.accent },
  providerDescription: { ...typography.caption, fontSize: 12, color: theme.colors.textTertiary, marginTop: 1 },
});

const makeStyles2 = (theme: Theme) => ({
  modelOptions: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  modelOption: {
    minHeight: 32,
    justifyContent: 'center' as const,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: theme.colors.surface,
    ...theme.elevation.card,
  },
  modelOptionSelected: { backgroundColor: theme.colors.accent, boxShadow: [] as [], elevation: 0 },
  modelOptionText: { ...typography.caption, color: theme.colors.textSecondary },
  modelOptionTextSelected: { color: theme.colors.onAccent },
  input: {
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.md,
    backgroundColor: theme.colors.surface,
    color: theme.colors.text,
    fontSize: 15,
    ...continuous,
    ...theme.elevation.card,
  },
  fieldHint: { ...typography.caption, color: theme.colors.textTertiary, marginTop: spacing.sm, marginLeft: spacing.xs },
  secretField: {
    minHeight: 48,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingRight: spacing.xs,
    borderRadius: radii.md,
    backgroundColor: theme.colors.surface,
    ...continuous,
    ...theme.elevation.card,
  },
  secretInput: { minHeight: 48, flex: 1, paddingHorizontal: spacing.lg, color: theme.colors.text, fontSize: 15 },
  visibilityButton: {
    width: 40,
    height: 40,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: radii.pill,
  },
  privacyText: {
    ...typography.caption,
    color: theme.colors.textTertiary,
    marginTop: spacing.lg,
    marginBottom: spacing.xl,
    marginHorizontal: spacing.xs,
  },
  errorBanner: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: theme.colors.dangerSoft,
    marginBottom: spacing.lg,
    ...continuous,
  },
  errorText: { ...typography.caption, flex: 1, color: theme.colors.danger },
  saveButton: {
    minHeight: 50,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: radii.pill,
    backgroundColor: theme.colors.accent,
  },
  saveButtonDisabled: { opacity: 0.5 },
  saveButtonText: { ...typography.bodyStrong, fontSize: 16, color: theme.colors.onAccent },
  removeButton: { minHeight: 44, alignItems: 'center' as const, justifyContent: 'center' as const, marginTop: spacing.sm },
  removeButtonText: { ...typography.body, color: theme.colors.danger },
});

export default function SettingsScreen() {
  const router = useRouter();
  const theme = useTheme();
  const s1 = useThemedStyles(makeStyles);
  const s2 = useThemedStyles(makeStyles2);
  // Merge both style bags into one `styles` object for familiar call sites.
  const styles = { ...s1, ...s2 };
  const providerDrafts = useRef<Partial<Record<ProviderId, ProviderSettings>>>({});
  const [settings, setSettings] = useState<ProviderSettings>(createProviderSettings());
  const [savedSettings, setSavedSettings] = useState<ProviderSettings | null>(null);
  const [showApiKey, setShowApiKey] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const selectedProvider = useMemo(
    () => getProviderOption(settings.provider),
    [settings.provider],
  );

  useEffect(() => {
    let active = true;

    getProviderSettings().then((storedSettings) => {
      if (!active || !storedSettings) return;
      providerDrafts.current[storedSettings.provider] = storedSettings;
      setSettings(storedSettings);
      setSavedSettings(storedSettings);
    });

    return () => {
      active = false;
    };
  }, []);

  const selectProvider = (provider: ProviderId) => {
    if (provider === settings.provider) return;

    providerDrafts.current[settings.provider] = settings;
    setSettings(providerDrafts.current[provider] ?? createProviderSettings(provider));
    setShowApiKey(false);
    setError('');
  };

  const save = async () => {
    const normalized = {
      ...settings,
      model: settings.model.trim(),
      baseUrl: settings.baseUrl.trim(),
      apiKey: settings.apiKey.trim(),
    };

    if (!normalized.model) {
      setError('请输入要使用的 Model ID。');
      return;
    }

    if (selectedProvider.requiresApiKey && !normalized.apiKey) {
      setError(`请输入 ${selectedProvider.label} API Key。`);
      return;
    }

    if (!normalized.baseUrl) {
      setError('请输入服务地址。');
      return;
    }

    try {
      setSaving(true);
      setError('');
      await saveProviderSettings(normalized);
      router.back();
    } catch {
      setError('保存失败，请稍后重试。');
      setSaving(false);
    }
  };

  const remove = () => {
    Alert.alert('移除 AI 配置', '将从这台设备删除已保存的模型设置和 API Key。', [
      { text: '取消', style: 'cancel' },
      {
        text: '移除',
        style: 'destructive',
        onPress: async () => {
          await clearProviderSettings();
          const defaultSettings = createProviderSettings();
          providerDrafts.current = {};
          setSettings(defaultSettings);
          setSavedSettings(null);
          setError('');
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}
      >
        <View style={styles.header}>
          <View style={styles.headerShell}>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="返回"
              hitSlop={8}
              onPress={() => router.back()}
              scaleTo={0.9}
              haptic="selection"
              style={styles.headerButton}
            >
              <Icon name="back" size={22} color={theme.colors.text} />
            </PressableScale>
            <Text style={styles.headerTitle}>AI 模型</Text>
            <View style={styles.headerButton} />
          </View>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.shell}>
            <View style={styles.statusBand}>
              <View style={styles.statusCopy}>
                <Text style={styles.statusLabel}>当前状态</Text>
                <Text numberOfLines={1} style={styles.statusValue}>
                  {savedSettings
                    ? `${getProviderOption(savedSettings.provider).label} · ${savedSettings.model}`
                    : '尚未保存模型配置'}
                </Text>
              </View>
              <View style={[styles.statusPill, savedSettings && styles.statusPillReady]}>
                <Text
                  style={[
                    styles.statusPillText,
                    savedSettings && styles.statusPillTextReady,
                  ]}
                >
                  {savedSettings ? '已配置' : '未配置'}
                </Text>
              </View>
            </View>

            <Text style={styles.sectionHeader}>供应商</Text>
            <View style={styles.providerGrid}>
              {providerOptions.map((provider) => {
                const selected = provider.id === settings.provider;

                return (
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    key={provider.id}
                    onPress={() => selectProvider(provider.id)}
                    scaleTo={0.97}
                    haptic="selection"
                    style={[styles.providerOption, selected && styles.providerOptionSelected]}
                  >
                    <View style={[styles.providerIcon, selected && styles.providerIconSelected]}>
                      <Icon
                        name={providerIcons[provider.id]}
                        size={18}
                        color={selected ? theme.colors.onAccent : theme.colors.textSecondary}
                      />
                    </View>
                    <View style={styles.providerCopy}>
                      <Text
                        numberOfLines={1}
                        style={[styles.providerName, selected && styles.providerNameSelected]}
                      >
                        {provider.label}
                      </Text>
                      <Text numberOfLines={1} style={styles.providerDescription}>
                        {provider.description}
                      </Text>
                    </View>
                  </PressableScale>
                );
              })}
            </View>

            <Text style={styles.sectionHeader}>Model ID</Text>
            {selectedProvider.models.length > 0 && (
              <View style={styles.modelOptions}>
                {selectedProvider.models.map((model) => {
                  const selected = model === settings.model;

                  return (
                    <PressableScale
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      key={model}
                      onPress={() => setSettings((current) => ({ ...current, model }))}
                      scaleTo={0.96}
                      haptic="selection"
                      style={[styles.modelOption, selected && styles.modelOptionSelected]}
                    >
                      <Text style={[styles.modelOptionText, selected && styles.modelOptionTextSelected]}>
                        {model}
                      </Text>
                    </PressableScale>
                  );
                })}
              </View>
            )}
            <TextInput
              accessibilityLabel="Model ID"
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={(model) => setSettings((current) => ({ ...current, model }))}
              placeholder="输入 Model ID"
              placeholderTextColor={theme.colors.textTertiary}
              selectionColor={theme.colors.accent}
              style={styles.input}
              value={settings.model}
            />
            {selectedProvider.models.length > 0 && (
              <Text style={styles.fieldHint}>可直接选用推荐模型，或输入任意可用 ID</Text>
            )}

            <Text style={styles.sectionHeader}>Base URL</Text>
            <TextInput
              accessibilityLabel="Base URL"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              onChangeText={(baseUrl) => setSettings((current) => ({ ...current, baseUrl }))}
              placeholder={selectedProvider.defaultBaseUrl || 'https://example.com/v1'}
              placeholderTextColor={theme.colors.textTertiary}
              selectionColor={theme.colors.accent}
              style={styles.input}
              value={settings.baseUrl}
            />

            {(selectedProvider.requiresApiKey || settings.provider === 'custom') && (
              <>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionHeader}>API Key</Text>
                  {!selectedProvider.requiresApiKey && (
                    <Text style={styles.optionalLabel}>可选</Text>
                  )}
                </View>
                <View style={styles.secretField}>
                  <TextInput
                    accessibilityLabel="API Key"
                    autoCapitalize="none"
                    autoCorrect={false}
                    onChangeText={(apiKey) => setSettings((current) => ({ ...current, apiKey }))}
                    placeholder="输入你的 API Key"
                    placeholderTextColor={theme.colors.textTertiary}
                    secureTextEntry={!showApiKey}
                    selectionColor={theme.colors.accent}
                    style={styles.secretInput}
                    value={settings.apiKey}
                  />
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityLabel={showApiKey ? '隐藏 API Key' : '显示 API Key'}
                    hitSlop={8}
                    onPress={() => setShowApiKey((current) => !current)}
                    scaleTo={0.9}
                    haptic="selection"
                    style={styles.visibilityButton}
                  >
                    <Icon
                      name={showApiKey ? 'eyeOff' : 'eye'}
                      size={19}
                      color={theme.colors.textTertiary}
                    />
                  </PressableScale>
                </View>
              </>
            )}

            <Text style={styles.privacyText}>
              配置保存在这台设备。API Key 不会写入对话记录或备份。
            </Text>

            {error ? (
              <View style={styles.errorBanner}>
                <Icon name="alert" size={17} color={theme.colors.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="保存 AI 模型配置"
              disabled={saving}
              onPress={save}
              scaleTo={0.97}
              haptic="medium"
              style={[styles.saveButton, saving && styles.saveButtonDisabled]}
            >
              <Text style={styles.saveButtonText}>{saving ? '保存中' : '保存到本机'}</Text>
            </PressableScale>

            {savedSettings && (
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel="移除 AI 配置"
                onPress={remove}
                scaleTo={0.97}
                haptic="selection"
                style={styles.removeButton}
              >
                <Text style={styles.removeButtonText}>移除当前配置</Text>
              </PressableScale>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
