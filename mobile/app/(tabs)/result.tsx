import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Colors } from '@/constants/theme';
import { Fonts, FontSizes } from '@/constants/fonts';
import type { ScanResult } from '@/types/scan';
import ResultView from '@/components/result-view';

export default function ResultScreen() {
  const router = useRouter();
  const { result: rawResult } = useLocalSearchParams<{ result: string }>();

  let data: ScanResult | null = null;
  try {
    const raw = Array.isArray(rawResult) ? rawResult[0] : rawResult;
    data = JSON.parse(raw ?? '');
  } catch {
    // handled below
  }

  if (!data) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: Colors.surface,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 12,
        }}
      >
        <Text style={{ color: Colors.error, ...Fonts.semiBold, fontSize: FontSizes.action }}>
          Could not load result.
        </Text>
        <Pressable onPress={() => router.replace('/(tabs)' as any)}>
          <Text style={{ color: Colors.primary, ...Fonts.semiBold, fontSize: FontSizes.input }}>
            Go home
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ResultView
      data={data}
      onBack={() => router.replace('/(tabs)' as any)}
      bottomSlot={
        <View style={{ paddingTop: 4, gap: 8 }}>
          <Pressable
            onPress={() => router.replace('/scan/camera' as any)}
            style={{
              backgroundColor: Colors.surfaceContainerHigh,
              borderRadius: 14,
              paddingVertical: 14,
              alignItems: 'center',
            }}
          >
            <Text style={{ fontSize: FontSizes.action, ...Fonts.bold, color: Colors.onSurface }}>
              Scan again
            </Text>
          </Pressable>
          <Pressable
            onPress={() => router.replace('/(tabs)' as any)}
            style={{
              borderWidth: 1.5,
              borderColor: Colors.primary,
              borderRadius: 14,
              paddingVertical: 14,
              alignItems: 'center',
            }}
          >
            <Text style={{ fontSize: FontSizes.action, ...Fonts.bold, color: Colors.primary }}>
              Done
            </Text>
          </Pressable>
        </View>
      }
    />
  );
}
