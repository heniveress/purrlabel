import { Stack } from 'expo-router';

import { Colors } from '@/constants/theme';
import { Fonts } from '@/constants/fonts';

export default function ScanLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen
        name="confirm"
        options={{
          headerShown: true,
          title: 'Confirm & Analyze',
          headerStyle: { backgroundColor: Colors.onSurface },
          headerTintColor: Colors.surface,
          headerTitleStyle: { ...Fonts.black, fontSize: 20 },
          headerTitleAlign: 'center',
          headerBackTitle: '',
        }}
      />
    </Stack>
  );
}
