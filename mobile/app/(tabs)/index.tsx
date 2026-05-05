import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from 'react-native-paper';

import { useAuthStore } from '@/store/auth.store';
import { View, Text } from 'react-native';
import { KcalResult } from '@/types/cat';
import { useCatStore } from '@/store/cat.store';
import { useState, useRef } from 'react';

export default function HomeScreen() {
  const { cats, activeCatId, isLoading, fetchCats, setActiveCat, getKcal } = useCatStore();
  const [kcalMap, setKcalMap] = useState<Record<number, KcalResult>>({});
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [userModalOpen, setUserModalOpen] = useState(false);

  return (
    <SafeAreaView edges={['top']}>
      <View>
        <View>
          <Text>Hello Heni!</Text>
          <Text>Ready to feed Pimpuriku?</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}
