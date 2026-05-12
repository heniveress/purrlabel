import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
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

import api from '@/services/api';
import { Colors } from '@/constants/theme';
import { Fonts, FontSizes } from '@/constants/fonts';
import { useCatStore } from '@/store/cat.store';

const FOOD_TYPES = [
  { value: 'WET_COMPLETE', label: 'Wet – Complete' },
  { value: 'WET_COMPLEMENTARY', label: 'Wet – Complementary' },
  { value: 'DRY_COMPLETE', label: 'Dry – Complete' },
  { value: 'WET_TREAT', label: 'Wet Treat' },
  { value: 'DRY_TREAT', label: 'Dry Treat' },
] as const;

type FoodType = (typeof FOOD_TYPES)[number]['value'];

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
  const [foodType, setFoodType] = useState<FoodType | null>(null);
  const [brand, setBrand] = useState('');
  const [foodName, setFoodName] = useState('');
  const [price, setPrice] = useState('');
  const [weightGrams, setWeightGrams] = useState('');
  const [weightUnit, setWeightUnit] = useState<'g' | 'kg'>('g');
  const [kcalPer100g, setKcalPer100g] = useState('');
  const [foodTypeError, setFoodTypeError] = useState(false);
  const [brandError, setBrandError] = useState(false);
  const [foodNameError, setFoodNameError] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [brandSuggestions, setBrandSuggestions] = useState<{ id: number; name: string }[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const brandDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  const handleBrandFocus = () => {
    fetchBrands(brand.trim() || undefined);
  };

  const handleBrandChange = (v: string) => {
    setBrand(v);
    if (v.trim()) setBrandError(false);
    if (brandDebounceRef.current) clearTimeout(brandDebounceRef.current);
    brandDebounceRef.current = setTimeout(() => fetchBrands(v.trim() || undefined), 300);
  };

  const handleBrandSelect = (name: string) => {
    setBrand(name);
    setBrandSuggestions([]);
    setShowSuggestions(false);
    setBrandError(false);
  };

  const handleTranslate = async () => {
    if (!foodName.trim() || translating) return;
    setTranslating(true);
    try {
      const { data } = await api.post('/scan/translate', { foodName: foodName.trim() });
      setFoodName(data.translated);
    } finally {
      setTranslating(false);
    }
  };

  const handleAnalyze = () => {
    if (!foodType) {
      setFoodTypeError(true);
      scrollRef.current?.scrollTo({ y: foodTypeY.current - 20, animated: true });
      return;
    }
    setFoodTypeError(false);

    if (!brand.trim()) {
      setBrandError(true);
      scrollRef.current?.scrollTo({ y: productDetailsY.current - 20, animated: true });
      return;
    }
    setBrandError(false);

    if (!foodName.trim()) {
      setFoodNameError(true);
      scrollRef.current?.scrollTo({ y: productDetailsY.current - 20, animated: true });
      return;
    }
    setFoodNameError(false);

    const toTitleCase = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());

    const body: Record<string, unknown> = {
      ocrText: text,
      foodType,
      brand: brand.trim(),
      foodName: toTitleCase(foodName.trim()),
      ...(activeCatId ? { catId: activeCatId } : {}),
    };
    if (price) body.price = parseFloat(price);
    if (weightGrams) {
      const parsed = parseFloat(weightGrams);
      body.weightGrams = weightUnit === 'kg' ? Math.round(parsed * 1000) : Math.round(parsed);
    }
    if (kcalPer100g) body.kcalPer100g = parseInt(kcalPer100g, 10);

    router.push({
      pathname: '/scan/loading',
      params: { scanParams: JSON.stringify(body) },
    } as any);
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
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
            {FOOD_TYPES.map((ft) => {
              const selected = foodType === ft.value;
              return (
                <Pressable
                  key={ft.value}
                  onPress={() => {
                    setFoodType(ft.value);
                    setFoodTypeError(false);
                  }}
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
          {foodTypeError && (
            <Text style={{ fontSize: FontSizes.label, color: Colors.error, ...Fonts.regular }}>
              Please select a food type.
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
              <TextInput
                value={brand}
                onFocus={handleBrandFocus}
                onChangeText={handleBrandChange}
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
                      onPress={() => handleBrandSelect(item.name)}
                      style={{
                        paddingHorizontal: 13,
                        paddingVertical: 11,
                        borderTopWidth: index === 0 ? 0 : 1,
                        borderTopColor: Colors.outlineVariant,
                      }}
                    >
                      <Text style={{ fontSize: FontSizes.input, ...Fonts.semiBold, color: Colors.onSurface }}>
                        {item.name}
                      </Text>
                    </Pressable>
                  )}
                />
              )}
              {brandError && (
                <Text
                  style={{
                    fontSize: FontSizes.label,
                    color: Colors.error,
                    ...Fonts.regular,
                    marginTop: 4,
                  }}
                >
                  Please enter the brand name.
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
                  disabled={!foodName.trim() || translating}
                  style={{ paddingVertical: 2, paddingHorizontal: 4 }}
                >
                  {translating ? (
                    <ActivityIndicator size="small" color={Colors.primary} />
                  ) : (
                    <Text
                      style={{
                        fontSize: FontSizes.label,
                        ...Fonts.semiBold,
                        color: foodName.trim() ? Colors.primary : Colors.outline,
                      }}
                    >
                      Translate
                    </Text>
                  )}
                </Pressable>
              </View>
              <TextInput
                value={foodName}
                onChangeText={(v) => {
                  setFoodName(v);
                  if (v.trim()) setFoodNameError(false);
                }}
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
              {foodNameError && (
                <Text
                  style={{
                    fontSize: FontSizes.label,
                    color: Colors.error,
                    ...Fonts.regular,
                    marginTop: 4,
                  }}
                >
                  Please enter the food name.
                </Text>
              )}
            </View>

            <View>
              <Text style={fieldLabel}>Price in lei</Text>
              <TextInput
                value={price}
                onChangeText={setPrice}
                keyboardType="decimal-pad"
                placeholderTextColor={Colors.outline}
                style={inputStyle}
              />
            </View>

            <View>
              <Text style={fieldLabel}>Weight</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput
                  value={weightGrams}
                  onChangeText={setWeightGrams}
                  keyboardType={weightUnit === 'kg' ? 'decimal-pad' : 'number-pad'}
                  placeholderTextColor={Colors.outline}
                  style={[inputStyle, { flex: 1 }]}
                />
                {(['g', 'kg'] as const).map((unit) => (
                  <Pressable
                    key={unit}
                    onPress={() => setWeightUnit(unit)}
                    style={{
                      paddingHorizontal: 16,
                      justifyContent: 'center',
                      borderRadius: 10,
                      backgroundColor:
                        weightUnit === unit ? Colors.primary : Colors.surfaceContainerLow,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: FontSizes.input,
                        ...Fonts.semiBold,
                        color: weightUnit === unit ? Colors.onPrimary : Colors.onSurfaceVariant,
                      }}
                    >
                      {unit}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View>
              <Text style={fieldLabel}>kcal per 100g</Text>
              <TextInput
                value={kcalPer100g}
                onChangeText={setKcalPer100g}
                keyboardType="number-pad"
                placeholderTextColor={Colors.outline}
                style={inputStyle}
              />
            </View>
          </View>
        </View>

        <View style={{ marginTop: 'auto', paddingTop: 20 }}>
          <Pressable
            onPress={handleAnalyze}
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
