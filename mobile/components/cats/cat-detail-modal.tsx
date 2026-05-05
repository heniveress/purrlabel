import React, { useState } from 'react';
import { View, ScrollView } from 'react-native';

import { Text, IconButton, Button, Divider, Card, Portal } from 'react-native-paper';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { useRouter } from 'expo-router';

import { useCatStore } from '@/store/cat.store';
import { Cat } from '@/types/cat';
import { Colors } from '@/constants/theme';
import { Fonts } from '@/constants/fonts';
import { BCS_COLORS, BCS_LABELS } from '@/constants/bcs';
import { formatAge, formatDate } from '@/utils/cat.utils';

const PALETTE = [
  { bg: Colors.primaryContainer, accent: Colors.primary, initial: Colors.onPrimaryContainer },
  { bg: Colors.secondaryContainer, accent: Colors.secondary, initial: Colors.onSecondaryContainer },
  { bg: Colors.tertiaryContainer, accent: Colors.tertiary, initial: Colors.onTertiaryContainer },
] as const;

const getPalette = (index: number) => PALETTE[index % PALETTE.length];

export default function CatDetailModal({
  cat,
  catIndex,
  onClose,
}: {
  cat: Cat;
  catIndex: number;
  onClose: () => void;
}) {
  const { activeCatId, setActiveCat, deleteCat } = useCatStore();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const palette = getPalette(catIndex);
  const isActive = activeCatId === cat.id;
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteCat(cat.id);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  const profileRows: [string, string][] = [
    ['Gender', cat.gender === 'FEMALE' ? '♀ Female' : '♂ Male'],
    ['Age', formatAge(cat.birth_date)],
    ['Birth date', formatDate(cat.birth_date)],
    ['Weight', `${cat.weight_kg} kg`],
    ['Breed', cat.breed ?? '—'],
    ['Neutered', cat.is_neutered ? 'Yes' : 'No'],
    ['Activity', cat.activity_level.charAt(0) + cat.activity_level.slice(1).toLowerCase()],
  ];

  return (
    <Portal.Host>
      <View style={{ flex: 1, backgroundColor: Colors.surfaceContainerLow }}>
        <StatusBar style="dark" />

        <View
          style={{
            height: 240,
            backgroundColor: palette.bg,
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
          }}
        >
          {cat.image_url ? (
            <Image
              source={{ uri: cat.image_url }}
              style={{ width: '100%', height: '100%' }}
              contentFit="cover"
            />
          ) : (
            <Text style={{ fontSize: 96, ...Fonts.black, color: palette.initial }}>
              {cat.name.charAt(0).toUpperCase()}
            </Text>
          )}

          <IconButton
            icon="arrow-left"
            iconColor={Colors.onSurface}
            style={{
              position: 'absolute',
              top: insets.top,
              left: 8,
              backgroundColor: `${Colors.surface}CC`,
            }}
            onPress={onClose}
          />

          <IconButton
            icon="pencil"
            iconColor={Colors.onSurface}
            style={{
              position: 'absolute',
              top: insets.top,
              right: 8,
              backgroundColor: `${Colors.surface}CC`,
            }}
            onPress={() => {
              onClose();
              router.push({ pathname: '/add-cat', params: { catId: cat.id } });
            }}
          />

          {isActive && (
            <View
              style={{
                position: 'absolute',
                bottom: 14,
                backgroundColor: palette.accent,
                borderRadius: 20,
                paddingHorizontal: 14,
                paddingVertical: 4,
              }}
            >
              <Text style={{ color: Colors.surface, fontSize: 11, ...Fonts.extraBold }}>
                Currently Active
              </Text>
            </View>
          )}
        </View>

        <ScrollView
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: insets.bottom + 32 }}
          showsVerticalScrollIndicator={false}
        >
          <View style={{ paddingHorizontal: 2, alignItems: 'center' }}>
            <Text
              variant="displaySmall"
              style={{ ...Fonts.black, color: Colors.onSurface, textAlign: 'center' }}
            >
              {cat.name}
            </Text>
            {cat.breed ? (
              <Text
                variant="bodyMedium"
                style={{ color: Colors.onSurfaceVariant, marginTop: 2, textAlign: 'center' }}
              >
                {cat.breed}
              </Text>
            ) : null}
          </View>

          <Card style={{ backgroundColor: Colors.surface }}>
            <Card.Content style={{ paddingTop: 14 }}>
              <Text
                variant="labelSmall"
                style={{ color: Colors.onSurfaceVariant, letterSpacing: 1, marginBottom: 4 }}
              >
                PROFILE
              </Text>
              {profileRows.map(([label, value], i) => (
                <View key={label}>
                  {i > 0 && <Divider />}
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      paddingVertical: 10,
                    }}
                  >
                    <Text variant="bodyMedium" style={{ color: Colors.onSurfaceVariant }}>
                      {label}
                    </Text>
                    <Text
                      variant="bodyMedium"
                      style={{ ...Fonts.semiBold, color: Colors.onSurface }}
                    >
                      {value}
                    </Text>
                  </View>
                </View>
              ))}
              {cat.body_condition_score != null && (
                <>
                  <Divider />
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      paddingVertical: 10,
                    }}
                  >
                    <Text variant="bodyMedium" style={{ color: Colors.onSurfaceVariant }}>
                      BCS
                    </Text>
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      <View
                        style={{
                          backgroundColor: BCS_COLORS[cat.body_condition_score - 1],
                          borderRadius: 12,
                          paddingHorizontal: 12,
                          paddingVertical: 3,
                        }}
                      >
                        <Text style={{ color: '#fff', ...Fonts.semiBold, fontSize: 14 }}>
                          {cat.body_condition_score} / 9
                        </Text>
                      </View>
                      {[1, 2, 3, 7, 8, 9].includes(cat.body_condition_score) && (
                        <Text
                          variant="bodySmall"
                          style={{
                            color: BCS_COLORS[cat.body_condition_score - 1],
                            ...Fonts.semiBold,
                          }}
                        >
                          {BCS_LABELS[cat.body_condition_score]}
                        </Text>
                      )}
                    </View>
                  </View>
                </>
              )}
            </Card.Content>
          </Card>

          <Card style={{ backgroundColor: Colors.surface }}>
            <Card.Content style={{ paddingTop: 14, gap: 8 }}>
              <Text
                variant="labelSmall"
                style={{ color: Colors.onSurfaceVariant, letterSpacing: 1 }}
              >
                HEALTH NOTES
              </Text>
              {cat.health_notes ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {cat.health_notes.split(',').map((item) => {
                    const label = item.trim();
                    return (
                      <View
                        key={label}
                        style={{
                          backgroundColor: Colors.primaryContainer,
                          borderRadius: 20,
                          paddingHorizontal: 12,
                          paddingVertical: 4,
                        }}
                      >
                        <Text variant="labelMedium" style={{ color: Colors.onPrimaryContainer }}>
                          {label.charAt(0).toUpperCase() + label.slice(1)}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              ) : (
                <Text variant="bodyMedium" style={{ color: Colors.onSurfaceVariant }}>
                  None
                </Text>
              )}
            </Card.Content>
          </Card>

          {/* Allergies */}
          <Card style={{ backgroundColor: Colors.surface }}>
            <Card.Content style={{ paddingTop: 14, gap: 8 }}>
              <Text
                variant="labelSmall"
                style={{ color: Colors.onSurfaceVariant, letterSpacing: 1 }}
              >
                ALLERGIES
              </Text>
              {cat.allergies ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {cat.allergies.split(',').map((item) => {
                    const label = item.trim();
                    return (
                      <View
                        key={label}
                        style={{
                          backgroundColor: Colors.tertiaryContainer,
                          borderRadius: 20,
                          paddingHorizontal: 12,
                          paddingVertical: 4,
                        }}
                      >
                        <Text variant="labelMedium" style={{ color: Colors.onTertiaryContainer }}>
                          {label.charAt(0).toUpperCase() + label.slice(1)}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              ) : (
                <Text variant="bodyMedium" style={{ color: Colors.onSurfaceVariant }}>
                  None
                </Text>
              )}
            </Card.Content>
          </Card>

          {!isActive && (
            <Button
              mode="contained"
              onPress={() => setActiveCat(cat.id)}
              contentStyle={{ paddingVertical: 6 }}
              style={{ borderRadius: 14 }}
            >
              Set as Active Cat
            </Button>
          )}

          <Button
            mode="outlined"
            onPress={() => setShowDeleteConfirm(true)}
            textColor={Colors.error}
            style={{ borderRadius: 14, borderColor: Colors.error }}
            contentStyle={{ paddingVertical: 6 }}
          >
            Remove
          </Button>

          <ConfirmDialog
            visible={showDeleteConfirm}
            title={`Remove ${cat.name}?`}
            message="All data including scan history will be permanently deleted."
            confirmLabel="Delete"
            destructive
            loading={deleting}
            onConfirm={handleDelete}
            onDismiss={() => setShowDeleteConfirm(false)}
          />
        </ScrollView>
      </View>
    </Portal.Host>
  );
}
