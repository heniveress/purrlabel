import { useState, useCallback, useEffect } from 'react';

import { Colors } from '@/constants/theme';
import { FoodItem, FoodVariant } from '@/types/food';
import { DietVariant } from '@/types/diet.types';
import api from '@/services/api';

interface UseFoodPickerParams {
  foodTypeFilter: 'wet' | 'dry';
  selected: DietVariant | null;
  onSelect: (variant: DietVariant) => void;
  visible?: boolean;
  onClose?: () => void;
}

export function useFoodPicker({
  foodTypeFilter,
  selected,
  onSelect,
  visible,
  onClose,
}: UseFoodPickerParams) {
  const isControlled = visible !== undefined;

  const [internalVisible, setInternalVisible] = useState(false);
  const [step, setStep] = useState<'food' | 'variant'>('food');
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [search, setSearch] = useState('');

  const modalVisible = isControlled ? (visible ?? false) : internalVisible;

  const close = useCallback(() => {
    if (isControlled) {
      onClose?.();
    } else {
      setInternalVisible(false);
    }
  }, [isControlled, onClose]);

  const apiType = foodTypeFilter === 'wet' ? 'WET_COMPLETE' : 'DRY_COMPLETE';
  const accentColor = foodTypeFilter === 'wet' ? Colors.primary : Colors.secondary;
  const badgeBg = foodTypeFilter === 'wet' ? Colors.primaryContainer : Colors.secondaryContainer;

  const fetchFoods = useCallback(() => {
    setStep('food');
    setSelectedFood(null);
    setSearch('');
    setLoading(true);
    api
      .get<FoodItem[]>('/foods', { params: { type: apiType } })
      .then(({ data }) => setFoods(data))
      .catch(() => setFoods([]))
      .finally(() => setLoading(false));
  }, [apiType]);

  const openSheet = useCallback(() => {
    setInternalVisible(true);
    fetchFoods();
  }, [fetchFoods]);

  // isControlled is stable (derived from whether prop was passed); fetchFoods changes only when foodTypeFilter changes
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (isControlled && visible === true) {
      fetchFoods();
    }
  }, [visible]);

  const handleFoodPress = (food: FoodItem) => {
    if (food.kcal_per_100g === null) return;
    if (food.variants.length === 1) {
      commitVariant(food, food.variants[0]);
    } else {
      setSelectedFood(food);
      setStep('variant');
    }
  };

  const commitVariant = (food: FoodItem, variant: FoodVariant) => {
    const dietVariant: DietVariant = {
      id: variant.id,
      size_g: variant.size_g,
      price: String(variant.price),
      image_url: variant.image_url,
      food: {
        id: food.id,
        name: food.name,
        type: food.type,
        score: food.score,
        kcal_per_100g: food.kcal_per_100g !== null ? String(food.kcal_per_100g) : null,
        brand: food.brand,
      },
    };
    onSelect(dietVariant);
    close();
  };

  const filteredFoods = search.trim()
    ? foods.filter(
        (f) =>
          f.name.toLowerCase().includes(search.toLowerCase()) ||
          f.brand.name.toLowerCase().includes(search.toLowerCase())
      )
    : foods;

  const selectedLabel = selected ? `${selected.food.name} · ${selected.size_g}g` : 'Select product';

  return {
    isControlled,
    modalVisible,
    close,
    step,
    setStep,
    loading,
    filteredFoods,
    selectedFood,
    search,
    setSearch,
    accentColor,
    badgeBg,
    selectedLabel,
    openSheet,
    handleFoodPress,
    commitVariant,
  };
}
