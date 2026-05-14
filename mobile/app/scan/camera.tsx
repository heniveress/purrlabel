import { CameraView, useCameraPermissions } from 'expo-camera';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { useRef, useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { Colors } from '@/constants/theme';
import { Fonts, FontSizes } from '@/constants/fonts';

export default function CameraScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const capturing = useRef(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [flash, setFlash] = useState<'off' | 'on'>('off');

  const handleCapture = useCallback(async () => {
    if (capturing.current || !cameraRef.current) return;
    capturing.current = true;
    setIsCapturing(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.8, base64: false });
      const manipRef = await ImageManipulator.manipulate(photo!.uri).renderAsync();
      const normalized = await manipRef.saveAsync({ compress: 0.9, format: SaveFormat.JPEG });
      manipRef.release();
      router.push({ pathname: '/scan/edit', params: { imageUri: normalized.uri } } as any);
    } finally {
      capturing.current = false;
      setIsCapturing(false);
    }
  }, [router]);

  const handleGalleryPick = async () => {
    if (capturing.current) return;
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission required', 'Gallery access is needed to pick a photo.');
      return;
    }
    capturing.current = true;
    setIsCapturing(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8,
      });
      if (result.canceled) return;
      const manipRef = await ImageManipulator.manipulate(result.assets[0].uri).renderAsync();
      const normalized = await manipRef.saveAsync({ compress: 0.9, format: SaveFormat.JPEG });
      manipRef.release();
      router.push({ pathname: '/scan/edit', params: { imageUri: normalized.uri } } as any);
    } finally {
      capturing.current = false;
      setIsCapturing(false);
    }
  };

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
        <Text
          style={{
            fontSize: FontSizes.action,
            ...Fonts.regular,
            color: Colors.surface,
            textAlign: 'center',
          }}
        >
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
          <Text style={{ fontSize: FontSizes.action, ...Fonts.bold, color: Colors.onPrimary }}>
            {permission.canAskAgain ? 'Grant Permission' : 'Open Settings'}
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <CameraView
        ref={cameraRef}
        style={{ flex: 1 }}
        facing="back"
        enableTorch={flash === 'on'}
        zoom={0}
      />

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
          onPress={handleGalleryPick}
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
          onPress={() => setFlash((f) => (f === 'off' ? 'on' : 'off'))}
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: flash === 'on' ? 'rgba(246,202,119,0.3)' : 'rgba(255,255,255,0.15)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <MaterialIcons name={flash === 'on' ? 'flash-on' : 'flash-off'} size={22} color="#fff" />
        </Pressable>
      </View>
    </View>
  );
}
