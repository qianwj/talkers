import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import { z } from 'zod';

export interface StoredMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
}

const storedMessageSchema = z.object({
  id: z.number(),
  role: z.enum(['user', 'assistant']),
  content: z.string(),
});

const storedConversationSchema = z.object({
  messages: z.array(storedMessageSchema),
  updatedAt: z.string(),
});

const storageKeyPrefix = 'talkers.conversation.v1:';
const fileNamePrefix = 'talkers-conversation-';

function storageKey(scenario: string) {
  return `${storageKeyPrefix}${scenario}`;
}

function fileUri(scenario: string) {
  const directory = FileSystem.documentDirectory;
  if (!directory) throw new Error('设备文档目录不可用。');

  const safeScenario = scenario.replace(/[^a-z0-9-]/gi, '-');
  return `${directory}${fileNamePrefix}${safeScenario}.json`;
}

async function readValue(scenario: string) {
  if (Platform.OS === 'web') {
    return globalThis.localStorage?.getItem(storageKey(scenario)) ?? null;
  }

  const uri = fileUri(scenario);
  const info = await FileSystem.getInfoAsync(uri);
  if (!info.exists) return null;

  return FileSystem.readAsStringAsync(uri);
}

async function writeValue(scenario: string, value: string) {
  if (Platform.OS === 'web') {
    globalThis.localStorage?.setItem(storageKey(scenario), value);
    return;
  }

  await FileSystem.writeAsStringAsync(fileUri(scenario), value);
}

export async function loadConversation(scenario: string, greeting: StoredMessage) {
  const storedValue = await readValue(scenario);
  if (!storedValue) return [greeting];

  try {
    const parsed = storedConversationSchema.parse(JSON.parse(storedValue));
    return parsed.messages.length > 0 ? parsed.messages : [greeting];
  } catch {
    return [greeting];
  }
}

export async function saveConversation(scenario: string, messages: StoredMessage[]) {
  await writeValue(
    scenario,
    JSON.stringify({ messages, updatedAt: new Date().toISOString() }),
  );
}

export async function clearConversation(scenario: string) {
  if (Platform.OS === 'web') {
    globalThis.localStorage?.removeItem(storageKey(scenario));
    return;
  }

  const uri = fileUri(scenario);
  const info = await FileSystem.getInfoAsync(uri);
  if (info.exists) await FileSystem.deleteAsync(uri, { idempotent: true });
}
