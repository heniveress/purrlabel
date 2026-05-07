import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useCallback, useState } from 'react';
import { Animated, ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import MlkitOcr from 'react-native-mlkit-ocr';

import { Colors } from '@/constants/theme';

const WINDOW_HEIGHT = 260;
const WINDOW_WIDTH = 300;
const BRACKET = 24;
const BRACKET_THICKNESS = 3;

export default function CameraScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const scanLine = useRef(new Animated.Value(0)).current;
  const capturing = useRef(false);
  const [isCapturing, setIsCapturing] = useState(false);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanLine, { toValue: 1, duration: 2000, useNativeDriver: true }),
        Animated.timing(scanLine, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [scanLine]);

  const handleCapture = useCallback(async () => {
    if (capturing.current || !cameraRef.current) return;
    capturing.current = true;
    setIsCapturing(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.8, base64: false });
      const blocks = await MlkitOcr.detectFromUri(photo!.uri);
      const ocrText = blocks.map((b) => b.text).join('\n');
      router.push({ pathname: '/scan/confirm', params: { ocrText } } as any);
    } finally {
      capturing.current = false;
      setIsCapturing(false);
    }
  }, [router]);

  if (!permission) return <View style={{ flex: 1, backgroundColor: '#000' }} />;

  if (!permission.granted) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: '#000',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
          paddingHorizontal: 32,
        }}
      >
        <Text style={{ color: Colors.surface, fontSize: 16, textAlign: 'center' }}>
          Camera access is required to scan ingredients.
        </Text>
        <Pressable
          onPress={permission.canAskAgain ? requestPermission : () => Linking.openSettings()}
          style={{
            backgroundColor: Colors.primary,
            paddingHorizontal: 24,
            paddingVertical: 12,
            borderRadius: 24,
          }}
        >
          <Text style={{ color: Colors.onPrimary, fontFamily: 'Nunito_700Bold', fontSize: 15 }}>
            {permission.canAskAgain ? 'Grant Permission' : 'Open Settings'}
          </Text>
        </Pressable>
      </View>
    );
  }

  const scanLineTranslate = scanLine.interpolate({
    inputRange: [0, 1],
    outputRange: [0, WINDOW_HEIGHT - 2],
  });

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <CameraView ref={cameraRef} style={{ flex: 1 }} facing="back" />

      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' }} />

        <View style={{ flexDirection: 'row', height: WINDOW_HEIGHT }}>
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' }} />

          <View style={{ width: WINDOW_WIDTH, height: WINDOW_HEIGHT, overflow: 'hidden' }}>
            <View
              style={{
                position: 'absolute',
                top: 10,
                left: 0,
                right: 0,
                alignItems: 'center',
                zIndex: 2,
              }}
            >
              <View
                style={{
                  backgroundColor: 'rgba(0,0,0,0.55)',
                  paddingHorizontal: 14,
                  paddingVertical: 5,
                  borderRadius: 20,
                }}
              >
                <Text style={{ color: '#fff', fontSize: 12, fontFamily: 'Nunito_600SemiBold' }}>
                  Point at the ingredient list
                </Text>
              </View>
            </View>

            <Animated.View
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                height: 2,
                backgroundColor: Colors.primary,
                shadowColor: Colors.primary,
                shadowOffset: { width: 0, height: 0 },
                shadowOpacity: 1,
                shadowRadius: 6,
                elevation: 4,
                transform: [{ translateY: scanLineTranslate }],
                zIndex: 1,
              }}
            />

            <View style={{ position: 'absolute', top: 0, left: 0 }}>
              <View
                style={{
                  width: BRACKET,
                  height: BRACKET_THICKNESS,
                  backgroundColor: Colors.primary,
                }}
              />
              <View
                style={{
                  width: BRACKET_THICKNESS,
                  height: BRACKET,
                  backgroundColor: Colors.primary,
                }}
              />
            </View>

            <View style={{ position: 'absolute', top: 0, right: 0, alignItems: 'flex-end' }}>
              <View
                style={{
                  width: BRACKET,
                  height: BRACKET_THICKNESS,
                  backgroundColor: Colors.primary,
                }}
              />
              <View
                style={{
                  width: BRACKET_THICKNESS,
                  height: BRACKET,
                  backgroundColor: Colors.primary,
                  alignSelf: 'flex-end',
                }}
              />
            </View>

            <View style={{ position: 'absolute', bottom: 0, left: 0 }}>
              <View
                style={{
                  width: BRACKET_THICKNESS,
                  height: BRACKET,
                  backgroundColor: Colors.primary,
                }}
              />
              <View
                style={{
                  width: BRACKET,
                  height: BRACKET_THICKNESS,
                  backgroundColor: Colors.primary,
                }}
              />
            </View>

            <View style={{ position: 'absolute', bottom: 0, right: 0, alignItems: 'flex-end' }}>
              <View
                style={{
                  width: BRACKET_THICKNESS,
                  height: BRACKET,
                  backgroundColor: Colors.primary,
                  alignSelf: 'flex-end',
                }}
              />
              <View
                style={{
                  width: BRACKET,
                  height: BRACKET_THICKNESS,
                  backgroundColor: Colors.primary,
                }}
              />
            </View>
          </View>

          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' }} />
        </View>

        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' }} />
      </View>

      <Pressable
        onPress={() => router.back()}
        style={{
          position: 'absolute',
          top: insets.top + 12,
          left: 16,
          width: 40,
          height: 40,
          borderRadius: 20,
          backgroundColor: 'rgba(0,0,0,0.45)',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <MaterialIcons name="arrow-back" size={22} color="#fff" />
      </Pressable>

      <View
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          paddingBottom: insets.bottom + 16,
          paddingTop: 20,
          paddingHorizontal: 48,
          backgroundColor: 'rgba(0,0,0,0.55)',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Pressable
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: 'rgba(255,255,255,0.15)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <MaterialIcons name="photo-library" size={22} color="#fff" />
        </Pressable>

        <Pressable
          onPress={handleCapture}
          disabled={isCapturing}
          style={{
            width: 72,
            height: 72,
            borderRadius: 36,
            backgroundColor: isCapturing ? `${Colors.primary}99` : Colors.primary,
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: Colors.primary,
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.5,
            shadowRadius: 10,
            elevation: 8,
          }}
        >
          {isCapturing ? (
            <ActivityIndicator color={Colors.onPrimary} size="small" />
          ) : (
            <MaterialIcons name="camera-alt" size={32} color={Colors.onPrimary} />
          )}
        </Pressable>

        <Pressable
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: 'rgba(255,255,255,0.15)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <MaterialIcons name="flash-off" size={22} color="#fff" />
        </Pressable>
      </View>
    </View>
  );
}
