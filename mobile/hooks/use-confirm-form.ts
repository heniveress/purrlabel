import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import api from '@/services/api';
import { useCatStore } from '@/store/cat.store';
import { useScanPrefillStore } from '@/store/scan-prefill.store';
import { FOOD_TYPE_VALUES } from '@/types/food';

const confirmSchema = z.object({
  foodType: z.enum(FOOD_TYPE_VALUES, { message: 'Please select a food type.' }),
  brand: z.string().min(1, 'Please enter the brand name.'),
  foodName: z.string().min(1, 'Please enter the food name.'),
  price: z.string().optional(),
  weightGrams: z.string().optional(),
  weightUnit: z.enum(['g', 'kg']),
  kcalPer100g: z.string().optional(),
});

type ConfirmFormValues = z.infer<typeof confirmSchema>;

export function useConfirmForm(initialText: string) {
  const router = useRouter();
  const activeCatId = useCatStore((s) => s.activeCatId);
  const prefill = useScanPrefillStore((s) => s.prefill);
  const clearPrefill = useScanPrefillStore((s) => s.clearPrefill);

  const [text, setText] = useState(initialText);
  const [isEditing, setIsEditing] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [brandSuggestions, setBrandSuggestions] = useState<{ id: number; name: string }[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const brandDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ConfirmFormValues>({
    resolver: zodResolver(confirmSchema),
    defaultValues: {
      foodType: undefined,
      brand: '',
      foodName: '',
      price: '',
      weightGrams: '',
      weightUnit: 'g',
      kcalPer100g: '',
    },
  });

  // Intentionally runs once on mount to apply prefill snapshot, deps would cause re-runs after clearPrefill nulls it
  useEffect(() => {
    if (!prefill) return;
    setValue('brand', prefill.brand);
    setValue('foodName', prefill.foodName);
    setValue('foodType', prefill.foodType);
    setValue('weightGrams', prefill.weightGrams);
    setValue('weightUnit', prefill.weightUnit);
    setValue('price', prefill.price);
    setValue('kcalPer100g', prefill.kcalPer100g);
    clearPrefill();
  }, []);

  const watchedFoodName = watch('foodName');
  const watchedWeightUnit = watch('weightUnit');

  const fetchBrands = async (search?: string) => {
    try {
      const { data } = await api.get('/foods/brands', {
        params: search ? { search } : undefined,
      });
      setBrandSuggestions(data);
      setShowSuggestions(data.length > 0);
    } catch {
      // ignore
    }
  };

  const handleTranslate = async () => {
    if (!watchedFoodName.trim() || translating) return;
    setTranslating(true);
    try {
      const { data } = await api.post('/scan/translate', { foodName: watchedFoodName.trim() });
      setValue('foodName', data.translated);
    } finally {
      setTranslating(false);
    }
  };

  const onSubmit = (values: ConfirmFormValues) => {
    const toTitleCase = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());

    const body: Record<string, unknown> = {
      ocrText: text,
      foodType: values.foodType,
      brand: values.brand.trim(),
      foodName: toTitleCase(values.foodName.trim()),
      ...(activeCatId ? { catId: activeCatId } : {}),
    };
    if (values.price) body.price = parseFloat(values.price);
    if (values.weightGrams) {
      const parsed = parseFloat(values.weightGrams);
      body.weightGrams =
        values.weightUnit === 'kg' ? Math.round(parsed * 1000) : Math.round(parsed);
    }
    if (values.kcalPer100g) body.kcalPer100g = parseInt(values.kcalPer100g, 10);

    router.push({
      pathname: '/scan/loading',
      params: { scanParams: JSON.stringify(body) },
    } as any);
  };

  return {
    control,
    handleSubmit,
    errors,
    watchedFoodName,
    watchedWeightUnit,
    text,
    setText,
    isEditing,
    setIsEditing,
    translating,
    handleTranslate,
    brandSuggestions,
    setBrandSuggestions,
    showSuggestions,
    setShowSuggestions,
    brandDebounceRef,
    fetchBrands,
    onSubmit,
  };
}
