import { Ionicons } from '@expo/vector-icons';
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
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { completeConversation, suggestReplies, translateMessage } from '@/ai/provider';
import { useSpeechInput } from '@/features/conversation/use-speech-input';
import { previewScenarios } from '@/features/scenarios/scenarios';
import { loadConversation, saveConversation } from '@/lib/local-conversations';
import {
  getProviderOption,
  getProviderSettings,
  type ProviderSettings,
} from '@/lib/provider-settings';
import { colors, radii, spacing, typography } from '@/theme/tokens';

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

export default function ConversationScreen() {
  const router = useRouter();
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

  const { isListening, isStarting, toggleListening } = useSpeechInput(
    handleTranscript,
    handleSpeechError,
  );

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
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="返回场景列表"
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
              <Text numberOfLines={1} style={styles.headerTitle}>
                {scenario.title}
              </Text>
              <View style={styles.headerStatusRow}>
                <View
                  style={[
                    styles.statusDot,
                    !providerSettings && styles.statusDotUnconfigured,
                  ]}
                />
                <Text
                  style={[
                    styles.headerStatus,
                    !providerSettings && styles.headerStatusUnconfigured,
                  ]}
                >
                  {providerSettings ? providerSettings.model : 'AI 未配置'}
                </Text>
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="AI 模型设置"
              onPress={() => router.push('/settings' as Href)}
              style={({ pressed }) => [
                styles.scenarioIcon,
                pressed && styles.buttonPressed,
              ]}
            >
              <Ionicons name="settings-outline" size={19} color={colors.blue} />
            </Pressable>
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
            <View style={styles.sessionAccent} />
            <View style={styles.sessionCopy}>
              <Text style={styles.sessionLabel}>练习目标</Text>
              <Text style={styles.sessionDescription}>{scenario.description}</Text>
            </View>
            <View style={styles.sessionMeta}>
              <Ionicons name="time-outline" size={14} color={colors.muted} />
              <Text style={styles.sessionMetaText}>{scenario.duration}</Text>
            </View>
          </View>

          {!messagesLoaded ? (
            <View style={styles.loadingState}>
              <ActivityIndicator color={colors.blue} />
              <Text style={styles.loadingText}>正在读取本地练习记录</Text>
            </View>
          ) : (
            messages.map((message) => (
              <View key={message.id} style={[styles.messageRow, message.role === 'user' && styles.userMessageRow]}>
                {message.role === 'assistant' && <View style={styles.aiAvatar}><Ionicons name="sparkles" size={15} color={colors.green} /></View>}
                <View style={styles.messageStack}>
                  {message.role === 'assistant' && (
                    <View style={styles.speakerRow}>
                      <Text style={styles.speakerLabel}>TALKERS</Text>
                      <View style={styles.speakerActions}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={
                            shownTranslationIds.includes(message.id) ? '隐藏中文翻译' : '显示中文翻译'
                          }
                          disabled={translatingMessageId !== null && !translations[message.id]}
                          hitSlop={6}
                          onPress={() => void toggleTranslation(message)}
                          style={({ pressed }) => [
                            styles.speakerButton,
                            shownTranslationIds.includes(message.id) && styles.translateButtonActive,
                            pressed && styles.buttonPressed,
                          ]}
                        >
                          {translatingMessageId === message.id ? (
                            <ActivityIndicator color={colors.blue} size="small" />
                          ) : (
                            <Ionicons
                              name="language-outline"
                              size={15}
                              color={
                                shownTranslationIds.includes(message.id)
                                  ? colors.blue
                                  : colors.mutedStrong
                              }
                            />
                          )}
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={
                            speakingMessageId === message.id ? '停止播放' : '播放 AI 回复'
                          }
                          hitSlop={6}
                          onPress={() =>
                            speakingMessageId === message.id
                              ? void stopSpeaking()
                              : void speakMessage(message)
                          }
                          style={({ pressed }) => [
                            styles.speakerButton,
                            speakingMessageId === message.id && styles.speakerButtonActive,
                            pressed && styles.buttonPressed,
                          ]}
                        >
                          <Ionicons
                            name={speakingMessageId === message.id ? 'stop' : 'volume-high-outline'}
                            size={14}
                            color={speakingMessageId === message.id ? colors.coral : colors.mutedStrong}
                          />
                        </Pressable>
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
          {isSending && <View style={styles.messageRow}><View style={styles.aiAvatar}><ActivityIndicator color={colors.green} size="small" /></View><View style={styles.messageStack}><Text style={styles.speakerLabel}>TALKERS</Text><View style={[styles.bubble, styles.aiBubble]}><Text style={styles.thinkingText}>正在思考…</Text></View></View></View>}
        </ScrollView>

        <View style={styles.composerRegion}>
          <View style={styles.composerShell}>
            {error ? (
              <View style={styles.errorBanner}>
                <Ionicons name="warning-outline" size={18} color={colors.coral} />
                <Text style={styles.errorBannerText}>{error}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="关闭错误提示" hitSlop={8} onPress={() => setError('')} style={styles.errorDismiss}>
                  <Ionicons name="close" size={17} color={colors.coral} />
                </Pressable>
              </View>
            ) : null}
            {settingsLoaded && !providerSettings ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="配置 AI 模型"
                onPress={() => router.push('/settings' as Href)}
                style={({ pressed }) => [
                  styles.setupPrompt,
                  pressed && styles.buttonPressed,
                ]}
              >
                <View style={styles.setupPromptIcon}>
                  <Ionicons name="key-outline" size={20} color={colors.amber} />
                </View>
                <View style={styles.setupPromptCopy}>
                  <Text style={styles.setupPromptTitle}>AI 模型未配置</Text>
                  <Text style={styles.setupPromptText}>选择供应商和模型后开始对话</Text>
                </View>
                <Text style={styles.setupPromptAction}>去配置</Text>
                <Ionicons name="chevron-forward" size={17} color={colors.blue} />
              </Pressable>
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
                      <Pressable
                        accessibilityRole="button"
                        key={suggestion}
                        onPress={() => setDraft(suggestion)}
                        style={({ pressed }) => [
                          styles.suggestion,
                          pressed && styles.buttonPressed,
                        ]}
                      >
                        <Text style={styles.suggestionText}>{suggestion}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                )}

                <View style={styles.composer}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      isStarting
                        ? '正在启动语音输入'
                        : isListening
                          ? '停止语音输入'
                          : '开始语音输入'
                    }
                    accessibilityState={{ disabled: isSending || isStarting }}
                    disabled={isSending || isStarting}
                    onPress={handleVoiceInput}
                    style={({ pressed }) => [
                      styles.micButton,
                      isListening && styles.micButtonListening,
                      pressed && styles.buttonPressed,
                    ]}
                  >
                    {isStarting ? (
                      <ActivityIndicator color={colors.blue} size="small" />
                    ) : (
                      <Ionicons
                        name={isListening ? 'stop' : 'mic-outline'}
                        size={20}
                        color={isListening ? colors.coral : colors.muted}
                      />
                    )}
                  </Pressable>
                  <TextInput
                    accessibilityLabel="对话内容"
                    autoCapitalize="sentences"
                    editable={!isSending && !isListening && !isStarting}
                    multiline
                    onChangeText={setDraft}
                    onSubmitEditing={sendMessage}
                    placeholder={isListening ? 'Listening...' : 'Write your answer in English...'}
                    placeholderTextColor={colors.muted}
                    returnKeyType="send"
                    selectionColor={colors.blue}
                    style={styles.input}
                    value={draft}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="发送消息"
                    accessibilityState={{ disabled: !draft.trim() || isSending || isListening || isStarting }}
                    disabled={!draft.trim() || isSending || isListening || isStarting}
                    onPress={sendMessage}
                    style={({ pressed }) => [
                      styles.sendButton,
                      (!draft.trim() || isSending || isListening || isStarting) && styles.sendButtonDisabled,
                      pressed && styles.buttonPressed,
                    ]}
                  >
                    <Ionicons name="arrow-up" size={20} color={colors.onDark} />
                  </Pressable>
                </View>

                <View style={styles.localNote}>
                  <Ionicons name="lock-closed" size={11} color={colors.muted} />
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

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  keyboardView: {
    flex: 1,
  },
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
    maxWidth: 760,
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
  headerCopy: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
  },
  headerTitle: {
    ...typography.title,
    color: colors.ink,
  },
  headerStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.green,
  },
  statusDotUnconfigured: {
    backgroundColor: colors.amber,
  },
  headerStatus: {
    ...typography.caption,
    color: colors.green,
  },
  headerStatusUnconfigured: {
    color: colors.amber,
  },
  scenarioIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    backgroundColor: colors.blueSoft,
  },
  messages: {
    flex: 1,
  },
  messageContent: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.lg,
    gap: spacing.lg,
  },
  sessionIntro: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
  },
  sessionAccent: {
    width: 3,
    height: 38,
    borderRadius: 2,
    backgroundColor: colors.blue,
  },
  sessionCopy: {
    flex: 1,
    marginHorizontal: spacing.md,
  },
  sessionLabel: {
    ...typography.label,
    color: colors.blue,
    marginBottom: 2,
  },
  sessionDescription: {
    ...typography.body,
    color: colors.mutedStrong,
  },
  sessionMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  sessionMetaText: {
    ...typography.caption,
    color: colors.muted,
  },
  messageRow: {
    width: '88%',
    flexDirection: 'row',
    alignItems: 'flex-end',
    alignSelf: 'flex-start',
  },
  userMessageRow: {
    alignSelf: 'flex-end',
    justifyContent: 'flex-end',
  },
  aiAvatar: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
    borderRadius: 15,
    backgroundColor: colors.greenSoft,
  },
  messageStack: {
    flexShrink: 1,
  },
  speakerLabel: {
    ...typography.label,
    color: colors.muted,
  },
  speakerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  speakerButton: {
    width: 28,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
  },
  speakerButtonActive: {
    backgroundColor: colors.coralSoft,
  },
  speakerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  translateButtonActive: {
    backgroundColor: colors.blueSoft,
  },
  translation: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  translationText: {
    ...typography.body,
    color: colors.mutedStrong,
  },
  bubble: {
    flexShrink: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderRadius: radii.md,
  },
  aiBubble: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  userBubble: {
    backgroundColor: colors.ink,
  },
  messageText: {
    ...typography.body,
    color: colors.ink,
  },
  userMessageText: {
    color: colors.onDark,
  },
  composerRegion: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  composerShell: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
  },
  suggestionContent: {
    gap: spacing.sm,
    paddingBottom: spacing.sm,
  },
  setupPrompt: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.canvas,
  },
  setupPromptIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    backgroundColor: colors.amberSoft,
  },
  setupPromptCopy: {
    flex: 1,
    marginHorizontal: spacing.sm,
  },
  setupPromptTitle: {
    ...typography.bodyStrong,
    color: colors.ink,
  },
  setupPromptText: {
    ...typography.caption,
    color: colors.muted,
    marginTop: 1,
  },
  setupPromptAction: {
    ...typography.caption,
    color: colors.blue,
    marginRight: spacing.xs,
  },
  suggestion: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.canvas,
  },
  suggestionText: {
    ...typography.caption,
    color: colors.mutedStrong,
  },
  composer: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.canvas,
  },
  micButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    opacity: 0.55,
  },
  micButtonListening: {
    opacity: 1,
    backgroundColor: colors.coralSoft,
  },
  input: {
    minHeight: 42,
    maxHeight: 112,
    flex: 1,
    paddingHorizontal: 6,
    paddingVertical: 10,
    color: colors.ink,
    fontSize: 14,
    lineHeight: 20,
  },
  sendButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    backgroundColor: colors.green,
  },
  sendButtonDisabled: {
    backgroundColor: colors.canvasRaised,
  },
  localNote: {
    minHeight: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  localNoteText: {
    ...typography.caption,
    color: colors.muted,
    fontSize: 10,
  },
  loadingState: {
    minHeight: 160,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  loadingText: {
    ...typography.caption,
    color: colors.muted,
  },
  thinkingText: {
    ...typography.body,
    color: colors.muted,
  },
  errorBanner: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.coralSoft,
    borderRadius: radii.md,
    backgroundColor: colors.coralSoft,
  },
  errorBannerText: {
    ...typography.caption,
    flex: 1,
    color: colors.coral,
  },
  errorDismiss: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonPressed: {
    opacity: 0.72,
    transform: [{ scale: 0.98 }],
  },
});
