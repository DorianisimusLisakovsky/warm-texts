import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import ChatScreen from './src/ChatScreen';
import SettingsScreen from './src/SettingsScreen';
import { Persona } from './src/personas';
import { loadPersona, saveMessages, savePersona } from './src/storage';
import { colors } from './src/theme';

export default function App() {
  const [persona, setPersona] = useState<Persona | null>(null);
  const [screen, setScreen] = useState<'chat' | 'settings'>('chat');
  const [chatKey, setChatKey] = useState(0); // bump to reload the chat

  useEffect(() => {
    loadPersona().then(setPersona);
  }, []);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <StatusBar style="dark" />
        <View style={styles.frame}>
          {persona === null ? null : screen === 'chat' ? (
            <ChatScreen key={chatKey} persona={persona} onOpenSettings={() => setScreen('settings')} />
          ) : (
            <SettingsScreen
              persona={persona}
              onCancel={() => setScreen('chat')}
              onSave={(p) => {
                setPersona(p);
                savePersona(p);
                setScreen('chat');
              }}
              onClearChat={async () => {
                await saveMessages([]);
                setChatKey((k) => k + 1);
                setScreen('chat');
              }}
            />
          )}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

// Keep a phone-sized column when opened in a desktop browser.
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  frame: { flex: 1, width: '100%', maxWidth: 520, alignSelf: 'center' },
});

