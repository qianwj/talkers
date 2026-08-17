import { useCallback, useEffect, useRef, useState } from 'react';

type RecognitionModule = typeof import('expo-speech-recognition')['ExpoSpeechRecognitionModule'];

interface Subscription {
  remove: () => void;
}

const speechErrorMessages: Record<string, string> = {
  'audio-capture': '无法访问麦克风，请检查系统权限。',
  client: '语音识别服务暂时不可用，请稍后重试。',
  interrupted: '语音输入被系统中断，请重试。',
  'language-not-supported': '当前设备不支持英语语音识别。',
  network: '端侧语音识别不可用，请检查设备的英语听写语言包。',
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
      onError('语音输入需要安装 Talkers Development Build。');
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
        onError('当前设备不支持 en-US 英语语音识别。');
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
          ? '语音输入需要安装 Talkers Development Build。'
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

  return { isListening, isStarting, toggleListening };
}
