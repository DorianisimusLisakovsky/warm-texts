import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { ENERGIES, Persona, PERSONA_KINDS, Schedule } from './personas';
import { hasServer } from './api';
import { disablePush, enablePush, pushState, PushState } from './push';
import { colors } from './theme';

type Props = {
  persona: Persona;
  schedule: Schedule;
  onSave: (p: Persona, s: Schedule) => void;
  onCancel: () => void;
  onClearChat: () => void;
  onPushChange: (subscription: unknown | null) => Promise<void>;
};

const SLOTS: { key: keyof Schedule; label: string; defaultHour: number }[] = [
  { key: 'morning', label: 'Good morning text', defaultHour: 8 },
  { key: 'midday', label: 'Check-in during the day', defaultHour: 13 },
  { key: 'night', label: 'Goodnight text', defaultHour: 22 },
];

const PUSH_TEXT: Record<PushState, string> = {
  unsupported: 'Notifications are not supported in this browser.',
  'needs-home-screen':
    'On iPhone: open this page in Safari, tap Share → Add to Home Screen, then open the app from your Home Screen to turn on notifications.',
  off: 'Turn on notifications to get their texts even when the app is closed.',
  on: 'Notifications are on.',
  denied: 'Notifications are blocked. Allow them in your phone settings for Warm Texts.',
};

const SWITCH_COLORS = { true: '#34C759', false: '#E9E9EB' };

function hourLabel(h: number): string {
  return `${String(h).padStart(2, '0')}:00`;
}

export default function SettingsScreen({ persona, schedule, onSave, onCancel, onClearChat, onPushChange }: Props) {
  const [p, setP] = useState<Persona>(persona);
  const [s, setS] = useState<Schedule>(schedule);
  const [push, setPush] = useState<PushState>('off');
  const [pushBusy, setPushBusy] = useState(false);

  useEffect(() => {
    pushState().then(setPush);
  }, []);

  async function togglePush() {
    setPushBusy(true);
    try {
      if (push === 'on') {
        await disablePush();
        await onPushChange(null);
      } else {
        const sub = await enablePush();
        if (sub) await onPushChange(sub);
      }
    } catch {
      // the state below shows the result
    } finally {
      setPush(await pushState());
      setPushBusy(false);
    }
  }

  return (
    <View style={styles.flex}>
      <View style={styles.header}>
        <Pressable onPress={onCancel}>
          <Text style={styles.link}>Cancel</Text>
        </Pressable>
        <Text style={styles.title}>Who texts you</Text>
        <Pressable onPress={() => onSave(p, s)}>
          <Text style={[styles.link, styles.bold]}>Done</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Text style={styles.label}>Who is it?</Text>
        <View style={styles.kinds}>
          {PERSONA_KINDS.map((k) => {
            const active = p.kind === k.kind;
            return (
              <Pressable
                key={k.kind}
                style={[styles.kind, active && styles.kindActive]}
                onPress={() => setP({ ...p, kind: k.kind, name: k.defaultName })}
              >
                <Text style={styles.kindEmoji}>{k.avatar}</Text>
                <Text style={[styles.kindLabel, active && styles.kindLabelActive]}>{k.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Their name</Text>
        <TextInput style={styles.input} value={p.name} onChangeText={(name) => setP({ ...p, name })} />

        <Text style={styles.label}>What should they call you?</Text>
        <TextInput
          style={styles.input}
          value={p.callMe}
          placeholder="e.g. sunshine, Valya, my love"
          placeholderTextColor={colors.grayText}
          onChangeText={(callMe) => setP({ ...p, callMe })}
        />

        <Text style={styles.label}>Their energy</Text>
        <View style={styles.segment}>
          {ENERGIES.map((e) => {
            const active = (p.energy ?? 'balanced') === e.value;
            return (
              <Pressable
                key={e.value}
                style={[styles.segmentItem, active && styles.segmentActive]}
                onPress={() => setP({ ...p, energy: e.value })}
              >
                <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{e.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Language</Text>
        <TextInput
          style={styles.input}
          value={p.language}
          placeholder="Same as mine (or e.g. Ukrainian, French)"
          placeholderTextColor={colors.grayText}
          onChangeText={(language) => setP({ ...p, language })}
        />

        <Text style={styles.label}>How do they text?</Text>
        <TextInput
          style={[styles.input, styles.multi]}
          value={p.style}
          multiline
          placeholder={'Write 2–3 example messages in their style, e.g.\n"morning sleepyhead ☕ did u sleep ok??"'}
          placeholderTextColor={colors.grayText}
          onChangeText={(style) => setP({ ...p, style })}
        />

        <Text style={styles.label}>What should they know about you?</Text>
        <TextInput
          style={[styles.input, styles.multi]}
          value={p.aboutMe}
          multiline
          placeholder="e.g. I live in Geneva, I'm learning French, I love hiking, I'm going through a breakup"
          placeholderTextColor={colors.grayText}
          onChangeText={(aboutMe) => setP({ ...p, aboutMe })}
        />

        <View style={styles.row}>
          <Text style={styles.rowLabel}>Uses emoji</Text>
          <Switch
            value={p.emoji}
            onValueChange={(emoji) => setP({ ...p, emoji })}
            trackColor={SWITCH_COLORS}
            thumbColor="#FFFFFF"
          />
        </View>

        <Text style={[styles.label, styles.section]}>When they text you</Text>
        {SLOTS.map((slot) => {
          const hour = s[slot.key];
          return (
            <View key={slot.key} style={styles.slot}>
              <View style={styles.row}>
                <Text style={styles.rowLabel}>{slot.label}</Text>
                <Switch
                  value={hour !== null}
                  onValueChange={(v) => setS({ ...s, [slot.key]: v ? slot.defaultHour : null })}
                  trackColor={SWITCH_COLORS}
                  thumbColor="#FFFFFF"
                />
              </View>
              {hour !== null && (
                <View style={styles.stepper}>
                  <Pressable style={styles.stepButton} onPress={() => setS({ ...s, [slot.key]: (hour + 23) % 24 })}>
                    <Text style={styles.stepText}>−</Text>
                  </Pressable>
                  <Text style={styles.hour}>{hourLabel(hour)}</Text>
                  <Pressable style={styles.stepButton} onPress={() => setS({ ...s, [slot.key]: (hour + 1) % 24 })}>
                    <Text style={styles.stepText}>+</Text>
                  </Pressable>
                </View>
              )}
            </View>
          );
        })}

        {hasServer && (
          <View style={styles.pushBox}>
            <Text style={styles.pushText}>{PUSH_TEXT[push]}</Text>
            {(push === 'off' || push === 'on') && (
              <Pressable
                style={[styles.pushButton, push === 'on' && styles.pushButtonOff]}
                onPress={togglePush}
                disabled={pushBusy}
              >
                <Text style={[styles.pushButtonText, push === 'on' && styles.pushButtonTextOff]}>
                  {pushBusy ? '…' : push === 'on' ? 'Turn off notifications' : 'Turn on notifications 🔔'}
                </Text>
              </Pressable>
            )}
          </View>
        )}

        <Pressable style={styles.clear} onPress={onClearChat}>
          <Text style={styles.clearText}>Clear chat history</Text>
        </Pressable>

        <Text style={styles.note}>
          {hasServer
            ? `${p.name || 'They'} is an AI. The more you share, the more personal the texts get.`
            : 'Offline preview: replies are examples until the server is connected.'}
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: colors.headerBg,
  },
  title: { fontSize: 17, fontWeight: '600', color: colors.text },
  link: { color: colors.blue, fontSize: 17 },
  bold: { fontWeight: '600' },
  body: { padding: 16, paddingBottom: 40 },
  label: { fontSize: 13, color: colors.grayText, marginTop: 18, marginBottom: 6, textTransform: 'uppercase' },
  section: { marginTop: 30 },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  kind: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    minWidth: 80,
  },
  kindActive: { borderColor: colors.blue, backgroundColor: '#EAF3FF' },
  kindEmoji: { fontSize: 22 },
  kindLabel: { fontSize: 13, marginTop: 4, color: colors.text },
  kindLabelActive: { color: colors.blue, fontWeight: '600' },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 12,
    fontSize: 16,
    color: colors.text,
  },
  segment: { flexDirection: 'row', backgroundColor: colors.gray, borderRadius: 10, padding: 3 },
  segmentItem: { flex: 1, paddingVertical: 9, borderRadius: 8, alignItems: 'center' },
  segmentActive: { backgroundColor: '#FFFFFF' },
  segmentText: { fontSize: 14, color: colors.text },
  segmentTextActive: { fontWeight: '600' },
  multi: { minHeight: 84, textAlignVertical: 'top' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 },
  rowLabel: { fontSize: 16, color: colors.text },
  slot: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, paddingBottom: 10 },
  stepper: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  stepButton: {
    width: 36,
    height: 32,
    borderRadius: 8,
    backgroundColor: colors.gray,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { fontSize: 20, color: colors.text },
  hour: { fontSize: 17, marginHorizontal: 16, fontVariant: ['tabular-nums'], color: colors.text },
  pushBox: { marginTop: 22, padding: 14, borderRadius: 12, backgroundColor: '#F2F2F7' },
  pushText: { fontSize: 14, color: colors.text, lineHeight: 20 },
  pushButton: { marginTop: 10, padding: 12, borderRadius: 10, backgroundColor: colors.blue, alignItems: 'center' },
  pushButtonOff: { backgroundColor: 'transparent' },
  pushButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  pushButtonTextOff: { color: colors.blue },
  clear: { marginTop: 30, padding: 12, alignItems: 'center' },
  clearText: { color: '#FF3B30', fontSize: 16 },
  note: { marginTop: 12, fontSize: 13, color: colors.grayText, textAlign: 'center' },
});
