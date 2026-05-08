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
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { Colors } from '@/constants/theme';
import api from '@/services/api';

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

  const [text, setText] = useState(initialText);
  const [isEditing, setIsEditing] = useState(false);
  const [foodType, setFoodType] = useState<FoodType | null>(null);
  const [brand, setBrand] = useState('');
  const [price, setPrice] = useState('');
  const [weightGrams, setWeightGrams] = useState('');
  const [kcalPer100g, setKcalPer100g] = useState('');
  const [loading, setLoading] = useState(false);
  const [foodTypeError, setFoodTypeError] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleAnalyze = async () => {
    if (!foodType) {
      setFoodTypeError(true);
      scrollRef.current?.scrollTo({ y: foodTypeY.current - 20, animated: true });
      return;
    }
    setFoodTypeError(false);
    setSubmitError(null);
    setLoading(true);
    try {
      const body: Record<string, unknown> = { ocrText: text, foodType };
      if (brand) body.brand = brand;
      if (price) body.price = parseFloat(price);
      if (weightGrams) body.weightGrams = parseInt(weightGrams, 10);
      if (kcalPer100g) body.kcalPer100g = parseInt(kcalPer100g, 10);

      const { data } = await api.post('/scan', body);
      router.replace({
        pathname: '/scan/result',
        params: { result: JSON.stringify(data) },
      } as any);
    } catch (e: any) {
      console.error('Scan error:', e);
      console.error('Response data:', e?.response?.data);
      const msg =
        e?.response?.data?.message ?? e?.response?.data?.error ?? e?.message ?? JSON.stringify(e);
      setSubmitError(`Error: ${msg}`);
    } finally {
      setLoading(false);
    }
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
      <View
        style={{
          paddingTop: insets.top + 12,
          paddingBottom: 12,
          paddingHorizontal: 16,
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: Colors.surface,
        }}
      >
        <Pressable
          onPress={() => router.back()}
          style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}
        >
          <MaterialIcons name="chevron-left" size={28} color={Colors.onSurface} />
        </Pressable>
        <Text
          style={{
            flex: 1,
            textAlign: 'center',
            fontSize: 17,
            fontFamily: 'Nunito_700Bold',
            color: Colors.onSurface,
          }}
        >
          Confirm &amp; Analyze
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={sectionLabel}>Extracted text</Text>
        <View
          style={{
            backgroundColor: Colors.surfaceContainerLow,
            borderRadius: 12,
            padding: 12,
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
                fontFamily: 'Nunito_400Regular',
                color: Colors.onSurface,
                lineHeight: 20,
              }}
            />
          ) : (
            <ScrollView style={{ maxHeight: 160 }} nestedScrollEnabled>
              <Text
                style={{
                  fontSize: 13,
                  fontFamily: 'Nunito_400Regular',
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
          <Text style={{ fontSize: 13, fontFamily: 'Nunito_600SemiBold', color: Colors.primary }}>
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
                    backgroundColor: selected ? Colors.primary : 'transparent',
                    borderWidth: 1.5,
                    borderColor: selected ? Colors.primary : Colors.outline,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontFamily: 'Nunito_600SemiBold',
                      color: selected ? '#fff' : Colors.onSurfaceVariant,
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
                fontFamily: 'Nunito_400Regular',
              }}
            >
              Please select a food type.
            </Text>
          )}
        </View>

        <Text style={sectionLabel}>Product details</Text>
        <View
          style={{
            backgroundColor: Colors.surfaceContainerLow,
            borderRadius: 12,
            padding: 16,
            gap: 16,
          }}
        >
          {detailFields.map(({ label, value, onChangeText, keyboardType }) => (
            <View key={label}>
              <Text
                style={{
                  fontSize: 11,
                  fontFamily: 'Nunito_600SemiBold',
                  color: Colors.onSurfaceVariant,
                  marginBottom: 4,
                }}
              >
                {label}
              </Text>
              <TextInput
                value={value}
                onChangeText={onChangeText}
                keyboardType={keyboardType as any}
                placeholderTextColor={Colors.outline}
                style={{
                  backgroundColor: Colors.surfaceContainer,
                  borderRadius: 8,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  fontSize: 14,
                  fontFamily: 'Nunito_400Regular',
                  color: Colors.onSurface,
                }}
              />
            </View>
          ))}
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
          gap: 8,
        }}
      >
        {submitError && (
          <Text
            style={{
              fontSize: 13,
              color: Colors.error,
              fontFamily: 'Nunito_400Regular',
              textAlign: 'center',
            }}
          >
            {submitError}
          </Text>
        )}
        <Pressable
          onPress={handleAnalyze}
          disabled={loading}
          style={{
            backgroundColor: loading ? `${Colors.primary}99` : Colors.primary,
            borderRadius: 14,
            paddingVertical: 16,
            alignItems: 'center',
          }}
        >
          <Text style={{ fontSize: 16, fontFamily: 'Nunito_700Bold', color: Colors.onPrimary }}>
            {loading ? 'Analyzing…' : 'Analyze'}
          </Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const sectionLabel = {
  fontSize: 12,
  fontFamily: 'Nunito_600SemiBold',
  color: Colors.onSurfaceVariant,
  marginBottom: 8,
  textTransform: 'uppercase' as const,
  letterSpacing: 0.6,
};
