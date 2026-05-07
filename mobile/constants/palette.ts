import { Colors } from './theme';

export const PALETTE = [
  { bg: Colors.primaryContainer, accent: Colors.primary, text: Colors.onPrimaryContainer },
  { bg: Colors.secondaryContainer, accent: Colors.secondary, text: Colors.onSecondaryContainer },
  { bg: Colors.tertiaryContainer, accent: Colors.tertiary, text: Colors.onTertiaryContainer },
] as const;

export const getPalette = (index: number) => PALETTE[index % PALETTE.length];
