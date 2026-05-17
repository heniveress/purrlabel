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
  label: 12,    // was 11 — section labels, tags, field labels
  caption: 13,  // was 12 — notes, captions, secondary text
  body: 14,     // was 13 — body text, list items
  input: 15,    // was 14 — input fields
  action: 16,   // was 15 — buttons, primary actions
  callout: 17,  // was 16 — callouts, medium emphasis
  title: 18,    // was 17 — component titles
  display: 19,  // was 18 — display text
  header: 21,   // was 20 — navigation headers
} as const;
