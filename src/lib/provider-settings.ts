import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { z } from 'zod';

export const providerIds = ['openai', 'anthropic', 'gemini', 'ollama', 'custom'] as const;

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
}

export const providerOptions: ProviderOption[] = [
  {
    id: 'openai',
    label: 'OpenAI',
    description: '官方 API',
    defaultModel: 'gpt-4.1-mini',
    defaultBaseUrl: 'https://api.openai.com/v1',
    models: ['gpt-4.1-mini', 'gpt-4.1', 'gpt-4o-mini'],
    requiresApiKey: true,
  },
  {
    id: 'anthropic',
    label: 'Anthropic',
    description: 'Claude API',
    defaultModel: 'claude-sonnet-4-5',
    defaultBaseUrl: 'https://api.anthropic.com',
    models: ['claude-sonnet-4-5', 'claude-haiku-4-5'],
    requiresApiKey: true,
  },
  {
    id: 'gemini',
    label: 'Gemini',
    description: 'Google AI',
    defaultModel: 'gemini-2.5-flash',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com',
    models: ['gemini-2.5-flash', 'gemini-2.5-pro'],
    requiresApiKey: true,
  },
  {
    id: 'ollama',
    label: 'Ollama',
    description: '本地模型',
    defaultModel: 'qwen3:4b',
    defaultBaseUrl: 'http://127.0.0.1:11434',
    models: ['qwen3:4b', 'llama3.2:3b'],
    requiresApiKey: false,
  },
  {
    id: 'custom',
    label: '兼容接口',
    description: '自定义地址',
    defaultModel: '',
    defaultBaseUrl: '',
    models: [],
    requiresApiKey: false,
  },
];

const settingsSchema = z.object({
  provider: z.enum(providerIds),
  model: z.string().trim().min(1),
  baseUrl: z.string().trim(),
  apiKey: z.string(),
});

const storageKey = 'talkers.ai-provider.v1';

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
    return settingsSchema.parse(JSON.parse(storedValue));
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
