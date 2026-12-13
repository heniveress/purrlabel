import { Text } from 'react-native';

import { Colors } from '@/constants/theme';
import { Fonts, FontSizes } from '@/constants/fonts';

export function IntegrityWarning({ signatureValid }: { signatureValid?: boolean }) {
  if (signatureValid !== false) return null;
  return (
    <Text
      style={{ ...Fonts.semiBold, fontSize: FontSizes.caption, color: Colors.error, marginTop: 4 }}
    >
      Analysis integrity check failed
    </Text>
  );
}
