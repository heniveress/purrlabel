import React from 'react';
import { View } from 'react-native';
import { Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  left?: React.ReactNode;
  right?: React.ReactNode;
}

export function ScreenHeader({ title, subtitle, left, right }: ScreenHeaderProps) {
  const colorScheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const bg = colorScheme === 'dark' ? Colors.dark.background : Colors.onSurface;

  return (
    <>
      <StatusBar style="light" />
      <View
        style={{
          paddingTop: insets.top + 10,
          paddingHorizontal: 18,
          paddingBottom: 16,
          backgroundColor: bg,
        }}
      >
        <View
          style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}
        >
          {left ? <View style={{ marginRight: 8 }}>{left}</View> : null}
          <View style={{ flex: 1 }}>
            <Text
              numberOfLines={1}
              style={{
                color: Colors.surface,
                fontFamily: 'Nunito_900Black',
                fontSize: 22,
                lineHeight: 28,
              }}
            >
              {title}
            </Text>
            {subtitle ? (
              <Text
                style={{
                  color: `${Colors.surface}8C`,
                  fontFamily: 'Nunito_600SemiBold',
                  fontSize: 12,
                  marginTop: 2,
                }}
              >
                {subtitle}
              </Text>
            ) : null}
          </View>
          {right ?? null}
        </View>
      </View>
    </>
  );
}
