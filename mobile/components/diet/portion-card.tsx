import React from 'react';
import { View, Pressable } from 'react-native';
import { Text } from 'react-native-paper';

import { Colors } from '@/constants/theme';
import { Fonts, FontSizes } from '@/constants/fonts';

interface PortionCardProps {
  type: 'wet' | 'dry';
  productName: string;
  brandName: string;
  grams: number;
  kcal: number;
  onGramsChange: (newGrams: number) => void;
  onChangeTapped: () => void;
}

export default function PortionCard({
  type,
  productName,
  brandName,
  grams,
  kcal,
  onGramsChange,
  onChangeTapped,
}: PortionCardProps) {
  const isWet = type === 'wet';
  const bgColor = isWet ? Colors.primaryContainer : Colors.secondaryContainer;
  const accentColor = isWet ? Colors.primary : Colors.secondary;
  const labelTextColor = isWet ? Colors.onPrimaryContainer : Colors.onSecondaryContainer;
  const badgeBg = isWet ? Colors.onPrimaryContainer : Colors.onSecondaryContainer;
  const badgeText = isWet ? Colors.primaryContainer : Colors.secondaryContainer;

  return (
    <View style={{ backgroundColor: bgColor, borderRadius: 16, overflow: 'hidden' }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 14,
          paddingTop: 14,
          paddingBottom: 12,
          gap: 10,
        }}
      >
        <View
          style={{
            backgroundColor: badgeBg,
            borderRadius: 8,
            paddingHorizontal: 8,
            paddingVertical: 4,
          }}
        >
          <Text
            style={{
              ...Fonts.extraBold,
              fontSize: FontSizes.label,
              color: badgeText,
              textTransform: 'uppercase',
              letterSpacing: 0.5,
            }}
          >
            {type}
          </Text>
        </View>

        <View style={{ flex: 1, gap: 1 }}>
          <Text
            style={{ ...Fonts.bold, fontSize: FontSizes.body, color: labelTextColor }}
            numberOfLines={1}
          >
            {productName}
          </Text>
          <Text style={{ ...Fonts.regular, fontSize: FontSizes.caption, color: labelTextColor }}>
            {brandName}
          </Text>
        </View>

        <Pressable onPress={onChangeTapped} hitSlop={8}>
          <Text
            style={{
              ...Fonts.semiBold,
              fontSize: FontSizes.caption,
              color: Colors.onSurfaceVariant,
            }}
          >
            Change ›
          </Text>
        </Pressable>
      </View>

      <View
        style={{
          marginHorizontal: 14,
          borderBottomWidth: 1,
          borderStyle: 'dashed',
          borderColor: accentColor + '80',
        }}
      />

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 14,
          paddingTop: 12,
          paddingBottom: 14,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
          <Pressable
            onPress={() => onGramsChange(Math.max(0, grams - 5))}
            style={{
              width: 34,
              height: 34,
              borderRadius: 17,
              backgroundColor: Colors.surfaceContainerLowest,
              borderWidth: 1.5,
              borderColor: accentColor,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ ...Fonts.bold, fontSize: 20, color: accentColor, lineHeight: 22 }}>
              -
            </Text>
          </Pressable>

          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 1 }}>
            <Text style={{ ...Fonts.black, fontSize: 30, color: accentColor, lineHeight: 34 }}>
              {grams}
            </Text>
            <Text style={{ ...Fonts.semiBold, fontSize: FontSizes.body, color: accentColor }}>
              g
            </Text>
          </View>

          <Pressable
            onPress={() => onGramsChange(grams + 5)}
            style={{
              width: 34,
              height: 34,
              borderRadius: 17,
              backgroundColor: Colors.surfaceContainerLowest,
              borderWidth: 1.5,
              borderColor: accentColor,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ ...Fonts.bold, fontSize: 20, color: accentColor, lineHeight: 22 }}>
              +
            </Text>
          </Pressable>
        </View>

        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ ...Fonts.black, fontSize: 16, color: labelTextColor }}>
            {Math.round(kcal)}
          </Text>
          <Text
            style={{
              ...Fonts.semiBold,
              fontSize: 10,
              color: labelTextColor,
              textTransform: 'uppercase',
              letterSpacing: 0.6,
            }}
          >
            KCAL
          </Text>
        </View>
      </View>
    </View>
  );
}
