import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from 'react-native-paper';

import { useAuthStore } from '@/store/auth.store';

export default function WelcomeScreen() {
  const { logout } = useAuthStore();

  return (
    <SafeAreaView style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
      <Button mode="contained" onPress={logout}>
        Logout
      </Button>
    </SafeAreaView>
  );
}
