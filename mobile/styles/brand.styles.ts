import { Colors } from '@/constants/theme';
import { Fonts, FontSizes } from '@/constants/fonts';
import { cardStyle as baseCardStyle } from '@/styles/scan.styles';

export const cardStyle = { ...baseCardStyle, padding: 14 } as const;

export const badgeBase = {
  borderRadius: 6,
  paddingHorizontal: 7,
  paddingVertical: 2,
  ...Fonts.bold,
  fontSize: FontSizes.label,
} as const;

export const circularBtn = {
  width: 40,
  height: 40,
  borderRadius: 20,
  backgroundColor: 'rgba(255,254,238,0.12)',
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
};

export const sectionLabel = {
  fontSize: FontSizes.label,
  ...Fonts.extraBold,
  color: Colors.outline,
  marginBottom: 8,
  textTransform: 'uppercase' as const,
  letterSpacing: 0.6,
};

export const fieldLabel = {
  fontSize: FontSizes.label,
  ...Fonts.extraBold,
  color: Colors.outline,
  marginBottom: 4,
  textTransform: 'uppercase' as const,
  letterSpacing: 0.5,
};

export const inputStyle = {
  backgroundColor: Colors.surfaceContainerLow,
  borderRadius: 10,
  paddingHorizontal: 13,
  paddingVertical: 11,
  fontSize: FontSizes.input,
  ...Fonts.semiBold,
  color: Colors.onSurface,
};

export const detailsCard = {
  backgroundColor: Colors.surfaceContainerLowest,
  borderRadius: 16,
  padding: 16,
  borderWidth: 1.5,
  borderColor: Colors.outlineVariant,
  gap: 16,
};

export const errorText = {
  fontSize: FontSizes.label,
  color: Colors.error,
  ...Fonts.regular,
  marginTop: 4,
};

export const chipBase = {
  borderRadius: 20,
  paddingHorizontal: 14,
  paddingVertical: 6,
  ...Fonts.bold,
  fontSize: FontSizes.label,
} as const;

export const inactiveChip = {
  backgroundColor: 'rgba(69,60,52,0.09)',
  color: Colors.onSurfaceVariant,
} as const;
