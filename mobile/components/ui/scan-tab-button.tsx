import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Pressable, View } from 'react-native';

import { Colors } from '@/constants/theme';

export function ScanTabButton({ onPress, onLongPress }: any) {
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
    >
      <View
        style={{
          width: 62,
          height: 62,
          borderRadius: 31,
          backgroundColor: Colors.primary,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 24,
          shadowColor: Colors.primary,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.4,
          shadowRadius: 8,
          elevation: 8,
        }}
      >
        <MaterialIcons name="camera-alt" size={28} color="white" />
      </View>
    </Pressable>
  );
}
