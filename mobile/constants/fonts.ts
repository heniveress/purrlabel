export {
  Nunito_400Regular,
  Nunito_500Medium,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
} from '@expo-google-fonts/nunito';

export const Fonts = {
  regular: { fontFamily: 'Nunito_400Regular', fontWeight: '400' as const },
  medium: { fontFamily: 'Nunito_500Medium', fontWeight: '500' as const },
  semiBold: { fontFamily: 'Nunito_600SemiBold', fontWeight: '600' as const },
  bold: { fontFamily: 'Nunito_700Bold', fontWeight: '700' as const },
  extraBold: { fontFamily: 'Nunito_800ExtraBold', fontWeight: '800' as const },
  black: { fontFamily: 'Nunito_900Black', fontWeight: '900' as const },
} as const;
