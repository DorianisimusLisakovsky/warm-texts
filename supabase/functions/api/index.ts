// The app's server. One function with several actions:
//   chat      -> the persona replies (Claude)
//   register  -> save persona, schedule, time zone and push subscription
//   inbox     -> messages written while the app was closed
//   vapid     -> public key for push notifications
//   cron      -> called every 15 minutes by GitHub Actions; sends scheduled texts
//
// Secrets (set by the GitHub workflow): ANTHROPIC_API_KEY, CRON_SECRET.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.

import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3';
import { MEMORY_PROMPT, Persona, scheduledInstruction, systemPrompt } from './prompt.ts';

// Which AI writes the texts: Claude if an Anthropic key is set, otherwise free Gemini.
const ANTHROPIC_KEY = Deno.env.get('ANTHROPIC_API_KEY') ?? '';
const GEMINI_KEY = Deno.env.get('GEMINI_API_KEY') ?? '';
const PROVIDER = ANTHROPIC_KEY ? 'claude' : 'gemini';
const MODEL = Deno.env.get('CHAT_MODEL') ?? (PROVIDER === 'claude' ? 'claude-sonnet-5-5' : 'gemini-3.8-flash');
const MEMORY_MODEL = Deno.env.get('MEMORY_MODEL') ?? (PROVIDER === 'claude' ? 'claude-haiku-5-5' : 'gemini-3.5-flash-lite');
const DAILY_LIMIT_PER_DEVICE = Number(Deno.env.get('DAILY_LIMIT_PER_DEVICE') ?? 80);
const DAILY_LIMIT_TOTAL = Number(Deno.env.get('DAILY_LIMIT_TOTAL') ?? 3000);
const CONTACT = Deno.env.get('PUSH_CONTACT') ?? 'mailto:warm-texts@example.com';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

type ChatMessage = { from: 'me' | 'them'; text: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function cleanPersona(p: unknown): Persona {
  const o = (p && typeof p === 'object' ? p : {}) as Record<string, unknown>;
  const s = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : undefined);
  return {
    kind: s(o.kind, 20),
    name: s(o.name, 40),
    callMe: s(o.callMe, 40),
    emoji: o.emoji !== false,
    language: s(o.language, 40),
    style: s(o.style, 600),
    aboutMe: s(o.aboutMe, 800),
    energy: o.energy === 'calm' || o.energy === 'chaotic' ? o.energy : 'balanced',
  };
}

function validTz(tz: unknown): string {
  try {
    if (typeof tz === 'string') {
      new Intl.DateTimeFormat('en', { timeZone: tz });
      return tz;
    }
  } catch {
    // fall through
  }
  return 'Europe/Zurich';
}

function localParts(tz: string) {
  const now = new Date();
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hour12: false }).format(now)) % 24;
  const label = new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'long', hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'long' }).format(now);
  return { date, hour, label };
}

// ---------- AI (Claude or Gemini) ----------

type Turn = { role: 'user' | 'assistant'; content: string };

function claude(system: string, messages: Turn[], model = MODEL, maxTokens = 400): Promise<string> {
  return PROVIDER === 'claude' ? anthropic(system, messages, model, maxTokens) : gemini(system, messages, model);
}

async function gemini(system: string, messages: Turn[], model: string): Promise<string> {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'x-goog-api-key': GEMINI_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
      // Generous limit: some Gemini models spend part of it "thinking" before answering.
      generationConfig: { temperature: 1, maxOutputTokens: 2048 },
    }),
  });
  if (!res.ok) {
    throw new Error(`Gemini error ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
  const data = await res.json();
  return (data.candidates?.[0]?.content?.parts ?? [])
    .filter((p: { text?: string; thought?: boolean }) => p.text && !p.thought)
    .map((p: { text: string }) => p.text)
    .join('')
    .trim();
}

async function anthropic(system: string, messages: Turn[], model: string, maxTokens: number): Promise<string> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': ANTHROPIC_KEY,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({ model, max_tokens: maxTokens, temperature: 1, system, messages }),
  });
  if (!res.ok) {
    throw new Error(`Claude error ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
  const data = await res.json();
  return (data.content ?? [])
    .filter((b: { type: string }) => b.type === 'text')
    .map((b: { text: string }) => b.text)
    .join('')
    .trim();
}

// Turn the app's history into alternating user/assistant turns, as the API requires.
function toTurns(history: ChatMessage[]) {
  const turns: { role: 'user' | 'assistant'; content: string }[] = [];
  for (const m of history) {
    const role = m.from === 'me' ? 'user' : 'assistant';
    const text = String(m.text ?? '').slice(0, 2000);
    if (!text) continue;
    const last = turns[turns.length - 1];
    if (last && last.role === role) last.content += `\n${text}`;
    else turns.push({ role, content: text });
  }
  while (turns.length && turns[0].role === 'assistant') turns.shift();
  return turns;
}

function splitBubbles(text: string): string[] {
  return text
    .split(/\n?\s*\|\|\s*\n?/)
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 6);
}

// ---------- limits ----------

async function allow(deviceId: string): Promise<boolean> {
  const day = new Date().toISOString().slice(0, 10);
  for (const id of [deviceId, '__total__']) {
    const { data } = await db.from('usage').select('count').eq('device_id', id).eq('day', day).maybeSingle();
    const count = data?.count ?? 0;
    const limit = id === '__total__' ? DAILY_LIMIT_TOTAL : DAILY_LIMIT_PER_DEVICE;
    if (count >= limit) return false;
    await db.from('usage').upsert({ device_id: id, day, count: count + 1 });
  }
  return true;
}

// ---------- push keys ----------

async function vapidKeys(): Promise<{ publicKey: string; privateKey: string }> {
  const { data } = await db.from('app_config').select('value').eq('key', 'vapid').maybeSingle();
  if (data?.value) return JSON.parse(data.value);
  // First run: create the keys once and keep them in the database.
  const keys = webpush.generateVAPIDKeys();
  await db.from('app_config').upsert({ key: 'vapid', value: JSON.stringify(keys) });
  return keys;
}

async function sendPush(subscription: unknown, title: string, body: string): Promise<'ok' | 'gone' | 'error'> {
  const keys = await vapidKeys();
  webpush.setVapidDetails(CONTACT, keys.publicKey, keys.privateKey);
  try {
    await webpush.sendNotification(subscription as webpush.PushSubscription, JSON.stringify({ title, body }));
    return 'ok';
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode;
    return status === 404 || status === 410 ? 'gone' : 'error';
  }
}

// ---------- actions ----------

async function chat(body: Record<string, unknown>) {
  const deviceId = String(body.deviceId ?? '');
  if (!UUID.test(deviceId)) return json({ error: 'bad device id' }, 400);
  if (!(await allow(deviceId))) {
    return json({ replies: ['I need a little rest now, let\'s talk more tomorrow 💛'], limited: true });
  }
  const persona = cleanPersona(body.persona);
  const tz = validTz(body.tz);
  const history = (Array.isArray(body.messages) ? body.messages : []).slice(-30) as ChatMessage[];

  const { data: device } = await db.from('devices').select('memory, user_turns').eq('id', deviceId).maybeSingle();
  const memory = device?.memory ?? '';

  const turns = toTurns(history);
  if (!turns.length) return json({ error: 'no message' }, 400);
  const text = await claude(systemPrompt(persona, memory, localParts(tz).label), turns);
  const replies = splitBubbles(text);

  // Update the memory notes every 6 messages from the user.
  const userTurns = (device?.user_turns ?? 0) + 1;
  await db.from('devices').upsert({ id: deviceId, persona, tz, user_turns: userTurns, updated_at: new Date().toISOString() });
  if (userTurns % 6 === 0) {
    const transcript = history.map((m) => `${m.from === 'me' ? 'User' : persona.name ?? 'Them'}: ${m.text}`).join('\n');
    try {
      const notes = await claude(
        MEMORY_PROMPT,
        [{ role: 'user', content: `Current notes:\n${memory || '(none)'}\n\nNew conversation:\n${transcript}` }],
        MEMORY_MODEL,
        300,
      );
      await db.from('devices').update({ memory: notes.slice(0, 1200) }).eq('id', deviceId);
    } catch (e) {
      console.error('memory update failed', e);
    }
  }
  return json({ replies });
}

async function register(body: Record<string, unknown>) {
  const deviceId = String(body.deviceId ?? '');
  if (!UUID.test(deviceId)) return json({ error: 'bad device id' }, 400);
  const s = (body.schedule ?? {}) as Record<string, unknown>;
  const hour = (v: unknown) => (typeof v === 'number' && v >= 0 && v <= 23 ? Math.floor(v) : null);
  const row: Record<string, unknown> = {
    id: deviceId,
    persona: cleanPersona(body.persona),
    tz: validTz(body.tz),
    schedule: { morning: hour(s.morning), midday: hour(s.midday), night: hour(s.night) },
    updated_at: new Date().toISOString(),
  };
  if (body.subscription !== undefined) row.subscription = body.subscription ?? null;
  const { error } = await db.from('devices').upsert(row);
  if (error) return json({ error: error.message }, 500);
  return json({ ok: true });
}

async function inbox(body: Record<string, unknown>) {
  const deviceId = String(body.deviceId ?? '');
  if (!UUID.test(deviceId)) return json({ error: 'bad device id' }, 400);
  const { data } = await db
    .from('inbox')
    .select('id, text, created_at')
    .eq('device_id', deviceId)
    .eq('delivered', false)
    .order('id');
  const list = data ?? [];
  if (list.length) await db.from('inbox').update({ delivered: true }).in('id', list.map((m) => m.id));
  return json({ messages: list.map((m) => ({ text: m.text, at: Date.parse(m.created_at) })) });
}

async function cron(req: Request) {
  const secret = Deno.env.get('CRON_SECRET');
  if (!secret || req.headers.get('x-cron-secret') !== secret) return json({ error: 'forbidden' }, 403);

  const { data: devices } = await db.from('devices').select('*');
  let sent = 0;
  for (const d of devices ?? []) {
    const { date, hour, label } = localParts(d.tz);
    const schedule = d.schedule ?? {};
    const lastSent = { ...(d.last_sent ?? {}) };
    for (const slot of ['morning', 'midday', 'night'] as const) {
      if (schedule[slot] !== hour || lastSent[slot] === date) continue;
      try {
        const persona = d.persona as Persona;
        const { data: recentRows } = await db
          .from('inbox')
          .select('text')
          .eq('device_id', d.id)
          .order('id', { ascending: false })
          .limit(8);
        const recent = (recentRows ?? []).map((r) => r.text).reverse();
        const text = await claude(systemPrompt(persona, d.memory ?? '', label), [
          { role: 'user', content: `[App instruction, not from the user] ${scheduledInstruction(slot, recent)}` },
        ]);
        const bubbles = splitBubbles(text);
        await db.from('inbox').insert(bubbles.map((t) => ({ device_id: d.id, text: t })));
        if (d.subscription) {
          const result = await sendPush(d.subscription, persona.name || 'Warm Texts', bubbles.join(' '));
          if (result === 'gone') await db.from('devices').update({ subscription: null }).eq('id', d.id);
        }
        lastSent[slot] = date;
        sent++;
      } catch (e) {
        console.error('scheduled text failed', d.id, e);
      }
    }
    await db.from('devices').update({ last_sent: lastSent }).eq('id', d.id);
  }
  return json({ ok: true, sent });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    switch (body.action) {
      case 'chat':
        return await chat(body);
      case 'register':
        return await register(body);
      case 'inbox':
        return await inbox(body);
      case 'vapid':
        return json({ publicKey: (await vapidKeys()).publicKey });
      case 'cron':
        return await cron(req);
      default:
        return json({ error: 'unknown action' }, 400);
    }
  } catch (e) {
    console.error(e);
    return json({ error: 'server error' }, 500);
  }
});
