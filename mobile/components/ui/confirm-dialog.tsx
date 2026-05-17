import React from 'react';
import { Modal, Pressable, View } from 'react-native';
import { ActivityIndicator, Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors } from '@/constants/theme';
import { Fonts, FontSizes } from '@/constants/fonts';

interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  loading?: boolean;
  destructive?: boolean;
  onConfirm: () => void;
  onDismiss: () => void;
}

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  loading,
  destructive,
  onConfirm,
  onDismiss,
}: ConfirmDialogProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={() => !loading && onDismiss()}
    >
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' }}>
        <View
          style={{
            backgroundColor: Colors.surfaceContainerLowest,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            padding: 24,
            paddingBottom: insets.bottom + 24,
            gap: 16,
          }}
        >
          <Text
            style={{
              ...Fonts.bold,
              fontSize: FontSizes.title,
              color: Colors.onSurface,
              textAlign: 'center',
            }}
          >
            {title}
          </Text>
          <Text
            style={{
              ...Fonts.regular,
              fontSize: FontSizes.body,
              color: Colors.onSurfaceVariant,
              textAlign: 'center',
            }}
          >
            {message}
          </Text>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Pressable
              style={{
                flex: 1,
                height: 48,
                borderRadius: 14,
                backgroundColor: Colors.surfaceContainerHigh,
                alignItems: 'center',
                justifyContent: 'center',
              }}
              onPress={onDismiss}
              disabled={loading}
            >
              <Text
                style={{ ...Fonts.bold, fontSize: FontSizes.action, color: Colors.onSurface }}
              >
                Cancel
              </Text>
            </Pressable>
            <Pressable
              style={{
                flex: 1,
                height: 48,
                borderRadius: 14,
                backgroundColor: destructive ? Colors.tertiary : Colors.primary,
                alignItems: 'center',
                justifyContent: 'center',
              }}
              onPress={onConfirm}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator
                  color={destructive ? Colors.onError : Colors.onPrimary}
                  size="small"
                />
              ) : (
                <Text
                  style={{
                    ...Fonts.bold,
                    fontSize: FontSizes.action,
                    color: destructive ? Colors.onError : Colors.onPrimary,
                  }}
                >
                  {confirmLabel}
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
