import * as ImagePicker from 'expo-image-picker';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { Colors } from '@/constants/theme';
import { Fonts, FontSizes } from '@/constants/fonts';

export default function CameraScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);

  const launch = async (fromCamera: boolean) => {
    if (busy) return;
    setBusy(true);
    try {
      let result: ImagePicker.ImagePickerResult;

      if (fromCamera) {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert(
            'Camera permission required',
            'Camera access is needed to scan ingredients.',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Open Settings', onPress: () => Linking.openSettings() },
            ]
          );
          return;
        }
        result = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          quality: 0.85,
        });
      } else {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission required', 'Gallery access is needed to pick a photo.');
          return;
        }
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          quality: 0.85,
        });
      }

      if (result.canceled) return;
      router.push({ pathname: '/scan/edit', params: { imageUri: result.assets[0].uri } } as any);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: '#000',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 32,
        paddingHorizontal: 32,
        paddingBottom: insets.bottom + 16,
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
        Position the ingredient list in frame, then crop to include only the label.
      </Text>

      {busy ? (
        <ActivityIndicator color={Colors.primary} size="large" />
      ) : (
        <View style={{ gap: 16, width: '100%', alignItems: 'center' }}>
          <Pressable
            onPress={() => launch(true)}
            style={{
              backgroundColor: Colors.primary,
              paddingHorizontal: 32,
              paddingVertical: 16,
              borderRadius: 32,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              width: '80%',
              justifyContent: 'center',
            }}
          >
            <MaterialIcons name="camera-alt" size={24} color={Colors.onPrimary} />
            <Text style={{ fontSize: FontSizes.action, ...Fonts.bold, color: Colors.onPrimary }}>
              Take Photo
            </Text>
          </Pressable>

          <Pressable
            onPress={() => launch(false)}
            style={{
              backgroundColor: 'rgba(255,255,255,0.15)',
              paddingHorizontal: 32,
              paddingVertical: 16,
              borderRadius: 32,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              width: '80%',
              justifyContent: 'center',
            }}
          >
            <MaterialIcons name="photo-library" size={24} color="#fff" />
            <Text style={{ fontSize: FontSizes.action, ...Fonts.bold, color: '#fff' }}>
              Choose from Gallery
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}
