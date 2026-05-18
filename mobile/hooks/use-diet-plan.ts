import { useState, useEffect, useCallback, useRef } from 'react';
import { useFocusEffect } from 'expo-router';

import { useCatStore } from '@/store/cat.store';
import { useDietStore, UpsertDietPlanBody } from '@/store/diet.store';
import { DietType, DietVariant } from '@/types/diet.types';
import { calcOptimalGrams, calcOptimalComboGrams } from '@/utils/diet.utils';

export function useDietPlan(activeCatId: number | null) {
  const catStore = useCatStore();
  const { plan, isLoading, error, fetchPlan, upsertPlan, clearPlan, clearError } = useDietStore();

  const [targetKcal, setTargetKcal] = useState<number | null>(null);
  const [dietType, setDietType] = useState<DietType>('WET');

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

    if (plan.wet_variant && wetKcalPer100g) {
      const override =
        plan.diet_type === 'WET' && plan.wet_grams_override
          ? parseFloat(plan.wet_grams_override)
          : null;
      setWetGrams(override ?? calcOptimalGrams(targetKcal, wetKcalPer100g));
      setWetUserModified(!!override);
    }

    if (plan.dry_variant && dryKcalPer100g) {
      const override =
        plan.diet_type === 'DRY' && plan.dry_grams_override
          ? parseFloat(plan.dry_grams_override)
          : null;
      setDryGrams(override ?? calcOptimalGrams(targetKcal, dryKcalPer100g));
      setDryUserModified(!!override);
    }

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

  // ─── derived values ───────────────────────────────────────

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

  return {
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
  };
}
