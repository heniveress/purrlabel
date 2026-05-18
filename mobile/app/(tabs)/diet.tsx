import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { Text, Button, ActivityIndicator } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';

import { Colors } from '@/constants/theme';
import { Fonts, FontSizes } from '@/constants/fonts';
import { ScreenHeader } from '@/components/ui/screen-header';
import { useCatStore } from '@/store/cat.store';
import { useDietStore, UpsertDietPlanBody } from '@/store/diet.store';
import { DietType, DietVariant } from '@/types/diet.types';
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

// ─── helpers ──────────────────────────────────────────────

function calcOptimalGrams(targetKcal: number, kcalPer100g: number): number {
  return Math.round((targetKcal / kcalPer100g) * 100);
}

function calcOptimalComboGrams(
  targetKcal: number,
  wetKcalPer100g: number,
  dryKcalPer100g: number
): { wetGrams: number; dryGrams: number } {
  // Split kcal 50/50 between wet and dry
  const halfKcal = targetKcal / 2;
  const wetGrams = Math.round((halfKcal / wetKcalPer100g) * 100);
  const wetActualKcal = Math.round((wetGrams / 100) * wetKcalPer100g);
  const remaining = Math.max(0, targetKcal - wetActualKcal);
  const dryGrams = Math.round((remaining / dryKcalPer100g) * 100);
  return { wetGrams, dryGrams };
}

// ─── screen ───────────────────────────────────────────────

export default function DietScreen() {
  const insets = useSafeAreaInsets();

  const catStore = useCatStore();
  const { activeCatId, cats } = catStore;
  const { plan, isLoading, error, fetchPlan, upsertPlan, clearPlan, clearError } = useDietStore();

  const activeCat = cats.find((c) => c.id === activeCatId);

  const [targetKcal, setTargetKcal] = useState<number | null>(null);
  const [dietType, setDietType] = useState<DietType>('WET');

  // Each tab has its own independent variant + grams + modified flag
  const [wetVariant, setWetVariant] = useState<DietVariant | null>(null);
  const [wetGrams, setWetGrams] = useState(0);
  const [wetUserModified, setWetUserModified] = useState(false);

  const [dryVariant, setDryVariant] = useState<DietVariant | null>(null);
  const [dryGrams, setDryGrams] = useState(0);
  const [dryUserModified, setDryUserModified] = useState(false);

  const [comboWetVariant, setComboWetVariant] = useState<DietVariant | null>(null);
  const [comboDryVariant, setComboDryVariant] = useState<DietVariant | null>(null);
  const [comboWetGrams, setComboWetGrams] = useState(0);
  const [comboDryGrams, setComboDryGrams] = useState(0);
  const [comboUserModified, setComboUserModified] = useState(false);

  const [pickerOpen, setPickerOpen] = useState<'wet' | 'dry' | 'combo-wet' | 'combo-dry' | null>(
    null
  );

  const debouncedUpsertRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initializedRef = useRef(false);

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
      initializedRef.current = false;
      loadForCat(activeCatId);
    }, [activeCatId, loadForCat, clearPlan])
  );

  // Sync plan → local state on fresh fetch only
  useEffect(() => {
    if (!plan) {
      setDietType('WET');
      setWetVariant(null);
      setDryVariant(null);
      setComboWetVariant(null);
      setComboDryVariant(null);
      setWetGrams(0);
      setDryGrams(0);
      setComboWetGrams(0);
      setComboDryGrams(0);
      setWetUserModified(false);
      setDryUserModified(false);
      setComboUserModified(false);
      initializedRef.current = false;
      return;
    }
    if (initializedRef.current) return;
    initializedRef.current = true;
    setDietType(plan.diet_type);
    // Populate all variant slots from plan
    setWetVariant(plan.wet_variant);
    setDryVariant(plan.dry_variant);
    setComboWetVariant(plan.wet_variant);
    setComboDryVariant(plan.dry_variant);
  }, [plan]);

  // Initialize grams after both plan and targetKcal are ready
  useEffect(() => {
    if (!plan || !targetKcal || !initializedRef.current) return;

    const wetKcalPer100g = plan.wet_variant?.food.kcal_per_100g
      ? parseFloat(plan.wet_variant.food.kcal_per_100g)
      : null;
    const dryKcalPer100g = plan.dry_variant?.food.kcal_per_100g
      ? parseFloat(plan.dry_variant.food.kcal_per_100g)
      : null;

    // WET tab — independent from combo
    if (plan.wet_variant && wetKcalPer100g) {
      const override =
        plan.diet_type === 'WET' && plan.wet_grams_override
          ? parseFloat(plan.wet_grams_override)
          : null;
      setWetGrams(override ?? calcOptimalGrams(targetKcal, wetKcalPer100g));
      setWetUserModified(!!override);
    }

    // DRY tab — independent from combo
    if (plan.dry_variant && dryKcalPer100g) {
      const override =
        plan.diet_type === 'DRY' && plan.dry_grams_override
          ? parseFloat(plan.dry_grams_override)
          : null;
      setDryGrams(override ?? calcOptimalGrams(targetKcal, dryKcalPer100g));
      setDryUserModified(!!override);
    }

    // COMBO tab
    if (wetKcalPer100g && dryKcalPer100g) {
      const wetOverride =
        plan.diet_type === 'COMBO' && plan.wet_grams_override
          ? parseFloat(plan.wet_grams_override)
          : null;
      const dryOverride =
        plan.diet_type === 'COMBO' && plan.dry_grams_override
          ? parseFloat(plan.dry_grams_override)
          : null;

      if (wetOverride !== null && dryOverride !== null) {
        setComboWetGrams(wetOverride);
        setComboDryGrams(dryOverride);
        setComboUserModified(true);
      } else {
        const { wetGrams: cw, dryGrams: cd } = calcOptimalComboGrams(
          targetKcal,
          wetKcalPer100g,
          dryKcalPer100g
        );
        setComboWetGrams(cw);
        setComboDryGrams(cd);
        setComboUserModified(false);
      }
    }
  }, [plan, targetKcal]);

  // Cleanup debounce on unmount
  useEffect(
    () => () => {
      if (debouncedUpsertRef.current) clearTimeout(debouncedUpsertRef.current);
    },
    []
  );

  // ─── derived values for the active tab ───────────────────

  const wetKcal = (() => {
    if (dietType === 'WET') {
      return wetVariant?.food.kcal_per_100g && wetGrams > 0
        ? Math.round((wetGrams / 100) * parseFloat(wetVariant.food.kcal_per_100g))
        : null;
    }
    if (dietType === 'COMBO') {
      return comboWetVariant?.food.kcal_per_100g && comboWetGrams > 0
        ? Math.round((comboWetGrams / 100) * parseFloat(comboWetVariant.food.kcal_per_100g))
        : null;
    }
    return null;
  })();

  const dryKcal = (() => {
    if (dietType === 'DRY') {
      return dryVariant?.food.kcal_per_100g && dryGrams > 0
        ? Math.round((dryGrams / 100) * parseFloat(dryVariant.food.kcal_per_100g))
        : null;
    }
    if (dietType === 'COMBO') {
      return comboDryVariant?.food.kcal_per_100g && comboDryGrams > 0
        ? Math.round((comboDryGrams / 100) * parseFloat(comboDryVariant.food.kcal_per_100g))
        : null;
    }
    return null;
  })();

  const totalKcal = (wetKcal ?? 0) + (dryKcal ?? 0);

  const userModified =
    dietType === 'WET' ? wetUserModified : dietType === 'DRY' ? dryUserModified : comboUserModified;

  const showSummary = targetKcal !== null && totalKcal > 0;

  // ─── debounced save ───────────────────────────────────────

  const debouncedUpsert = (partial: Partial<UpsertDietPlanBody>) => {
    if (debouncedUpsertRef.current) clearTimeout(debouncedUpsertRef.current);
    debouncedUpsertRef.current = setTimeout(() => {
      if (!activeCatId) return;
      upsertPlan(activeCatId, { dietType, ...partial });
    }, 600);
  };

  // ─── handlers ─────────────────────────────────────────────

  const handleDietTypeChange = (type: DietType) => {
    setDietType(type);
    if (!activeCatId) return;
    upsertPlan(activeCatId, { dietType: type });
  };

  // WET tab handlers
  const handleWetVariantSelect = (variant: DietVariant) => {
    setWetVariant(variant);
    const kcalPer100g = variant.food.kcal_per_100g ? parseFloat(variant.food.kcal_per_100g) : null;
    if (targetKcal && kcalPer100g) {
      setWetGrams(calcOptimalGrams(targetKcal, kcalPer100g));
      setWetUserModified(false);
    }
    if (activeCatId) upsertPlan(activeCatId, { dietType, wetVariantId: variant.id });
  };

  const handleWetGramsChange = (val: number) => {
    setWetGrams(val);
    setWetUserModified(true);
    debouncedUpsert({ wetGramsOverride: val });
  };

  const handleWetAutoBalance = () => {
    if (!targetKcal || !wetVariant?.food.kcal_per_100g) return;
    const newGrams = calcOptimalGrams(targetKcal, parseFloat(wetVariant.food.kcal_per_100g));
    setWetGrams(newGrams);
    setWetUserModified(false);
    if (activeCatId) upsertPlan(activeCatId, { dietType, wetGramsOverride: newGrams });
  };

  // DRY tab handlers
  const handleDryVariantSelect = (variant: DietVariant) => {
    setDryVariant(variant);
    const kcalPer100g = variant.food.kcal_per_100g ? parseFloat(variant.food.kcal_per_100g) : null;
    if (targetKcal && kcalPer100g) {
      setDryGrams(calcOptimalGrams(targetKcal, kcalPer100g));
      setDryUserModified(false);
    }
    if (activeCatId) upsertPlan(activeCatId, { dietType, dryVariantId: variant.id });
  };

  const handleDryGramsChange = (val: number) => {
    setDryGrams(val);
    setDryUserModified(true);
    debouncedUpsert({ dryGramsOverride: val });
  };

  const handleDryAutoBalance = () => {
    if (!targetKcal || !dryVariant?.food.kcal_per_100g) return;
    const newGrams = calcOptimalGrams(targetKcal, parseFloat(dryVariant.food.kcal_per_100g));
    setDryGrams(newGrams);
    setDryUserModified(false);
    if (activeCatId) upsertPlan(activeCatId, { dietType, dryGramsOverride: newGrams });
  };

  // COMBO tab handlers
  const handleComboWetVariantSelect = (variant: DietVariant) => {
    setComboWetVariant(variant);
    const wetKcalPer100g = variant.food.kcal_per_100g
      ? parseFloat(variant.food.kcal_per_100g)
      : null;
    const dryKcalPer100g = comboDryVariant?.food.kcal_per_100g
      ? parseFloat(comboDryVariant.food.kcal_per_100g)
      : null;
    if (targetKcal && wetKcalPer100g && dryKcalPer100g) {
      const { wetGrams: cw, dryGrams: cd } = calcOptimalComboGrams(
        targetKcal,
        wetKcalPer100g,
        dryKcalPer100g
      );
      setComboWetGrams(cw);
      setComboDryGrams(cd);
    } else if (targetKcal && wetKcalPer100g) {
      setComboWetGrams(calcOptimalGrams(targetKcal, wetKcalPer100g));
    }
    setComboUserModified(false);
    if (activeCatId) upsertPlan(activeCatId, { dietType, wetVariantId: variant.id });
  };

  const handleComboDryVariantSelect = (variant: DietVariant) => {
    setComboDryVariant(variant);
    const wetKcalPer100g = comboWetVariant?.food.kcal_per_100g
      ? parseFloat(comboWetVariant.food.kcal_per_100g)
      : null;
    const dryKcalPer100g = variant.food.kcal_per_100g
      ? parseFloat(variant.food.kcal_per_100g)
      : null;
    if (targetKcal && wetKcalPer100g && dryKcalPer100g) {
      const { wetGrams: cw, dryGrams: cd } = calcOptimalComboGrams(
        targetKcal,
        wetKcalPer100g,
        dryKcalPer100g
      );
      setComboWetGrams(cw);
      setComboDryGrams(cd);
    } else if (targetKcal && dryKcalPer100g) {
      setComboDryGrams(calcOptimalGrams(targetKcal, dryKcalPer100g));
    }
    setComboUserModified(false);
    if (activeCatId) upsertPlan(activeCatId, { dietType, dryVariantId: variant.id });
  };

  const handleComboWetGramsChange = (val: number) => {
    setComboWetGrams(val);
    setComboUserModified(true);
    debouncedUpsert({ wetGramsOverride: val, dryGramsOverride: comboDryGrams });
  };

  const handleComboDryGramsChange = (val: number) => {
    setComboDryGrams(val);
    setComboUserModified(true);
    debouncedUpsert({ wetGramsOverride: comboWetGrams, dryGramsOverride: val });
  };

  const handleComboAutoBalance = () => {
    if (!targetKcal) return;
    const wetKcalPer100g = comboWetVariant?.food.kcal_per_100g
      ? parseFloat(comboWetVariant.food.kcal_per_100g)
      : null;
    const dryKcalPer100g = comboDryVariant?.food.kcal_per_100g
      ? parseFloat(comboDryVariant.food.kcal_per_100g)
      : null;
    if (!wetKcalPer100g || !dryKcalPer100g) return;
    const { wetGrams: cw, dryGrams: cd } = calcOptimalComboGrams(
      targetKcal,
      wetKcalPer100g,
      dryKcalPer100g
    );
    setComboWetGrams(cw);
    setComboDryGrams(cd);
    setComboUserModified(false);
    if (activeCatId)
      upsertPlan(activeCatId, { dietType, wetGramsOverride: cw, dryGramsOverride: cd });
  };

  // ─── render ───────────────────────────────────────────────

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
