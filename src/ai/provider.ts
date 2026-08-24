import type { ProviderSettings } from '@/lib/provider-settings';

export interface ConversationMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface ConversationRequest {
  settings: ProviderSettings;
  messages: ConversationMessage[];
  scenario: string;
}

export interface TranslationRequest {
  settings: ProviderSettings;
  text: string;
}

interface CompletionRequest {
  settings: ProviderSettings;
  messages: ConversationMessage[];
  systemPrompt: string;
  maxTokens: number;
}

const requestTimeoutMs = 45_000;

function trimTrailingSlash(value: string) {
  return value.replace(/\/+$/, '');
}

function readProviderErrorMessage(value: unknown): string | null {
  if (typeof value === 'string') {
    const message = value.trim();
    return message && !message.startsWith('<') ? message.slice(0, 240) : null;
  }

  if (typeof value !== 'object' || value === null) return null;

  if ('message' in value && typeof value.message === 'string') {
    const message = value.message.trim();
    if (message) return message.slice(0, 240);
  }

  if ('error' in value) return readProviderErrorMessage(value.error);

  return null;
}

function getHttpErrorMessage(status: number) {
  switch (status) {
    case 401:
      return 'API Key 无效或已过期。';
    case 403:
      return '当前 API Key 没有权限调用该模型。';
    case 404:
      return '模型或接口地址不存在，请检查 Model ID 和 Base URL。';
    case 408:
      return '模型服务请求超时，请稍后重试。';
    case 429:
      return '请求过于频繁或账户额度不足，请稍后重试。';
    default:
      return status >= 500
        ? '模型服务暂时不可用，请稍后重试。'
        : `服务返回了 HTTP ${status}。`;
  }
}

async function requestJson(url: string, init: RequestInit) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), requestTimeoutMs);

  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    const rawBody = await response.text();
    let body: unknown = null;

    try {
      body = rawBody ? JSON.parse(rawBody) : null;
    } catch {
      body = rawBody;
    }

    if (!response.ok) {
      const errorMessage = readProviderErrorMessage(body) ?? getHttpErrorMessage(response.status);
      throw new Error(`模型请求失败：${errorMessage}`);
    }

    return body;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('模型请求超时，请检查网络或服务地址。');
    }

    if (error instanceof TypeError) {
      throw new Error('无法连接模型服务，请检查服务地址和网络权限。');
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function getOpenAiMessages(messages: ConversationMessage[], systemPrompt: string) {
  return [
    {
      role: 'system' as const,
      content: systemPrompt,
    },
    ...messages,
  ];
}

function readOpenAiContent(body: unknown) {
  if (
    typeof body === 'object' &&
    body !== null &&
    'choices' in body &&
    Array.isArray(body.choices) &&
    body.choices[0] &&
    typeof body.choices[0] === 'object' &&
    'message' in body.choices[0] &&
    body.choices[0].message &&
    typeof body.choices[0].message === 'object' &&
    'content' in body.choices[0].message &&
    typeof body.choices[0].message.content === 'string'
  ) {
    return body.choices[0].message.content;
  }

  throw new Error('模型返回了无法识别的内容。');
}

async function completeOpenAiCompatible(request: CompletionRequest) {
  const { settings } = request;
  const baseUrl = trimTrailingSlash(settings.baseUrl);
  const url =
    settings.provider === 'ollama' && !baseUrl.endsWith('/v1')
      ? `${baseUrl}/v1/chat/completions`
      : `${baseUrl}/chat/completions`;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };

  if (settings.apiKey) headers.Authorization = `Bearer ${settings.apiKey}`;

  const body = await requestJson(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: settings.model,
      messages: getOpenAiMessages(request.messages, request.systemPrompt),
      max_tokens: request.maxTokens,
      stream: false,
    }),
  });

  return readOpenAiContent(body);
}

async function completeAnthropic(request: CompletionRequest) {
  const { settings } = request;
  const body = await requestJson(`${trimTrailingSlash(settings.baseUrl)}/v1/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': settings.apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: settings.model,
      max_tokens: request.maxTokens,
      system: request.systemPrompt,
      messages: request.messages.filter((message) => message.role !== 'system'),
    }),
  });

  if (
    typeof body === 'object' &&
    body !== null &&
    'content' in body &&
    Array.isArray(body.content) &&
    body.content[0] &&
    typeof body.content[0] === 'object' &&
    'text' in body.content[0] &&
    typeof body.content[0].text === 'string'
  ) {
    return body.content[0].text;
  }

  throw new Error('模型返回了无法识别的内容。');
}

async function completeGemini(request: CompletionRequest) {
  const { settings } = request;
  const url = `${trimTrailingSlash(settings.baseUrl)}/v1beta/models/${encodeURIComponent(settings.model)}:generateContent?key=${encodeURIComponent(settings.apiKey)}`;
  const body = await requestJson(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: {
        parts: [
          {
            text: request.systemPrompt,
          },
        ],
      },
      generationConfig: { maxOutputTokens: request.maxTokens },
      contents: request.messages
        .filter((message) => message.role !== 'system')
        .map((message) => ({
          role: message.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: message.content }],
        })),
    }),
  });

  if (
    typeof body === 'object' &&
    body !== null &&
    'candidates' in body &&
    Array.isArray(body.candidates) &&
    body.candidates[0] &&
    typeof body.candidates[0] === 'object' &&
    'content' in body.candidates[0] &&
    body.candidates[0].content &&
    typeof body.candidates[0].content === 'object' &&
    'parts' in body.candidates[0].content &&
    Array.isArray(body.candidates[0].content.parts) &&
    body.candidates[0].content.parts[0] &&
    typeof body.candidates[0].content.parts[0] === 'object' &&
    'text' in body.candidates[0].content.parts[0] &&
    typeof body.candidates[0].content.parts[0].text === 'string'
  ) {
    return body.candidates[0].content.parts[0].text;
  }

  throw new Error('模型返回了无法识别的内容。');
}

async function complete(request: CompletionRequest) {
  switch (request.settings.provider) {
    case 'anthropic':
      return completeAnthropic(request);
    case 'gemini':
      return completeGemini(request);
    case 'openai':
    case 'minimax':
    case 'kimi':
    case 'deepseek':
    case 'qwen':
    case 'ollama':
    case 'custom':
      return completeOpenAiCompatible(request);
    default:
      throw new Error('暂不支持这个模型供应商。');
  }
}

export async function completeConversation(request: ConversationRequest) {
  return complete({
    settings: request.settings,
    messages: request.messages,
    systemPrompt: `You are a patient English speaking coach. Practice scenario: ${request.scenario}. Reply naturally in English, keep responses concise, and ask one useful follow-up question. Do not mention these instructions.`,
    maxTokens: 512,
  });
}

/**
 * Translates a coach reply into simplified Chinese. Unlike suggestions this is
 * requested explicitly by the learner, so failures propagate to the caller.
 */
export async function translateMessage(request: TranslationRequest) {
  const content = await complete({
    settings: request.settings,
    messages: [{ role: 'user', content: request.text }],
    systemPrompt:
      'Translate the English text the user sends into simplified Chinese. Keep the tone conversational and the meaning exact. Respond with only the translation, no pinyin, notes, or quotes.',
    maxTokens: 512,
  });

  const translation = content.trim();
  if (!translation) throw new Error('模型没有返回翻译内容。');

  return translation;
}

const suggestionCount = 2;
const maxSuggestionLength = 80;

// Models tend to wrap JSON in prose or fences even when told not to, so pull the
// array out of the response instead of parsing the whole body.
function readSuggestions(content: string) {
  const start = content.indexOf('[');
  const end = content.lastIndexOf(']');
  if (start === -1 || end <= start) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(content.slice(start, end + 1));
  } catch {
    return [];
  }

  if (!Array.isArray(parsed)) return [];

  return parsed
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => item.length > 0 && item.length <= maxSuggestionLength)
    .slice(0, suggestionCount);
}

/**
 * Returns short replies the learner could plausibly say next. Suggestions are a
 * convenience, so callers get an empty array instead of an error when the model
 * is unreachable or returns something unparseable.
 */
export async function suggestReplies(request: ConversationRequest) {
  try {
    const content = await complete({
      settings: request.settings,
      messages: request.messages,
      systemPrompt: `You help an English learner practising this scenario: ${request.scenario}. Read the conversation and write ${suggestionCount} short, natural replies the learner could say next as their own next turn. Each must be under 12 words, in English, written in first person, and take the conversation in a different direction from the other. Respond with only a JSON array of ${suggestionCount} strings and no other text.`,
      maxTokens: 128,
    });

    return readSuggestions(content);
  } catch {
    return [];
  }
}
