// Talks to the server (Supabase function). If no server is configured yet,
// the app falls back to the placeholder messages in personas.ts.
import { Persona, Schedule } from './personas';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? '';

export const hasServer = API_URL.startsWith('https://') && !API_URL.includes('//.supabase');

function timeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Zurich';
  } catch {
    return 'Europe/Zurich';
  }
}

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, tz: timeZone() }),
  });
  if (!res.ok) throw new Error(`Server error ${res.status}`);
  return res.json();
}

export async function askReply(
  deviceId: string,
  persona: Persona,
  messages: { from: 'me' | 'them'; text: string }[],
): Promise<string[]> {
  const data = await call<{ replies?: string[] }>({ action: 'chat', deviceId, persona, messages: messages.slice(-30) });
  return data.replies?.length ? data.replies : [];
}

export async function register(
  deviceId: string,
  persona: Persona,
  schedule: Schedule,
  subscription?: unknown,
): Promise<void> {
  const body: Record<string, unknown> = { action: 'register', deviceId, persona, schedule };
  if (subscription !== undefined) body.subscription = subscription;
  await call({ ...body });
}

export async function fetchInbox(deviceId: string): Promise<{ text: string; at: number }[]> {
  const data = await call<{ messages?: { text: string; at: number }[] }>({ action: 'inbox', deviceId });
  return data.messages ?? [];
}

export async function vapidPublicKey(): Promise<string> {
  const data = await call<{ publicKey: string }>({ action: 'vapid' });
  return data.publicKey;
}
