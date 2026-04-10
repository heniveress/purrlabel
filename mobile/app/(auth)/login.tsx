import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Text } from 'react-native-paper';

import { Colors } from '@/constants/theme';
import { useAuthStore } from '@/store/auth.store';
import { AuthTabSwitcher } from '@/components/auth/AuthTabSwitcher';
import { LoginForm } from '@/components/auth/LoginForm';
import { RegisterForm } from '@/components/auth/RegisterForm';

type Tab = 'login' | 'register';

export default function AuthScreen() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const [activeTab, setActiveTab] = useState<Tab>(tab === 'register' ? 'register' : 'login');

  const { login, register, isLoading, error, clearError } = useAuthStore();

  const switchTab = (t: Tab) => {
    setActiveTab(t);
    clearError();
  };

  return (
    <SafeAreaView
      style={{
        flex: 1,
        backgroundColor: Colors.primaryFixed,
      }}
    >
      {/* Brand header */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 24,
          paddingVertical: 16,
          gap: 8,
        }}
      >
        <MaterialIcons name="pets" size={18} color={Colors.secondary} />
        <Text variant="titleMedium" style={{ color: Colors.primary, fontWeight: '700' }}>
          PurrLabel
        </Text>
      </View>

      {/* Card */}
      <View
        style={{
          marginHorizontal: 16,
          flex: 1,
          borderRadius: 28,
          paddingHorizontal: 24,
          paddingTop: 24,
          backgroundColor: Colors.surface,
        }}
      >
        <AuthTabSwitcher activeTab={activeTab} onSwitch={switchTab} />

        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="always">
          {activeTab === 'login' ? (
            <LoginForm
              onSubmit={(email, password) => login(email, password)}
              isLoading={isLoading}
              error={error}
            />
          ) : (
            <RegisterForm
              onSubmit={(username, email, password) => register(username, email, password)}
              isLoading={isLoading}
              error={error}
            />
          )}

          {/* Divider */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 24 }}>
            <View style={{ flex: 1, height: 1, backgroundColor: Colors.outlineVariant }} />
            <Text
              variant="labelSmall"
              style={{ color: Colors.onSurfaceVariant, letterSpacing: 1.5 }}
            >
              OR CONNECT WITH
            </Text>
            <View style={{ flex: 1, height: 1, backgroundColor: Colors.outlineVariant }} />
          </View>

          {/* Social */}
          <View style={{ marginBottom: 24 }}>
            <Button
              mode="outlined"
              icon="google"
              style={{ borderRadius: 16, borderColor: Colors.outlineVariant }}
              contentStyle={{ paddingVertical: 4 }}
            >
              Google
            </Button>
          </View>

          {/* Terms */}
          <Text
            variant="bodySmall"
            style={{ color: Colors.onSurfaceVariant, textAlign: 'center', marginBottom: 24 }}
          >
            By continuing, you agree to our Terms of Service and Privacy Policy.
          </Text>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}
