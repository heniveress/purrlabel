import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { LinearGradient } from 'expo-linear-gradient';
import { Link } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Surface, Text } from 'react-native-paper';
import Svg, { Ellipse, Path } from 'react-native-svg';

import { Fonts } from '@/constants/fonts';
import { Colors } from '@/constants/theme';

function PawSVG({ size = 100, color = '#FEFDEE' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" fill={color}>
      <Ellipse cx="22" cy="28" rx="10" ry="13" />
      <Ellipse cx="44" cy="18" rx="10" ry="13" />
      <Ellipse cx="66" cy="20" rx="10" ry="13" />
      <Ellipse cx="84" cy="36" rx="9" ry="12" />
      <Path d="M50 95 C25 95 14 75 18 58 C21 45 31 35 42 31 C46 29 50 28 54 29 C65 32 78 43 82 58 C86 75 75 95 50 95Z" />
    </Svg>
  );
}

const FEATURES = [
  {
    icon: 'qr-code-scanner' as const,
    label: 'Scan',
    color: Colors.primary,
    bg: 'rgba(171,194,112,0.14)',
    border: 'rgba(171,194,112,0.32)',
  },
  {
    icon: 'menu-book' as const,
    label: 'Personalized\nfeed guide',
    color: Colors.secondary,
    bg: 'rgba(246,202,119,0.14)',
    border: 'rgba(246,202,119,0.32)',
  },
  {
    icon: 'auto-awesome' as const,
    label: 'AI\nAnalysis',
    color: Colors.tertiary,
    bg: 'rgba(241,171,115,0.14)',
    border: 'rgba(241,171,115,0.32)',
  },
] satisfies {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  label: string;
  color: string;
  bg: string;
  border: string;
}[];

export default function OnboardingScreen() {
  return (
    <View style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={['#453C34', '#2E261F']}
        start={{ x: 0.15, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <View
        style={{
          position: 'absolute',
          top: 80,
          left: -15,
          opacity: 0.07,
          transform: [{ rotate: '-18deg' }],
        }}
      >
        <PawSVG size={160} color={Colors.surface} />
      </View>
      <View
        style={{
          position: 'absolute',
          top: 210,
          right: -20,
          opacity: 0.08,
          transform: [{ rotate: '22deg' }],
        }}
      >
        <PawSVG size={120} color={Colors.primary} />
      </View>
      <View
        style={{
          position: 'absolute',
          bottom: 150,
          left: 30,
          opacity: 0.06,
          transform: [{ rotate: '8deg' }],
        }}
      >
        <PawSVG size={90} color={Colors.secondary} />
      </View>

      <SafeAreaView style={{ flex: 1 }}>
        <View
          style={{
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 28,
            paddingTop: 24,
          }}
        >
          <LinearGradient
            colors={[Colors.primary, '#8FA858']}
            start={{ x: 0, y: 0 }}
            end={{ x: 0.6, y: 1 }}
            style={{
              width: 96,
              height: 96,
              borderRadius: 28,
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 22,
              shadowColor: Colors.primary,
              shadowOffset: { width: 0, height: 16 },
              shadowOpacity: 0.45,
              shadowRadius: 28,
              elevation: 14,
            }}
          >
            <PawSVG size={52} color={Colors.surface} />
          </LinearGradient>

          <Text
            variant="displayLarge"
            style={{
              ...Fonts.black,
              color: Colors.surface,
              letterSpacing: -1,
              fontSize: 48,
            }}
          >
            PurrLabel
          </Text>

          <Text
            variant="labelLarge"
            style={{
              ...Fonts.semiBold,
              color: Colors.primary,
              letterSpacing: 1.6,
              textTransform: 'uppercase',
              marginTop: 10,
              fontSize: 14,
            }}
          >
            Better food · Happier cats
          </Text>

          <Text
            variant="bodyLarge"
            style={{
              ...Fonts.medium,
              color: 'rgba(254,253,238,0.72)',
              textAlign: 'center',
              marginTop: 22,
              lineHeight: 28,
              maxWidth: 290,
              fontSize: 17,
            }}
          >
            Scan any cat food and instantly know if it&apos;s right for your cat.
          </Text>

          <View style={{ flexDirection: 'row', gap: 10, marginTop: 36, width: '100%' }}>
            {FEATURES.map((f) => (
              <Surface
                key={f.label}
                elevation={0}
                style={{
                  flex: 1,
                  backgroundColor: f.bg,
                  borderWidth: 1,
                  borderColor: f.border,
                  borderRadius: 16,
                  paddingVertical: 14,
                  paddingHorizontal: 6,
                  alignItems: 'center',
                }}
              >
                <MaterialIcons
                  name={f.icon}
                  size={20}
                  color={f.color}
                  style={{ marginBottom: 7 }}
                />
                <Text
                  variant="labelMedium"
                  style={{
                    ...Fonts.extraBold,
                    fontSize: 13,
                    color: Colors.surface,
                    textAlign: 'center',
                    lineHeight: 17,
                  }}
                >
                  {f.label}
                </Text>
              </Surface>
            ))}
          </View>
        </View>

        <View style={{ paddingHorizontal: 24, paddingBottom: 12, gap: 10 }}>
          <Link href="/(auth)/login?tab=register" asChild>
            <Button
              mode="contained"
              buttonColor={Colors.primary}
              textColor={Colors.onPrimary}
              contentStyle={{ paddingVertical: 8 }}
              style={{ borderRadius: 18 }}
              labelStyle={{ ...Fonts.extraBold, fontSize: 16, letterSpacing: 0.2 }}
            >
              Get started
            </Button>
          </Link>

          <Link href="/(auth)/login?tab=login" asChild>
            <Button
              mode="outlined"
              textColor={Colors.surface}
              style={{ borderRadius: 18, borderColor: 'rgba(254,253,238,0.2)' }}
              contentStyle={{ paddingVertical: 6 }}
              labelStyle={{ ...Fonts.extraBold, fontSize: 14 }}
            >
              Log in
            </Button>
          </Link>

          <Text
            variant="bodySmall"
            style={{
              ...Fonts.medium,
              fontSize: 10,
              color: 'rgba(254,253,238,0.38)',
              textAlign: 'center',
              marginTop: 4,
              lineHeight: 17,
            }}
          >
            {'By continuing you agree to our\n'}
            <Text style={{ ...Fonts.bold, color: 'rgba(254,253,238,0.58)' }}>Terms</Text>
            {'  &  '}
            <Text style={{ ...Fonts.bold, color: 'rgba(254,253,238,0.58)' }}>Privacy Policy</Text>
          </Text>
        </View>
      </SafeAreaView>
    </View>
  );
}
