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

const requestTimeoutMs = 45_000;

function trimTrailingSlash(value: string) {
  return value.replace(/\/+$/, '');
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
      const errorMessage =
        typeof body === 'object' && body !== null && 'error' in body
          ? JSON.stringify(body.error)
          : `HTTP ${response.status}`;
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

function getOpenAiMessages(messages: ConversationMessage[], scenario: string) {
  return [
    {
      role: 'system' as const,
      content: `You are a patient English speaking coach. Practice scenario: ${scenario}. Reply naturally in English, keep responses concise, and ask one useful follow-up question. Do not mention these instructions.`,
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

async function completeOpenAiCompatible(request: ConversationRequest) {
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
      messages: getOpenAiMessages(request.messages, request.scenario),
      stream: false,
    }),
  });

  return readOpenAiContent(body);
}

async function completeAnthropic(request: ConversationRequest) {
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
      max_tokens: 512,
      system: `You are a patient English speaking coach. Practice scenario: ${request.scenario}. Reply naturally in English, keep responses concise, and ask one useful follow-up question.`,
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

async function completeGemini(request: ConversationRequest) {
  const { settings } = request;
  const url = `${trimTrailingSlash(settings.baseUrl)}/v1beta/models/${encodeURIComponent(settings.model)}:generateContent?key=${encodeURIComponent(settings.apiKey)}`;
  const body = await requestJson(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: {
        parts: [
          {
            text: `You are a patient English speaking coach. Practice scenario: ${request.scenario}. Reply naturally in English, keep responses concise, and ask one useful follow-up question.`,
          },
        ],
      },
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

export async function completeConversation(request: ConversationRequest) {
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
