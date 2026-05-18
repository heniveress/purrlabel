import { DietType } from '@/types/diet.types';

export function resolveWetGrams(wetGramsOverride: number | null, variantSizeG: number): number {
  if (wetGramsOverride !== null) return wetGramsOverride;
  return variantSizeG <= 100 ? variantSizeG : 100;
}

export function calcDietPortions(params: {
  dietType: DietType;
  targetKcal: number;
  wetKcalPer100g: number | null;
  dryKcalPer100g: number | null;
  wetGramsOverride: number | null;
  wetVariantSizeG: number | null;
}): {
  wetGrams: number | null;
  dryGrams: number | null;
  wetKcal: number | null;
  dryKcal: number | null;
  totalKcal: number;
} | null {
  const {
    dietType,
    targetKcal,
    wetKcalPer100g,
    dryKcalPer100g,
    wetGramsOverride,
    wetVariantSizeG,
  } = params;

  if (dietType === 'WET') {
    if (!wetKcalPer100g) return null;
    const wetGrams = (targetKcal / wetKcalPer100g) * 100;
    const wetKcal = (wetGrams / 100) * wetKcalPer100g;
    return { wetGrams, dryGrams: null, wetKcal, dryKcal: null, totalKcal: wetKcal };
  }

  if (dietType === 'DRY') {
    if (!dryKcalPer100g) return null;
    const dryGrams = (targetKcal / dryKcalPer100g) * 100;
    const dryKcal = (dryGrams / 100) * dryKcalPer100g;
    return { wetGrams: null, dryGrams, wetKcal: null, dryKcal, totalKcal: dryKcal };
  }

  // COMBO
  if (!wetKcalPer100g || !dryKcalPer100g || wetVariantSizeG === null) return null;
  const wetGrams = resolveWetGrams(wetGramsOverride, wetVariantSizeG);
  const wetKcal = (wetGrams / 100) * wetKcalPer100g;
  const remainingKcal = targetKcal - wetKcal;
  const dryGrams = remainingKcal > 0 ? (remainingKcal / dryKcalPer100g) * 100 : 0;
  const dryKcal = (dryGrams / 100) * dryKcalPer100g;
  return { wetGrams, dryGrams, wetKcal, dryKcal, totalKcal: wetKcal + dryKcal };
}

export function formatGrams(grams: number): string {
  return `${Math.round(grams)}g`;
}

export function hasKcal(kcalPer100g: string | null): boolean {
  return kcalPer100g !== null && !isNaN(parseFloat(kcalPer100g));
}

export function calcOptimalGrams(targetKcal: number, kcalPer100g: number): number {
  return Math.round((targetKcal / kcalPer100g) * 100);
}

export function calcOptimalComboGrams(
  targetKcal: number,
  wetKcalPer100g: number,
  dryKcalPer100g: number
): { wetGrams: number; dryGrams: number } {
  const halfKcal = targetKcal / 2;
  const wetGrams = Math.round((halfKcal / wetKcalPer100g) * 100);
  const wetActualKcal = Math.round((wetGrams / 100) * wetKcalPer100g);
  const remaining = Math.max(0, targetKcal - wetActualKcal);
  const dryGrams = Math.round((remaining / dryKcalPer100g) * 100);
  return { wetGrams, dryGrams };
}
