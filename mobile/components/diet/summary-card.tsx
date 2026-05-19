import React from 'react';
import { View, Pressable } from 'react-native';
import { Text } from 'react-native-paper';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { Colors } from '@/constants/theme';
import { Fonts, FontSizes } from '@/constants/fonts';

interface SummaryCardProps {
  wetKcal: number | null;
  dryKcal: number | null;
  targetKcal: number;
  totalKcal: number;
  showReset: boolean;
  onAutoBalance: () => void;
}

function badgeColors(diff: number): { bg: string; text: string } {
  if (diff < 50) return { bg: Colors.surfaceContainerHighest, text: Colors.onSurfaceVariant };
  if (diff < 100) return { bg: '#F5A623', text: '#7A4F00' };
  return { bg: Colors.errorContainer, text: Colors.error };
}

export default function SummaryCard({
  wetKcal,
  dryKcal,
  targetKcal,
  totalKcal,
  showReset,
  onAutoBalance,
}: SummaryCardProps) {
  const safeWet = wetKcal ?? 0;
  const safeDry = dryKcal ?? 0;
  const diff = Math.round(totalKcal - targetKcal);
  const isOnTarget = Math.abs(diff) <= 5;
  const isOver = diff > 5;

  const overColors = isOver ? badgeColors(diff) : null;

  // Progress bar: cap each segment so total never exceeds 100%
  // If on target or under, fill proportionally up to 100%.
  // If over, still cap at 100% total — no overflow indicator.
  const totalForBar = Math.min(totalKcal, targetKcal);
  const wetPct =
    targetKcal > 0 && safeWet > 0
      ? Math.min((Math.min(safeWet, totalForBar) / targetKcal) * 100, 100)
      : 0;
  const dryPct =
    targetKcal > 0 && safeDry > 0
      ? Math.min(((totalForBar - Math.min(safeWet, totalForBar)) / targetKcal) * 100, 100 - wetPct)
      : 0;
  const emptyPct = Math.max(0, 100 - wetPct - dryPct);

  return (
    <View
      style={{
        backgroundColor: Colors.surfaceContainerLowest,
        borderRadius: 16,
        padding: 16,
        gap: 10,
        borderWidth: 1,
        borderColor: Colors.outlineVariant,
      }}
    >
      {/* Header row */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text
          style={{
            ...Fonts.semiBold,
            fontSize: 11,
            color: Colors.onSurfaceVariant,
            textTransform: 'uppercase',
            letterSpacing: 1,
          }}
        >
          Daily Total
        </Text>

        {isOnTarget ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
            <MaterialIcons name="check" size={14} color={Colors.primary} />
            <Text style={{ ...Fonts.semiBold, fontSize: FontSizes.caption, color: Colors.primary }}>
              On target
            </Text>
          </View>
        ) : isOver ? (
          <View
            style={{
              backgroundColor: overColors!.bg,
              paddingHorizontal: 8,
              paddingVertical: 3,
              borderRadius: 50,
            }}
          >
            <Text style={{ ...Fonts.semiBold, fontSize: FontSizes.label, color: overColors!.text }}>
              +{diff} over
            </Text>
          </View>
        ) : (
          <View
            style={{
              backgroundColor: Colors.surfaceContainerHigh,
              paddingHorizontal: 8,
              paddingVertical: 3,
              borderRadius: 50,
            }}
          >
            <Text
              style={{
                ...Fonts.semiBold,
                fontSize: FontSizes.label,
                color: Colors.onSurfaceVariant,
              }}
            >
              {Math.abs(diff)} under
            </Text>
          </View>
        )}
      </View>

      {/* Kcal numbers */}
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
        <Text style={{ ...Fonts.black, fontSize: 28, color: Colors.onSurface, lineHeight: 32 }}>
          {Math.round(totalKcal)}
        </Text>
        <Text
          style={{ ...Fonts.semiBold, fontSize: FontSizes.callout, color: Colors.onSurfaceVariant }}
        >
          / {Math.round(targetKcal)} kcal
        </Text>
      </View>

      {/* Progress bar, no overflow indicator, fills to 100% when on target */}
      <View
        style={{
          height: 8,
          borderRadius: 4,
          overflow: 'hidden',
          backgroundColor: Colors.surfaceContainerHigh,
          flexDirection: 'row',
        }}
      >
        {wetPct > 0 && <View style={{ width: `${wetPct}%`, backgroundColor: Colors.primary }} />}
        {dryPct > 0 && <View style={{ width: `${dryPct}%`, backgroundColor: Colors.secondary }} />}
        {emptyPct > 0 && <View style={{ width: `${emptyPct}%` }} />}
      </View>

      {/* Auto-balance button — only when user has manually changed grams  */}
      {showReset && (
        <Pressable
          onPress={onAutoBalance}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            paddingVertical: 12,
            borderRadius: 12,
            borderWidth: 1,
            borderStyle: 'dashed',
            borderColor: Colors.outlineVariant,
          }}
        >
          <MaterialIcons name="autorenew" size={18} color={Colors.primary} />
          <Text style={{ ...Fonts.semiBold, fontSize: FontSizes.body, color: Colors.primary }}>
            Reset to {Math.round(targetKcal)} kcal
          </Text>
        </Pressable>
      )}
    </View>
  );
}
