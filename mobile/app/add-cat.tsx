import React, { useState } from 'react';
import { View, ScrollView, TouchableOpacity, KeyboardAvoidingView, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {
  Text,
  IconButton,
  Button,
  TextInput,
  Switch,
  SegmentedButtons,
  Divider,
} from 'react-native-paper';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRouter, useLocalSearchParams } from 'expo-router';

import { useCatStore } from '@/store/cat.store';
import { CatGender, ActivityLevel } from '@/types/cat';
import { Colors } from '@/constants/theme';
import { BCS_COLORS, BCS_LABELS } from '@/constants/bcs';
import { ScreenHeader } from '@/components/ui/screen-header';

const addCatSchema = z.object({
  name: z.string().min(1, 'Name is required').max(50),
  birth_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format: YYYY-MM-DD')
    .refine((v) => {
      const [y, m, d] = v.split('-').map(Number);
      const date = new Date(y, m - 1, d);
      return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
    }, 'Invalid date')
    .refine((v) => {
      const [y, m, d] = v.split('-').map(Number);
      return new Date(y, m - 1, d) <= new Date();
    }, 'Birth date cannot be in the future'),
  weight_kg: z
    .string()
    .refine((v) => !isNaN(Number(v)) && Number(v) > 0, 'Must be a positive number'),
  gender: z.enum(['MALE', 'FEMALE'], { message: 'Gender is required' }),
  breed: z.string().optional(),
  is_neutered: z.boolean(),
  body_condition_score: z.string().min(1, 'Body condition score is required'),
  activity_level: z.enum(['LOW', 'MEDIUM', 'HIGH'], { message: 'Activity level is required' }),
  allergies: z.string().optional(),
  health_notes: z.string().optional(),
});

type AddCatFormValues = z.infer<typeof addCatSchema>;

export default function AddCatScreen() {
  const router = useRouter();
  const { catId: catIdParam } = useLocalSearchParams<{ catId?: string }>();
  const catId = catIdParam ? parseInt(catIdParam, 10) : null;
  const isEditing = catId !== null;

  const { createCat, updateCat, cats, isLoading } = useCatStore();
  const existingCat = isEditing ? (cats.find((c) => c.id === catId) ?? null) : null;

  const insets = useSafeAreaInsets();
  const [newImageUri, setNewImageUri] = useState<string | null>(null);
  const displayImage = newImageUri ?? existingCat?.image_url ?? null;

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      setNewImageUri(result.assets[0].uri);
    }
  };

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AddCatFormValues>({
    resolver: zodResolver(addCatSchema),
    defaultValues: existingCat
      ? {
          name: existingCat.name,
          birth_date: existingCat.birth_date.slice(0, 10),
          weight_kg: String(existingCat.weight_kg),
          gender: existingCat.gender,
          breed: existingCat.breed ?? '',
          is_neutered: existingCat.is_neutered,
          body_condition_score:
            existingCat.body_condition_score != null
              ? String(existingCat.body_condition_score)
              : '',
          activity_level: existingCat.activity_level,
          allergies: existingCat.allergies ?? '',
          health_notes: existingCat.health_notes ?? '',
        }
      : {
          name: '',
          birth_date: '',
          weight_kg: '',
          gender: undefined,
          breed: '',
          is_neutered: false,
          body_condition_score: '',
          activity_level: undefined,
          allergies: '',
          health_notes: '',
        },
  });

  const handleClose = () => {
    reset();
    setNewImageUri(null);
    router.back();
  };

  const onSubmit = async (values: AddCatFormValues) => {
    try {
      const body = {
        name: values.name,
        birth_date: values.birth_date,
        weight_kg: Number(values.weight_kg),
        gender: values.gender as CatGender,
        is_neutered: values.is_neutered,
        activity_level: values.activity_level as ActivityLevel,
        breed: values.breed || undefined,
        body_condition_score: Number(values.body_condition_score),
        allergies: values.allergies || undefined,
        health_notes: values.health_notes || undefined,
      };
      if (isEditing && catId !== null) {
        await updateCat(catId, body, newImageUri ?? undefined);
      } else {
        await createCat(body, newImageUri ?? undefined);
      }
      handleClose();
    } catch {
      // error is set in the store
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: Colors.surfaceContainerLow }}>
      <ScreenHeader
        title={isEditing ? 'Edit Cat' : 'Add New Cat'}
        right={
          <IconButton
            icon="close"
            iconColor={Colors.surface}
            size={24}
            onPress={handleClose}
            style={{ margin: 0 }}
          />
        }
      />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 8, padding: 16, paddingBottom: insets.bottom + 24 }}
        >
          <TouchableOpacity
            onPress={pickImage}
            style={{
              alignSelf: 'center',
              width: 96,
              height: 96,
              borderRadius: 48,
              backgroundColor: Colors.primaryContainer,
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              marginBottom: 4,
            }}
          >
            {displayImage ? (
              <Image
                source={{ uri: displayImage }}
                style={{ width: '100%', height: '100%' }}
                contentFit="cover"
              />
            ) : (
              <IconButton icon="camera-plus" iconColor={Colors.primary} size={32} />
            )}
          </TouchableOpacity>
          <Text
            variant="bodySmall"
            style={{ color: Colors.onSurfaceVariant, textAlign: 'center', marginBottom: 4 }}
          >
            Tap to add photo
          </Text>

          <Controller
            control={control}
            name="name"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                label="Name *"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={!!errors.name}
                mode="outlined"
              />
            )}
          />
          {errors.name ? (
            <Text variant="bodySmall" style={{ color: Colors.error }}>
              {errors.name.message}
            </Text>
          ) : null}

          <Text
            variant="labelMedium"
            style={{ color: errors.gender ? Colors.error : Colors.onSurfaceVariant }}
          >
            Gender *
          </Text>
          <Controller
            control={control}
            name="gender"
            render={({ field: { onChange, value } }) => (
              <SegmentedButtons
                value={value}
                onValueChange={onChange}
                buttons={[
                  { value: 'FEMALE', label: '♀ Female' },
                  { value: 'MALE', label: '♂ Male' },
                ]}
              />
            )}
          />
          {errors.gender ? (
            <Text variant="bodySmall" style={{ color: Colors.error }}>
              {errors.gender.message}
            </Text>
          ) : null}

          <Controller
            control={control}
            name="birth_date"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                label="Birth Date * (YYYY-MM-DD)"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={!!errors.birth_date}
                mode="outlined"
                keyboardType="numbers-and-punctuation"
                placeholder="2023-01-15"
              />
            )}
          />
          {errors.birth_date ? (
            <Text variant="bodySmall" style={{ color: Colors.error }}>
              {errors.birth_date.message}
            </Text>
          ) : null}

          <Controller
            control={control}
            name="weight_kg"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                label="Weight (kg) *"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={!!errors.weight_kg}
                mode="outlined"
                keyboardType="decimal-pad"
                placeholder="4.5"
              />
            )}
          />
          {errors.weight_kg ? (
            <Text variant="bodySmall" style={{ color: Colors.error }}>
              {errors.weight_kg.message}
            </Text>
          ) : null}

          <Controller
            control={control}
            name="breed"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                label="Breed"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                mode="outlined"
                placeholder="e.g. Domestic Shorthair"
              />
            )}
          />

          <Text
            variant="labelMedium"
            style={{ color: errors.activity_level ? Colors.error : Colors.onSurfaceVariant }}
          >
            Activity Level *
          </Text>
          <Controller
            control={control}
            name="activity_level"
            render={({ field: { onChange, value } }) => (
              <SegmentedButtons
                value={value}
                onValueChange={onChange}
                buttons={[
                  { value: 'LOW', label: 'Low' },
                  { value: 'MEDIUM', label: 'Medium' },
                  { value: 'HIGH', label: 'High' },
                ]}
              />
            )}
          />
          {errors.activity_level ? (
            <Text variant="bodySmall" style={{ color: Colors.error }}>
              {errors.activity_level.message}
            </Text>
          ) : null}

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingVertical: 4,
            }}
          >
            <Text variant="bodyMedium">Neutered / Spayed</Text>
            <Controller
              control={control}
              name="is_neutered"
              render={({ field: { onChange, value } }) => (
                <Switch value={value} onValueChange={onChange} color={Colors.primary} />
              )}
            />
          </View>

          <Text
            variant="labelMedium"
            style={{ color: errors.body_condition_score ? Colors.error : Colors.onSurfaceVariant }}
          >
            Body Condition Score (1–9) *
          </Text>
          <Controller
            control={control}
            name="body_condition_score"
            render={({ field: { onChange, value } }) => {
              const selected = value ? parseInt(value) : null;
              return (
                <View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    {Array.from({ length: 9 }, (_, i) => i + 1).map((score) => {
                      const isSelected = selected === score;
                      return (
                        <TouchableOpacity
                          key={score}
                          onPress={() => onChange(isSelected ? '' : String(score))}
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: 17,
                            backgroundColor: BCS_COLORS[score - 1],
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderWidth: isSelected ? 2.5 : 0,
                            borderColor: Colors.onSurface,
                            opacity: selected && !isSelected ? 0.45 : 1,
                            transform: [{ scale: isSelected ? 1.18 : 1 }],
                          }}
                        >
                          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>
                            {score}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  {selected ? (
                    <Text
                      variant="bodySmall"
                      style={{
                        color: BCS_COLORS[selected - 1],
                        marginTop: 8,
                        fontWeight: '600',
                        textAlign: 'center',
                      }}
                    >
                      {BCS_LABELS[selected]}
                    </Text>
                  ) : null}
                </View>
              );
            }}
          />

          {errors.body_condition_score ? (
            <Text variant="bodySmall" style={{ color: Colors.error }}>
              {errors.body_condition_score.message}
            </Text>
          ) : null}

          <Divider />
          <Text variant="labelMedium" style={{ color: Colors.onSurfaceVariant }}>
            Health (optional)
          </Text>

          <Controller
            control={control}
            name="allergies"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                label="Allergies"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                mode="outlined"
                multiline
                numberOfLines={2}
                placeholder="e.g. chicken, fish"
              />
            )}
          />

          <Controller
            control={control}
            name="health_notes"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                label="Health Notes"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                mode="outlined"
                multiline
                numberOfLines={3}
                placeholder="Conditions, medications, etc."
              />
            )}
          />

          <Button
            mode="contained"
            onPress={handleSubmit(onSubmit)}
            loading={isLoading}
            style={{ marginTop: 8, borderRadius: 14 }}
            contentStyle={{ paddingVertical: 6 }}
          >
            {isEditing ? 'Save Changes' : 'Add Cat'}
          </Button>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
