import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import ChatScreen from './src/ChatScreen';
import SettingsScreen from './src/SettingsScreen';
import { Persona, Schedule } from './src/personas';
import { deviceId as getDeviceId, loadPersona, loadSchedule, saveMessages, savePersona, saveSchedule } from './src/storage';
import { hasServer, register } from './src/api';
import { colors } from './src/theme';

export default function App() {
  const [persona, setPersona] = useState<Persona | null>(null);
  const [schedule, setSchedule] = useState<Schedule | null>(null);
  const [deviceId, setDeviceId] = useState('');
  const [screen, setScreen] = useState<'chat' | 'settings'>('chat');
  const [chatKey, setChatKey] = useState(0); // bump to reload the chat

  useEffect(() => {
    Promise.all([loadPersona(), loadSchedule(), getDeviceId()]).then(([p, s, id]) => {
      setPersona(p);
      setSchedule(s);
      setDeviceId(id);
      // Let the server know this device exists (time zone, schedule, persona).
      if (hasServer) register(id, p, s).catch(() => {});
    });
  }, []);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <StatusBar style="dark" />
        <View style={styles.frame}>
          {persona === null || schedule === null || deviceId === '' ? null : screen === 'chat' ? (
            <ChatScreen
              key={chatKey}
              persona={persona}
              deviceId={deviceId}
              onOpenSettings={() => setScreen('settings')}
            />
          ) : (
            <SettingsScreen
              persona={persona}
              schedule={schedule}
              onCancel={() => setScreen('chat')}
              onSave={(p, s) => {
                setPersona(p);
                setSchedule(s);
                savePersona(p);
                saveSchedule(s);
                if (hasServer) register(deviceId, p, s).catch(() => {});
                setScreen('chat');
              }}
              onPushChange={async (subscription) => {
                if (hasServer) await register(deviceId, persona, schedule, subscription);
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
