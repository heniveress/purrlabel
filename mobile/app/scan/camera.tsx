import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { useRef, useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { Colors } from '@/constants/theme';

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
      router.push({ pathname: '/scan/edit', params: { imageUri: photo!.uri } } as any);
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

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <CameraView ref={cameraRef} style={{ flex: 1 }} facing="back" enableTorch={flash === 'on'} />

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
          onPress={async () => {
            if (capturing.current) return;
            capturing.current = true;
            setIsCapturing(true);
            try {
              const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                quality: 0.8,
              });
              if (result.canceled) return;
              router.push({ pathname: '/scan/edit', params: { imageUri: result.assets[0].uri } } as any);
            } finally {
              capturing.current = false;
              setIsCapturing(false);
            }
          }}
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
