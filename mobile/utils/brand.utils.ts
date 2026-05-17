import { Colors } from '@/constants/theme';
import { EVAL_TAG } from '@/styles/scan.styles';
import { FOOD_TYPES, FoodType } from '@/types/food';

export function verdictForScore(score: number) {
  if (score >= 7) return { text: 'Recommended', textColor: Colors.onPrimaryContainer };
  if (score >= 4) return { text: 'Acceptable', textColor: Colors.onSecondaryContainer };
  return { text: 'Not Recommended', textColor: Colors.onTertiaryContainer };
}

export function scoreBg(score: number | null) {
  if (score === null) return Colors.surfaceContainerHigh;
  if (score >= 7) return Colors.primaryContainer;
  if (score >= 4) return Colors.secondaryContainer;
  return Colors.tertiaryContainer;
}

export function typeBadge(type: FoodType) {
  if (type.startsWith('WET'))
    return { bg: Colors.primaryContainer, color: Colors.onPrimaryContainer };
  if (type.startsWith('DRY'))
    return { bg: Colors.tertiaryContainer, color: Colors.onTertiaryContainer };
  return { bg: Colors.surfaceContainerHigh, color: Colors.onSurfaceVariant };
}

export function typeLabel(type: FoodType) {
  return FOOD_TYPES.find((ft) => ft.value === type)?.label ?? type;
}

export function evalTag(evaluation: string | null) {
  return (evaluation ? EVAL_TAG[evaluation as keyof typeof EVAL_TAG] : null) ?? EVAL_TAG.NEUTRAL;
}
