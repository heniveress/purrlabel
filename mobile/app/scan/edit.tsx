import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MlkitOcr from 'react-native-mlkit-ocr';
import { MaterialIcons } from '@expo/vector-icons';

import { Colors } from '@/constants/theme';
import { Fonts, FontSizes } from '@/constants/fonts';

export default function EditScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { imageUri } = useLocalSearchParams<{ imageUri: string }>();

  const [currentUri, setCurrentUri] = useState(imageUri);
  const [processing, setProcessing] = useState(false);

  const handleRotate = async (degrees: 90 | -90) => {
    setProcessing(true);
    try {
      const ref = await ImageManipulator.manipulate(currentUri).rotate(degrees).renderAsync();
      const result = await ref.saveAsync({ compress: 0.9, format: SaveFormat.JPEG });
      ref.release();
      setCurrentUri(result.uri);
    } finally {
      setProcessing(false);
    }
  };

  const handleContinue = async () => {
    if (processing) return;
    setProcessing(true);
    try {
      const blocks = await MlkitOcr.detectFromUri(currentUri);
      const ocrText = blocks.map((b) => b.text).join('\n');
      router.replace({ pathname: '/scan/confirm', params: { ocrText } } as any);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <View style={{ flex: 1 }}>
        <Image
          source={{ uri: currentUri }}
          style={{ flex: 1, width: '100%', backgroundColor: '#000' }}
          contentFit="contain"
        />
      </View>

      <View
        style={{
          position: 'absolute',
          top: insets.top + 12,
          left: 16,
          right: 16,
          zIndex: 10,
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
          disabled={processing}
          style={{
            backgroundColor: Colors.primary,
            borderRadius: 20,
            paddingHorizontal: 16,
            paddingVertical: 8,
            minWidth: 90,
            alignItems: 'center',
          }}
        >
          {processing ? (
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
          gap: 10,
        }}
      >
        <View style={{ flexDirection: 'row', gap: 24, alignItems: 'center' }}>
          <Pressable
            onPress={() => handleRotate(-90)}
            disabled={processing}
            style={{ padding: 8, opacity: processing ? 0.4 : 1 }}
          >
            <MaterialIcons name="rotate-left" size={28} color={Colors.surface} />
          </Pressable>

          <Pressable
            onPress={() => handleRotate(90)}
            disabled={processing}
            style={{ padding: 8, opacity: processing ? 0.4 : 1 }}
          >
            <MaterialIcons name="rotate-right" size={28} color={Colors.surface} />
          </Pressable>
        </View>

        <Text
          style={{
            fontSize: FontSizes.caption,
            ...Fonts.semiBold,
            color: Colors.outlineVariant,
            textAlign: 'center',
          }}
        >
          Rotate if the label appears sideways, then tap Continue
        </Text>
      </View>
    </View>
  );
}
