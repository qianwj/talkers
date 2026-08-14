import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { z } from 'zod';

export const providerIds = [
  'openai',
  'anthropic',
  'gemini',
  'minimax',
  'kimi',
  'deepseek',
  'qwen',
  'ollama',
  'custom',
] as const;

export type ProviderId = (typeof providerIds)[number];

export interface ProviderSettings {
  provider: ProviderId;
  model: string;
  baseUrl: string;
  apiKey: string;
}

export interface ProviderOption {
  id: ProviderId;
  label: string;
  description: string;
  defaultModel: string;
  defaultBaseUrl: string;
  models: string[];
  requiresApiKey: boolean;
  requiresBaseUrl: boolean;
}

export const providerOptions: ProviderOption[] = [
  {
    id: 'openai',
    label: 'OpenAI',
    description: '官方 API',
    defaultModel: 'gpt-5.6-luna',
    defaultBaseUrl: 'https://api.openai.com/v1',
    models: ['gpt-5.6-luna', 'gpt-5.6-terra', 'gpt-5.6-sol'],
    requiresApiKey: true,
    requiresBaseUrl: false,
  },
  {
    id: 'anthropic',
    label: 'Anthropic',
    description: 'Claude API',
    defaultModel: 'claude-opus-5',
    defaultBaseUrl: 'https://api.anthropic.com',
    models: ['claude-opus-5', 'claude-fable-5', 'claude-haiku-5'],
    requiresApiKey: true,
    requiresBaseUrl: false,
  },
  {
    id: 'gemini',
    label: 'Gemini',
    description: 'Google AI',
    defaultModel: 'gemini-3-flash',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com',
    models: ['gemini-3-flash', 'gemini-3.1-pro'],
    requiresApiKey: true,
    requiresBaseUrl: false,
  },
  {
    id: 'minimax',
    label: 'MiniMax',
    description: 'MiniMax API',
    defaultModel: 'MiniMax-M3',
    defaultBaseUrl: 'https://api.minimax.io/v1',
    models: ['MiniMax-M3', 'MiniMax-M2.7-highspeed', 'MiniMax-M2.7'],
    requiresApiKey: true,
    requiresBaseUrl: false,
  },
  {
    id: 'kimi',
    label: 'Kimi',
    description: 'Moonshot AI',
    defaultModel: 'kimi-k3',
    defaultBaseUrl: 'https://api.moonshot.ai/v1',
    models: ['kimi-k3', 'kimi-k2.7-code-highspeed', 'kimi-k2.6'],
    requiresApiKey: true,
    requiresBaseUrl: false,
  },
  {
    id: 'deepseek',
    label: 'DeepSeek',
    description: 'DeepSeek API',
    defaultModel: 'deepseek-v4-flash',
    defaultBaseUrl: 'https://api.deepseek.com',
    models: ['deepseek-v4-flash', 'deepseek-v4-pro'],
    requiresApiKey: true,
    requiresBaseUrl: false,
  },
  {
    id: 'qwen',
    label: '通义千问',
    description: '阿里云百炼',
    defaultModel: 'qwen3.7-plus',
    defaultBaseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    models: ['qwen3.7-plus', 'qwen3.7-max', 'qwen3.6-flash'],
    requiresApiKey: true,
    requiresBaseUrl: false,
  },
  {
    id: 'ollama',
    label: 'Ollama',
    description: '本地模型',
    defaultModel: 'qwen3.5:4b',
    defaultBaseUrl: 'http://127.0.0.1:11434',
    models: ['qwen3.5:4b', 'qwen3.5:9b'],
    requiresApiKey: false,
    requiresBaseUrl: true,
  },
  {
    id: 'custom',
    label: '兼容接口',
    description: '自定义地址',
    defaultModel: '',
    defaultBaseUrl: '',
    models: [],
    requiresApiKey: false,
    requiresBaseUrl: true,
  },
];

const settingsSchema = z.object({
  provider: z.enum(providerIds),
  model: z.string().trim().min(1),
  baseUrl: z.string().trim(),
  apiKey: z.string(),
});

const storageKey = 'talkers.ai-provider.v1';

const legacyDefaultModels: Partial<Record<ProviderId, Record<string, string>>> = {
  openai: { 'gpt-4.1-mini': 'gpt-5.6-luna' },
  anthropic: {
    'claude-sonnet-4-5': 'claude-opus-5',
    'claude-fable-5': 'claude-opus-5',
    'claude-opus-4-8': 'claude-opus-5',
  },
  gemini: { 'gemini-2.5-flash': 'gemini-3-flash' },
  minimax: {
    'MiniMax-M2.5': 'MiniMax-M3',
    'MiniMax-M2.1': 'MiniMax-M3',
  },
  kimi: {
    'kimi-k2.5': 'kimi-k3',
    'kimi-k2-thinking': 'kimi-k3',
  },
  deepseek: {
    'deepseek-chat': 'deepseek-v4-flash',
    'deepseek-reasoner': 'deepseek-v4-pro',
  },
  qwen: {
    'qwen-plus': 'qwen3.7-plus',
    'qwen-max': 'qwen3.7-max',
    'qwen-turbo': 'qwen3.6-flash',
  },
  ollama: { 'qwen3:4b': 'qwen3.5:4b' },
};

const legacyDefaultBaseUrls: Partial<Record<ProviderId, Record<string, string>>> = {
  deepseek: { 'https://api.deepseek.com/v1': 'https://api.deepseek.com' },
};

export function getProviderOption(provider: ProviderId) {
  return providerOptions.find((option) => option.id === provider) ?? providerOptions[0];
}

export function createProviderSettings(provider: ProviderId = 'openai'): ProviderSettings {
  const option = getProviderOption(provider);

  return {
    provider,
    model: option.defaultModel,
    baseUrl: option.defaultBaseUrl,
    apiKey: '',
  };
}

async function readStoredValue() {
  if (Platform.OS === 'web') {
    return globalThis.sessionStorage?.getItem(storageKey) ?? null;
  }

  return SecureStore.getItemAsync(storageKey);
}

export async function getProviderSettings(): Promise<ProviderSettings | null> {
  const storedValue = await readStoredValue();
  if (!storedValue) return null;

  try {
    const settings = settingsSchema.parse(JSON.parse(storedValue));
    const migratedModel = legacyDefaultModels[settings.provider]?.[settings.model];
    const migratedBaseUrl = legacyDefaultBaseUrls[settings.provider]?.[settings.baseUrl];

    if (!migratedModel && !migratedBaseUrl) return settings;

    return {
      ...settings,
      model: migratedModel ?? settings.model,
      baseUrl: migratedBaseUrl ?? settings.baseUrl,
    };
  } catch {
    return null;
  }
}

export async function saveProviderSettings(settings: ProviderSettings) {
  const parsedSettings = settingsSchema.parse(settings);
  const value = JSON.stringify(parsedSettings);

  if (Platform.OS === 'web') {
    globalThis.sessionStorage?.setItem(storageKey, value);
    return;
  }

  await SecureStore.setItemAsync(storageKey, value, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

export async function clearProviderSettings() {
  if (Platform.OS === 'web') {
    globalThis.sessionStorage?.removeItem(storageKey);
    return;
  }

  await SecureStore.deleteItemAsync(storageKey);
}
