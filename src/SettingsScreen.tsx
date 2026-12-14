import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Persona, PERSONA_KINDS } from './personas';
import { colors } from './theme';

type Props = {
  persona: Persona;
  onSave: (p: Persona) => void;
  onCancel: () => void;
  onClearChat: () => void;
};

export default function SettingsScreen({ persona, onSave, onCancel, onClearChat }: Props) {
  const [p, setP] = useState<Persona>(persona);

  return (
    <View style={styles.flex}>
      <View style={styles.header}>
        <Pressable onPress={onCancel}>
          <Text style={styles.link}>Cancel</Text>
        </Pressable>
        <Text style={styles.title}>Who texts you</Text>
        <Pressable onPress={() => onSave(p)}>
          <Text style={[styles.link, styles.bold]}>Done</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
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

        <View style={styles.row}>
          <Text style={styles.rowLabel}>Uses emoji</Text>
          <Switch
            value={p.emoji}
            onValueChange={(emoji) => setP({ ...p, emoji })}
            trackColor={{ true: '#34C759', false: '#E9E9EB' }}
            thumbColor="#FFFFFF"
          />
        </View>

        <Pressable style={styles.clear} onPress={onClearChat}>
          <Text style={styles.clearText}>Clear chat history</Text>
        </Pressable>

        <Text style={styles.note}>
          Coming next: real AI replies, scheduled good morning texts, writing style and language.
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
  body: { padding: 16 },
  label: { fontSize: 13, color: colors.grayText, marginTop: 18, marginBottom: 6, textTransform: 'uppercase' },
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
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 22 },
  rowLabel: { fontSize: 16, color: colors.text },
  clear: { marginTop: 30, padding: 12, alignItems: 'center' },
  clearText: { color: '#FF3B30', fontSize: 16 },
  note: { marginTop: 20, fontSize: 13, color: colors.grayText, textAlign: 'center' },
});
