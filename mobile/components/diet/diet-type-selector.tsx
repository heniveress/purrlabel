import React from 'react';
import { View, Pressable } from 'react-native';
import { Text } from 'react-native-paper';

import { Colors } from '@/constants/theme';
import { Fonts, FontSizes } from '@/constants/fonts';
import { DietType } from '@/types/diet.types';

const OPTIONS: { label: string; value: DietType }[] = [
  { label: 'WET', value: 'WET' },
  { label: 'COMBO', value: 'COMBO' },
  { label: 'DRY', value: 'DRY' },
];

interface DietTypeSelectorProps {
  value: DietType;
  onChange: (type: DietType) => void;
}

export default function DietTypeSelector({ value, onChange }: DietTypeSelectorProps) {
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {OPTIONS.map((opt) => {
        const active = value === opt.value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            style={{
              flex: 1,
              paddingVertical: 10,
              borderRadius: 50,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: active ? Colors.primary : Colors.surfaceContainerHigh,
            }}
          >
            <Text
              style={{
                ...Fonts.bold,
                fontSize: FontSizes.action,
                color: active ? Colors.onPrimary : Colors.onSurfaceVariant,
                textTransform: 'uppercase',
                letterSpacing: 1,
              }}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
