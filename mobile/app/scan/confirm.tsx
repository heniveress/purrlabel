import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors } from '@/constants/theme';
import { Fonts } from '@/constants/fonts';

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

  const scrollRef = useRef<ScrollView>(null);
  const foodTypeY = useRef(0);
  const productDetailsY = useRef(0);

  const [text, setText] = useState(initialText);
  const [isEditing, setIsEditing] = useState(false);
  const [foodType, setFoodType] = useState<FoodType | null>(null);
  const [foodName, setFoodName] = useState('');
  const [brand, setBrand] = useState('');
  const [price, setPrice] = useState('');
  const [weightGrams, setWeightGrams] = useState('');
  const [kcalPer100g, setKcalPer100g] = useState('');
  const [foodTypeError, setFoodTypeError] = useState(false);
  const [foodNameError, setFoodNameError] = useState(false);

  const handleAnalyze = () => {
    if (!foodType) {
      setFoodTypeError(true);
      scrollRef.current?.scrollTo({ y: foodTypeY.current - 20, animated: true });
      return;
    }
    setFoodTypeError(false);

    if (!foodName.trim()) {
      setFoodNameError(true);
      scrollRef.current?.scrollTo({ y: productDetailsY.current - 20, animated: true });
      return;
    }
    setFoodNameError(false);

    const body: Record<string, unknown> = {
      ocrText: text,
      foodType,
      foodName: foodName.trim(),
    };
    if (brand) body.brand = brand;
    if (price) body.price = parseFloat(price);
    if (weightGrams) body.weightGrams = parseInt(weightGrams, 10);
    if (kcalPer100g) body.kcalPer100g = parseInt(kcalPer100g, 10);

    router.push({
      pathname: '/scan/loading',
      params: { scanParams: JSON.stringify(body) },
    } as any);
  };

  const detailFields = [
    { label: 'Brand name', value: brand, onChangeText: setBrand, keyboardType: 'default' },
    { label: 'Price in lei', value: price, onChangeText: setPrice, keyboardType: 'decimal-pad' },
    {
      label: 'Weight in grams',
      value: weightGrams,
      onChangeText: setWeightGrams,
      keyboardType: 'number-pad',
    },
    {
      label: 'kcal per 100g',
      value: kcalPer100g,
      onChangeText: setKcalPer100g,
      keyboardType: 'number-pad',
    },
  ];

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: Colors.surface }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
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
                fontSize: 13,
                ...Fonts.regular,
                color: Colors.onSurface,
                lineHeight: 20,
              }}
            />
          ) : (
            <ScrollView style={{ maxHeight: 160 }} nestedScrollEnabled>
              <Text
                style={{
                  fontSize: 13,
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
          <Text style={{ fontSize: 13, ...Fonts.semiBold, color: Colors.primary }}>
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
                      fontSize: 13,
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
            <Text
              style={{
                fontSize: 12,
                color: Colors.error,
                ...Fonts.regular,
              }}
            >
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
                Food name{'  '}
                <Text style={{ color: Colors.error }}>*</Text>
              </Text>
              <TextInput
                value={foodName}
                onChangeText={(v) => {
                  setFoodName(v);
                  if (v.trim()) setFoodNameError(false);
                }}
                placeholderTextColor={Colors.outline}
                style={{
                  backgroundColor: Colors.surfaceContainerLow,
                  borderRadius: 10,
                  paddingHorizontal: 13,
                  paddingVertical: 11,
                  fontSize: 14,
                  ...Fonts.semiBold,
                  color: Colors.onSurface,
                }}
              />
              {foodNameError && (
                <Text
                  style={{
                    fontSize: 12,
                    color: Colors.error,
                    ...Fonts.regular,
                    marginTop: 4,
                  }}
                >
                  Please enter the food name.
                </Text>
              )}
            </View>

            {detailFields.map(({ label, value, onChangeText, keyboardType }) => (
              <View key={label}>
                <Text style={fieldLabel}>{label}</Text>
                <TextInput
                  value={value}
                  onChangeText={onChangeText}
                  keyboardType={keyboardType as any}
                  placeholderTextColor={Colors.outline}
                  style={{
                    backgroundColor: Colors.surfaceContainerLow,
                    borderRadius: 10,
                    paddingHorizontal: 13,
                    paddingVertical: 11,
                    fontSize: 14,
                    ...Fonts.semiBold,
                    color: Colors.onSurface,
                  }}
                />
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      <View
        style={{
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: insets.bottom + 16,
          backgroundColor: Colors.surface,
          borderTopWidth: 1,
          borderTopColor: Colors.outlineVariant,
        }}
      >
        <Pressable
          onPress={handleAnalyze}
          style={{
            backgroundColor: Colors.primary,
            borderRadius: 16,
            paddingVertical: 16,
            alignItems: 'center',
          }}
        >
          <Text style={{ fontSize: 15, ...Fonts.extraBold, color: Colors.onPrimary }}>Analyze</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const sectionLabel = {
  fontSize: 11,
  ...Fonts.extraBold,
  color: Colors.outline,
  marginBottom: 8,
  textTransform: 'uppercase' as const,
  letterSpacing: 0.6,
};

const fieldLabel = {
  fontSize: 11,
  ...Fonts.extraBold,
  color: Colors.outline,
  marginBottom: 4,
  textTransform: 'uppercase' as const,
  letterSpacing: 0.5,
};
