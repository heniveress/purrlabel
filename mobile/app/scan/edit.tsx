import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, LayoutChangeEvent, Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MlkitOcr from 'react-native-mlkit-ocr';
import { MaterialIcons } from '@expo/vector-icons';

import { Colors } from '@/constants/theme';
import { Fonts, FontSizes } from '@/constants/fonts';
import { CropOverlay, CropOverlayRef } from '@/components/crop-overlay';

export default function EditScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { imageUri } = useLocalSearchParams<{ imageUri: string }>();

  const [currentUri, setCurrentUri] = useState(imageUri);
  const [imageNaturalSize, setImageNaturalSize] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [containerSize, setContainerSize] = useState<{ width: number; height: number } | null>(
    null
  );
  const [cropMode, setCropMode] = useState(false);
  const [processing, setProcessing] = useState(false);

  const cropRef = useRef<CropOverlayRef>(null);

  const handleImageLoad = (e: { source: { width: number; height: number } }) => {
    setImageNaturalSize({ width: e.source.width, height: e.source.height });
  };

  const handleContainerLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setContainerSize({ width, height });
  };

  const handleRotate = async (degrees: 90 | -90) => {
    setProcessing(true);
    try {
      const ref = await ImageManipulator.manipulate(currentUri).rotate(degrees).renderAsync();
      const result = await ref.saveAsync({ compress: 0.9, format: SaveFormat.JPEG });
      setCurrentUri(result.uri);
    } finally {
      setProcessing(false);
    }
  };

  const handleApplyCrop = async (): Promise<string> => {
    const crop = cropRef.current?.getCrop();
    if (!crop || crop.width < 10 || crop.height < 10) {
      setCropMode(false);
      return currentUri;
    }
    setProcessing(true);
    try {
      const ref = await ImageManipulator.manipulate(currentUri).crop(crop).renderAsync();
      const result = await ref.saveAsync({ compress: 0.9, format: SaveFormat.JPEG });
      setCurrentUri(result.uri);
      setCropMode(false);
      return result.uri;
    } finally {
      setProcessing(false);
    }
  };

  const handleContinue = async () => {
    if (processing) return;
    setProcessing(true);
    try {
      let uriToProcess = currentUri;
      if (cropMode) {
        const crop = cropRef.current?.getCrop();
        if (crop && crop.width >= 10 && crop.height >= 10) {
          const ref = await ImageManipulator.manipulate(currentUri).crop(crop).renderAsync();
          const result = await ref.saveAsync({ compress: 0.9, format: SaveFormat.JPEG });
          uriToProcess = result.uri;
          setCurrentUri(result.uri);
          setImageNaturalSize(null);
        }
        setCropMode(false);
      }
      const blocks = await MlkitOcr.detectFromUri(uriToProcess);
      const ocrText = blocks.map((b) => b.text).join('\n');
      router.replace({ pathname: '/scan/confirm', params: { ocrText } } as any);
    } finally {
      setProcessing(false);
    }
  };

  const canShowCropOverlay =
    cropMode && containerSize && imageNaturalSize && imageNaturalSize.width > 0;

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      {/* Image area */}
      <View style={{ flex: 1 }} onLayout={handleContainerLayout}>
        <Image
          source={{ uri: currentUri }}
          style={{ flex: 1, width: '100%', backgroundColor: '#000' }}
          contentFit="contain"
          onLoad={handleImageLoad}
        />
        {canShowCropOverlay && (
          <CropOverlay
            ref={cropRef}
            containerWidth={containerSize!.width}
            containerHeight={containerSize!.height}
            imageNaturalWidth={imageNaturalSize!.width}
            imageNaturalHeight={imageNaturalSize!.height}
          />
        )}
      </View>

      {/* Top bar */}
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
        {cropMode ? (
          <>
            <Pressable
              onPress={() => setCropMode(false)}
              style={{
                backgroundColor: Colors.onSurface,
                borderRadius: 20,
                paddingHorizontal: 16,
                paddingVertical: 8,
              }}
            >
              <Text style={{ fontSize: FontSizes.input, ...Fonts.bold, color: Colors.surface }}>
                Cancel
              </Text>
            </Pressable>

            <Pressable
              onPress={handleApplyCrop}
              disabled={processing}
              style={{
                backgroundColor: Colors.primary,
                borderRadius: 20,
                paddingHorizontal: 16,
                paddingVertical: 8,
                minWidth: 110,
                alignItems: 'center',
              }}
            >
              {processing ? (
                <ActivityIndicator size="small" color={Colors.onPrimary} />
              ) : (
                <Text style={{ fontSize: FontSizes.input, ...Fonts.bold, color: Colors.onPrimary }}>
                  Apply Crop
                </Text>
              )}
            </Pressable>
          </>
        ) : (
          <>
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
          </>
        )}
      </View>

      {/* Bottom bar */}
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
        {cropMode ? (
          <Text
            style={{
              fontSize: FontSizes.caption,
              ...Fonts.semiBold,
              color: Colors.outlineVariant,
              textAlign: 'center',
            }}
          >
            Drag the corners to adjust the crop area
          </Text>
        ) : (
          <>
            <View style={{ flexDirection: 'row', gap: 24, alignItems: 'center' }}>
              <Pressable
                onPress={() => handleRotate(-90)}
                disabled={processing}
                style={{ padding: 8, opacity: processing ? 0.4 : 1 }}
              >
                <MaterialIcons name="rotate-left" size={28} color={Colors.surface} />
              </Pressable>

              <Pressable
                onPress={() => setCropMode(true)}
                disabled={processing}
                style={{ padding: 8, opacity: processing ? 0.4 : 1 }}
              >
                <MaterialIcons name="crop" size={28} color={Colors.surface} />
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
              Make sure the ingredient list is fully visible and in focus
            </Text>
          </>
        )}
      </View>
    </View>
  );
}
