import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { useCatStore } from '@/store/cat.store';
import api from '@/services/api';
import type { RecentScan } from '@/types/scan';

export function useHomeScreen() {
  const { cats, activeCatId, fetchCats, setActiveCat, getKcal } = useCatStore();
  const [activeCatKcal, setActiveCatKcal] = useState<number | null>(null);
  const [recentScans, setRecentScans] = useState<RecentScan[]>([]);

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

  return {
    cats,
    activeCatId,
    setActiveCat,
    activeCat,
    activeCatIndex,
    activeCatKcal,
    recentScans,
  };
}
