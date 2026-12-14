import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_PERSONA, Persona } from './personas';

export type Message = {
  id: string;
  from: 'me' | 'them';
  text: string;
  at: number; // timestamp in ms
};

const PERSONA_KEY = 'warm-texts/persona';
const MESSAGES_KEY = 'warm-texts/messages';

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
