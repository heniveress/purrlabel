import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';

import { FoodDetail } from '@/types/food';
import api from '@/services/api';

export function useProductDetail(id: string) {
  const router = useRouter();

  const [food, setFood] = useState<FoodDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchFood = useCallback(() => {
    setLoading(true);
    setError(false);
    api
      .get<FoodDetail>(`/foods/${id}`)
      .then(({ data }) => {
        setFood(data);
        setLoading(false);
      })
      .catch(() => {
        setError(true);
        setLoading(false);
      });
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      fetchFood();
    }, [fetchFood])
  );

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.delete(`/foods/${id}`);
      router.back();
    } catch {
      setDeleting(false);
      setShowDelete(false);
    }
  };

  return {
    food,
    loading,
    error,
    fetchFood,
    showDelete,
    setShowDelete,
    deleting,
    handleDelete,
  };
}
