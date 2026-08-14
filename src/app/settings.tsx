import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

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
import { colors, radii, spacing, typography } from '@/theme/tokens';

const providerIcons: Record<ProviderId, keyof typeof Ionicons.glyphMap> = {
  openai: 'chatbubble-ellipses-outline',
  anthropic: 'sparkles-outline',
  gemini: 'color-wand-outline',
  minimax: 'layers-outline',
  kimi: 'moon-outline',
  deepseek: 'compass-outline',
  qwen: 'school-outline',
  ollama: 'desktop-outline',
  custom: 'code-slash-outline',
};

export default function SettingsScreen() {
  const router = useRouter();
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
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="返回"
              hitSlop={8}
              onPress={() => router.back()}
              style={({ pressed }) => [
                styles.headerButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Ionicons name="arrow-back" size={20} color={colors.ink} />
            </Pressable>
            <View style={styles.headerCopy}>
              <Text style={styles.headerTitle}>AI 模型</Text>
              <Text style={styles.headerSubtitle}>设备配置</Text>
            </View>
            <View style={styles.secureMark}>
              <Ionicons name="shield-checkmark" size={18} color={colors.green} />
            </View>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.shell}>
            <View style={styles.statusBand}>
              <View style={styles.statusIcon}>
                <Ionicons name="key-outline" size={20} color={colors.blue} />
              </View>
              <View style={styles.statusCopy}>
                <Text style={styles.statusLabel}>当前状态</Text>
                <Text style={styles.statusValue}>
                  {savedSettings
                    ? `${getProviderOption(savedSettings.provider).label} · ${savedSettings.model}`
                    : '尚未保存模型配置'}
                </Text>
              </View>
              <View
                style={[
                  styles.statusPill,
                  savedSettings && styles.statusPillReady,
                ]}
              >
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

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>供应商</Text>
              <Text style={styles.sectionTitle}>选择模型服务</Text>
              <View style={styles.providerGrid}>
                {providerOptions.map((provider) => {
                  const selected = provider.id === settings.provider;

                  return (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      key={provider.id}
                      onPress={() => selectProvider(provider.id)}
                      style={({ pressed }) => [
                        styles.providerOption,
                        selected && styles.providerOptionSelected,
                        pressed && styles.buttonPressed,
                      ]}
                    >
                      <View
                        style={[
                          styles.providerIcon,
                          selected && styles.providerIconSelected,
                        ]}
                      >
                        <Ionicons
                          name={providerIcons[provider.id]}
                          size={19}
                          color={selected ? colors.onDark : colors.mutedStrong}
                        />
                      </View>
                      <View style={styles.providerCopy}>
                        <Text
                          style={[
                            styles.providerName,
                            selected && styles.providerNameSelected,
                          ]}
                        >
                          {provider.label}
                        </Text>
                        <Text
                          style={[
                            styles.providerDescription,
                            selected && styles.providerDescriptionSelected,
                          ]}
                        >
                          {provider.description}
                        </Text>
                      </View>
                      {selected && (
                        <Ionicons name="checkmark-circle" size={18} color={colors.blue} />
                      )}
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>模型</Text>
              <Text style={styles.sectionTitle}>Model ID</Text>
              {selectedProvider.models.length > 0 && (
                <>
                  <Text style={styles.modelHint}>推荐模型，可在下方输入任意可用 ID</Text>
                  <View style={styles.modelOptions}>
                    {selectedProvider.models.map((model) => {
                      const selected = model === settings.model;

                      return (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          key={model}
                          onPress={() => setSettings((current) => ({ ...current, model }))}
                          style={({ pressed }) => [
                            styles.modelOption,
                            selected && styles.modelOptionSelected,
                            pressed && styles.buttonPressed,
                          ]}
                        >
                          <Text
                            style={[
                              styles.modelOptionText,
                              selected && styles.modelOptionTextSelected,
                            ]}
                          >
                            {model}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              )}
              <TextInput
                accessibilityLabel="Model ID"
                autoCapitalize="none"
                autoCorrect={false}
                onChangeText={(model) => setSettings((current) => ({ ...current, model }))}
                placeholder="输入 Model ID"
                placeholderTextColor={colors.muted}
                selectionColor={colors.blue}
                style={styles.input}
                value={settings.model}
              />
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>连接</Text>
              <Text style={styles.sectionTitle}>Base URL</Text>
              <TextInput
                accessibilityLabel="Base URL"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                onChangeText={(baseUrl) =>
                  setSettings((current) => ({ ...current, baseUrl }))
                }
                placeholder={selectedProvider.defaultBaseUrl || 'https://example.com/v1'}
                placeholderTextColor={colors.muted}
                selectionColor={colors.blue}
                style={styles.input}
                value={settings.baseUrl}
              />
            </View>

            {(selectedProvider.requiresApiKey || settings.provider === 'custom') && (
              <View style={styles.section}>
                <View style={styles.fieldTitleRow}>
                  <View>
                    <Text style={styles.sectionLabel}>凭证</Text>
                    <Text style={styles.sectionTitle}>API Key</Text>
                  </View>
                  {!selectedProvider.requiresApiKey && (
                    <Text style={styles.optionalLabel}>可选</Text>
                  )}
                </View>
                <View style={styles.secretField}>
                  <TextInput
                    accessibilityLabel="API Key"
                    autoCapitalize="none"
                    autoCorrect={false}
                    onChangeText={(apiKey) =>
                      setSettings((current) => ({ ...current, apiKey }))
                    }
                    placeholder="输入你的 API Key"
                    placeholderTextColor={colors.muted}
                    secureTextEntry={!showApiKey}
                    selectionColor={colors.blue}
                    style={styles.secretInput}
                    value={settings.apiKey}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={showApiKey ? '隐藏 API Key' : '显示 API Key'}
                    hitSlop={8}
                    onPress={() => setShowApiKey((current) => !current)}
                    style={styles.visibilityButton}
                  >
                    <Ionicons
                      name={showApiKey ? 'eye-off-outline' : 'eye-outline'}
                      size={20}
                      color={colors.muted}
                    />
                  </Pressable>
                </View>
              </View>
            )}

            <View style={styles.privacyNote}>
              <Ionicons name="phone-portrait-outline" size={18} color={colors.green} />
              <Text style={styles.privacyText}>
                配置保存在这台设备。API Key 不会写入对话记录或备份。
              </Text>
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="保存 AI 模型配置"
              disabled={saving}
              onPress={save}
              style={({ pressed }) => [
                styles.saveButton,
                saving && styles.saveButtonDisabled,
                pressed && styles.buttonPressed,
              ]}
            >
              <Ionicons name="checkmark" size={20} color={colors.onDark} />
              <Text style={styles.saveButtonText}>{saving ? '保存中' : '保存到本机'}</Text>
            </Pressable>

            {savedSettings && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="移除 AI 配置"
                onPress={remove}
                style={({ pressed }) => [
                  styles.removeButton,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Ionicons name="trash-outline" size={17} color={colors.coral} />
                <Text style={styles.removeButtonText}>移除当前配置</Text>
              </Pressable>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.canvas },
  keyboardView: { flex: 1 },
  header: {
    minHeight: 64,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  headerShell: {
    width: '100%',
    maxWidth: 720,
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
  },
  headerButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.canvas,
  },
  headerCopy: { flex: 1, alignItems: 'center' },
  headerTitle: { ...typography.title, color: colors.ink },
  headerSubtitle: { ...typography.caption, color: colors.muted, marginTop: 1 },
  secureMark: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    backgroundColor: colors.greenSoft,
  },
  scrollContent: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.lg,
  },
  shell: { width: '100%', maxWidth: 720, alignSelf: 'center' },
  statusBand: {
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.ink,
    marginBottom: spacing.xxl,
  },
  statusIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    backgroundColor: colors.blueSoft,
  },
  statusCopy: { flex: 1, marginHorizontal: spacing.md },
  statusLabel: { ...typography.caption, color: colors.onDarkMuted },
  statusValue: { ...typography.bodyStrong, color: colors.onDark, marginTop: 2 },
  statusPill: {
    minHeight: 26,
    justifyContent: 'center',
    paddingHorizontal: 8,
    borderRadius: radii.sm,
    backgroundColor: colors.inkRaised,
  },
  statusPillReady: { backgroundColor: colors.greenSoft },
  statusPillText: { ...typography.label, color: colors.onDarkMuted },
  statusPillTextReady: { color: colors.green },
  section: {
    paddingBottom: spacing.xl,
    marginBottom: spacing.xl,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  sectionLabel: { ...typography.label, color: colors.blue, marginBottom: 3 },
  sectionTitle: { ...typography.heading, color: colors.ink, marginBottom: spacing.md },
  providerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  providerOption: {
    width: '48%',
    minWidth: 150,
    minHeight: 68,
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
  },
  providerOptionSelected: { borderColor: colors.blue, backgroundColor: colors.blueSoft },
  providerIcon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    backgroundColor: colors.canvasRaised,
  },
  providerIconSelected: { backgroundColor: colors.blue },
  providerCopy: { flex: 1, marginLeft: spacing.sm },
  providerName: { ...typography.bodyStrong, color: colors.ink },
  providerNameSelected: { color: colors.blue },
  providerDescription: { ...typography.caption, color: colors.muted, marginTop: 1 },
  providerDescriptionSelected: { color: colors.mutedStrong },
  modelHint: { ...typography.caption, color: colors.muted, marginBottom: spacing.sm },
  modelOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  modelOption: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 11,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
  },
  modelOptionSelected: { borderColor: colors.blue, backgroundColor: colors.blueSoft },
  modelOptionText: { ...typography.caption, color: colors.mutedStrong },
  modelOptionTextSelected: { color: colors.blue },
  input: {
    minHeight: 48,
    paddingHorizontal: 13,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    color: colors.ink,
    fontSize: 14,
  },
  fieldTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  optionalLabel: { ...typography.caption, color: colors.muted },
  secretField: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
  },
  secretInput: {
    minHeight: 46,
    flex: 1,
    paddingHorizontal: 13,
    color: colors.ink,
    fontSize: 14,
  },
  visibilityButton: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  privacyNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.greenSoft,
    marginBottom: spacing.md,
  },
  privacyText: { ...typography.body, flex: 1, color: colors.green },
  errorText: { ...typography.body, color: colors.coral, marginBottom: spacing.md },
  saveButton: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.green,
  },
  saveButtonDisabled: { opacity: 0.55 },
  saveButtonText: { ...typography.bodyStrong, color: colors.onDark },
  removeButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  removeButtonText: { ...typography.body, color: colors.coral },
  buttonPressed: { opacity: 0.72, transform: [{ scale: 0.99 }] },
});
