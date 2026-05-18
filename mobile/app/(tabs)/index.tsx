import { useCallback, useEffect, useState } from 'react';
import { View, ScrollView, Pressable, Text } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { useAuthStore } from '@/store/auth.store';
import { useCatStore } from '@/store/cat.store';
import { Colors } from '@/constants/theme';
import { Fonts, FontSizes } from '@/constants/fonts';
import { UserModal } from '@/components/home/user-modal';
import CatAvatarChip from '@/components/home/cat-avatar-chip';
import CatCard from '@/components/home/cat-card';
import { ScoreRing, relativeDate } from '@/utils/scan.utils';
import type { RecentScan } from '@/types/scan';
import api from '@/services/api';

export default function HomeScreen() {
  const { user } = useAuthStore();
  const { cats, activeCatId, fetchCats, setActiveCat, getKcal } = useCatStore();
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [activeCatKcal, setActiveCatKcal] = useState<number | null>(null);
  const [recentScans, setRecentScans] = useState<RecentScan[]>([]);
  const insets = useSafeAreaInsets();
  const router = useRouter();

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

  useFocusEffect(
    useCallback(() => {
      const params = activeCatId ? `?catId=${activeCatId}` : '';
      api
        .get(`/scan/history${params}`)
        .then(({ data }) => setRecentScans(data))
        .catch(() => {});
    }, [activeCatId])
  );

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
                  fontSize: 16,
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
            <MaterialIcons name="settings" size={22} color={`${Colors.surface}CC`} />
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

        {(activeCatId != null || recentScans.length > 0) && (
          <View>
            <Text
              style={{
                fontSize: FontSizes.label,
                ...Fonts.extraBold,
                color: Colors.outline,
                textTransform: 'uppercase',
                letterSpacing: 0.6,
                marginBottom: 8,
              }}
            >
              Recent Scans
            </Text>
            {recentScans.length === 0 ? (
              <Text
                style={{
                  fontSize: FontSizes.body,
                  ...Fonts.regular,
                  color: Colors.onSurfaceVariant,
                }}
              >
                No scans yet
              </Text>
            ) : (
              <View
                style={{
                  backgroundColor: Colors.surfaceContainerLowest,
                  borderRadius: 18,
                  overflow: 'hidden',
                  shadowColor: Colors.onSurface,
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: 0.09,
                  shadowRadius: 7,
                  elevation: 3,
                }}
              >
                {recentScans
                  .filter((scan, i, arr) => arr.findIndex((s) => s.food.id === scan.food.id) === i)
                  .map((scan, i) => {
                    const leiPer100g = scan.food_variant
                      ? ((scan.food_variant.price / scan.food_variant.size_g) * 100).toFixed(2)
                      : null;
                    const subtitle = [
                      relativeDate(scan.scanned_at),
                      leiPer100g ? `${leiPer100g} lei/100g` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ');

                    return (
                      <Pressable
                        key={scan.id}
                        onPress={() =>
                          router.push({
                            pathname: '/(tabs)/scan-detail',
                            params: { scanId: scan.id.toString() },
                          } as any)
                        }
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          paddingHorizontal: 14,
                          paddingVertical: 12,
                          gap: 12,
                          borderTopWidth: i === 0 ? 0 : 1,
                          borderTopColor: 'rgba(69,60,52,0.09)',
                        }}
                      >
                        <ScoreRing score={scan.food.score ?? 0} size={52} strokeWidth={5} />
                        <View style={{ flex: 1 }}>
                          <Text
                            numberOfLines={1}
                            style={{
                              fontSize: FontSizes.body,
                              ...Fonts.bold,
                              color: Colors.onSurface,
                              lineHeight: 19,
                            }}
                          >
                            {scan.food.brand.name} {scan.food.name}
                          </Text>
                          <Text
                            style={{
                              fontSize: FontSizes.caption,
                              ...Fonts.regular,
                              color: Colors.onSurfaceVariant,
                              marginTop: 2,
                            }}
                          >
                            {subtitle}
                          </Text>
                        </View>
                        <MaterialIcons
                          name="chevron-right"
                          size={22}
                          color={Colors.outlineVariant}
                        />
                      </Pressable>
                    );
                  })}
              </View>
            )}
          </View>
        )}
      </ScrollView>

      <UserModal visible={userModalOpen} onDismiss={() => setUserModalOpen(false)} />
    </View>
  );
}
