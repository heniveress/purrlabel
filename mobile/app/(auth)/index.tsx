import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Link } from 'expo-router';
import { Image, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Surface, Text } from 'react-native-paper';

import { Colors } from '@/constants/theme';

export default function OnboardingScreen() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.surface }}>
      <View
        style={{
          flexDirection: 'row',
          alignSelf: 'center',
          gap: 8,
          marginBottom: 5,
          marginTop: 20,
        }}
      >
        <MaterialIcons name="pets" size={20} color={Colors.secondary} />
        <Text
          variant="titleMedium"
          style={{ color: Colors.primary, fontWeight: '700', letterSpacing: 0.5 }}
        >
          PurrLabel
        </Text>
      </View>
      <View
        style={{
          marginHorizontal: 16,
          marginTop: 16,
          height: 300,
          borderRadius: 28,
          overflow: 'hidden',
          backgroundColor: Colors.secondaryFixed,
        }}
      >
        <Image
          source={require('../../assets/images/cat2.png')}
          style={{ width: '100%', height: '100%' }}
          resizeMode="cover"
        />
      </View>

      <View style={{ flex: 1, paddingHorizontal: 24, paddingTop: 28 }}>
        <Text
          variant="headlineMedium"
          style={{
            fontWeight: 'bold',
            color: Colors.onSurface,
            textAlign: 'center',
            marginBottom: 10,
            lineHeight: 36,
          }}
        >
          Understand Your{' '}
          <Text style={{ color: Colors.tertiary, fontWeight: 'bold', fontStyle: 'italic' }}>
            Cat&apos;s
          </Text>{' '}
          Food
        </Text>
        <Text
          variant="bodyLarge"
          style={{
            textAlign: 'center',
            color: Colors.onSurfaceVariant,
            marginBottom: 28,
            lineHeight: 24,
          }}
        >
          Unlock nutritional insights by scanning labels. Ensure your feline friend gets the premium
          care they deserve.
        </Text>

        <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Surface
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              borderRadius: 100,
              paddingHorizontal: 16,
              paddingVertical: 10,
              backgroundColor: Colors.primaryContainer,
            }}
            elevation={0}
          >
            <MaterialIcons name="qr-code-scanner" size={16} color={Colors.primary} />
            <Text
              variant="labelLarge"
              style={{ color: Colors.onPrimaryContainer, fontWeight: '600' }}
            >
              Scan
            </Text>
          </Surface>

          <Surface
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              borderRadius: 100,
              paddingHorizontal: 16,
              paddingVertical: 10,
              backgroundColor: Colors.secondaryFixed,
            }}
            elevation={0}
          >
            <MaterialIcons name="menu-book" size={16} color={Colors.secondary} />
            <Text
              variant="labelLarge"
              style={{ color: Colors.onSecondaryContainer, fontWeight: '600' }}
            >
              Personalized Feed Guide
            </Text>
          </Surface>

          <Surface
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              borderRadius: 100,
              paddingHorizontal: 16,
              paddingVertical: 10,
              backgroundColor: Colors.tertiaryContainer,
            }}
            elevation={0}
          >
            <MaterialIcons name="auto-awesome" size={16} color={Colors.tertiary} />
            <Text
              variant="labelLarge"
              style={{ color: Colors.onTertiaryContainer, fontWeight: '600' }}
            >
              AI Analysis
            </Text>
          </Surface>
        </View>

        <View style={{ flex: 1, maxHeight: 60 }} />

        <View style={{ paddingBottom: 8, gap: 14 }}>
          <Link href="/(auth)/login?tab=register" asChild>
            <Button
              mode="contained"
              contentStyle={{ paddingVertical: 8 }}
              style={{ borderRadius: 100 }}
              labelStyle={{ fontWeight: '700', fontSize: 16, letterSpacing: 0.3 }}
            >
              Get Started →
            </Button>
          </Link>
        </View>
      </View>
    </SafeAreaView>
  );
}
