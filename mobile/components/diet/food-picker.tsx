import React, { useState, useCallback } from 'react';
import {
  View,
  Pressable,
  Modal,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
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
}

export default function FoodPicker({ label, selected, foodTypeFilter, onSelect }: FoodPickerProps) {
  const insets = useSafeAreaInsets();
  const [modalVisible, setModalVisible] = useState(false);
  const [step, setStep] = useState<'food' | 'variant'>('food');
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [search, setSearch] = useState('');

  const apiType = foodTypeFilter === 'wet' ? 'WET_COMPLETE' : 'DRY_COMPLETE';

  const openSheet = useCallback(() => {
    setStep('food');
    setSelectedFood(null);
    setSearch('');
    setModalVisible(true);
    setLoading(true);
    api
      .get<FoodItem[]>('/foods', { params: { type: apiType } })
      .then(({ data }) => setFoods(data))
      .catch(() => setFoods([]))
      .finally(() => setLoading(false));
  }, [apiType]);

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
        kcal_per_100g: food.kcal_per_100g !== null ? String(food.kcal_per_100g) : null,
        brand: food.brand,
      },
    };
    onSelect(dietVariant);
    setModalVisible(false);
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

      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={{ flex: 1, justifyContent: 'flex-end' }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <Pressable
            style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' }}
            onPress={() => setModalVisible(false)}
          />
          <View
            style={{
              maxHeight: '72%',
              backgroundColor: Colors.surface,
              borderTopLeftRadius: 22,
              borderTopRightRadius: 22,
              paddingBottom: insets.bottom + 12,
            }}
          >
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
              <Text
                style={{
                  ...Fonts.extraBold,
                  fontSize: FontSizes.title,
                  color: Colors.onSurface,
                  flex: 1,
                }}
              >
                {step === 'food' ? `Choose ${label.toLowerCase()}` : (selectedFood?.name ?? '')}
              </Text>
              <Pressable onPress={() => setModalVisible(false)}>
                <MaterialIcons name="close" size={22} color={Colors.onSurfaceVariant} />
              </Pressable>
            </View>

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
                          borderBottomWidth: 1,
                          borderBottomColor: Colors.outlineVariant,
                          opacity: hasCalories ? 1 : 0.5,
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
                            {food.name}
                          </Text>
                          <Text
                            style={{
                              ...Fonts.regular,
                              fontSize: FontSizes.caption,
                              color: Colors.onSurfaceVariant,
                            }}
                          >
                            {food.brand.name}
                          </Text>
                        </View>
                        {hasCalories ? (
                          <Text
                            style={{
                              ...Fonts.bold,
                              fontSize: FontSizes.caption,
                              color: Colors.primary,
                            }}
                          >
                            {food.kcal_per_100g} kcal/100g
                          </Text>
                        ) : (
                          <Text
                            style={{
                              ...Fonts.regular,
                              fontSize: FontSizes.caption,
                              color: Colors.outlineVariant,
                            }}
                          >
                            No kcal data
                          </Text>
                        )}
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
