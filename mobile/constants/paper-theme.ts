import { MD3LightTheme, configureFonts } from 'react-native-paper';

import { Colors } from './theme';
import { Fonts } from './fonts';

const fontConfig = {
  displayLarge: Fonts.bold,
  displayMedium: Fonts.bold,
  displaySmall: Fonts.bold,
  headlineLarge: Fonts.bold,
  headlineMedium: Fonts.semiBold,
  headlineSmall: Fonts.semiBold,
  titleLarge: Fonts.semiBold,
  titleMedium: Fonts.semiBold,
  titleSmall: Fonts.medium,
  bodyLarge: Fonts.regular,
  bodyMedium: Fonts.regular,
  bodySmall: Fonts.regular,
  labelLarge: Fonts.semiBold,
  labelMedium: Fonts.medium,
  labelSmall: Fonts.medium,
} as any;

export const paperTheme = {
  ...MD3LightTheme,
  // roundness: 0,
  fonts: configureFonts({ config: fontConfig }),
  colors: {
    ...MD3LightTheme.colors,
    primary: Colors.primary,
    primaryContainer: Colors.primaryContainer,
    onPrimary: Colors.onSurface,
    onPrimaryContainer: Colors.onPrimaryContainer,
    secondary: Colors.secondary,
    secondaryContainer: Colors.secondaryContainer,
    onSecondary: Colors.onSecondary,
    onSecondaryContainer: Colors.onSecondaryContainer,
    tertiary: Colors.tertiary,
    tertiaryContainer: Colors.tertiaryContainer,
    onTertiary: Colors.onTertiary,
    onTertiaryContainer: Colors.onTertiaryContainer,
    surface: Colors.surface,
    surfaceVariant: Colors.surfaceContainerHigh,
    onSurface: Colors.onSurface,
    onSurfaceVariant: Colors.onSurfaceVariant,
    outline: Colors.outline,
    outlineVariant: Colors.outlineVariant,
    error: Colors.error,
    errorContainer: Colors.errorContainer,
    onError: Colors.onError,
    onErrorContainer: Colors.onErrorContainer,
    background: Colors.surfaceContainerLow,
    elevation: {
      level0: 'transparent',
      level1: Colors.surfaceContainerLowest,
      level2: Colors.surfaceContainerLow,
      level3: Colors.surfaceContainer,
      level4: Colors.surfaceContainerHigh,
      level5: Colors.surfaceContainerHighest,
    },
  },
};
