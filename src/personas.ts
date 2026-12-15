// Persona settings and placeholder messages.
// Step 1 has no AI yet: replies come from these templates.
// Step 2 will replace `placeholderReply` with a real AI call from the server.

export type PersonaKind = 'partner' | 'mom' | 'friend' | 'future-me';

export type Persona = {
  kind: PersonaKind;
  name: string; // what the persona is called, shown at the top of the chat
  callMe: string; // what the persona calls the user
  emoji: boolean; // whether the persona uses emoji
  language?: string; // empty = same language as the user
  style?: string; // example of how they text
  aboutMe?: string; // what the user wants them to know
  energy?: Energy;
};

export type Energy = 'calm' | 'balanced' | 'chaotic';

export const ENERGIES: { value: Energy; label: string }[] = [
  { value: 'calm', label: 'Calm 🌙' },
  { value: 'balanced', label: 'Balanced ☀️' },
  { value: 'chaotic', label: 'Chaotic ✨' },
];

export type Schedule = {
  morning: number | null; // hour 0-23, or null when off
  midday: number | null;
  night: number | null;
};

export const DEFAULT_SCHEDULE: Schedule = { morning: 8, midday: null, night: null };

export const PERSONA_KINDS: { kind: PersonaKind; label: string; defaultName: string; avatar: string }[] = [
  { kind: 'partner', label: 'Partner', defaultName: 'Alex', avatar: '💙' },
  { kind: 'mom', label: 'Mom', defaultName: 'Mom', avatar: '🌷' },
  { kind: 'friend', label: 'Best friend', defaultName: 'Sam', avatar: '✨' },
  { kind: 'future-me', label: 'Future me', defaultName: 'Future Me', avatar: '🌿' },
];

export const DEFAULT_PERSONA: Persona = {
  kind: 'mom',
  name: 'Mom',
  callMe: 'sunshine',
  emoji: true,
  language: '',
  style: '',
  aboutMe: '',
  energy: 'balanced',
};

export function avatarFor(kind: PersonaKind): string {
  return PERSONA_KINDS.find((p) => p.kind === kind)?.avatar ?? '💬';
}

type Lines = { morning: string[]; replies: string[] };

const LINES: Record<PersonaKind, Lines> = {
  partner: {
    morning: [
      'Good morning {me} {e:☀️} I hope you slept well',
      'Morning {me}. Just wanted to be the first thing you read today {e:💙}',
      'Rise and shine {me}! You have got this today {e:💪}',
    ],
    replies: [
      'I love hearing from you {me} {e:🥰}',
      'Tell me more, I am listening',
      'That makes sense. How are you feeling about it?',
      'Proud of you, {me}. Really.',
    ],
  },
  mom: {
    morning: [
      'Good morning {me} {e:🌷} Did you sleep okay?',
      'Morning {me}! Don\'t forget to eat breakfast {e:🥐}',
      'Good morning my {me}. Wear something warm today, it\'s cold {e:🧣}',
    ],
    replies: [
      'Oh {me}, I\'m always here for you {e:❤️}',
      'Did you eat something today?',
      'You\'re doing better than you think, {me}.',
      'Call me later if you want to talk more {e:📞}',
    ],
  },
  friend: {
    morning: [
      'Gooood morning {me} {e:😎} coffee first, then world domination',
      'Morning {me}! Text me something funny today {e:😂}',
      'Hey {me}, new day, fresh start {e:✨}',
    ],
    replies: [
      'Haha okay tell me everything {e:👀}',
      'Honestly? You deserve better than that.',
      'Okay but that\'s actually amazing {me}',
      'I\'m on your side, always {e:🫶}',
    ],
  },
  'future-me': {
    morning: [
      'Good morning {me}. A year from now you\'ll be glad you kept going {e:🌿}',
      'Morning {me}. One small step today is enough.',
      'Hey {me}, breathe. Today doesn\'t need to be perfect {e:🌤️}',
    ],
    replies: [
      'I remember this feeling. It passes, I promise.',
      'What would make today 1% better, {me}?',
      'Be gentle with yourself. I\'m proud of where you are going {e:🌿}',
      'Write it down. Later you\'ll see how far you came.',
    ],
  },
};

function fill(template: string, p: Persona): string {
  return template
    .replace(/\{me\}/g, p.callMe || 'you')
    .replace(/\s?\{e:([^}]*)\}/g, (_m, emoji) => (p.emoji ? ` ${emoji}` : ''))
    .trim();
}

function pick<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

export function morningMessage(p: Persona): string {
  return fill(pick(LINES[p.kind].morning), p);
}

// Offline preview only: a few texts in a row for chaotic energy.
export function placeholderTexts(p: Persona, kind: 'morning' | 'reply'): string[] {
  const one = () => (kind === 'morning' ? morningMessage(p) : placeholderReply(p));
  if (p.energy === 'chaotic') {
    const extra = pick(['wait', 'OMG ok also', 'sorry my brain is everywhere today 😅', 'anyway!!', 'lol']);
    return [one(), extra, placeholderReply(p)];
  }
  return [one()];
}

export function placeholderReply(p: Persona): string {
  return fill(pick(LINES[p.kind].replies), p);
}
