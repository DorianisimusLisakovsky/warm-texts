import { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { avatarFor, morningMessage, Persona, placeholderReply } from './personas';
import { loadMessages, Message, newId, saveMessages } from './storage';
import { colors } from './theme';

type Props = { persona: Persona; onOpenSettings: () => void };

function timeLabel(at: number): string {
  const d = new Date(at);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function ChatScreen({ persona, onOpenSettings }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [typing, setTyping] = useState(false);
  const listRef = useRef<FlatList<Message>>(null);
  const loaded = useRef(false);

  // Load history; if empty, start with a good morning message.
  useEffect(() => {
    loadMessages().then((saved) => {
      loaded.current = true;
      if (saved.length > 0) {
        setMessages(saved);
      } else {
        setMessages([{ id: newId(), from: 'them', text: morningMessage(persona), at: Date.now() }]);
      }
    });
    // only on first open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (loaded.current) saveMessages(messages);
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
  }, [messages, typing]);

  function reply() {
    // A short "typing…" pause makes it feel like a real person.
    setTimeout(() => setTyping(true), 700);
    setTimeout(() => {
      setTyping(false);
      setMessages((m) => [...m, { id: newId(), from: 'them', text: placeholderReply(persona), at: Date.now() }]);
    }, 2200 + Math.random() * 1500);
  }

  function send() {
    const text = draft.trim();
    if (!text) return;
    setMessages((m) => [...m, { id: newId(), from: 'me', text, at: Date.now() }]);
    setDraft('');
    reply();
  }

  function needYouNow() {
    setTyping(true);
    setTimeout(() => {
      setTyping(false);
      setMessages((m) => [...m, { id: newId(), from: 'them', text: morningMessage(persona), at: Date.now() }]);
    }, 1800);
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* Header like iMessage: avatar and name in the middle */}
      <View style={styles.header}>
        <View style={styles.headerSide} />
        <View style={styles.headerCenter}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{avatarFor(persona.kind)}</Text>
          </View>
          <Text style={styles.headerName}>{persona.name} ›</Text>
        </View>
        <Pressable style={styles.headerSide} onPress={onOpenSettings} accessibilityLabel="Settings">
          <Text style={styles.headerButton}>Edit</Text>
        </Pressable>
      </View>

      <FlatList
        ref={listRef}
        style={styles.flex}
        contentContainerStyle={styles.list}
        data={messages}
        keyExtractor={(m) => m.id}
        renderItem={({ item, index }) => {
          const prev = messages[index - 1];
          const showTime = !prev || item.at - prev.at > 15 * 60 * 1000;
          const mine = item.from === 'me';
          return (
            <View>
              {showTime && <Text style={styles.time}>{timeLabel(item.at)}</Text>}
              <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
                <Text style={[styles.bubbleText, mine && styles.mineText]}>{item.text}</Text>
              </View>
            </View>
          );
        }}
        ListFooterComponent={
          typing ? (
            <View style={[styles.bubble, styles.theirs, styles.typing]}>
              <Text style={styles.typingDots}>• • •</Text>
            </View>
          ) : undefined
        }
      />

      <Pressable style={styles.needButton} onPress={needYouNow}>
        <Text style={styles.needText}>I need you now 💌</Text>
      </Pressable>

      <View style={styles.inputBar}>
        <TextInput
          style={styles.input}
          value={draft}
          onChangeText={setDraft}
          placeholder="iMessage"
          placeholderTextColor={colors.grayText}
          onSubmitEditing={send}
          returnKeyType="send"
        />
        <Pressable
          style={[styles.sendButton, !draft.trim() && styles.sendDisabled]}
          onPress={send}
          accessibilityLabel="Send"
        >
          <Text style={styles.sendArrow}>↑</Text>
        </Pressable>
      </View>
      <Text style={styles.disclosure}>{persona.name} is an AI. Messages are written by a computer.</Text>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: colors.headerBg,
  },
  headerSide: { width: 60, alignItems: 'flex-end' },
  headerCenter: { flex: 1, alignItems: 'center' },
  headerButton: { color: colors.blue, fontSize: 17 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.avatarBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 24 },
  headerName: { fontSize: 12, marginTop: 4, color: colors.text },
  list: { padding: 12, paddingBottom: 4 },
  time: { textAlign: 'center', color: colors.grayText, fontSize: 11, marginVertical: 10 },
  bubble: {
    maxWidth: '78%',
    paddingVertical: 8,
    paddingHorizontal: 13,
    borderRadius: 18,
    marginVertical: 2,
  },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.blue },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.gray },
  bubbleText: { fontSize: 16, lineHeight: 21, color: colors.text },
  mineText: { color: '#fff' },
  typing: { paddingVertical: 10 },
  typingDots: { color: colors.grayText, fontSize: 14, letterSpacing: 2 },
  needButton: {
    alignSelf: 'center',
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: colors.pinkBg,
    marginBottom: 6,
  },
  needText: { color: colors.pink, fontSize: 13, fontWeight: '600' },
  inputBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingBottom: 6 },
  input: {
    flex: 1,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 16,
    color: colors.text,
  },
  sendButton: {
    marginLeft: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: { opacity: 0.4 },
  sendArrow: { color: '#fff', fontSize: 18, fontWeight: '700' },
  disclosure: { textAlign: 'center', fontSize: 10, color: colors.grayText, paddingBottom: 6 },
});
