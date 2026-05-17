import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { Colors } from '@/constants/theme';
import { Fonts, FontSizes } from '@/constants/fonts';
import api from '@/services/api';
import { PawIcon, STEPS } from '@/components/paw-svg';

export default function LoadingScreen() {
  const router = useRouter();
  const { scanParams } = useLocalSearchParams<{ scanParams: string }>();
  const { width: screenWidth } = useWindowDimensions();

  const [stepIndex, setStepIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const pulseAnim = useRef(new Animated.Value(1)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const isMounted = useRef(true);

  useEffect(() => {
    return () => {
      isMounted.current = false;
    };
  }, []);

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.06, duration: 700, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 700, useNativeDriver: true }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [pulseAnim]);

  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: 1,
      duration: 8000,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false,
    }).start();
  }, [progressAnim]);

  useEffect(() => {
    const interval = setInterval(() => {
      Animated.timing(fadeAnim, { toValue: 0, duration: 300, useNativeDriver: true }).start(() => {
        setStepIndex((i) => (i + 1) % STEPS.length);
        Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }).start();
      });
    }, 2000);
    return () => clearInterval(interval);
  }, [fadeAnim]);

  useEffect(() => {
    const body = JSON.parse(scanParams ?? '{}');
    api
      .post('/scan', body)
      .then(({ data }) => {
        if (!isMounted.current) return;
        router.replace({
          pathname: '/(tabs)/result',
          params: { result: JSON.stringify(data) },
        } as any);
      })
      .catch((e: any) => {
        if (!isMounted.current) return;
        const msg =
          e?.response?.data?.message ??
          e?.response?.data?.error ??
          e?.message ??
          'Something went wrong. Please try again.';
        setError(msg);
      });
  }, []);

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, screenWidth * 0.8],
  });

  if (error) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: Colors.surface,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
          padding: 24,
        }}
      >
        <Text
          style={{
            fontSize: FontSizes.action,
            ...Fonts.bold,
            color: Colors.error,
            textAlign: 'center',
          }}
        >
          {error}
        </Text>
        <Pressable
          onPress={() => router.back()}
          style={{
            backgroundColor: Colors.primary,
            borderRadius: 14,
            paddingVertical: 13,
            paddingHorizontal: 32,
          }}
        >
          <Text style={{ fontSize: FontSizes.input, ...Fonts.extraBold, color: Colors.onPrimary }}>
            Go back
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: Colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 22,
      }}
    >
      <Animated.View
        style={{
          width: 84,
          height: 84,
          borderRadius: 42,
          backgroundColor: 'rgba(171,194,112,0.13)',
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ scale: pulseAnim }],
        }}
      >
        <PawIcon size={44} color={Colors.primary} />
      </Animated.View>

      <Animated.Text
        style={{
          fontSize: FontSizes.display,
          ...Fonts.extraBold,
          color: Colors.onSurface,
          opacity: fadeAnim,
        }}
      >
        {STEPS[stepIndex]}
      </Animated.Text>

      <Text
        style={{
          fontSize: FontSizes.caption,
          ...Fonts.semiBold,
          color: Colors.onSurfaceVariant,
        }}
      >
        AI is analyzing the label
      </Text>

      <View
        style={{
          width: screenWidth * 0.8,
          height: 8,
          borderRadius: 8,
          backgroundColor: 'rgba(69,60,52,0.1)',
          overflow: 'hidden',
        }}
      >
        <Animated.View
          style={{
            height: 8,
            borderRadius: 8,
            backgroundColor: Colors.primary,
            width: progressWidth,
          }}
        />
      </View>
    </View>
  );
}
