import {
  Nunito_400Regular,
  Nunito_500Medium,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
} from '@expo-google-fonts/nunito';

export const fontAssets = {
  Nunito_400Regular,
  Nunito_500Medium,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
};

export const Fonts = {
  regular: { fontFamily: 'Nunito_400Regular' },
  medium: { fontFamily: 'Nunito_500Medium' },
  semiBold: { fontFamily: 'Nunito_600SemiBold' },
  bold: { fontFamily: 'Nunito_700Bold' },
  extraBold: { fontFamily: 'Nunito_800ExtraBold' },
  black: { fontFamily: 'Nunito_900Black' },
} as const;

export const FontSizes = {
  label: 12,
  caption: 13,
  body: 14,
  input: 15,
  action: 16,
  callout: 17,
  title: 18,
  display: 19,
  header: 21,
} as const;
