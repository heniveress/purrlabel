import { View } from 'react-native';
import { Surface, Text } from 'react-native-paper';
import { Image } from 'expo-image';

import { Colors } from '@/constants/theme';
import { Fonts } from '@/constants/fonts';
import { Cat } from '@/types/cat';
import { formatAge, ACTIVITY_LABELS, GENDER_SYMBOL } from '@/utils/cat.utils';
import { PALETTE } from '@/constants/palette';

type Props = {
  cat: Cat;
  index: number;
  kcal?: number;
};

export default function CatCard({ cat, index, kcal }: Props) {
  const palette = PALETTE[index % 3];

  const infoLine = [
    GENDER_SYMBOL[cat.gender],
    formatAge(cat.birth_date),
    `${cat.weight_kg} kg`,
    cat.is_neutered ? 'Sterilized' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Surface style={{ borderRadius: 18, padding: 14 }} elevation={1}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <View
          style={{
            width: 62,
            height: 62,
            borderRadius: 31,
            backgroundColor: palette.bg,
            borderWidth: 3,
            borderColor: palette.accent,
            overflow: 'hidden',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          {cat.image_url ? (
            <Image
              source={{ uri: cat.image_url }}
              style={{ width: '100%', height: '100%' }}
              contentFit="cover"
            />
          ) : (
            <Text style={{ fontSize: 26, color: palette.text, lineHeight: 34, ...Fonts.black }}>
              {cat.name.charAt(0).toUpperCase()}
            </Text>
          )}
        </View>

        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 20, color: Colors.onSurface, ...Fonts.black }}>{cat.name}</Text>
          <Text
            style={{
              fontSize: 11,
              color: Colors.onSurfaceVariant,
              ...Fonts.semiBold,
              marginTop: 1,
            }}
          >
            {infoLine}
          </Text>
          <View style={{ flexDirection: 'row', gap: 5, marginTop: 7, flexWrap: 'wrap' }}>
            <View
              style={{
                backgroundColor: Colors.primaryContainer,
                paddingHorizontal: 8,
                paddingVertical: 3,
                borderRadius: 8,
              }}
            >
              <Text style={{ fontSize: 10, color: Colors.onPrimaryContainer, ...Fonts.extraBold }}>
                {ACTIVITY_LABELS[cat.activity_level]}
              </Text>
            </View>
            {cat.breed ? (
              <View
                style={{
                  backgroundColor: Colors.secondaryContainer,
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                  borderRadius: 8,
                }}
              >
                <Text
                  style={{ fontSize: 10, color: Colors.onSecondaryContainer, ...Fonts.extraBold }}
                >
                  {cat.breed}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        {kcal != null ? (
          <View style={{ alignItems: 'flex-end', flexShrink: 0 }}>
            <Text
              style={{
                fontSize: 10,
                color: Colors.onSurfaceVariant,
                ...Fonts.bold,
                letterSpacing: 0.5,
              }}
            >
              DAILY
            </Text>
            <Text style={{ fontSize: 22, color: Colors.onSurface, ...Fonts.black, lineHeight: 26 }}>
              {kcal}
            </Text>
            <Text style={{ fontSize: 10, color: Colors.onSurfaceVariant, ...Fonts.semiBold }}>
              kcal/day
            </Text>
          </View>
        ) : null}
      </View>
    </Surface>
  );
}
