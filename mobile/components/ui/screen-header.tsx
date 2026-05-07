import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}

export function ScreenHeader({ title, subtitle, right }: ScreenHeaderProps) {
  const colorScheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const bg = colorScheme === 'dark' ? Colors.dark.background : Colors.onSurface;

  return (
    <>
      <StatusBar style="light" />
      <View style={[styles.container, { paddingTop: insets.top + 10, backgroundColor: bg }]}>
        <View style={styles.row}>
          <View style={styles.titleBlock}>
            <Text style={styles.title}>{title}</Text>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </View>
          {right ?? null}
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 18,
    paddingBottom: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  titleBlock: {
    flex: 1,
  },
  title: {
    color: Colors.surface,
    fontFamily: 'Nunito_900Black',
    fontSize: 22,
    lineHeight: 28,
  },
  subtitle: {
    // Colors.surface + ~55% opacity (0x8C)
    color: `${Colors.surface}8C`,
    fontFamily: 'Nunito_600SemiBold',
    fontSize: 12,
    marginTop: 2,
  },
});
