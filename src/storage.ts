import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_PERSONA, DEFAULT_SCHEDULE, Persona, Schedule } from './personas';

export type Message = {
  id: string;
  from: 'me' | 'them';
  text: string;
  at: number; // timestamp in ms
};

const PERSONA_KEY = 'warm-texts/persona';
const MESSAGES_KEY = 'warm-texts/messages';
const SCHEDULE_KEY = 'warm-texts/schedule';
const DEVICE_KEY = 'warm-texts/device-id';

export async function loadPersona(): Promise<Persona> {
  try {
    const raw = await AsyncStorage.getItem(PERSONA_KEY);
    return raw ? { ...DEFAULT_PERSONA, ...JSON.parse(raw) } : DEFAULT_PERSONA;
  } catch {
    return DEFAULT_PERSONA;
  }
}

export async function savePersona(p: Persona): Promise<void> {
  try {
    await AsyncStorage.setItem(PERSONA_KEY, JSON.stringify(p));
  } catch {
    // storage can fail (e.g. private browsing); the app still works in memory
  }
}

export async function loadMessages(): Promise<Message[]> {
  try {
    const raw = await AsyncStorage.getItem(MESSAGES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function saveMessages(list: Message[]): Promise<void> {
  try {
    await AsyncStorage.setItem(MESSAGES_KEY, JSON.stringify(list.slice(-300)));
  } catch {
    // ignore
  }
}

export function newId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function loadSchedule(): Promise<Schedule> {
  try {
    const raw = await AsyncStorage.getItem(SCHEDULE_KEY);
    return raw ? { ...DEFAULT_SCHEDULE, ...JSON.parse(raw) } : DEFAULT_SCHEDULE;
  } catch {
    return DEFAULT_SCHEDULE;
  }
}

export async function saveSchedule(s: Schedule): Promise<void> {
  try {
    await AsyncStorage.setItem(SCHEDULE_KEY, JSON.stringify(s));
  } catch {
    // ignore
  }
}

function uuid(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c?.randomUUID) return c.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

// A random id for this installation (no account needed).
export async function deviceId(): Promise<string> {
  try {
    const saved = await AsyncStorage.getItem(DEVICE_KEY);
    if (saved) return saved;
    const id = uuid();
    await AsyncStorage.setItem(DEVICE_KEY, id);
    return id;
  } catch {
    return uuid();
  }
}
