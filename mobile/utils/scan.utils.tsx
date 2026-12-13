import { Text, View } from 'react-native';
import { Circle, Svg } from 'react-native-svg';

import { Colors } from '@/constants/theme';
import { Fonts } from '@/constants/fonts';
import { InfoCard, ScanResult, ScoreBadge } from '@/types/scan';

export function scoreColor(score: number): string {
  if (score >= 7) return Colors.primary;
  if (score >= 4) return Colors.secondary;
  return Colors.tertiary;
}

export const BADGE_VERDICT: Record<ScoreBadge, string> = {
  Bad: 'Poor Quality',
  OK: 'Decent Choice',
  Great: 'Excellent Choice!',
};

export function relativeDate(isoDate: string): string {
  const days = Math.floor((Date.now() - new Date(isoDate).getTime()) / 86_400_000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return `${days} days ago`;
}

export function scoreStyle(score: number | null): { bg: string; text: string } | null {
  if (score === null) return null;
  if (score >= 7) return { bg: Colors.primary, text: Colors.onPrimary };
  if (score >= 5) return { bg: Colors.secondary, text: Colors.onSecondary };
  return { bg: Colors.tertiary, text: Colors.onTertiary };
}

// Analyses saved before the prompt fix start some texts with a warning emoji.
const LEADING_EMOJI = /^(?:[\u2300-\u27BF\u2B00-\u2BFF\u{1F000}-\u{1FAFF}]\uFE0F?\s*)+/u;

export function stripLeadingEmoji(text: string): string {
  return text.replace(LEADING_EMOJI, '');
}

export function buildInfoCards(data: ScanResult): InfoCard[] {
  return [
    data.allergyWarning
      ? {
          key: 'allergy',
          icon: 'alert-octagon-outline',
          title: 'Allergy warning',
          text: stripLeadingEmoji(data.allergyWarning),
          bg: Colors.tertiaryContainer,
          border: Colors.tertiary,
        }
      : null,
    data.ingredientSplittingDetected
      ? {
          key: 'splitting',
          icon: 'alert-outline',
          title: 'Ingredient splitting detected',
          text: 'This product may be splitting ingredients to make meat appear higher on the list. The actual meat content could be lower than it seems.',
          bg: Colors.secondaryContainer,
          border: Colors.secondary,
        }
      : null,
    data.longTermWarning
      ? {
          key: 'longterm',
          icon: 'clock-alert-outline',
          title: 'Long-term note',
          text: stripLeadingEmoji(data.longTermWarning),
          bg: Colors.secondaryContainer,
          border: Colors.secondary,
        }
      : null,
    data.feedingGuideline
      ? {
          key: 'feeding',
          icon: 'clipboard-text-outline',
          title: 'Feeding guideline',
          text: stripLeadingEmoji(data.feedingGuideline),
          bg: Colors.primaryContainer,
          border: Colors.primary,
        }
      : null,
    data.priceValueLabel
      ? {
          key: 'price',
          icon: 'cash',
          title: 'Price value',
          text: data.priceValueLabel,
          bg: Colors.surfaceContainerHigh,
          border: Colors.outlineVariant,
        }
      : null,
  ].filter((c): c is InfoCard => c !== null);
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
