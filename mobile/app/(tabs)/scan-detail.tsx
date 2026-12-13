import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Colors } from '@/constants/theme';
import { Fonts, FontSizes } from '@/constants/fonts';
import type { ScanDetailResult } from '@/types/scan';
import ResultView from '@/components/result-view';
import api from '@/services/api';

export default function ScanDetailScreen() {
  const router = useRouter();
  const { scanId } = useLocalSearchParams<{ scanId: string }>();
  const [data, setData] = useState<ScanDetailResult | null>(null);
  const [error, setError] = useState(false);
  const [deleteDialogVisible, setDeleteDialogVisible] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    const id = Array.isArray(scanId) ? scanId[0] : scanId;
    api
      .get(`/scan/history/${id}`)
      .then(({ data: res }: { data: ScanDetailResult }) => {
        setData(res);
        if (!res.analyzed && res.foodId) {
          api
            .post(`/scan/food/${res.foodId}/analyze`, {})
            .then(({ data: analyzeRes }) => {
              if (analyzeRes.status === 'saved') {
                api
                  .get(`/scan/history/${id}`)
                  .then(({ data: refreshed }) => setData(refreshed))
                  .catch(() => {});
              }
            })
            .catch(() => {});
        }
      })
      .catch(() => setError(true));
  }, [scanId]);

  if (error) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: Colors.surface,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 12,
        }}
      >
        <Text style={{ color: Colors.error, ...Fonts.semiBold, fontSize: FontSizes.action }}>
          Could not load scan.
        </Text>
        <Pressable onPress={() => router.back()}>
          <Text style={{ color: Colors.primary, ...Fonts.semiBold, fontSize: FontSizes.input }}>
            Go back
          </Text>
        </Pressable>
      </View>
    );
  }

  if (!data) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: Colors.surface,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ActivityIndicator color={Colors.primary} />
      </View>
    );
  }

  const handleDeleteConfirm = async () => {
    const id = Array.isArray(scanId) ? scanId[0] : scanId;
    setDeleteLoading(true);
    try {
      await api.delete(`/scan/history/${id}`);
      setDeleteDialogVisible(false);
      router.back();
    } catch {
      setDeleteLoading(false);
      setDeleteDialogVisible(false);
    }
  };

  return (
    <>
      <ConfirmDialog
        visible={deleteDialogVisible}
        title="Delete scan"
        message="Remove this scan from your history?"
        confirmLabel="Delete"
        destructive
        loading={deleteLoading}
        onConfirm={handleDeleteConfirm}
        onDismiss={() => setDeleteDialogVisible(false)}
      />
      <ResultView
        data={data}
        signatureValid={data.signatureValid}
        onBack={() => router.back()}
        headerRight={
          <Pressable
            onPress={() => setDeleteDialogVisible(true)}
            style={{
              width: 34,
              height: 34,
              borderRadius: 12,
              backgroundColor: 'rgba(255,255,255,0.12)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <MaterialIcons name="delete-outline" size={22} color={Colors.surface} />
          </Pressable>
        }
      />
    </>
  );
}
