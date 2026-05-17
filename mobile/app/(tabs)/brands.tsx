import React, { useEffect, useState, useCallback } from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { Text, Button, ActivityIndicator } from 'react-native-paper';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import { Colors } from '@/constants/theme';
import { Fonts, FontSizes } from '@/constants/fonts';
import { ScreenHeader } from '@/components/ui/screen-header';
import { FoodItem, TierFilter, TypeFilter, TIER_CHIPS, TYPE_CHIPS } from '@/types/food';
import FoodCard from '@/components/brands/food-card';
import api from '@/services/api';

const chipBase = {
  borderRadius: 20,
  paddingHorizontal: 14,
  paddingVertical: 6,
  ...Fonts.bold,
  fontSize: FontSizes.label,
} as const;

const inactiveChip = {
  backgroundColor: 'rgba(69,60,52,0.09)',
  color: Colors.onSurfaceVariant,
} as const;

export default function BrandsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [tierFilter, setTierFilter] = useState<TierFilter>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [foods, setFoods] = useState<FoodItem[]>([]);

  const fetchFoods = useCallback(() => {
    setLoading(true);
    setError(false);
    api
      .get<FoodItem[]>('/foods')
      .then(({ data }) => {
        setFoods(data);
        setLoading(false);
      })
      .catch(() => {
        setError(true);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    fetchFoods();
  }, [fetchFoods]);

  const filtered = foods.filter((f) => {
    if (tierFilter !== 'all' && f.tier !== tierFilter) return false;
    if (typeFilter !== 'all' && !f.type.startsWith(typeFilter.toUpperCase())) return false;
    return true;
  });

  return (
    <View style={{ flex: 1, backgroundColor: Colors.surfaceContainerLow }}>
      <ScreenHeader
        title="Brand Catalogue"
        subtitle={`${foods.length} product${foods.length !== 1 ? 's' : ''}`}
        right={
          <Pressable
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: 'rgba(255,254,238,0.12)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            onPress={() => router.push('/brands/add' as any)}
          >
            <MaterialIcons name="add" size={22} color={`${Colors.surface}CC`} />
          </Pressable>
        }
      />

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={Colors.primary} />
        </View>
      ) : error ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <Text style={{ color: Colors.onSurfaceVariant }}>Could not load products.</Text>
          <Button mode="contained" onPress={fetchFoods}>
            Retry
          </Button>
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: insets.bottom + 90 }}
          showsVerticalScrollIndicator={false}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: 14,
              gap: 6,
              alignItems: 'center',
              height: 48,
            }}
            style={{ height: 48 }}
          >
            {TIER_CHIPS.map((chip) => {
              const active = tierFilter === chip.value;
              return (
                <Pressable
                  key={chip.value}
                  onPress={() => setTierFilter(chip.value)}
                  style={{
                    ...chipBase,
                    backgroundColor: active ? Colors.primary : inactiveChip.backgroundColor,
                  }}
                >
                  <Text
                    style={{
                      ...Fonts.bold,
                      fontSize: FontSizes.label,
                      color: active ? Colors.onPrimary : inactiveChip.color,
                    }}
                  >
                    {chip.label}
                  </Text>
                </Pressable>
              );
            })}

            <View
              style={{
                width: 1,
                height: 20,
                backgroundColor: Colors.outlineVariant,
                alignSelf: 'center',
                marginHorizontal: 4,
              }}
            />

            {TYPE_CHIPS.map((chip) => {
              const active = typeFilter === chip.value;
              return (
                <Pressable
                  key={chip.value}
                  onPress={() => setTypeFilter(chip.value)}
                  style={{
                    ...chipBase,
                    backgroundColor: active ? Colors.onSurface : inactiveChip.backgroundColor,
                  }}
                >
                  <Text
                    style={{
                      ...Fonts.bold,
                      fontSize: FontSizes.label,
                      color: active ? Colors.surface : inactiveChip.color,
                    }}
                  >
                    {chip.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={{ paddingHorizontal: 14, paddingTop: 10, gap: 8 }}>
            {filtered.length === 0 ? (
              <View style={{ alignItems: 'center', paddingTop: 40 }}>
                <Text style={{ color: Colors.onSurfaceVariant }}>No products found.</Text>
              </View>
            ) : (
              filtered.map((item) => (
                <FoodCard
                  key={String(item.id)}
                  item={item}
                  onPress={() => router.push(`/brands/${item.id}` as any)}
                />
              ))
            )}
          </View>
        </ScrollView>
      )}
    </View>
  );
}
