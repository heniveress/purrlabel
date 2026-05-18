import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { Colors } from '@/constants/theme';
import { Fonts, FontSizes } from '@/constants/fonts';
import { ScreenHeader } from '@/components/ui/screen-header';
import { FOOD_TYPES, FoodDetail, FoodType } from '@/types/food';
import api from '@/services/api';
import { useScanPrefillStore } from '@/store/scan-prefill.store';
import {
  circularBtn,
  detailsCard,
  errorText,
  fieldLabel,
  inputStyle,
  sectionLabel,
} from '@/styles/brand.styles';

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

export default function AddProductScreen() {
  const { id: idParam } = useLocalSearchParams<{ id?: string }>();
  const foodId = idParam ? Number(idParam) : null;
  const isEditing = foodId !== null;
  const router = useRouter();
  const insets = useSafeAreaInsets();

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

  const setPrefill = useScanPrefillStore((s) => s.setPrefill);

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

  const backButton = (
    <Pressable style={circularBtn} onPress={() => router.back()}>
      <MaterialIcons name="arrow-back" size={22} color={`${Colors.surface}CC`} />
    </Pressable>
  );

  const title = isEditing ? (existing?.name ?? '...') : 'New Product';
  const subtitle = isEditing ? 'EDITING' : 'ADDING';

  if (loadingExisting) {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.surfaceContainerLow }}>
        <ScreenHeader title={title} subtitle={subtitle} left={backButton} />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={Colors.primary} />
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: Colors.surfaceContainerLow }}>
      <ScreenHeader title={title} subtitle={subtitle} left={backButton} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32, gap: 20 }}
        >
          <TouchableOpacity
            onPress={pickImage}
            style={{
              borderWidth: 1.5,
              borderStyle: 'dashed',
              borderColor: Colors.outlineVariant,
              borderRadius: 18,
              padding: 20,
              alignItems: 'center',
              gap: 8,
              backgroundColor: Colors.surfaceContainerLowest,
              overflow: 'hidden',
            }}
          >
            {displayImage ? (
              <Image
                source={{ uri: displayImage }}
                style={{ width: '100%', height: 180, borderRadius: 12 }}
                contentFit="cover"
              />
            ) : (
              <>
                <View
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 24,
                    backgroundColor: Colors.surfaceContainerLow,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <MaterialIcons name="photo-camera" size={24} color={Colors.onSurfaceVariant} />
                </View>
                <Text style={{ ...Fonts.bold, fontSize: FontSizes.body, color: Colors.onSurface }}>
                  Tap to upload photo
                </Text>
                <Text
                  style={{
                    ...Fonts.regular,
                    fontSize: FontSizes.caption,
                    color: Colors.onSurfaceVariant,
                  }}
                >
                  JPG, PNG · max ~5MB
                </Text>
              </>
            )}
          </TouchableOpacity>

          <View>
            <Text style={sectionLabel}>
              Food type{'  '}
              <Text style={{ color: Colors.error }}>*</Text>
            </Text>
            <Controller
              control={control}
              name="type"
              render={({ field: { onChange, value } }) => (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {FOOD_TYPES.map((ft) => {
                    const selected = value === ft.value;
                    return (
                      <Pressable
                        key={ft.value}
                        onPress={() => onChange(ft.value)}
                        style={{
                          paddingHorizontal: 14,
                          paddingVertical: 8,
                          borderRadius: 20,
                          backgroundColor: selected ? Colors.primary : Colors.surfaceContainerHigh,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: FontSizes.caption,
                            ...Fonts.semiBold,
                            color: selected ? Colors.onPrimary : Colors.onSurfaceVariant,
                          }}
                        >
                          {ft.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            />
            {errors.type && <Text style={errorText}>{errors.type.message}</Text>}
          </View>

          <View>
            <Text style={sectionLabel}>Product details</Text>
            <View style={detailsCard}>
              <View>
                <Text style={fieldLabel}>
                  Brand name{'  '}
                  <Text style={{ color: Colors.error }}>*</Text>
                </Text>
                <Controller
                  control={control}
                  name="brandName"
                  render={({ field: { onChange, value } }) => (
                    <>
                      <TextInput
                        value={value}
                        onFocus={() => fetchBrands(value.trim() || undefined)}
                        onChangeText={(v) => {
                          onChange(v);
                          if (brandDebounceRef.current) clearTimeout(brandDebounceRef.current);
                          brandDebounceRef.current = setTimeout(
                            () => fetchBrands(v.trim() || undefined),
                            300
                          );
                        }}
                        onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                        placeholderTextColor={Colors.outline}
                        style={inputStyle}
                      />
                      {showSuggestions && (
                        <FlatList
                          data={brandSuggestions}
                          keyExtractor={(item) => String(item.id)}
                          keyboardShouldPersistTaps="handled"
                          scrollEnabled={false}
                          style={{
                            backgroundColor: Colors.surfaceContainerLow,
                            borderRadius: 10,
                            marginTop: 4,
                            borderWidth: 1,
                            borderColor: Colors.outlineVariant,
                          }}
                          renderItem={({ item, index }) => (
                            <Pressable
                              onPress={() => {
                                onChange(item.name);
                                setBrandSuggestions([]);
                                setShowSuggestions(false);
                              }}
                              style={{
                                paddingHorizontal: 13,
                                paddingVertical: 11,
                                borderTopWidth: index === 0 ? 0 : 1,
                                borderTopColor: Colors.outlineVariant,
                              }}
                            >
                              <Text
                                style={{
                                  fontSize: FontSizes.input,
                                  ...Fonts.semiBold,
                                  color: Colors.onSurface,
                                }}
                              >
                                {item.name}
                              </Text>
                            </Pressable>
                          )}
                        />
                      )}
                    </>
                  )}
                />
                {errors.brandName && <Text style={errorText}>{errors.brandName.message}</Text>}
              </View>

              <View>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 4,
                  }}
                >
                  <Text style={fieldLabel}>
                    Food name{'  '}
                    <Text style={{ color: Colors.error }}>*</Text>
                  </Text>
                  <Pressable
                    onPress={handleTranslate}
                    disabled={!watchedFoodName.trim() || translating}
                    style={{ paddingVertical: 2, paddingHorizontal: 4 }}
                  >
                    {translating ? (
                      <ActivityIndicator size="small" color={Colors.primary} />
                    ) : (
                      <Text
                        style={{
                          fontSize: FontSizes.label,
                          ...Fonts.semiBold,
                          color: watchedFoodName.trim() ? Colors.primary : Colors.outline,
                        }}
                      >
                        Translate
                      </Text>
                    )}
                  </Pressable>
                </View>
                <Controller
                  control={control}
                  name="foodName"
                  render={({ field: { onChange, value } }) => (
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      autoCapitalize="words"
                      placeholderTextColor={Colors.outline}
                      style={inputStyle}
                    />
                  )}
                />
                {errors.foodName && <Text style={errorText}>{errors.foodName.message}</Text>}
              </View>

              <View>
                <Text style={fieldLabel}>Size</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Controller
                    control={control}
                    name="sizeValue"
                    render={({ field: { onChange, value } }) => (
                      <TextInput
                        value={value}
                        onChangeText={onChange}
                        keyboardType="decimal-pad"
                        placeholderTextColor={Colors.outline}
                        style={[inputStyle, { flex: 1 }]}
                      />
                    )}
                  />
                  <Controller
                    control={control}
                    name="sizeUnit"
                    render={({ field: { onChange, value } }) => (
                      <>
                        {(['g', 'kg'] as const).map((unit) => (
                          <Pressable
                            key={unit}
                            onPress={() => onChange(unit)}
                            style={{
                              paddingHorizontal: 16,
                              justifyContent: 'center',
                              borderRadius: 10,
                              backgroundColor:
                                value === unit ? Colors.primary : Colors.surfaceContainerLow,
                            }}
                          >
                            <Text
                              style={{
                                fontSize: FontSizes.input,
                                ...Fonts.semiBold,
                                color: value === unit ? Colors.onPrimary : Colors.onSurfaceVariant,
                              }}
                            >
                              {unit}
                            </Text>
                          </Pressable>
                        ))}
                      </>
                    )}
                  />
                </View>
                {errors.sizeValue && <Text style={errorText}>{errors.sizeValue.message}</Text>}
              </View>

              <View>
                <Text style={fieldLabel}>Price (lei)</Text>
                <Controller
                  control={control}
                  name="price"
                  render={({ field: { onChange, value } }) => (
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      keyboardType="decimal-pad"
                      placeholderTextColor={Colors.outline}
                      style={inputStyle}
                    />
                  )}
                />
                {errors.price && <Text style={errorText}>{errors.price.message}</Text>}
              </View>

              <View>
                <Text style={fieldLabel}>kcal per 100g</Text>
                <Controller
                  control={control}
                  name="kcalPer100g"
                  render={({ field: { onChange, value } }) => (
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      keyboardType="numeric"
                      placeholderTextColor={Colors.outline}
                      style={inputStyle}
                    />
                  )}
                />
                {errors.kcalPer100g && <Text style={errorText}>{errors.kcalPer100g.message}</Text>}
              </View>
            </View>
          </View>

          {isEditing && (
            <View>
              <Text style={sectionLabel}>Ingredients</Text>
              <View style={detailsCard}>
                {existing?.ingredients_raw ? (
                  <Text
                    style={{
                      ...Fonts.regular,
                      fontSize: FontSizes.caption,
                      color: Colors.onSurfaceVariant,
                      lineHeight: 20,
                    }}
                    numberOfLines={4}
                  >
                    {existing.ingredients_raw}
                  </Text>
                ) : (
                  <Text
                    style={{
                      ...Fonts.regular,
                      fontSize: FontSizes.caption,
                      color: Colors.onSurfaceVariant,
                    }}
                  >
                    No ingredients on record yet.
                  </Text>
                )}
                <Pressable
                  onPress={handleAnalyze}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    backgroundColor: Colors.surfaceContainerHigh,
                    borderRadius: 12,
                    paddingVertical: 12,
                  }}
                >
                  <MaterialIcons name="science" size={18} color={Colors.primary} />
                  <Text
                    style={{ ...Fonts.semiBold, fontSize: FontSizes.body, color: Colors.primary }}
                  >
                    {existing?.ingredients_raw ? 'Re-analyze Ingredients' : 'Analyze with Scanner'}
                  </Text>
                </Pressable>
              </View>
            </View>
          )}

          {saveError ? (
            <Text style={{ ...Fonts.regular, fontSize: FontSizes.body, color: Colors.error }}>
              {saveError}
            </Text>
          ) : null}

          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Pressable
              onPress={() => router.back()}
              style={{
                flex: 1,
                height: 52,
                borderRadius: 14,
                backgroundColor: Colors.surfaceContainerHigh,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ ...Fonts.bold, fontSize: FontSizes.action, color: Colors.onSurface }}>
                Cancel
              </Text>
            </Pressable>
            <Pressable
              onPress={handleSubmit(onSubmit)}
              disabled={saving}
              style={{
                flex: 1,
                height: 52,
                borderRadius: 14,
                backgroundColor: Colors.primary,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {saving ? (
                <ActivityIndicator color={Colors.onPrimary} size="small" />
              ) : (
                <Text
                  style={{ ...Fonts.bold, fontSize: FontSizes.action, color: Colors.onPrimary }}
                >
                  {isEditing ? 'Save' : 'Add'}
                </Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
