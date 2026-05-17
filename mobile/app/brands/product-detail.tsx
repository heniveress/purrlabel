import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { ActivityIndicator, Button, Divider, Text } from 'react-native-paper';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';

import { Colors } from '@/constants/theme';
import { Fonts, FontSizes } from '@/constants/fonts';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ScreenHeader } from '@/components/ui/screen-header';
import { useAuthStore } from '@/store/auth.store';
import { FoodDetail } from '@/types/food';
import api from '@/services/api';
import { scoreColor, ScoreRing } from '@/utils/scan.utils';
import { evalTag, scoreBg, typeBadge, typeLabel, verdictForScore } from '@/utils/brand.utils';
import { badgeBase, cardStyle, circularBtn } from '@/styles/brand.styles';

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuthStore();

  const [food, setFood] = useState<FoodDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const fetchFood = useCallback(() => {
    setLoading(true);
    setError(false);
    api
      .get<FoodDetail>(`/foods/${id}`)
      .then(({ data }) => {
        setFood(data);
        setLoading(false);
      })
      .catch(() => {
        setError(true);
        setLoading(false);
      });
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      fetchFood();
    }, [fetchFood])
  );

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.delete(`/foods/${id}`);
      router.back();
    } catch {
      setDeleting(false);
      setShowDelete(false);
    }
  };

  const backButton = (
    <Pressable style={circularBtn} onPress={() => router.back()}>
      <MaterialIcons name="arrow-back" size={22} color={`${Colors.surface}CC`} />
    </Pressable>
  );

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.surfaceContainerLow }}>
        <ScreenHeader title="" left={backButton} />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={Colors.primary} />
        </View>
      </View>
    );
  }

  if (error || !food) {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.surfaceContainerLow }}>
        <ScreenHeader title="" left={backButton} />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <Text style={{ color: Colors.onSurfaceVariant }}>Could not load product.</Text>
          <Button mode="contained" onPress={fetchFood}>
            Retry
          </Button>
        </View>
      </View>
    );
  }

  const isEditable = user != null && food.added_by_user_id === user.id;
  const bg = scoreBg(food.score);
  const { bg: typeBg, color: typeFg } = typeBadge(food.type);
  const hasIngredients = food.ingredients.length > 0;
  const showRawSection = !hasIngredients && food.ingredients_raw != null;
  const imageUrl = food.variants[0]?.image_url ?? null;
  const visibleIngredients = showAll ? food.ingredients : food.ingredients.slice(0, 4);

  return (
    <View style={{ flex: 1, backgroundColor: Colors.surfaceContainerLow }}>
      <ConfirmDialog
        visible={showDelete}
        title={`Delete ${food.name}?`}
        message="This cannot be undone."
        confirmLabel="Delete"
        loading={deleting}
        destructive
        onConfirm={handleDelete}
        onDismiss={() => !deleting && setShowDelete(false)}
      />

      <StatusBar style="light" />
      <View
        style={{
          paddingTop: insets.top + 16,
          paddingBottom: 14,
          paddingHorizontal: 18,
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: Colors.onSurface,
        }}
      >
        <Pressable
          onPress={() => router.back()}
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
            {food.variants[0]?.size_g
              ? `${food.brand.name} · ${food.variants[0].size_g >= 1000 ? `${+(food.variants[0].size_g / 1000).toFixed(1)}KG` : `${food.variants[0].size_g}G`}`
              : food.brand.name}
          </Text>
          <Text
            style={{
              fontSize: FontSizes.display,
              ...Fonts.black,
              color: Colors.surface,
              lineHeight: 24,
            }}
            numberOfLines={1}
          >
            {food.name}
          </Text>
        </View>
        {isEditable ? (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable
              style={{
                width: 34,
                height: 34,
                borderRadius: 12,
                backgroundColor: 'rgba(255,255,255,0.12)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              onPress={() =>
                router.push({
                  pathname: '/brands/add',
                  params: { id: food.id },
                } as any)
              }
            >
              <MaterialIcons name="edit" size={18} color={Colors.surface} />
            </Pressable>
            <Pressable
              style={{
                width: 34,
                height: 34,
                borderRadius: 12,
                backgroundColor: 'rgba(241,171,115,0.22)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              onPress={() => setShowDelete(true)}
            >
              <MaterialIcons name="delete-outline" size={18} color={Colors.tertiary} />
            </Pressable>
          </View>
        ) : (
          <View style={{ width: 34 }} />
        )}
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingBottom: insets.bottom + 90,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ height: 220, backgroundColor: Colors.primaryContainer }}>
          {imageUrl ? (
            <Image
              source={{ uri: imageUrl }}
              style={{ width: '100%', height: '100%' }}
              contentFit="cover"
            />
          ) : (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <MaterialIcons name="pets" size={52} color={Colors.onPrimaryContainer} />
              <Text
                style={{
                  ...Fonts.bold,
                  fontSize: FontSizes.body,
                  color: Colors.onPrimaryContainer,
                }}
              >
                No photo yet
              </Text>
            </View>
          )}
        </View>

        <View
          style={{
            backgroundColor: Colors.surfaceContainerLowest,
            paddingHorizontal: 18,
            paddingVertical: 16,
            borderBottomWidth: 1,
            borderBottomColor: 'rgba(69,60,52,0.07)',
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            {food.score !== null ? (
              <ScoreRing score={food.score} size={80} strokeWidth={7} />
            ) : (
              <View
                style={{
                  width: 80,
                  height: 80,
                  borderRadius: 20,
                  backgroundColor: bg,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text
                  style={{
                    ...Fonts.bold,
                    fontSize: FontSizes.display,
                    color: Colors.outlineVariant,
                  }}
                >
                  ?
                </Text>
              </View>
            )}

            <View style={{ flex: 1 }}>
              <Text
                style={{
                  ...Fonts.regular,
                  fontSize: FontSizes.caption,
                  color: Colors.onSurfaceVariant,
                }}
              >
                {food.brand.name}
              </Text>
              <Text
                style={{ ...Fonts.bold, fontSize: FontSizes.title, color: Colors.onSurface }}
                numberOfLines={2}
              >
                {food.name}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 6 }}>
                {food.leiPer100g !== null && (
                  <Text
                    style={{
                      ...badgeBase,
                      backgroundColor: Colors.secondaryContainer,
                      color: Colors.onSecondaryContainer,
                    }}
                  >
                    {food.leiPer100g} lei/100g
                  </Text>
                )}
                <Text style={{ ...badgeBase, backgroundColor: typeBg, color: typeFg }}>
                  {typeLabel(food.type)}
                </Text>
                {food.kcal_per_100g !== null && (
                  <Text
                    style={{
                      ...badgeBase,
                      backgroundColor: Colors.surfaceContainerHigh,
                      color: Colors.onSurfaceVariant,
                    }}
                  >
                    {food.kcal_per_100g} kcal/100g
                  </Text>
                )}
              </View>
            </View>
          </View>
        </View>

        <View style={{ paddingHorizontal: 16, paddingTop: 14, gap: 14 }}>
          {food.score !== null &&
            (() => {
              const { text, textColor } = verdictForScore(food.score);
              const dot = scoreColor(food.score);
              return (
                <View
                  style={{
                    borderRadius: 14,
                    padding: 12,
                    flexDirection: 'row',
                    gap: 10,
                    alignItems: 'center',
                    backgroundColor: bg,
                  }}
                >
                  <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: dot }} />
                  <Text style={{ ...Fonts.bold, fontSize: FontSizes.body, color: textColor }}>
                    {text}
                  </Text>
                  <Text
                    style={{
                      flex: 1,
                      ...Fonts.regular,
                      fontSize: FontSizes.caption,
                      color: Colors.onSurfaceVariant,
                    }}
                  >
                    Based on ingredient quality & nutritional balance
                  </Text>
                </View>
              );
            })()}

          {food.tags.length > 0 && (
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                justifyContent: 'center',
                gap: 8,
              }}
            >
              {food.tags.map(({ tag }) => (
                <View
                  key={tag.id}
                  style={{
                    borderRadius: 20,
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    backgroundColor: Colors.surfaceContainerHigh,
                  }}
                >
                  <Text
                    style={{
                      ...Fonts.medium,
                      fontSize: FontSizes.body,
                      color: Colors.onSurfaceVariant,
                    }}
                  >
                    {tag.name}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {hasIngredients && (
            <View style={cardStyle}>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 4,
                }}
              >
                <Text
                  style={{ ...Fonts.bold, fontSize: FontSizes.callout, color: Colors.onSurface }}
                >
                  Ingredients
                </Text>
                {food.ingredients.length > 4 && (
                  <Pressable onPress={() => setShowAll((v) => !v)}>
                    <Text
                      style={{
                        fontSize: FontSizes.label,
                        ...Fonts.extraBold,
                        color: Colors.primary,
                      }}
                    >
                      {showAll ? 'Collapse' : `Show all ${food.ingredients.length}`}
                    </Text>
                  </Pressable>
                )}
              </View>
              {visibleIngredients.map((item, i) => {
                const tag = evalTag(item.evaluation);
                const badgeText = item.percentage != null ? `${item.percentage}%` : tag.symbol;
                return (
                  <View key={item.ingredient.id}>
                    {i > 0 && <Divider />}
                    <View
                      style={{
                        flexDirection: 'row',
                        paddingVertical: 10,
                        gap: 10,
                        alignItems: 'flex-start',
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
                        <Text
                          style={{ ...Fonts.extraBold, fontSize: FontSizes.label, color: tag.text }}
                        >
                          {badgeText}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={{
                            ...Fonts.bold,
                            fontSize: FontSizes.body,
                            color: Colors.onSurface,
                          }}
                        >
                          {item.ingredient.name}
                        </Text>
                        {item.evaluation_note != null && (
                          <Text
                            style={{
                              ...Fonts.regular,
                              fontSize: FontSizes.caption,
                              color: Colors.onSurfaceVariant,
                              marginTop: 2,
                            }}
                          >
                            {item.evaluation_note}
                          </Text>
                        )}
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {showRawSection && (
            <View style={cardStyle}>
              <Text
                style={{
                  ...Fonts.bold,
                  fontSize: FontSizes.callout,
                  color: Colors.onSurface,
                  marginBottom: 8,
                }}
              >
                Ingredients
              </Text>
              <Text
                style={{
                  ...Fonts.regular,
                  fontSize: FontSizes.body,
                  color: Colors.onSurfaceVariant,
                  lineHeight: 22,
                }}
              >
                {food.ingredients_raw}
              </Text>
              <View
                style={{
                  backgroundColor: Colors.surfaceContainerHigh,
                  borderRadius: 10,
                  padding: 10,
                  marginTop: 10,
                }}
              >
                <Text
                  style={{
                    ...Fonts.regular,
                    fontSize: FontSizes.caption,
                    color: Colors.onSurfaceVariant,
                  }}
                >
                  Scan this product to get AI analysis
                </Text>
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
