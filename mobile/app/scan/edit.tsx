import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MlkitOcr from 'react-native-mlkit-ocr';

import { Colors } from '@/constants/theme';
import { Fonts, FontSizes } from '@/constants/fonts';

export default function EditScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { imageUri } = useLocalSearchParams<{ imageUri: string }>();
  const [loading, setLoading] = useState(false);

  const handleContinue = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const blocks = await MlkitOcr.detectFromUri(imageUri);
      const ocrText = blocks.map((b) => b.text).join('\n');
      router.replace({ pathname: '/scan/confirm', params: { ocrText } } as any);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <Image
        source={{ uri: imageUri }}
        style={{ flex: 1, width: '100%', resizeMode: 'contain', backgroundColor: '#000' }}
      />

      <View
        style={{
          position: 'absolute',
          top: insets.top + 12,
          left: 16,
          right: 16,
          zIndex: 10,
          backgroundColor: 'transparent',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <Pressable
          onPress={() => router.back()}
          style={{
            backgroundColor: Colors.onSurface,
            borderRadius: 20,
            paddingHorizontal: 16,
            paddingVertical: 8,
          }}
        >
          <Text style={{ fontSize: FontSizes.input, ...Fonts.bold, color: Colors.surface }}>
            Retake
          </Text>
        </Pressable>

        <Pressable
          onPress={handleContinue}
          style={{
            backgroundColor: Colors.primary,
            borderRadius: 20,
            paddingHorizontal: 16,
            paddingVertical: 8,
            minWidth: 90,
            alignItems: 'center',
          }}
        >
          {loading ? (
            <ActivityIndicator size="small" color={Colors.onPrimary} />
          ) : (
            <Text style={{ fontSize: FontSizes.input, ...Fonts.bold, color: Colors.onPrimary }}>
              Continue
            </Text>
          )}
        </Pressable>
      </View>

      <View
        style={{
          backgroundColor: Colors.onSurface,
          paddingHorizontal: 20,
          paddingTop: 14,
          paddingBottom: insets.bottom + 16,
          alignItems: 'center',
        }}
      >
        <Text
          style={{
            fontSize: FontSizes.caption,
            ...Fonts.semiBold,
            color: Colors.outlineVariant,
            textAlign: 'center',
          }}
        >
          Make sure the ingredient list is fully visible and in focus
        </Text>
      </View>
    </View>
  );
}
