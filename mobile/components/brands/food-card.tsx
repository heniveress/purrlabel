import React from 'react';
import { Image, Pressable, View } from 'react-native';
import { Text } from 'react-native-paper';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { Colors } from '@/constants/theme';
import { Fonts, FontSizes } from '@/constants/fonts';
import { FoodItem } from '@/types/food';
import { IntegrityWarning } from '@/components/ui/integrity-warning';

interface FoodCardProps {
  item: FoodItem;
  onPress: () => void;
}

function typeBadgeColors(type: FoodItem['type']): { bg: string; fg: string } {
  if (type.startsWith('WET')) return { bg: Colors.primaryContainer, fg: Colors.onPrimaryContainer };
  if (type.startsWith('DRY'))
    return { bg: Colors.tertiaryContainer, fg: Colors.onTertiaryContainer };
  return { bg: Colors.surfaceContainerHigh, fg: Colors.onSurfaceVariant };
}

const badgeBase = {
  borderRadius: 6,
  paddingHorizontal: 7,
  paddingVertical: 2,
  ...Fonts.bold,
  fontSize: FontSizes.label,
} as const;

export default function FoodCard({ item, onPress }: FoodCardProps) {
  const { bg: typeBg, fg: typeFg } = typeBadgeColors(item.type);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'flex-start',
        backgroundColor: Colors.surfaceContainerLowest,
        borderRadius: 16,
        padding: 12,
        elevation: 2,
        shadowColor: Colors.onSurface,
        shadowOpacity: 0.06,
        shadowOffset: { width: 0, height: 1 },
        shadowRadius: 4,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      {item.variants[0]?.image_url ? (
        <Image
          source={{ uri: item.variants[0].image_url }}
          style={{ width: 128, height: 128, borderRadius: 10 }}
          resizeMode="cover"
        />
      ) : (
        <View
          style={{
            width: 128,
            height: 128,
            borderRadius: 10,
            backgroundColor: Colors.surfaceContainerHigh,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <MaterialIcons name="pets" size={22} color={Colors.outlineVariant} />
        </View>
      )}

      <View style={{ flex: 1, marginLeft: 12 }}>
        {item.score !== null && (
          <Text
            style={{
              ...badgeBase,
              alignSelf: 'flex-start',
              marginBottom: 20,
              backgroundColor:
                item.score >= 7
                  ? Colors.primaryContainer
                  : item.score >= 4
                    ? Colors.secondaryContainer
                    : Colors.tertiaryContainer,
              color:
                item.score >= 7
                  ? Colors.onPrimaryContainer
                  : item.score >= 4
                    ? Colors.onSecondaryContainer
                    : Colors.onTertiaryContainer,
            }}
          >
            {item.score}/10
          </Text>
        )}

        <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 4 }}>
          <Text
            style={{ ...Fonts.bold, fontSize: FontSizes.body, color: Colors.onSurface }}
            numberOfLines={1}
          >
            {item.name}
          </Text>
          <Text
            style={{
              ...Fonts.regular,
              fontSize: FontSizes.caption,
              color: Colors.onSurfaceVariant,
            }}
            numberOfLines={1}
          >
            {item.brand.name}
          </Text>
        </View>
        <IntegrityWarning signatureValid={item.signatureValid} />

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
          {item.leiPer100g !== null && (
            <Text
              style={{
                ...badgeBase,
                backgroundColor: Colors.surfaceContainerHigh,
                color: Colors.onSurfaceVariant,
              }}
            >
              {item.leiPer100g.toFixed(2)} lei/100g
            </Text>
          )}
          <Text
            style={{
              ...badgeBase,
              backgroundColor: typeBg,
              color: typeFg,
            }}
          >
            {item.type.toLowerCase().replace(/_/g, ' ')}
          </Text>
        </View>
      </View>

      <MaterialIcons name="chevron-right" size={18} color={Colors.outlineVariant} />
    </Pressable>
  );
}
