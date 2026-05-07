import { useEffect, useState } from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { Text } from 'react-native-paper';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { useAuthStore } from '@/store/auth.store';
import { useCatStore } from '@/store/cat.store';
import { Colors } from '@/constants/theme';
import { Fonts } from '@/constants/fonts';
import { UserModal } from '@/components/home/user-modal';
import CatAvatarChip from '@/components/home/cat-avatar-chip';
import CatCard from '@/components/home/cat-card';

export default function HomeScreen() {
  const { user } = useAuthStore();
  const { cats, activeCatId, fetchCats, setActiveCat, getKcal } = useCatStore();
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [activeCatKcal, setActiveCatKcal] = useState<number | null>(null);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    fetchCats();
  }, [fetchCats]);

  useEffect(() => {
    setActiveCatKcal(null);
    if (activeCatId == null) return;
    getKcal(activeCatId)
      .then((r) => setActiveCatKcal(r.daily_kcal))
      .catch(() => setActiveCatKcal(null));
  }, [activeCatId, getKcal]);

  const activeCat = cats.find((c) => c.id === activeCatId);
  const activeCatIndex = Math.max(
    0,
    cats.findIndex((c) => c.id === activeCatId)
  );

  return (
    <View style={{ flex: 1, backgroundColor: Colors.surface }}>
      <StatusBar style="light" />

      <View
        style={{
          backgroundColor: Colors.onSurface,
          paddingTop: insets.top + 10,
          paddingHorizontal: 18,
          paddingBottom: 14,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
          }}
        >
          <View style={{ flex: 1 }}>
            <Text
              style={{
                fontSize: 25,
                color: Colors.surface,
                ...Fonts.black,
                lineHeight: 28,
                paddingTop: 15,
              }}
            >
              Welcome back, {user?.username}!
            </Text>
            {activeCat ? (
              <Text
                style={{
                  fontSize: 12,
                  color: `${Colors.surface}90`,
                  ...Fonts.semiBold,
                  marginTop: 2,
                }}
              >
                Ready to feed {activeCat.name} right?
              </Text>
            ) : null}
          </View>

          <Pressable
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: 'rgba(255,254,238,0.12)',
              alignItems: 'center',
              justifyContent: 'center',
              marginTop: 10,
            }}
            onPress={() => setUserModalOpen(true)}
          >
            <MaterialIcons name="person" size={22} color={`${Colors.surface}CC`} />
          </Pressable>
        </View>

        {cats.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 10, paddingBottom: 2 }}
            style={{ marginTop: 14 }}
          >
            {cats.map((cat, i) => (
              <CatAvatarChip
                key={cat.id}
                cat={cat}
                index={i}
                isActive={cat.id === activeCatId}
                onPress={() => setActiveCat(cat.id)}
              />
            ))}
          </ScrollView>
        ) : null}
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, paddingBottom: 100, gap: 12 }}
      >
        {activeCat ? (
          <CatCard cat={activeCat} index={activeCatIndex} kcal={activeCatKcal ?? undefined} />
        ) : null}
      </ScrollView>

      <UserModal visible={userModalOpen} onDismiss={() => setUserModalOpen(false)} />
    </View>
  );
}
