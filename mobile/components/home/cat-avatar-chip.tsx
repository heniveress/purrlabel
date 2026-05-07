import { View, Pressable } from 'react-native';
import { Text } from 'react-native-paper';
import { Image } from 'expo-image';

import { Colors } from '@/constants/theme';
import { Fonts } from '@/constants/fonts';
import { PALETTE } from '@/constants/palette';
import { Cat } from '@/types/cat';

export default function CatAvatarChip({
  cat,
  index,
  isActive,
  onPress,
}: {
  cat: Cat;
  index: number;
  isActive: boolean;
  onPress: () => void;
}) {
  const palette = PALETTE[index % 3];
  return (
    <Pressable style={{ alignItems: 'center', gap: 4 }} onPress={onPress}>
      <View
        style={{
          width: 46,
          height: 46,
          borderRadius: 23,
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          backgroundColor: isActive ? palette.bg : Colors.surfaceContainerHighest,
          borderWidth: 2,
          borderColor: isActive ? palette.accent : Colors.outline,
        }}
      >
        {cat.image_url ? (
          <Image
            source={{ uri: cat.image_url }}
            style={{ width: '100%', height: '100%' }}
            contentFit="cover"
          />
        ) : (
          <Text
            style={{
              fontSize: 18,
              color: isActive ? palette.text : Colors.onSurfaceVariant,
              ...Fonts.black,
            }}
          >
            {cat.name.charAt(0).toUpperCase()}
          </Text>
        )}
      </View>
      <Text
        style={{
          fontSize: 11,
          color: isActive ? Colors.surface : Colors.outlineVariant,
          ...(isActive ? Fonts.extraBold : Fonts.semiBold),
        }}
      >
        {cat.name}
      </Text>
    </Pressable>
  );
}
