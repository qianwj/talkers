import {
  type Href,
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from 'expo-router';
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { completeConversation, suggestReplies, translateMessage } from '@/ai/provider';
import { Icon } from '@/components/icon';
import { PressableScale } from '@/components/pressable-scale';
import { useSpeechInput } from '@/features/conversation/use-speech-input';
import { previewScenarios } from '@/features/scenarios/scenarios';
import { loadConversation, saveConversation } from '@/lib/local-conversations';
import {
  getProviderOption,
  getProviderSettings,
  type ProviderSettings,
} from '@/lib/provider-settings';
import { useTheme, useThemedStyles, type Theme } from '@/theme/use-theme';
import { continuous, layout, numeric, radii, spacing, typography } from '@/theme/tokens';

interface LocalMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
}

const greetings: Record<string, string> = {
  'business-interview':
    "Welcome. Let's start with a brief introduction. What role are you applying for?",
  travel: 'Hello! Where are you traveling today?',
  'free-chat': 'Hi! What would you like to talk about today?',
};

const fallbackSuggestions: Record<string, string[]> = {
  'business-interview': [
    "I'm applying for a product role.",
    "I'd like to introduce myself first.",
  ],
  travel: ["I'm flying to London.", 'I need help at the airport.'],
  'free-chat': ["Let's talk about my weekend.", 'I want to practice small talk.'],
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
  // Circular glyph buttons rather than bordered squares — this is the single
  // biggest tell between a native nav bar and a hand-drawn one.
  headerButton: {
    width: 36,
    height: 36,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: radii.pill,
    backgroundColor: theme.colors.surfaceSunken,
  },
  headerCopy: { flex: 1, alignItems: 'center' as const, paddingHorizontal: spacing.sm },
  headerTitle: { ...typography.title, color: theme.colors.text },
  headerStatusRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: spacing.xs, marginTop: 1 },
  statusDot: { width: 5, height: 5, borderRadius: radii.pill, backgroundColor: theme.colors.accent },
  statusDotUnconfigured: { backgroundColor: theme.colors.warn },
  headerStatus: { ...typography.caption, fontSize: 12, color: theme.colors.textTertiary },
  headerStatusUnconfigured: { color: theme.colors.warn },
  scenarioIcon: {
    width: 36,
    height: 36,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: radii.pill,
    backgroundColor: theme.colors.surfaceSunken,
  },
  messages: { flex: 1 },
  messageContent: {
    width: '100%' as const,
    maxWidth: layout.maxWidth,
    alignSelf: 'center' as const,
    paddingHorizontal: layout.gutter,
    paddingVertical: spacing.lg,
    gap: spacing.lg,
  },
  sessionIntro: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    padding: spacing.lg,
    borderRadius: radii.md,
    backgroundColor: theme.colors.accentSoft,
    marginBottom: spacing.xs,
    ...continuous,
  },
  sessionCopy: { flex: 1, marginRight: spacing.md },
  sessionLabel: { ...typography.label, color: theme.colors.accent, marginBottom: 3 },
  sessionDescription: { ...typography.caption, color: theme.colors.textSecondary },
  sessionMeta: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: spacing.xs },
  sessionMetaText: { ...typography.caption, ...numeric, color: theme.colors.textSecondary },
  messageRow: {
    maxWidth: '86%' as const,
    flexDirection: 'row' as const,
    alignItems: 'flex-end' as const,
    alignSelf: 'flex-start' as const,
  },
  userMessageRow: { alignSelf: 'flex-end' as const, justifyContent: 'flex-end' as const },
  aiAvatar: {
    width: 28,
    height: 28,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginRight: spacing.sm,
    marginBottom: 2,
    borderRadius: radii.pill,
    backgroundColor: theme.colors.accentSoft,
  },
  messageStack: { flexShrink: 1 },
  speakerLabel: { ...typography.label, color: theme.colors.textTertiary },
  speakerRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: spacing.sm,
    marginBottom: spacing.xs,
    marginLeft: 2,
  },
  speakerButton: {
    width: 24,
    height: 24,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: radii.pill,
  },
  speakerButtonActive: { backgroundColor: theme.colors.dangerSoft },
  speakerActions: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: spacing.xs },
  translateButtonActive: { backgroundColor: theme.colors.accentSoft },
  translation: {
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.colors.separator,
  },
  translationText: { ...typography.caption, color: theme.colors.textSecondary },
  // 20pt on three corners, 6pt on the one nearest the speaker — the asymmetry
  // is what makes a bubble read as attached to its sender.
  bubble: {
    flexShrink: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: 20,
    ...continuous,
  },
  aiBubble: {
    backgroundColor: theme.colors.surface,
    borderBottomLeftRadius: 6,
    ...theme.elevation.card,
  },
  userBubble: { backgroundColor: theme.colors.bubbleUser, borderBottomRightRadius: 6 },
  messageText: { ...typography.body, color: theme.colors.text },
  userMessageText: { color: theme.colors.onBubbleUser },
  composerRegion: {
    paddingHorizontal: layout.gutter,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    backgroundColor: theme.colors.surface,
    ...theme.elevation.bar,
  },
  composerShell: { width: '100%' as const, maxWidth: layout.maxWidth, alignSelf: 'center' as const },
  suggestionContent: { gap: spacing.sm, paddingBottom: spacing.md },
  setupPrompt: {
    minHeight: 60,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: theme.colors.warnSoft,
    ...continuous,
  },
  setupPromptIcon: {
    width: 34,
    height: 34,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: radii.pill,
    backgroundColor: theme.colors.surface,
  },
  setupPromptCopy: { flex: 1, marginHorizontal: spacing.md },
  setupPromptTitle: { ...typography.bodyStrong, color: theme.colors.text },
  setupPromptText: { ...typography.caption, color: theme.colors.textSecondary, marginTop: 1 },
  setupPromptAction: { ...typography.captionStrong, color: theme.colors.warn, marginRight: spacing.xs },
  suggestion: {
    minHeight: 34,
    justifyContent: 'center' as const,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: theme.colors.surfaceSunken,
  },
  suggestionText: { ...typography.caption, color: theme.colors.textSecondary },
  composer: {
    minHeight: 48,
    flexDirection: 'row' as const,
    alignItems: 'flex-end' as const,
    gap: spacing.xs,
    padding: spacing.xs,
    borderRadius: radii.xl,
    backgroundColor: theme.colors.surfaceSunken,
    ...continuous,
  },
  micButton: {
    width: 40,
    height: 40,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: radii.pill,
  },
  micButtonListening: { backgroundColor: theme.colors.dangerSoft },
  input: {
    minHeight: 40,
    maxHeight: 120,
    flex: 1,
    paddingHorizontal: spacing.sm,
    paddingTop: 10,
    paddingBottom: 10,
    color: theme.colors.text,
    fontSize: 15,
    lineHeight: 21,
  },
  // Without the mic button the text would start 4pt from the pill's edge.
  inputNoMic: { paddingLeft: spacing.md },
  sendButton: {
    width: 40,
    height: 40,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: radii.pill,
    backgroundColor: theme.colors.accent,
  },
  sendButtonDisabled: { backgroundColor: theme.colors.surfaceSunken },
  localNote: {
    minHeight: 20,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  localNoteText: { ...typography.caption, fontSize: 11, color: theme.colors.textTertiary },
  loadingState: { minHeight: 160, alignItems: 'center' as const, justifyContent: 'center' as const, gap: spacing.md },
  loadingText: { ...typography.caption, color: theme.colors.textTertiary },
  thinkingText: { ...typography.body, color: theme.colors.textSecondary, fontStyle: 'italic' as const },
  errorBanner: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: theme.colors.dangerSoft,
    marginBottom: spacing.sm,
    ...continuous,
  },
  errorBannerText: { ...typography.caption, flex: 1, color: theme.colors.danger },
  errorDismiss: {
    width: 28,
    height: 28,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: radii.pill,
  },
});

export default function ConversationScreen() {
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const scrollViewRef = useRef<ScrollView>(null);
  const { scenario: scenarioSlug } = useLocalSearchParams<{ scenario?: string }>();
  const scenario = useMemo(
    () =>
      previewScenarios.find((item) => item.slug === scenarioSlug) ??
      previewScenarios[2],
    [scenarioSlug],
  );
  const [draft, setDraft] = useState('');
  const [providerSettings, setProviderSettings] = useState<ProviderSettings | null>(null);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [messages, setMessages] = useState<LocalMessage[]>([]);
  const [messagesLoaded, setMessagesLoaded] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [suggestions, setSuggestions] = useState<{ key: string; replies: string[] }>({
    key: '',
    replies: [],
  });
  const suggestionRequestRef = useRef(0);
  const fetchedSuggestionKeyRef = useRef('');
  const [error, setError] = useState('');
  const [speakingMessageId, setSpeakingMessageId] = useState<number | null>(null);
  const speechRequestRef = useRef(0);
  const [translations, setTranslations] = useState<Record<number, string>>({});
  const [shownTranslationIds, setShownTranslationIds] = useState<number[]>([]);
  const [translatingMessageId, setTranslatingMessageId] = useState<number | null>(null);
  const greeting = useMemo(
    () => ({ id: 1, role: 'assistant' as const, content: greetings[scenario.slug] }),
    [scenario.slug],
  );

  const lastMessage = messages.length > 0 ? messages[messages.length - 1] : null;
  // Identifies the turn suggestions belong to. Focusing the screen reloads
  // settings into a new object, so key on its contents to avoid refetching
  // suggestions for a turn that already has them.
  const suggestionKey =
    messagesLoaded && providerSettings && lastMessage?.role === 'assistant'
      ? `${providerSettings.provider}:${providerSettings.model}:${lastMessage.id}`
      : '';

  // Suggestions are only shown while they still match the current turn, so a
  // stale set falls away on its own once the learner sends the next message.
  const showSuggestions =
    !draft && !isSending && suggestions.key === suggestionKey && suggestions.replies.length > 0;

  useEffect(() => {
    if (!suggestionKey || !providerSettings) return;
    if (fetchedSuggestionKeyRef.current === suggestionKey) return;
    fetchedSuggestionKeyRef.current = suggestionKey;

    const requestId = suggestionRequestRef.current + 1;
    suggestionRequestRef.current = requestId;
    const turnMessages = messages;

    suggestReplies({
      settings: providerSettings,
      scenario: scenario.title,
      messages: turnMessages.map(({ role, content }) => ({ role, content })),
    }).then((replies) => {
      if (suggestionRequestRef.current !== requestId) return;

      // The greeting has no conversation to draw on yet, so keep the scenario
      // starters as a floor. Later turns simply show nothing if the model fails.
      const floor =
        turnMessages.length === 1 ? (fallbackSuggestions[scenario.slug] ?? []) : [];
      setSuggestions({ key: suggestionKey, replies: replies.length > 0 ? replies : floor });
    });
  }, [messages, providerSettings, scenario.slug, scenario.title, suggestionKey]);

  const speakMessage = useCallback(async (message: LocalMessage) => {
    const requestId = speechRequestRef.current + 1;
    speechRequestRef.current = requestId;

    const finishSpeaking = () => {
      if (speechRequestRef.current === requestId) setSpeakingMessageId(null);
    };

    try {
      await Speech.stop();
      if (speechRequestRef.current !== requestId) return;

      setSpeakingMessageId(message.id);
      Speech.speak(message.content, {
        language: 'en-US',
        rate: 0.9,
        onDone: finishSpeaking,
        onStopped: finishSpeaking,
        onError: () => {
          if (speechRequestRef.current !== requestId) return;

          setSpeakingMessageId(null);
          setError('语音播放失败，请检查设备音量和语音设置。');
        },
      });
    } catch {
      if (speechRequestRef.current !== requestId) return;

      setSpeakingMessageId(null);
      setError('语音播放失败，请检查设备音量和语音设置。');
    }
  }, []);

  const stopSpeaking = useCallback(async () => {
    speechRequestRef.current += 1;
    setSpeakingMessageId(null);

    try {
      await Speech.stop();
    } catch {
      // There is nothing else to stop if the platform speech service is unavailable.
    }
  }, []);

  const toggleTranslation = useCallback(
    async (message: LocalMessage) => {
      if (shownTranslationIds.includes(message.id)) {
        setShownTranslationIds((current) => current.filter((id) => id !== message.id));
        return;
      }

      // Translations never change for a given reply, so fetch each one once.
      if (translations[message.id]) {
        setShownTranslationIds((current) => [...current, message.id]);
        return;
      }

      if (!providerSettings || translatingMessageId !== null) return;

      setTranslatingMessageId(message.id);
      setError('');

      try {
        const translation = await translateMessage({
          settings: providerSettings,
          text: message.content,
        });
        setTranslations((current) => ({ ...current, [message.id]: translation }));
        setShownTranslationIds((current) => [...current, message.id]);
      } catch (translationError) {
        setError(
          translationError instanceof Error ? translationError.message : '翻译失败，请稍后重试。',
        );
      } finally {
        setTranslatingMessageId(null);
      }
    },
    [providerSettings, shownTranslationIds, translatingMessageId, translations],
  );

  const handleTranscript = useCallback((transcript: string) => {
    setDraft(transcript);
  }, []);

  const handleSpeechError = useCallback((message: string) => {
    setError(message);
  }, []);

  const {
    isListening,
    isStarting,
    isAvailable: isVoiceAvailable,
    toggleListening,
  } = useSpeechInput(handleTranscript, handleSpeechError);

  const handleVoiceInput = useCallback(async () => {
    if (!isListening) {
      setError('');
      await stopSpeaking();
    }
    await toggleListening();
  }, [isListening, stopSpeaking, toggleListening]);

  useEffect(() => {
    let active = true;
    loadConversation(scenario.slug, greeting).then((storedMessages) => {
      if (!active) return;
      setMessages(storedMessages);
      setMessagesLoaded(true);
    });
    return () => { active = false; };
  }, [greeting, scenario.slug]);

  useEffect(() => {
    return () => {
      speechRequestRef.current += 1;
      void Speech.stop();
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      getProviderSettings().then((settings) => {
        if (!active) return;
        setProviderSettings(settings);
        setSettingsLoaded(true);
      });

      return () => {
        active = false;
      };
    }, []),
  );

  const sendMessage = async () => {
    const content = draft.trim();
    if (!content || !providerSettings || isSending || !messagesLoaded) return;

    const userMessage: LocalMessage = { id: Date.now(), role: 'user', content };
    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setDraft('');
    setError('');
    setIsSending(true);

    try {
      await saveConversation(scenario.slug, nextMessages);
      const assistantContent = await completeConversation({
        settings: providerSettings,
        scenario: scenario.title,
        messages: nextMessages,
      });
      const assistantMessage: LocalMessage = {
        id: Date.now() + 1,
        role: 'assistant',
        content: assistantContent.trim(),
      };
      const completedMessages = [...nextMessages, assistantMessage];
      setMessages(completedMessages);
      await saveConversation(scenario.slug, completedMessages);
      speakMessage(assistantMessage);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : '模型请求失败，请检查配置后重试。');
    } finally {
      setIsSending(false);
    }
  };
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <View style={styles.headerShell}>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="返回场景列表"
              hitSlop={8}
              onPress={() => router.back()}
              scaleTo={0.9}
              haptic="selection"
              style={styles.headerButton}
            >
              <Icon name="back" size={20} color={theme.colors.text} />
            </PressableScale>
            <View style={styles.headerCopy}>
              <Text numberOfLines={1} style={styles.headerTitle}>
                {scenario.title}
              </Text>
              <View style={styles.headerStatusRow}>
                <View style={[styles.statusDot, !providerSettings && styles.statusDotUnconfigured]} />
                <Text style={[styles.headerStatus, !providerSettings && styles.headerStatusUnconfigured]}>
                  {providerSettings ? providerSettings.model : 'AI 未配置'}
                </Text>
              </View>
            </View>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="AI 模型设置"
              onPress={() => router.push('/settings' as Href)}
              scaleTo={0.9}
              haptic="selection"
              style={styles.scenarioIcon}
            >
              <Icon name="settings" size={19} color={theme.colors.accent} />
            </PressableScale>
          </View>
        </View>

        <ScrollView
          ref={scrollViewRef}
          style={styles.messages}
          contentContainerStyle={styles.messageContent}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.sessionIntro}>
            <View style={styles.sessionCopy}>
              <Text style={styles.sessionLabel}>练习目标</Text>
              <Text style={styles.sessionDescription}>{scenario.description}</Text>
            </View>
            <View style={styles.sessionMeta}>
              <Icon name="clock" size={13} color={theme.colors.textSecondary} />
              <Text style={styles.sessionMetaText}>{scenario.duration}</Text>
            </View>
          </View>

          {!messagesLoaded ? (
            <View style={styles.loadingState}>
              <ActivityIndicator color={theme.colors.accent} />
              <Text style={styles.loadingText}>正在读取本地练习记录</Text>
            </View>
          ) : (
            messages.map((message) => (
              <View key={message.id} style={[styles.messageRow, message.role === 'user' && styles.userMessageRow]}>
                {message.role === 'assistant' && <View style={styles.aiAvatar}><Icon name="sparkles" size={15} color={theme.colors.accent} /></View>}
                <View style={styles.messageStack}>
                  {message.role === 'assistant' && (
                    <View style={styles.speakerRow}>
                      <Text style={styles.speakerLabel}>TALKERS</Text>
                      <View style={styles.speakerActions}>
                        <PressableScale
                          accessibilityRole="button"
                          accessibilityLabel={
                            shownTranslationIds.includes(message.id) ? '隐藏中文翻译' : '显示中文翻译'
                          }
                          disabled={translatingMessageId !== null && !translations[message.id]}
                          hitSlop={6}
                          onPress={() => void toggleTranslation(message)}
                          scaleTo={0.85}
                          haptic="selection"
                          style={[
                            styles.speakerButton,
                            shownTranslationIds.includes(message.id) && styles.translateButtonActive,
                          ]}
                        >
                          {translatingMessageId === message.id ? (
                            <ActivityIndicator color={theme.colors.accent} size="small" />
                          ) : (
                            <Icon
                              name="translate"
                              size={15}
                              color={
                                shownTranslationIds.includes(message.id)
                                  ? theme.colors.accent
                                  : theme.colors.textSecondary
                              }
                            />
                          )}
                        </PressableScale>
                        <PressableScale
                          accessibilityRole="button"
                          accessibilityLabel={speakingMessageId === message.id ? '停止播放' : '播放 AI 回复'}
                          hitSlop={6}
                          onPress={() =>
                            speakingMessageId === message.id
                              ? void stopSpeaking()
                              : void speakMessage(message)
                          }
                          scaleTo={0.85}
                          haptic="selection"
                          style={[styles.speakerButton, speakingMessageId === message.id && styles.speakerButtonActive]}
                        >
                          <Icon
                            name={speakingMessageId === message.id ? 'micStop' : 'volume'}
                            size={14}
                            color={speakingMessageId === message.id ? theme.colors.danger : theme.colors.textSecondary}
                          />
                        </PressableScale>
                      </View>
                    </View>
                  )}
                  <View style={[styles.bubble, message.role === 'user' ? styles.userBubble : styles.aiBubble]}>
                    <Text style={[styles.messageText, message.role === 'user' && styles.userMessageText]}>{message.content}</Text>
                    {shownTranslationIds.includes(message.id) && translations[message.id] ? (
                      <View style={styles.translation}>
                        <Text style={styles.translationText}>{translations[message.id]}</Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </View>
            ))
          )}
          {isSending && (
            <View style={styles.messageRow}>
              <View style={styles.aiAvatar}><ActivityIndicator color={theme.colors.accent} size="small" /></View>
              <View style={styles.messageStack}>
                <Text style={styles.speakerLabel}>TALKERS</Text>
                <View style={[styles.bubble, styles.aiBubble]}><Text style={styles.thinkingText}>正在思考…</Text></View>
              </View>
            </View>
          )}
        </ScrollView>

        <View style={styles.composerRegion}>
          <View style={styles.composerShell}>
            {error ? (
              <View style={styles.errorBanner}>
                <Icon name="warning" size={18} color={theme.colors.danger} />
                <Text style={styles.errorBannerText}>{error}</Text>
                <PressableScale
                  accessibilityRole="button"
                  accessibilityLabel="关闭错误提示"
                  hitSlop={8}
                  onPress={() => setError('')}
                  scaleTo={0.85}
                  haptic="selection"
                  style={styles.errorDismiss}
                >
                  <Icon name="close" size={17} color={theme.colors.danger} />
                </PressableScale>
              </View>
            ) : null}
            {settingsLoaded && !providerSettings ? (
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel="配置 AI 模型"
                onPress={() => router.push('/settings' as Href)}
                scaleTo={0.98}
                haptic="selection"
                style={styles.setupPrompt}
              >
                <View style={styles.setupPromptIcon}>
                  <Icon name="key" size={20} color={theme.colors.warn} />
                </View>
                <View style={styles.setupPromptCopy}>
                  <Text style={styles.setupPromptTitle}>AI 模型未配置</Text>
                  <Text style={styles.setupPromptText}>选择供应商和模型后开始对话</Text>
                </View>
                <Text style={styles.setupPromptAction}>去配置</Text>
                <Icon name="forward" size={17} color={theme.colors.accent} />
              </PressableScale>
            ) : providerSettings && messagesLoaded ? (
              <>
                {showSuggestions && (
                  <ScrollView
                    contentContainerStyle={styles.suggestionContent}
                    horizontal
                    keyboardShouldPersistTaps="handled"
                    showsHorizontalScrollIndicator={false}
                  >
                    {suggestions.replies.map((suggestion) => (
                      <PressableScale
                        accessibilityRole="button"
                        key={suggestion}
                        onPress={() => setDraft(suggestion)}
                        scaleTo={0.96}
                        haptic="selection"
                        style={styles.suggestion}
                      >
                        <Text style={styles.suggestionText}>{suggestion}</Text>
                      </PressableScale>
                    ))}
                  </ScrollView>
                )}

                <View style={styles.composer}>
                  {isVoiceAvailable && (
                    <PressableScale
                      accessibilityRole="button"
                      accessibilityLabel={
                        isStarting ? '正在启动语音输入' : isListening ? '停止语音输入' : '开始语音输入'
                      }
                      accessibilityState={{ disabled: isSending || isStarting }}
                      disabled={isSending || isStarting}
                      onPress={handleVoiceInput}
                      scaleTo={0.9}
                      haptic={isListening ? 'medium' : 'selection'}
                      style={[styles.micButton, isListening && styles.micButtonListening]}
                    >
                      {isStarting ? (
                        <ActivityIndicator color={theme.colors.accent} size="small" />
                      ) : (
                        <Icon
                          name={isListening ? 'micStop' : 'mic'}
                          size={20}
                          color={isListening ? theme.colors.danger : theme.colors.textTertiary}
                        />
                      )}
                    </PressableScale>
                  )}
                  <TextInput
                    accessibilityLabel="对话内容"
                    autoCapitalize="sentences"
                    editable={!isSending && !isListening && !isStarting}
                    multiline
                    onChangeText={setDraft}
                    onSubmitEditing={sendMessage}
                    placeholder={isListening ? 'Listening...' : 'Write your answer in English...'}
                    placeholderTextColor={theme.colors.textTertiary}
                    returnKeyType="send"
                    selectionColor={theme.colors.accent}
                    style={[styles.input, !isVoiceAvailable && styles.inputNoMic]}
                    value={draft}
                  />
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityLabel="发送消息"
                    accessibilityState={{ disabled: !draft.trim() || isSending || isListening || isStarting }}
                    disabled={!draft.trim() || isSending || isListening || isStarting}
                    onPress={sendMessage}
                    scaleTo={0.9}
                    haptic="medium"
                    style={[
                      styles.sendButton,
                      (!draft.trim() || isSending || isListening || isStarting) && styles.sendButtonDisabled,
                    ]}
                  >
                    <Icon name="send" size={18} color={theme.colors.onAccent} />
                  </PressableScale>
                </View>

                <View style={styles.localNote}>
                  <Icon name="lock" size={11} color={theme.colors.textTertiary} />
                  <Text style={styles.localNoteText}>
                    {getProviderOption(providerSettings.provider).label} · 仅保存在本机
                  </Text>
                </View>
              </>
            ) : null}
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
