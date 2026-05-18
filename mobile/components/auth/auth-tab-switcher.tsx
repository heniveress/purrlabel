import { Pressable } from 'react-native';
import { Surface, Text } from 'react-native-paper';

import { Colors } from '@/constants/theme';
import { Tab } from '@/types/auth';

interface Props {
  activeTab: Tab;
  onSwitch: (tab: Tab) => void;
}

export function AuthTabSwitcher({ activeTab, onSwitch }: Props) {
  return (
    <Surface
      style={{
        flexDirection: 'row',
        borderRadius: 100,
        padding: 4,
        marginBottom: 32,
        backgroundColor: Colors.surfaceContainer,
      }}
      elevation={0}
    >
      <Pressable
        onPress={() => onSwitch('login')}
        style={{
          flex: 1,
          borderRadius: 100,
          backgroundColor: activeTab === 'login' ? Colors.primaryContainer : 'transparent',
        }}
      >
        <Text
          variant="labelLarge"
          style={{
            textAlign: 'center',
            paddingVertical: 12,
            fontWeight: activeTab === 'login' ? '700' : '400',
            color: activeTab === 'login' ? Colors.onPrimaryContainer : Colors.onSurfaceVariant,
          }}
        >
          Log In
        </Text>
      </Pressable>
      <Pressable
        onPress={() => onSwitch('register')}
        style={{
          flex: 1,
          borderRadius: 100,
          backgroundColor: activeTab === 'register' ? Colors.primaryContainer : 'transparent',
        }}
      >
        <Text
          variant="labelLarge"
          style={{
            textAlign: 'center',
            paddingVertical: 12,
            fontWeight: activeTab === 'register' ? '700' : '400',
            color: activeTab === 'register' ? Colors.onPrimaryContainer : Colors.onSurfaceVariant,
          }}
        >
          Sign Up
        </Text>
      </Pressable>
    </Surface>
  );
}
