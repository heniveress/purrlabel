import React from 'react';
import { View } from 'react-native';
import { Text } from 'react-native-paper';

import { Colors } from '@/constants/theme';
import { Fonts, FontSizes } from '@/constants/fonts';
import { formatGrams } from '@/utils/diet.utils';

interface PortionCardProps {
  type: 'wet' | 'dry';
  productName: string;
  brandName: string;
  grams: number;
  kcal: number;
}

export default function PortionCard({
  type,
  productName,
  brandName,
  grams,
  kcal,
}: PortionCardProps) {
  const isWet = type === 'wet';
  const bgColor = isWet ? Colors.primaryContainer : Colors.secondaryContainer;
  const accentColor = isWet ? Colors.primary : Colors.secondary;
  const labelTextColor = isWet ? Colors.onPrimaryContainer : Colors.onSecondaryContainer;

  return (
    <View
      style={{
        backgroundColor: bgColor,
        borderRadius: 16,
        padding: 16,
        gap: 6,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View
          style={{
            backgroundColor: accentColor,
            borderRadius: 6,
            paddingHorizontal: 8,
            paddingVertical: 3,
          }}
        >
          <Text
            style={{
              ...Fonts.extraBold,
              fontSize: FontSizes.label,
              color: isWet ? Colors.onPrimary : Colors.onSecondary,
              textTransform: 'uppercase',
              letterSpacing: 0.5,
            }}
          >
            {type}
          </Text>
        </View>
        <Text
          style={{ ...Fonts.semiBold, fontSize: FontSizes.caption, color: labelTextColor }}
          numberOfLines={1}
        >
          {brandName}
        </Text>
      </View>

      <Text
        style={{ ...Fonts.bold, fontSize: FontSizes.body, color: labelTextColor }}
        numberOfLines={1}
      >
        {productName}
      </Text>

      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 4 }}>
        <Text style={{ ...Fonts.black, fontSize: 32, color: accentColor, lineHeight: 36 }}>
          {formatGrams(grams)}
        </Text>
        <Text style={{ ...Fonts.semiBold, fontSize: FontSizes.body, color: labelTextColor }}>
          {Math.round(kcal)} kcal
        </Text>
      </View>
    </View>
  );
}
