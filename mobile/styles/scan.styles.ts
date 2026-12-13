import { Colors } from '@/constants/theme';
import { IngredientEvaluation } from '@/types/scan';

export const EVAL_TAG: Record<
  IngredientEvaluation,
  { bg: string; border: string; text: string; symbol: string }
> = {
  GOOD: {
    bg: `${Colors.primary}28`,
    border: Colors.primary,
    text: Colors.onPrimaryContainer,
    symbol: '✓',
  },
  OK: {
    bg: `${Colors.secondary}45`,
    border: Colors.secondary,
    text: Colors.onSecondaryContainer,
    symbol: '~',
  },
  BAD: {
    bg: `${Colors.tertiary}45`,
    border: Colors.tertiary,
    text: Colors.onTertiaryContainer,
    symbol: '✗',
  },
  DANGEROUS: {
    bg: `${Colors.error}28`,
    border: Colors.error,
    text: Colors.onErrorContainer,
    symbol: '!',
  },
  NEUTRAL: {
    bg: 'rgba(69,60,52,0.08)',
    border: 'rgba(69,60,52,0.2)',
    text: Colors.onSurfaceVariant,
    symbol: '·',
  },
};

export const cardStyle = {
  backgroundColor: Colors.surfaceContainerLowest,
  borderRadius: 18,
  shadowColor: Colors.onSurface,
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.09,
  shadowRadius: 7,
  elevation: 3,
} as const;
