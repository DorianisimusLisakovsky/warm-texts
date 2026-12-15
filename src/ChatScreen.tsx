import { useEffect, useRef, useState } from 'react';
import {
  AppState,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { avatarFor, Persona, placeholderTexts } from './personas';
import { loadMessages, Message, newId, saveMessages } from './storage';
import { askReply, fetchInbox, hasServer } from './api';
import { colors } from './theme';

type Props = { persona: Persona; deviceId: string; onOpenSettings: () => void };

function timeLabel(at: number): string {
  const d = new Date(at);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function ChatScreen({ persona, deviceId, onOpenSettings }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [typing, setTyping] = useState(false);
  const [notice, setNotice] = useState('');
  const busy = useRef(false);
  const listRef = useRef<FlatList<Message>>(null);
  const loaded = useRef(false);

  // Load history; if empty, start with a good morning message.
  useEffect(() => {
    loadMessages().then((saved) => {
      loaded.current = true;
      if (saved.length > 0) {
        setMessages(saved);
      } else if (!hasServer) {
        const now = Date.now();
        setMessages(placeholderTexts(persona, 'morning').map((text, i) => ({ id: newId(), from: 'them', text, at: now + i })));
      }
      checkInbox();
    });
    // Check for new texts whenever the app comes back to the front.
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') checkInbox();
    });
    return () => sub.remove();
    // only on first open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (loaded.current) saveMessages(messages);
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
  }, [messages, typing]);

  async function checkInbox() {
    if (!hasServer) return;
    try {
      const incoming = await fetchInbox(deviceId);
      if (incoming.length) {
        setMessages((m) => [...m, ...incoming.map((x) => ({ id: newId(), from: 'them' as const, text: x.text, at: x.at }))]);
      }
    } catch {
      // offline: try again next time
    }
  }

  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

  // Show replies one bubble at a time, with "typing…" in between, like a real person.
  async function showReplies(replies: string[]) {
    for (const text of replies) {
      setTyping(true);
      await wait(Math.min(900 + text.length * 35, 3500));
      setTyping(false);
      setMessages((m) => [...m, { id: newId(), from: 'them', text, at: Date.now() }]);
      await wait(400);
    }
  }

  async function reply(history: Message[]) {
    if (busy.current) return;
    busy.current = true;
    setNotice('');
    try {
      if (!hasServer) {
        await wait(700);
        await showReplies(placeholderTexts(persona, 'reply'));
        return;
      }
      await wait(600);
      setTyping(true);
      const replies = await askReply(
        deviceId,
        persona,
        history.map((m) => ({ from: m.from, text: m.text })),
      );
      setTyping(false);
      await showReplies(replies);
    } catch {
      setTyping(false);
      setNotice('Message not delivered. Check your internet and try again.');
    } finally {
      busy.current = false;
    }
  }

  function sendText(text: string) {
    const next = [...messages, { id: newId(), from: 'me' as const, text, at: Date.now() }];
    setMessages(next);
    reply(next);
  }

  function send() {
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    sendText(text);
  }

  function needYouNow() {
    if (hasServer) {
      sendText('I need you right now 🥺');
    } else {
      showReplies(placeholderTexts(persona, 'morning'));
    }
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

      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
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
  notice: { textAlign: 'center', color: '#FF3B30', fontSize: 12, marginBottom: 6 },
  disclosure: { textAlign: 'center', fontSize: 10, color: colors.grayText, paddingBottom: 6 },
});
