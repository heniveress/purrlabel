import React from 'react';
import { View } from 'react-native';

import { Text, Button, Card } from 'react-native-paper';
import { Image } from 'expo-image';
import { Cat } from '@/types/cat';
import { Colors } from '@/constants/theme';
import { Fonts } from '@/constants/fonts';
import { formatAge } from '@/utils/cat.utils';

const PALETTE = [
  { bg: Colors.primaryContainer, accent: Colors.primary, initial: Colors.onPrimaryContainer },
  { bg: Colors.secondaryContainer, accent: Colors.secondary, initial: Colors.onSecondaryContainer },
  { bg: Colors.tertiaryContainer, accent: Colors.tertiary, initial: Colors.onTertiaryContainer },
] as const;

const getPalette = (index: number) => PALETTE[index % PALETTE.length];

export default function CatCard({
  cat,
  index,
  isActive,
  onPress,
  onSetActive,
}: {
  cat: Cat;
  index: number;
  isActive: boolean;
  onPress: () => void;
  onSetActive: () => void;
}) {
  const palette = getPalette(index);

  return (
    <Card
      onPress={onPress}
      style={{
        flex: 1,
        borderWidth: 2,
        borderColor: isActive ? palette.accent : 'transparent',
        borderRadius: 20,
      }}
    >
      <View
        style={{
          width: '100%',
          aspectRatio: 1,
          backgroundColor: palette.bg,
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          borderTopLeftRadius: 18,
          borderTopRightRadius: 18,
        }}
      >
        {cat.image_url ? (
          <Image
            source={{ uri: cat.image_url }}
            style={{ width: '100%', height: '100%' }}
            contentFit="fill"
          />
        ) : (
          <Text style={{ fontSize: 40, ...Fonts.black, color: palette.initial }}>
            {cat.name.charAt(0).toUpperCase()}
          </Text>
        )}
        {isActive && (
          <View
            style={{
              position: 'absolute',
              top: 8,
              right: 8,
              backgroundColor: palette.accent,
              borderRadius: 20,
              paddingHorizontal: 8,
              paddingVertical: 3,
            }}
          >
            <Text
              style={{
                color: Colors.surface,
                fontSize: 9,
                ...Fonts.extraBold,
                letterSpacing: 0.5,
              }}
            >
              ACTIVE
            </Text>
          </View>
        )}
      </View>

      <Card.Content style={{ paddingTop: 10, paddingBottom: 4 }}>
        <Text variant="titleMedium" numberOfLines={1}>
          {cat.name}
        </Text>
        {cat.breed ? (
          <Text variant="bodySmall" numberOfLines={1} style={{ color: Colors.onSurfaceVariant }}>
            {cat.breed}
          </Text>
        ) : null}
        <Text variant="bodySmall" style={{ color: Colors.onSurfaceVariant, marginTop: 2 }}>
          {cat.gender === 'FEMALE' ? '♀' : '♂'} · {formatAge(cat.birth_date)} · {cat.weight_kg} kg
        </Text>
      </Card.Content>

      <Card.Actions style={{ justifyContent: 'center' }}>
        <Button mode={isActive ? 'contained' : 'outlined'} onPress={onSetActive} compact>
          {isActive ? '✓ Active' : 'Set active'}
        </Button>
      </Card.Actions>
    </Card>
  );
}
