import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { View, ScrollView, TextInput } from 'react-native';
import { Text, Button, ActivityIndicator } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';

import { Colors } from '@/constants/theme';
import { Fonts, FontSizes } from '@/constants/fonts';
import { ScreenHeader } from '@/components/ui/screen-header';
import { useCatStore } from '@/store/cat.store';
import { useDietStore } from '@/store/diet.store';
import { DietType, DietVariant } from '@/types/diet.types';
import { calcDietPortions } from '@/utils/diet.utils';
import { fieldLabel, inputStyle } from '@/styles/brand.styles';
import DietTypeSelector from '@/components/diet/diet-type-selector';
import FoodPicker from '@/components/diet/food-picker';
import PortionCard from '@/components/diet/portion-card';

export default function DietScreen() {
  const insets = useSafeAreaInsets();

  const catStore = useCatStore();
  const { activeCatId, cats } = catStore;
  const { plan, isLoading, error, fetchPlan, upsertPlan, clearPlan, clearError } = useDietStore();

  const activeCat = cats.find((c) => c.id === activeCatId);

  const [targetKcal, setTargetKcal] = useState<number | null>(null);
  const [dietType, setDietType] = useState<DietType>('WET');
  const [wetVariant, setWetVariant] = useState<DietVariant | null>(null);
  const [dryVariant, setDryVariant] = useState<DietVariant | null>(null);
  const [wetGramsStr, setWetGramsStr] = useState('');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadForCat = useCallback(
    (id: number) => {
      fetchPlan(id);
      catStore
        .getKcal(id)
        .then((r) => setTargetKcal(r.daily_kcal))
        .catch(() => {});
    },
    [fetchPlan, catStore]
  );

  useFocusEffect(
    useCallback(() => {
      if (!activeCatId) {
        clearPlan();
        setTargetKcal(null);
        return;
      }
      loadForCat(activeCatId);
    }, [activeCatId, loadForCat, clearPlan])
  );

  useEffect(() => {
    if (!activeCatId) {
      clearPlan();
      setTargetKcal(null);
      return;
    }
    loadForCat(activeCatId);
  }, [activeCatId]);

  // Sync local UI state whenever the plan changes
  useEffect(() => {
    if (!plan) {
      setDietType('WET');
      setWetVariant(null);
      setDryVariant(null);
      setWetGramsStr('');
      return;
    }
    setDietType(plan.diet_type);
    setWetVariant(plan.wet_variant);
    setDryVariant(plan.dry_variant);
    setWetGramsStr(plan.wet_grams_override ?? '');
  }, [plan]);

  // Cleanup debounce on unmount
  useEffect(
    () => () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    },
    []
  );

  const portions = useMemo(() => {
    if (!targetKcal) return null;
    return calcDietPortions({
      dietType,
      targetKcal,
      wetKcalPer100g: wetVariant?.food.kcal_per_100g
        ? parseFloat(wetVariant.food.kcal_per_100g)
        : null,
      dryKcalPer100g: dryVariant?.food.kcal_per_100g
        ? parseFloat(dryVariant.food.kcal_per_100g)
        : null,
      wetGramsOverride: wetGramsStr ? parseFloat(wetGramsStr) : null,
      wetVariantSizeG: wetVariant?.size_g ?? null,
    });
  }, [dietType, wetVariant, dryVariant, wetGramsStr, targetKcal]);

  const buildBody = (
    type: DietType,
    wet: DietVariant | null,
    dry: DietVariant | null,
    gramsStr: string
  ) => ({
    dietType: type,
    wetVariantId: wet?.id,
    dryVariantId: dry?.id,
    wetGramsOverride: gramsStr ? parseFloat(gramsStr) : undefined,
  });

  const handleDietTypeChange = (type: DietType) => {
    setDietType(type);
    if (!activeCatId) return;
    upsertPlan(activeCatId, buildBody(type, wetVariant, dryVariant, wetGramsStr));
  };

  const handleWetVariantSelect = (variant: DietVariant) => {
    setWetVariant(variant);
    if (!activeCatId) return;
    upsertPlan(activeCatId, buildBody(dietType, variant, dryVariant, wetGramsStr));
  };

  const handleDryVariantSelect = (variant: DietVariant) => {
    setDryVariant(variant);
    if (!activeCatId) return;
    upsertPlan(activeCatId, buildBody(dietType, wetVariant, variant, wetGramsStr));
  };

  const handleWetGramsChange = (val: string) => {
    setWetGramsStr(val);
    if (!activeCatId) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      upsertPlan(activeCatId, buildBody(dietType, wetVariant, dryVariant, val));
    }, 600);
  };

  const subtitleText = activeCat
    ? `${activeCat.name} · ${targetKcal ? `${Math.round(targetKcal)} kcal/day target` : '…'}`
    : 'Select a cat';

  const totalKcal = portions?.totalKcal ?? 0;
  const showSummary = portions !== null && targetKcal !== null;
  const isOnTarget = showSummary && Math.abs(totalKcal - targetKcal!) <= 5;
  const exceedsTarget = showSummary && totalKcal > targetKcal! + 5;

  if (!activeCatId) {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.surfaceContainerLow }}>
        <ScreenHeader title="Diet Planner" subtitle="Select a cat" />
        <View
          style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 }}
        >
          <Text
            style={{
              ...Fonts.semiBold,
              fontSize: FontSizes.body,
              color: Colors.onSurfaceVariant,
              textAlign: 'center',
            }}
          >
            Add a cat first to plan their diet
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: Colors.surfaceContainerLow }}>
      <ScreenHeader title="Diet Planner" subtitle={subtitleText} />

      {isLoading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={Colors.primary} />
        </View>
      ) : error ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <Text style={{ color: Colors.onSurfaceVariant }}>Could not load diet plan.</Text>
          <Button
            mode="contained"
            onPress={() => {
              clearError();
              fetchPlan(activeCatId);
            }}
          >
            Retry
          </Button>
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: insets.bottom + 90 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={{ padding: 16, gap: 14 }}>
            <DietTypeSelector value={dietType} onChange={handleDietTypeChange} />

            {(dietType === 'WET' || dietType === 'COMBO') && (
              <FoodPicker
                label="Wet food"
                selected={wetVariant}
                foodTypeFilter="wet"
                onSelect={handleWetVariantSelect}
              />
            )}

            {(dietType === 'DRY' || dietType === 'COMBO') && (
              <FoodPicker
                label="Dry food"
                selected={dryVariant}
                foodTypeFilter="dry"
                onSelect={handleDryVariantSelect}
              />
            )}

            {dietType === 'COMBO' && (
              <View style={{ gap: 4 }}>
                <Text style={fieldLabel}>Daily wet portion (g)</Text>
                <TextInput
                  style={inputStyle}
                  value={wetGramsStr}
                  onChangeText={handleWetGramsChange}
                  keyboardType="numeric"
                  placeholder="e.g. 85"
                  placeholderTextColor={Colors.outlineVariant}
                />
                <Text
                  style={{
                    ...Fonts.regular,
                    fontSize: FontSizes.caption,
                    color: Colors.onSurfaceVariant,
                    marginTop: 2,
                  }}
                >
                  Default based on package size · override if needed
                </Text>
              </View>
            )}

            {portions && (
              <View style={{ gap: 10 }}>
                {portions.wetGrams !== null && wetVariant && (
                  <PortionCard
                    type="wet"
                    productName={wetVariant.food.name}
                    brandName={wetVariant.food.brand.name}
                    grams={portions.wetGrams}
                    kcal={portions.wetKcal!}
                  />
                )}
                {portions.dryGrams !== null && dryVariant && (
                  <PortionCard
                    type="dry"
                    productName={dryVariant.food.name}
                    brandName={dryVariant.food.brand.name}
                    grams={portions.dryGrams}
                    kcal={portions.dryKcal!}
                  />
                )}
              </View>
            )}

            {showSummary && (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  paddingVertical: 4,
                }}
              >
                <Text
                  style={{
                    ...Fonts.bold,
                    fontSize: FontSizes.callout,
                    color: exceedsTarget
                      ? Colors.error
                      : isOnTarget
                        ? Colors.primary
                        : Colors.onSurface,
                  }}
                >
                  Total daily · {Math.round(totalKcal)} kcal{isOnTarget ? ' ✓' : ''}
                </Text>
                {exceedsTarget && (
                  <Text
                    style={{
                      ...Fonts.regular,
                      fontSize: FontSizes.caption,
                      color: Colors.error,
                    }}
                  >
                    Exceeds target
                  </Text>
                )}
              </View>
            )}
          </View>
        </ScrollView>
      )}
    </View>
  );
}
