import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { Colors } from '@/constants/theme';
import { Fonts, FontSizes } from '@/constants/fonts';
import type { InfoCard, ScanResult } from '@/types/scan';
import { BADGE_VERDICT, ScoreRing, scoreColor } from '@/utils/scan.utils';
import { cardStyle, EVAL_TAG } from '@/styles/scan.styles';

interface Props {
  data: ScanResult;
  onBack: () => void;
  bottomSlot?: React.ReactNode;
  headerRight?: React.ReactNode;
}

export default function ResultView({ data, onBack, bottomSlot, headerRight }: Props) {
  const insets = useSafeAreaInsets();
  const [showAll, setShowAll] = useState(false);

  const verdictColor = scoreColor(data.score);
  const visibleIngredients = showAll ? data.ingredients : data.ingredients.slice(0, 4);

  const infoCards: InfoCard[] = [
    data.allergyWarning
      ? {
          key: 'allergy',
          icon: '🚨',
          title: 'Allergy warning',
          text: data.allergyWarning,
          bg: Colors.tertiaryContainer,
          border: Colors.tertiary,
        }
      : null,
    data.ingredientSplittingDetected
      ? {
          key: 'splitting',
          icon: '⚠️',
          title: 'Ingredient splitting detected',
          text: 'This product may be splitting ingredients to make meat appear higher on the list. The actual meat content could be lower than it seems.',
          bg: Colors.secondaryContainer,
          border: Colors.secondary,
        }
      : null,
    data.longTermWarning
      ? {
          key: 'longterm',
          icon: '⚠️',
          title: 'Long-term note',
          text: data.longTermWarning,
          bg: Colors.secondaryContainer,
          border: Colors.secondary,
        }
      : null,
    data.feedingGuideline
      ? {
          key: 'feeding',
          icon: '📋',
          title: 'Feeding guideline',
          text: data.feedingGuideline,
          bg: Colors.primaryContainer,
          border: Colors.primary,
        }
      : null,
    data.priceValueLabel
      ? {
          key: 'price',
          icon: '💰',
          title: 'Price value',
          text: data.priceValueLabel,
          bg: Colors.surfaceContainerHigh,
          border: Colors.outlineVariant,
        }
      : null,
  ].filter((c): c is InfoCard => c !== null);

  return (
    <View style={{ flex: 1, backgroundColor: Colors.surface }}>
      <View
        style={{
          paddingTop: insets.top + 16,
          paddingBottom: 16,
          paddingHorizontal: 18,
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: Colors.onSurface,
        }}
      >
        <Pressable
          onPress={onBack}
          style={{
            width: 34,
            height: 34,
            borderRadius: 12,
            backgroundColor: 'rgba(255,255,255,0.12)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <MaterialIcons name="chevron-left" size={26} color={Colors.surface} />
        </Pressable>
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text
            style={{
              fontSize: FontSizes.label,
              ...Fonts.extraBold,
              color: Colors.outlineVariant,
              textTransform: 'uppercase',
              letterSpacing: 0.6,
            }}
          >
            {data.weightGrams
              ? `${data.foodBrand} · ${data.weightGrams >= 1000 ? `${+(data.weightGrams / 1000).toFixed(1)}KG` : `${data.weightGrams}G`}`
              : data.foodBrand}
          </Text>
          <Text
            style={{
              fontSize: FontSizes.display,
              ...Fonts.black,
              color: Colors.surface,
              lineHeight: 24,
            }}
          >
            {data.foodName}
          </Text>
        </View>
        {headerRight ?? <View style={{ width: 34 }} />}
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 16 }}>
        <View style={{ ...cardStyle, padding: 16, marginBottom: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <ScoreRing score={data.score} size={82} strokeWidth={8} />
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontSize: FontSizes.title,
                  ...Fonts.black,
                  color: verdictColor,
                  marginBottom: 4,
                }}
              >
                {BADGE_VERDICT[data.badge]}
              </Text>
              {!!data.summary && (
                <Text
                  style={{
                    fontSize: FontSizes.caption,
                    ...Fonts.regular,
                    color: Colors.onSurfaceVariant,
                    lineHeight: 18,
                    marginBottom: 8,
                  }}
                >
                  {data.summary}
                </Text>
              )}
              {data.priceValueLabel && (
                <View
                  style={{
                    backgroundColor: Colors.secondaryFixed,
                    borderRadius: 8,
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    alignSelf: 'flex-start',
                  }}
                >
                  <Text
                    style={{
                      fontSize: FontSizes.label,
                      ...Fonts.extraBold,
                      color: Colors.onSecondaryContainer,
                    }}
                  >
                    🌿 {data.priceValueLabel}
                  </Text>
                </View>
              )}
            </View>
          </View>
        </View>

        <View
          style={{
            ...cardStyle,
            paddingHorizontal: 14,
            paddingTop: 14,
            paddingBottom: 6,
            marginBottom: 12,
            overflow: 'hidden',
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 2,
            }}
          >
            <Text
              style={{ fontSize: FontSizes.input, ...Fonts.extraBold, color: Colors.onSurface }}
            >
              Ingredient Breakdown
            </Text>
            {data.ingredients.length > 4 && (
              <Pressable onPress={() => setShowAll((v) => !v)}>
                <Text
                  style={{ fontSize: FontSizes.label, ...Fonts.extraBold, color: Colors.primary }}
                >
                  {showAll ? 'Collapse' : `Show all ${data.ingredients.length}`}
                </Text>
              </Pressable>
            )}
          </View>

          {visibleIngredients.map((ing, i) => {
            const tag = EVAL_TAG[ing.evaluation] ?? EVAL_TAG.NEUTRAL;
            const label = ing.percentage != null ? `${ing.percentage}%` : tag.symbol;
            return (
              <View
                key={i}
                style={{
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  paddingVertical: 10,
                  gap: 10,
                  borderBottomWidth: 1,
                  borderBottomColor: 'rgba(69,60,52,0.09)',
                }}
              >
                <View
                  style={{
                    backgroundColor: tag.bg,
                    borderWidth: 1.5,
                    borderColor: tag.border,
                    borderRadius: 8,
                    paddingHorizontal: 7,
                    paddingVertical: 3,
                    minWidth: 46,
                    alignItems: 'center',
                    marginTop: 2,
                    flexShrink: 0,
                  }}
                >
                  <Text style={{ fontSize: FontSizes.label, ...Fonts.extraBold, color: tag.text }}>
                    {label}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={{ fontSize: FontSizes.body, ...Fonts.bold, color: Colors.onSurface }}
                  >
                    {ing.name}
                  </Text>
                  {!!ing.note && (
                    <Text
                      style={{
                        fontSize: FontSizes.label,
                        ...Fonts.regular,
                        color: Colors.onSurfaceVariant,
                        marginTop: 2,
                        lineHeight: 16,
                      }}
                    >
                      {ing.note}
                    </Text>
                  )}
                </View>
              </View>
            );
          })}
        </View>

        {infoCards.map((card) => (
          <View
            key={card.key}
            style={{
              backgroundColor: card.bg,
              borderRadius: 14,
              borderLeftWidth: 3,
              borderLeftColor: card.border,
              padding: 14,
              marginBottom: 10,
              flexDirection: 'row',
              gap: 10,
              alignItems: 'flex-start',
            }}
          >
            <Text style={{ fontSize: FontSizes.display }}>{card.icon}</Text>
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontSize: FontSizes.body,
                  ...Fonts.bold,
                  color: Colors.onSurface,
                  marginBottom: 3,
                }}
              >
                {card.title}
              </Text>
              <Text
                style={{
                  fontSize: FontSizes.caption,
                  ...Fonts.regular,
                  color: Colors.onSurface,
                  lineHeight: 18,
                }}
              >
                {card.text}
              </Text>
            </View>
          </View>
        ))}

        {bottomSlot}
      </ScrollView>
    </View>
  );
}
