import React, { useEffect, useState, useCallback } from 'react';
import { View, FlatList, Modal as RNModal, Pressable } from 'react-native';
import { Text, Button, ActivityIndicator } from 'react-native-paper';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import { useCatStore } from '@/store/cat.store';
import { Cat } from '@/types/cat';
import { Colors } from '@/constants/theme';
import { ScreenHeader } from '@/components/ui/screen-header';
import CatDetailModal from '@/components/cats/cat-detail-modal';
import CatCard from '@/components/cats/cat-card';

export default function MyCatsScreen() {
  const { cats, activeCatId, fetchCats, setActiveCat, isLoading } = useCatStore();
  const [selectedCat, setSelectedCat] = useState<{ cat: Cat; index: number } | null>(null);
  const insets = useSafeAreaInsets();
  const router = useRouter();

  useEffect(() => {
    fetchCats();
  }, []);

  const gridData = cats.length > 1 && cats.length % 2 !== 0 ? [...cats, null] : cats;

  const renderCard = useCallback(
    ({ item, index }: { item: Cat | null; index: number }) => {
      if (!item) return <View style={{ flex: 1 }} />;
      return (
        <CatCard
          cat={item}
          index={index}
          isActive={item.id === activeCatId}
          onPress={() => setSelectedCat({ cat: item, index })}
          onSetActive={() => setActiveCat(item.id)}
        />
      );
    },
    [activeCatId]
  );

  return (
    <View style={{ flex: 1, backgroundColor: Colors.surfaceContainerLow }}>
      <RNModal
        visible={!!selectedCat}
        animationType="slide"
        onRequestClose={() => setSelectedCat(null)}
      >
        {selectedCat && (
          <CatDetailModal
            cat={selectedCat.cat}
            catIndex={selectedCat.index}
            onClose={() => setSelectedCat(null)}
          />
        )}
      </RNModal>

      <ScreenHeader
        title="My Cats"
        subtitle={`${cats.length} cat${cats.length !== 1 ? 's' : ''}`}
        right={
          <Pressable
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: 'rgba(255,254,238,0.12)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            onPress={() => router.push('/add-cat')}
          >
            <MaterialIcons name="add" size={22} color={`${Colors.surface}CC`} />
          </Pressable>
        }
      />

      {isLoading && cats.length === 0 ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={Colors.primary} />
        </View>
      ) : cats.length === 0 ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <Text variant="bodyLarge" style={{ color: Colors.onSurfaceVariant }}>
            No cats yet.
          </Text>
          <Button mode="contained" onPress={() => router.push('/add-cat')}>
            Add your first cat
          </Button>
        </View>
      ) : (
        <FlatList
          key={cats.length === 1 ? 'single' : 'multi'}
          data={cats.length === 1 ? cats : gridData}
          renderItem={renderCard}
          keyExtractor={(item, index) => (item ? String(item.id) : `placeholder-${index})`)}
          numColumns={cats.length === 1 ? 1 : 2}
          columnWrapperStyle={cats.length === 1 ? undefined : { gap: 10, marginBottom: 10 }}
          contentContainerStyle={{
            paddingHorizontal: 14,
            paddingTop: 14,
            paddingBottom: insets.bottom + 90,
            gap: cats.length === 1 ? 0 : undefined,
          }}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}
