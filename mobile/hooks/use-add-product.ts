import { useEffect, useRef, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { FOOD_TYPES, FoodDetail, FoodType } from '@/types/food';
import api from '@/services/api';
import { useScanPrefillStore } from '@/store/scan-prefill.store';

const FOOD_TYPE_VALUES = FOOD_TYPES.map((ft) => ft.value) as [FoodType, ...FoodType[]];

const schema = z.object({
  foodName: z.string().min(1, 'Product name is required'),
  brandName: z.string().min(1, 'Brand is required'),
  type: z.enum(FOOD_TYPE_VALUES, { message: 'Please select a food type.' }),
  sizeValue: z
    .string()
    .min(1, 'Size is required')
    .refine((v) => !isNaN(Number(v)) && Number(v) > 0, 'Must be a positive number'),
  sizeUnit: z.enum(['g', 'kg']),
  price: z
    .string()
    .optional()
    .refine((v) => !v || (!isNaN(Number(v)) && Number(v) > 0), 'Must be a positive number'),
  kcalPer100g: z
    .string()
    .optional()
    .refine((v) => !v || (!isNaN(Number(v)) && Number(v) > 0), 'Must be a positive number'),
});

type FormValues = z.infer<typeof schema>;

export function useAddProduct(foodId: number | null) {
  const isEditing = foodId !== null;
  const router = useRouter();
  const setPrefill = useScanPrefillStore((s) => s.setPrefill);

  const [existing, setExisting] = useState<FoodDetail | null>(null);
  const [loadingExisting, setLoadingExisting] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [newImageUri, setNewImageUri] = useState<string | null>(null);
  const [translating, setTranslating] = useState(false);
  const [brandSuggestions, setBrandSuggestions] = useState<{ id: number; name: string }[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const brandDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      foodName: '',
      brandName: '',
      type: undefined as unknown as FoodType,
      sizeValue: '',
      sizeUnit: 'g' as const,
      price: '',
      kcalPer100g: '',
    },
  });

  useEffect(() => {
    if (!isEditing || !foodId) return;
    api
      .get<FoodDetail>(`/foods/${foodId}`)
      .then(({ data }) => {
        setExisting(data);
        reset({
          foodName: data.name,
          brandName: data.brand.name,
          type: data.type,
          sizeValue: String(data.variants[0]?.size_g ?? ''),
          sizeUnit: 'g',
          price: data.variants[0]?.price != null ? String(data.variants[0].price) : '',
          kcalPer100g: data.kcal_per_100g != null ? String(data.kcal_per_100g) : '',
        });
        setLoadingExisting(false);
      })
      .catch(() => setLoadingExisting(false));
  }, [foodId]);

  const watchedFoodName = watch('foodName');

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

  const displayImage = newImageUri ?? existing?.variants[0]?.image_url ?? null;

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      setNewImageUri(result.assets[0].uri);
    }
  };

  const buildFormData = (values: FormValues) => {
    const sizeGNum =
      values.sizeUnit === 'kg'
        ? Math.round(Number(values.sizeValue) * 1000)
        : Math.round(Number(values.sizeValue));

    const form = new FormData();
    form.append('foodName', values.foodName);
    form.append('brandName', values.brandName);
    form.append('foodType', values.type);
    form.append('sizeG', String(sizeGNum));
    if (values.price) form.append('price', values.price);
    if (values.kcalPer100g) form.append('kcalPer100g', values.kcalPer100g);
    if (newImageUri) {
      const filename = newImageUri.split('/').pop() ?? 'photo.jpg';
      const ext = (filename.split('.').pop() ?? 'jpg').toLowerCase();
      form.append('image', { uri: newImageUri, name: filename, type: `image/${ext}` } as any);
    }
    return form;
  };

  const onSubmit = async (values: FormValues) => {
    setSaving(true);
    setSaveError(null);
    try {
      const form = buildFormData(values);
      const headers = { 'Content-Type': 'multipart/form-data' };

      if (isEditing && foodId) {
        await api.put(`/foods/${foodId}`, form, { headers });
      } else {
        if (!values.price) {
          setSaveError('Price is required when adding a new product.');
          setSaving(false);
          return;
        }
        await api.post('/foods/manual', form, { headers });
      }
      router.back();
    } catch {
      setSaveError('Failed to save. Please try again.');
      setSaving(false);
    }
  };

  const handleAnalyze = () => {
    if (existing) {
      const sizeG = existing.variants[0]?.size_g;
      setPrefill({
        brand: existing.brand.name,
        foodName: existing.name,
        foodType: existing.type,
        weightGrams: sizeG != null ? String(sizeG) : '',
        weightUnit: 'g',
        price: existing.variants[0]?.price != null ? String(existing.variants[0].price) : '',
        kcalPer100g: existing.kcal_per_100g != null ? String(existing.kcal_per_100g) : '',
      });
    }
    router.push('/scan/camera' as any);
  };

  return {
    control,
    handleSubmit,
    errors,
    watchedFoodName,
    isEditing,
    loadingExisting,
    saving,
    saveError,
    existing,
    displayImage,
    translating,
    brandSuggestions,
    setBrandSuggestions,
    showSuggestions,
    setShowSuggestions,
    brandDebounceRef,
    handleTranslate,
    fetchBrands,
    pickImage,
    onSubmit,
    handleAnalyze,
  };
}
