import { requireOptionalNativeModule } from 'expo-modules-core';
import { useCallback, useEffect, useRef, useState } from 'react';

type RecognitionModule = typeof import('expo-speech-recognition')['ExpoSpeechRecognitionModule'];

interface Subscription {
  remove: () => void;
}

/**
 * Probe the native side before touching the package. `expo-speech-recognition`
 * calls `requireNativeModule` at module scope, and Metro's `guardedLoadModule`
 * hands that throw to `ErrorUtils.reportFatalError` instead of rejecting the
 * dynamic import — so a try/catch around `import()` never fires and the app
 * red-screens instead. The module ships in a development build, not in Expo Go.
 */
const isSpeechRecognitionInstalled =
  requireOptionalNativeModule('ExpoSpeechRecognition') !== null;

if (__DEV__ && !isSpeechRecognitionInstalled) {
  console.warn(
    '[talkers] 未找到 ExpoSpeechRecognition 原生模块，语音输入已隐藏。' +
      'Expo Go 不包含该模块，请使用 development build：npx expo run:ios',
  );
}

/**
 * Only reachable if a caller ignores `isAvailable` — the UI hides the control
 * instead. Deliberately says nothing about builds or modules.
 */
const unavailableMessage = '当前版本暂不支持语音输入，可以直接输入文字。';

const speechErrorMessages: Record<string, string> = {
  'audio-capture': '无法访问麦克风，请检查系统权限。',
  client: '语音识别服务暂时不可用，请稍后重试。',
  interrupted: '语音输入被系统中断，请重试。',
  'language-not-supported': '当前设备不支持英语语音识别。',
  network: '请先在系统设置中下载英语听写语言包，然后重试。',
  'no-speech': '没有听到清晰的语音，请重试。',
  'not-allowed': '请在系统设置中允许 Talkers 使用麦克风和语音识别。',
  'service-not-allowed': '当前设备暂不支持语音识别。',
  'speech-timeout': '没有听到清晰的语音，请重试。',
  busy: '语音识别正在使用中，请稍后重试。',
};

const speechLocale = 'en-US';

function getSpeechErrorMessage(error: string) {
  return speechErrorMessages[error] ?? '语音输入失败，请重试。';
}

function isMissingNativeModule(error: unknown) {
  if (!(error instanceof Error)) return false;

  return /native module|ExpoSpeechRecognition|Cannot find/i.test(error.message);
}

function isSupportedLocale(locale: string) {
  return locale.toLowerCase().replaceAll('_', '-') === speechLocale.toLowerCase();
}

export function useSpeechInput(
  onTranscript: (transcript: string) => void,
  onError: (message: string) => void,
) {
  const moduleRef = useRef<RecognitionModule | null>(null);
  const isStartingRef = useRef(false);
  const subscriptionsRef = useRef<Subscription[]>([]);
  const [isListening, setIsListening] = useState(false);
  const [isStarting, setIsStarting] = useState(false);

  const attachListeners = useCallback(
    (module: RecognitionModule) => {
      if (subscriptionsRef.current.length > 0) return;

      subscriptionsRef.current = [
        module.addListener('start', () => {
          isStartingRef.current = false;
          setIsStarting(false);
          setIsListening(true);
        }),
        module.addListener('end', () => {
          isStartingRef.current = false;
          setIsStarting(false);
          setIsListening(false);
        }),
        module.addListener('result', (event) => {
          const transcript = event.results[0]?.transcript?.trim();
          if (transcript) onTranscript(transcript);
        }),
        module.addListener('error', (event) => {
          isStartingRef.current = false;
          setIsStarting(false);
          setIsListening(false);
          if (event.error !== 'aborted') onError(getSpeechErrorMessage(event.error));
        }),
      ];
    },
    [onError, onTranscript],
  );

  const toggleListening = useCallback(async () => {
    if (!isSpeechRecognitionInstalled) {
      onError(unavailableMessage);
      return;
    }

    if (isListening) {
      moduleRef.current?.stop();
      return;
    }

    if (isStartingRef.current) return;

    isStartingRef.current = true;
    setIsStarting(true);

    let recognitionModule: RecognitionModule;

    try {
      const { ExpoSpeechRecognitionModule } = await import('expo-speech-recognition');
      recognitionModule = ExpoSpeechRecognitionModule;
    } catch {
      isStartingRef.current = false;
      setIsStarting(false);
      onError(unavailableMessage);
      return;
    }

    try {
      moduleRef.current = recognitionModule;
      attachListeners(recognitionModule);

      if (!recognitionModule.isRecognitionAvailable()) {
        onError('当前设备暂不支持语音识别，请检查 Siri 与听写设置。');
        return;
      }

      const supportedLocales = await recognitionModule.getSupportedLocales({});
      if (!supportedLocales.locales.some(isSupportedLocale)) {
        onError('当前设备不支持英语语音识别。');
        return;
      }

      const permission = await recognitionModule.requestMicrophonePermissionsAsync();
      if (!permission.granted) {
        onError('请在系统设置中允许 Talkers 使用麦克风。');
        return;
      }

      recognitionModule.start({
        lang: speechLocale,
        interimResults: true,
        continuous: false,
        requiresOnDeviceRecognition: true,
        addsPunctuation: true,
        iosTaskHint: 'dictation',
      });
      setIsListening(true);
    } catch (error) {
      onError(
        isMissingNativeModule(error)
          ? unavailableMessage
          : '无法启动语音输入，请检查设备的英语听写设置。',
      );
    } finally {
      isStartingRef.current = false;
      setIsStarting(false);
    }
  }, [attachListeners, isListening, onError]);

  useEffect(() => {
    return () => {
      subscriptionsRef.current.forEach((subscription) => subscription.remove());
      subscriptionsRef.current = [];
      moduleRef.current?.abort();
    };
  }, []);

  return {
    isListening,
    isStarting,
    isAvailable: isSpeechRecognitionInstalled,
    toggleListening,
  };
}
