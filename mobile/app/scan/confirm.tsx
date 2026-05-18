import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { z } from 'zod';

import api from '@/services/api';
import { Colors } from '@/constants/theme';
import { Fonts, FontSizes } from '@/constants/fonts';
import { useCatStore } from '@/store/cat.store';
import { useScanPrefillStore } from '@/store/scan-prefill.store';
import { FOOD_TYPE_VALUES, FOOD_TYPES } from '@/types/food';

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

export default function ConfirmScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { ocrText: rawOcrText } = useLocalSearchParams<{ ocrText: string }>();
  const initialText = Array.isArray(rawOcrText) ? rawOcrText[0] : (rawOcrText ?? '');

  const activeCatId = useCatStore((s) => s.activeCatId);

  const scrollRef = useRef<ScrollView>(null);
  const foodTypeY = useRef(0);
  const productDetailsY = useRef(0);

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

  const prefill = useScanPrefillStore((s) => s.prefill);
  const clearPrefill = useScanPrefillStore((s) => s.clearPrefill);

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

  const watchedFoodName = watch('foodName');
  const watchedWeightUnit = watch('weightUnit');

  const handleTranslate = async () => {
    const foodName = watchedFoodName;
    if (!foodName.trim() || translating) return;
    setTranslating(true);
    try {
      const { data } = await api.post('/scan/translate', { foodName: foodName.trim() });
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

  const onInvalid = () => {
    if (errors.foodType) {
      scrollRef.current?.scrollTo({ y: foodTypeY.current - 20, animated: true });
    } else if (errors.brand || errors.foodName) {
      scrollRef.current?.scrollTo({ y: productDetailsY.current - 20, animated: true });
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: Colors.surface }} behavior="padding">
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 16, flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={sectionLabel}>Extracted text</Text>
        <View
          style={{
            backgroundColor: Colors.surfaceContainerLowest,
            borderRadius: 14,
            padding: 14,
            borderWidth: 1.5,
            borderColor: Colors.outlineVariant,
            marginBottom: 6,
          }}
        >
          {isEditing ? (
            <TextInput
              multiline
              value={text}
              onChangeText={setText}
              autoFocus
              style={{
                maxHeight: 160,
                fontSize: FontSizes.caption,
                ...Fonts.regular,
                color: Colors.onSurface,
                lineHeight: 20,
              }}
            />
          ) : (
            <ScrollView style={{ maxHeight: 160 }} nestedScrollEnabled>
              <Text
                style={{
                  fontSize: FontSizes.caption,
                  ...Fonts.regular,
                  color: Colors.onSurface,
                  lineHeight: 20,
                }}
              >
                {text}
              </Text>
            </ScrollView>
          )}
        </View>
        <Pressable
          onPress={() => setIsEditing((v) => !v)}
          style={{ alignSelf: 'flex-end', marginBottom: 24, paddingVertical: 4 }}
        >
          <Text style={{ fontSize: FontSizes.caption, ...Fonts.semiBold, color: Colors.primary }}>
            {isEditing ? 'Done' : 'Edit'}
          </Text>
        </Pressable>

        <View
          onLayout={(e) => {
            foodTypeY.current = e.nativeEvent.layout.y;
          }}
          style={{ marginBottom: 24 }}
        >
          <Text style={sectionLabel}>
            Food type{'  '}
            <Text style={{ color: Colors.error }}>*</Text>
          </Text>
          <Controller
            control={control}
            name="foodType"
            render={({ field: { onChange, value } }) => (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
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
          {errors.foodType && (
            <Text style={{ fontSize: FontSizes.label, color: Colors.error, ...Fonts.regular }}>
              {errors.foodType.message}
            </Text>
          )}
        </View>

        <View
          onLayout={(e) => {
            productDetailsY.current = e.nativeEvent.layout.y;
          }}
        >
          <Text style={sectionLabel}>Product details</Text>
          <View
            style={{
              backgroundColor: Colors.surfaceContainerLowest,
              borderRadius: 16,
              padding: 16,
              borderWidth: 1.5,
              borderColor: Colors.outlineVariant,
              gap: 16,
            }}
          >
            <View>
              <Text style={fieldLabel}>
                Brand name{'  '}
                <Text style={{ color: Colors.error }}>*</Text>
              </Text>
              <Controller
                control={control}
                name="brand"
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
                      style={{
                        backgroundColor: Colors.surfaceContainerLow,
                        borderRadius: 10,
                        paddingHorizontal: 13,
                        paddingVertical: 11,
                        fontSize: FontSizes.input,
                        ...Fonts.semiBold,
                        color: Colors.onSurface,
                      }}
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
              {errors.brand && (
                <Text
                  style={{
                    fontSize: FontSizes.label,
                    color: Colors.error,
                    ...Fonts.regular,
                    marginTop: 4,
                  }}
                >
                  {errors.brand.message}
                </Text>
              )}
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
                    style={{
                      backgroundColor: Colors.surfaceContainerLow,
                      borderRadius: 10,
                      paddingHorizontal: 13,
                      paddingVertical: 11,
                      fontSize: FontSizes.input,
                      ...Fonts.semiBold,
                      color: Colors.onSurface,
                    }}
                  />
                )}
              />
              {errors.foodName && (
                <Text
                  style={{
                    fontSize: FontSizes.label,
                    color: Colors.error,
                    ...Fonts.regular,
                    marginTop: 4,
                  }}
                >
                  {errors.foodName.message}
                </Text>
              )}
            </View>

            <View>
              <Text style={fieldLabel}>Price in lei</Text>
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
            </View>

            <View>
              <Text style={fieldLabel}>Weight</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Controller
                  control={control}
                  name="weightGrams"
                  render={({ field: { onChange, value } }) => (
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      keyboardType={watchedWeightUnit === 'kg' ? 'decimal-pad' : 'number-pad'}
                      placeholderTextColor={Colors.outline}
                      style={[inputStyle, { flex: 1 }]}
                    />
                  )}
                />
                <Controller
                  control={control}
                  name="weightUnit"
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
                    keyboardType="number-pad"
                    placeholderTextColor={Colors.outline}
                    style={inputStyle}
                  />
                )}
              />
            </View>
          </View>
        </View>

        <View style={{ marginTop: 'auto', paddingTop: 20 }}>
          <Pressable
            onPress={handleSubmit(onSubmit, onInvalid)}
            style={{
              backgroundColor: Colors.primary,
              borderRadius: 16,
              paddingVertical: 16,
              alignItems: 'center',
            }}
          >
            <Text
              style={{ fontSize: FontSizes.action, ...Fonts.extraBold, color: Colors.onPrimary }}
            >
              Analyze
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const sectionLabel = {
  fontSize: FontSizes.label,
  ...Fonts.extraBold,
  color: Colors.outline,
  marginBottom: 8,
  textTransform: 'uppercase' as const,
  letterSpacing: 0.6,
};

const fieldLabel = {
  fontSize: FontSizes.label,
  ...Fonts.extraBold,
  color: Colors.outline,
  marginBottom: 4,
  textTransform: 'uppercase' as const,
  letterSpacing: 0.5,
};

const inputStyle = {
  backgroundColor: Colors.surfaceContainerLow,
  borderRadius: 10,
  paddingHorizontal: 13,
  paddingVertical: 11,
  fontSize: FontSizes.input,
  ...Fonts.semiBold,
  color: Colors.onSurface,
};
