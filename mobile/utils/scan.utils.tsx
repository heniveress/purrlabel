import { Text, View } from 'react-native';
import { Circle, Svg } from 'react-native-svg';

import { Colors } from '@/constants/theme';
import { Fonts } from '@/constants/fonts';
import { IngredientEvaluation, ScoreBadge } from '@/types/scan';

export function scoreColor(score: number): string {
  if (score >= 7) return Colors.primary;
  if (score >= 4) return Colors.secondary;
  return Colors.tertiary;
}

export const BADGE_VERDICT: Record<ScoreBadge, string> = {
  Bad: 'Poor Quality ⚠️',
  OK: 'Decent Choice 👍',
  Great: 'Excellent Choice! 🎉',
};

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
    symbol: '☠',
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

export function relativeDate(isoDate: string): string {
  const days = Math.floor((Date.now() - new Date(isoDate).getTime()) / 86_400_000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return `${days} days ago`;
}

export function ScoreRing({
  score,
  size,
  strokeWidth,
}: {
  score: number;
  size: number;
  strokeWidth: number;
}) {
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const filled = circ * (score / 10);
  const color = scoreColor(score);

  return (
    <View style={{ width: size, height: size, flexShrink: 0 }}>
      <View style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Svg width={size} height={size}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="rgba(69,60,52,0.1)"
            strokeWidth={strokeWidth}
          />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeDasharray={[filled, circ - filled]}
            strokeLinecap="round"
          />
        </Svg>
      </View>
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text
          style={{
            fontSize: Math.round(size * 0.29),
            ...Fonts.black,
            color: Colors.onSurface,
            lineHeight: Math.round(size * 0.32),
          }}
        >
          {score}
        </Text>
        <Text
          style={{
            fontSize: Math.round(size * 0.14),
            ...Fonts.semiBold,
            color: Colors.onSurfaceVariant,
            lineHeight: Math.round(size * 0.2),
          }}
        >
          / 10
        </Text>
      </View>
    </View>
  );
}
