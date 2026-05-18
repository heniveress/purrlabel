import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Pressable,
  Modal,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Image,
} from 'react-native';
import { Text, ActivityIndicator } from 'react-native-paper';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors } from '@/constants/theme';
import { Fonts, FontSizes } from '@/constants/fonts';
import { FoodItem, FoodVariant } from '@/types/food';
import { DietVariant } from '@/types/diet.types';
import api from '@/services/api';

interface FoodPickerProps {
  label: string;
  selected: DietVariant | null;
  foodTypeFilter: 'wet' | 'dry';
  onSelect: (variant: DietVariant) => void;
  // Controlled mode — when provided, no trigger row is rendered
  visible?: boolean;
  onClose?: () => void;
}

function scoreStyle(score: number | null): { bg: string; text: string } | null {
  if (score === null) return null;
  if (score >= 7) return { bg: Colors.primary, text: Colors.onPrimary };
  if (score >= 5) return { bg: Colors.secondary, text: Colors.onSecondary };
  return { bg: Colors.tertiary, text: Colors.onTertiary };
}

export default function FoodPicker({
  label,
  selected,
  foodTypeFilter,
  onSelect,
  visible,
  onClose,
}: FoodPickerProps) {
  const insets = useSafeAreaInsets();
  const isControlled = visible !== undefined;

  const [internalVisible, setInternalVisible] = useState(false);
  const [step, setStep] = useState<'food' | 'variant'>('food');
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [search, setSearch] = useState('');

  const modalVisible = isControlled ? (visible ?? false) : internalVisible;
  const close = useCallback(() => {
    if (isControlled) {
      onClose?.();
    } else {
      setInternalVisible(false);
    }
  }, [isControlled, onClose]);

  const apiType = foodTypeFilter === 'wet' ? 'WET_COMPLETE' : 'DRY_COMPLETE';
  const accentColor = foodTypeFilter === 'wet' ? Colors.primary : Colors.secondary;
  const badgeBg = foodTypeFilter === 'wet' ? Colors.primaryContainer : Colors.secondaryContainer;

  const fetchFoods = useCallback(() => {
    setStep('food');
    setSelectedFood(null);
    setSearch('');
    setLoading(true);
    api
      .get<FoodItem[]>('/foods', { params: { type: apiType } })
      .then(({ data }) => setFoods(data))
      .catch(() => setFoods([]))
      .finally(() => setLoading(false));
  }, [apiType]);

  // Uncontrolled: fetch on open
  const openSheet = useCallback(() => {
    setInternalVisible(true);
    fetchFoods();
  }, [fetchFoods]);

  // Controlled: fetch when visible becomes true
  useEffect(() => {
    if (isControlled && visible === true) {
      fetchFoods();
    }
    // isControlled is stable (derived from whether prop was passed); fetchFoods changes only when foodTypeFilter changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const handleFoodPress = (food: FoodItem) => {
    if (food.kcal_per_100g === null) return;
    if (food.variants.length === 1) {
      commitVariant(food, food.variants[0]);
    } else {
      setSelectedFood(food);
      setStep('variant');
    }
  };

  const commitVariant = (food: FoodItem, variant: FoodVariant) => {
    const dietVariant: DietVariant = {
      id: variant.id,
      size_g: variant.size_g,
      price: String(variant.price),
      image_url: variant.image_url,
      food: {
        id: food.id,
        name: food.name,
        type: food.type,
        score: food.score,
        kcal_per_100g: food.kcal_per_100g !== null ? String(food.kcal_per_100g) : null,
        brand: food.brand,
      },
    };
    onSelect(dietVariant);
    close();
  };

  const filteredFoods = search.trim()
    ? foods.filter(
        (f) =>
          f.name.toLowerCase().includes(search.toLowerCase()) ||
          f.brand.name.toLowerCase().includes(search.toLowerCase())
      )
    : foods;

  const selectedLabel = selected ? `${selected.food.name} · ${selected.size_g}g` : 'Select product';

  return (
    <>
      {/* Uncontrolled trigger row */}
      {!isControlled && (
        <Pressable
          onPress={openSheet}
          style={{
            backgroundColor: Colors.surfaceContainerLowest,
            borderRadius: 14,
            borderWidth: 1.5,
            borderColor: selected ? Colors.primary : Colors.outlineVariant,
            padding: 14,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <Text
              style={{
                ...Fonts.extraBold,
                fontSize: FontSizes.label,
                color: Colors.outline,
                textTransform: 'uppercase',
                letterSpacing: 0.5,
              }}
            >
              {label}
            </Text>
            <Text
              style={{
                ...Fonts.semiBold,
                fontSize: FontSizes.body,
                color: selected ? Colors.onSurface : Colors.onSurfaceVariant,
              }}
              numberOfLines={1}
            >
              {selectedLabel}
            </Text>
            {selected && (
              <Text
                style={{
                  ...Fonts.regular,
                  fontSize: FontSizes.caption,
                  color: Colors.onSurfaceVariant,
                }}
              >
                {selected.food.brand.name}
              </Text>
            )}
          </View>
          <MaterialIcons name="chevron-right" size={22} color={Colors.onSurfaceVariant} />
        </Pressable>
      )}

      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={close}>
        <KeyboardAvoidingView
          style={{ flex: 1, justifyContent: 'flex-end' }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' }} onPress={close} />
          <View
            style={{
              maxHeight: '72%',
              backgroundColor: Colors.surface,
              borderTopLeftRadius: 22,
              borderTopRightRadius: 22,
              paddingBottom: insets.bottom + 12,
            }}
          >
            {/* Header */}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingHorizontal: 18,
                paddingTop: 18,
                paddingBottom: 12,
                gap: 10,
              }}
            >
              {step === 'variant' && (
                <Pressable onPress={() => setStep('food')} style={{ marginRight: 2 }}>
                  <MaterialIcons name="arrow-back" size={22} color={Colors.onSurface} />
                </Pressable>
              )}
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    ...Fonts.extraBold,
                    fontSize: FontSizes.title,
                    color: Colors.onSurface,
                  }}
                >
                  {step === 'food' ? `Select ${label.toLowerCase()}` : (selectedFood?.name ?? '')}
                </Text>
                {step === 'food' && !loading && (
                  <Text
                    style={{
                      ...Fonts.regular,
                      fontSize: FontSizes.caption,
                      color: Colors.onSurfaceVariant,
                    }}
                  >
                    {filteredFoods.length} {foodTypeFilter} product
                    {filteredFoods.length !== 1 ? 's' : ''} in catalogue
                  </Text>
                )}
              </View>
              <Pressable
                onPress={close}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: Colors.surfaceContainerHigh,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <MaterialIcons name="close" size={18} color={Colors.onSurfaceVariant} />
              </Pressable>
            </View>

            {/* Search bar (food step only) */}
            {step === 'food' && (
              <View
                style={{
                  marginHorizontal: 18,
                  marginBottom: 8,
                  backgroundColor: Colors.surfaceContainerLow,
                  borderRadius: 10,
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingHorizontal: 12,
                  gap: 8,
                }}
              >
                <MaterialIcons name="search" size={18} color={Colors.onSurfaceVariant} />
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search by name or brand…"
                  placeholderTextColor={Colors.outlineVariant}
                  style={{
                    flex: 1,
                    paddingVertical: 10,
                    ...Fonts.regular,
                    fontSize: FontSizes.body,
                    color: Colors.onSurface,
                  }}
                />
              </View>
            )}

            {loading ? (
              <View style={{ padding: 40, alignItems: 'center' }}>
                <ActivityIndicator color={Colors.primary} />
              </View>
            ) : step === 'food' ? (
              <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                {filteredFoods.length === 0 ? (
                  <View style={{ padding: 32, alignItems: 'center' }}>
                    <Text style={{ color: Colors.onSurfaceVariant }}>No products found.</Text>
                  </View>
                ) : (
                  filteredFoods.map((food) => {
                    const hasCalories = food.kcal_per_100g !== null;
                    const isSelected = selected?.food.id === food.id;
                    const ss = scoreStyle(food.score);
                    const tierLabel = food.tier
                      ? food.tier.charAt(0).toUpperCase() + food.tier.slice(1)
                      : null;
                    const minPrice =
                      food.variants.length > 0
                        ? Math.min(...food.variants.map((v) => v.price))
                        : null;
                    const subtitle = [
                      food.brand.name,
                      tierLabel,
                      minPrice !== null ? `${minPrice.toFixed(2)} lei` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ');

                    return (
                      <Pressable
                        key={food.id}
                        onPress={() => handleFoodPress(food)}
                        disabled={!hasCalories}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          paddingHorizontal: 18,
                          paddingVertical: 12,
                          backgroundColor: isSelected
                            ? foodTypeFilter === 'wet'
                              ? Colors.primaryContainer
                              : Colors.secondaryContainer
                            : 'transparent',
                          opacity: hasCalories ? 1 : 0.5,
                          gap: 12,
                        }}
                      >
                        {/* Image or type badge */}
                        {food.variants[0]?.image_url ? (
                          <Image
                            source={{ uri: food.variants[0].image_url }}
                            style={{ width: 46, height: 46, borderRadius: 12 }}
                          />
                        ) : (
                          <View
                            style={{
                              width: 46,
                              height: 46,
                              borderRadius: 10,
                              backgroundColor: badgeBg,
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Text
                              style={{
                                ...Fonts.extraBold,
                                fontSize: FontSizes.label,
                                color: accentColor,
                                textTransform: 'uppercase',
                              }}
                            >
                              {foodTypeFilter.toUpperCase()}
                            </Text>
                          </View>
                        )}

                        {/* Name + subtitle */}
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text
                            style={{
                              ...Fonts.semiBold,
                              fontSize: FontSizes.body,
                              color: Colors.onSurface,
                            }}
                            numberOfLines={1}
                          >
                            {food.name}
                          </Text>
                          <Text
                            style={{
                              ...Fonts.regular,
                              fontSize: FontSizes.caption,
                              color: Colors.onSurfaceVariant,
                            }}
                          >
                            {subtitle}
                          </Text>
                          {!hasCalories && (
                            <Text
                              style={{
                                ...Fonts.regular,
                                fontSize: 11,
                                color: Colors.error,
                              }}
                            >
                              ⚠ No kcal — edit in Brands
                            </Text>
                          )}
                        </View>

                        {/* Score badge + selected label */}
                        <View style={{ alignItems: 'center', gap: 3, minWidth: 40 }}>
                          {ss && (
                            <View
                              style={{
                                backgroundColor: ss.bg,
                                borderRadius: 50,
                                paddingHorizontal: 8,
                                paddingVertical: 3,
                              }}
                            >
                              <Text
                                style={{
                                  ...Fonts.bold,
                                  fontSize: FontSizes.label,
                                  color: ss.text,
                                }}
                              >
                                {food.score}/10
                              </Text>
                            </View>
                          )}
                          {isSelected && (
                            <Text
                              style={{
                                ...Fonts.bold,
                                fontSize: 10,
                                color: accentColor,
                                textTransform: 'uppercase',
                                letterSpacing: 0.5,
                              }}
                            >
                              SELECTED
                            </Text>
                          )}
                        </View>
                      </Pressable>
                    );
                  })
                )}
              </ScrollView>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false}>
                {(selectedFood?.variants ?? []).map((variant) => (
                  <Pressable
                    key={variant.id}
                    onPress={() => commitVariant(selectedFood!, variant)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      paddingHorizontal: 18,
                      paddingVertical: 14,
                      borderBottomWidth: 1,
                      borderBottomColor: Colors.outlineVariant,
                    }}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text
                        style={{
                          ...Fonts.semiBold,
                          fontSize: FontSizes.body,
                          color: Colors.onSurface,
                        }}
                      >
                        {variant.size_g}g pack
                      </Text>
                      <Text
                        style={{
                          ...Fonts.regular,
                          fontSize: FontSizes.caption,
                          color: Colors.onSurfaceVariant,
                        }}
                      >
                        {variant.price} lei
                      </Text>
                    </View>
                    <MaterialIcons name="chevron-right" size={20} color={Colors.onSurfaceVariant} />
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}
