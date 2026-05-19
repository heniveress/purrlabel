import React, { useState } from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { Text, Button, ActivityIndicator } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors } from '@/constants/theme';
import { Fonts, FontSizes } from '@/constants/fonts';
import { ScreenHeader } from '@/components/ui/screen-header';
import { useCatStore } from '@/store/cat.store';
import { useDietPlan } from '@/hooks/use-diet-plan';
import DietTypeSelector from '@/components/diet/diet-type-selector';
import FoodPicker from '@/components/diet/food-picker';
import PortionCard from '@/components/diet/portion-card';
import SummaryCard from '@/components/diet/summary-card';

function EmptySlot({ type, onPress }: { type: 'wet' | 'dry'; onPress: () => void }) {
  const isWet = type === 'wet';
  const accentColor = isWet ? Colors.primary : Colors.secondary;
  const bgColor = isWet ? Colors.primaryContainer : Colors.secondaryContainer;

  return (
    <Pressable
      onPress={onPress}
      style={{
        backgroundColor: bgColor,
        borderRadius: 16,
        padding: 20,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1.5,
        borderStyle: 'dashed',
        borderColor: accentColor,
        minHeight: 80,
      }}
    >
      <Text style={{ ...Fonts.semiBold, fontSize: FontSizes.body, color: accentColor }}>
        Tap to choose a {type} food
      </Text>
    </Pressable>
  );
}

export default function DietScreen() {
  const insets = useSafeAreaInsets();
  const { activeCatId, cats } = useCatStore();
  const activeCat = cats.find((c) => c.id === activeCatId);

  const [pickerOpen, setPickerOpen] = useState<'wet' | 'dry' | 'combo-wet' | 'combo-dry' | null>(
    null
  );

  const {
    isLoading,
    error,
    fetchPlan,
    clearError,
    dietType,
    handleDietTypeChange,
    wetVariant,
    wetGrams,
    wetKcal,
    handleWetVariantSelect,
    handleWetGramsChange,
    handleWetAutoBalance,
    dryVariant,
    dryGrams,
    dryKcal,
    handleDryVariantSelect,
    handleDryGramsChange,
    handleDryAutoBalance,
    comboWetVariant,
    comboDryVariant,
    comboWetGrams,
    comboDryGrams,
    handleComboWetVariantSelect,
    handleComboDryVariantSelect,
    handleComboWetGramsChange,
    handleComboDryGramsChange,
    handleComboAutoBalance,
    targetKcal,
    totalKcal,
    showSummary,
    userModified,
  } = useDietPlan(activeCatId ?? null);

  const subtitleText = activeCat
    ? `${activeCat.name} · ${targetKcal ? `${Math.round(targetKcal)} kcal/day target` : '…'}`
    : 'Select a cat';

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
          <View style={{ padding: 16, gap: 12 }}>
            <DietTypeSelector value={dietType} onChange={handleDietTypeChange} />

            {/* ── WET only ── */}
            {dietType === 'WET' &&
              (wetVariant ? (
                <PortionCard
                  type="wet"
                  productName={wetVariant.food.name}
                  brandName={wetVariant.food.brand.name}
                  grams={wetGrams}
                  kcal={wetKcal ?? 0}
                  onGramsChange={handleWetGramsChange}
                  onChangeTapped={() => setPickerOpen('wet')}
                />
              ) : (
                <EmptySlot type="wet" onPress={() => setPickerOpen('wet')} />
              ))}

            {/* ── DRY only ── */}
            {dietType === 'DRY' &&
              (dryVariant ? (
                <PortionCard
                  type="dry"
                  productName={dryVariant.food.name}
                  brandName={dryVariant.food.brand.name}
                  grams={dryGrams}
                  kcal={dryKcal ?? 0}
                  onGramsChange={handleDryGramsChange}
                  onChangeTapped={() => setPickerOpen('dry')}
                />
              ) : (
                <EmptySlot type="dry" onPress={() => setPickerOpen('dry')} />
              ))}

            {/* ── COMBO ── */}
            {dietType === 'COMBO' &&
              (comboWetVariant ? (
                <PortionCard
                  type="wet"
                  productName={comboWetVariant.food.name}
                  brandName={comboWetVariant.food.brand.name}
                  grams={comboWetGrams}
                  kcal={wetKcal ?? 0}
                  onGramsChange={handleComboWetGramsChange}
                  onChangeTapped={() => setPickerOpen('combo-wet')}
                />
              ) : (
                <EmptySlot type="wet" onPress={() => setPickerOpen('combo-wet')} />
              ))}

            {dietType === 'COMBO' &&
              (comboDryVariant ? (
                <PortionCard
                  type="dry"
                  productName={comboDryVariant.food.name}
                  brandName={comboDryVariant.food.brand.name}
                  grams={comboDryGrams}
                  kcal={dryKcal ?? 0}
                  onGramsChange={handleComboDryGramsChange}
                  onChangeTapped={() => setPickerOpen('combo-dry')}
                />
              ) : (
                <EmptySlot type="dry" onPress={() => setPickerOpen('combo-dry')} />
              ))}

            {/* ── Summary ── */}
            {showSummary && (
              <SummaryCard
                wetKcal={dietType !== 'DRY' ? wetKcal : null}
                dryKcal={dietType !== 'WET' ? dryKcal : null}
                targetKcal={targetKcal!}
                totalKcal={totalKcal}
                showReset={userModified}
                onAutoBalance={
                  dietType === 'WET'
                    ? handleWetAutoBalance
                    : dietType === 'DRY'
                      ? handleDryAutoBalance
                      : handleComboAutoBalance
                }
              />
            )}
          </View>
        </ScrollView>
      )}

      {/* Pickers */}
      <FoodPicker
        label="Wet food"
        selected={wetVariant}
        foodTypeFilter="wet"
        onSelect={handleWetVariantSelect}
        visible={pickerOpen === 'wet'}
        onClose={() => setPickerOpen(null)}
      />
      <FoodPicker
        label="Dry food"
        selected={dryVariant}
        foodTypeFilter="dry"
        onSelect={handleDryVariantSelect}
        visible={pickerOpen === 'dry'}
        onClose={() => setPickerOpen(null)}
      />
      <FoodPicker
        label="Wet food"
        selected={comboWetVariant}
        foodTypeFilter="wet"
        onSelect={handleComboWetVariantSelect}
        visible={pickerOpen === 'combo-wet'}
        onClose={() => setPickerOpen(null)}
      />
      <FoodPicker
        label="Dry food"
        selected={comboDryVariant}
        foodTypeFilter="dry"
        onSelect={handleComboDryVariantSelect}
        visible={pickerOpen === 'combo-dry'}
        onClose={() => setPickerOpen(null)}
      />
    </View>
  );
}
