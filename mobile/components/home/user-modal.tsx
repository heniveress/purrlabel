import React, { useState, useEffect, useRef } from 'react';
import { Modal, View, Pressable, TextInput, Animated, Keyboard, Platform } from 'react-native';
import { Text, Button, Divider, IconButton } from 'react-native-paper';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { Colors } from '@/constants/theme';
import { Fonts } from '@/constants/fonts';
import { useAuthStore } from '@/store/auth.store';

interface Props {
  visible: boolean;
  onDismiss: () => void;
}

function formatMemberSince(dateStr: string): string {
  const d = new Date(dateStr);
  return 'Member since ' + d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function UserModal({ visible, onDismiss }: Props) {
  const { user, logout, updateUsername, deleteAccount, isLoading } = useAuthStore();
  const [editingUsername, setEditingUsername] = useState(false);
  const [draft, setDraft] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const bottomOffset = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const show = Keyboard.addListener(showEvt, (e) => {
      Animated.timing(bottomOffset, {
        toValue: e.endCoordinates.height,
        duration: Platform.OS === 'ios' ? e.duration : 250,
        useNativeDriver: false,
      }).start();
    });

    const hide = Keyboard.addListener(hideEvt, (e) => {
      Animated.timing(bottomOffset, {
        toValue: 0,
        duration: Platform.OS === 'ios' ? e.duration : 200,
        useNativeDriver: false,
      }).start();
    });

    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  useEffect(() => {
    if (!visible) {
      bottomOffset.setValue(0);
      setEditingUsername(false);
      setDraft('');
      setShowDeleteConfirm(false);
    }
  }, [visible]);

  const startEdit = () => {
    setDraft(user?.username ?? '');
    setEditingUsername(true);
  };

  const saveUsername = async () => {
    const trimmed = draft.trim();
    if (!trimmed || trimmed === user?.username) {
      setEditingUsername(false);
      return;
    }
    try {
      await updateUsername(trimmed);
      setEditingUsername(false);
    } catch {
      /* error is held in store */
    }
  };

  const handleLogout = async () => {
    onDismiss();
    await logout();
  };

  const handleDelete = async () => {
    try {
      await deleteAccount();
    } catch {
      /* error is held in store */
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onDismiss}>
      <View style={{ flex: 1 }}>
        <Pressable
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(30,20,12,0.5)',
          }}
          onPress={onDismiss}
        />

        <Animated.View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: bottomOffset,
            backgroundColor: Colors.surface,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            padding: 20,
            paddingBottom: 40,
          }}
        >
          <View
            style={{
              width: 36,
              height: 4,
              backgroundColor: `${Colors.onSurface}30`,
              borderRadius: 2,
              alignSelf: 'center',
              marginBottom: 20,
            }}
          />

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 20 }}>
            <View
              style={{
                width: 56,
                height: 56,
                borderRadius: 28,
                backgroundColor: `${Colors.primary}30`,
                borderWidth: 2.5,
                borderColor: Colors.primary,
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <MaterialIcons name="person" size={28} color={Colors.primary} />
            </View>

            <View style={{ flex: 1, gap: 2 }}>
              {editingUsername ? (
                <View
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 }}
                >
                  <TextInput
                    value={draft}
                    onChangeText={setDraft}
                    style={{
                      flex: 1,
                      borderWidth: 1.5,
                      borderColor: Colors.primary,
                      borderRadius: 10,
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      fontSize: 15,
                      color: Colors.onSurface,
                      fontFamily: 'Nunito_700Bold',
                    }}
                    autoFocus
                    returnKeyType="done"
                    onSubmitEditing={saveUsername}
                  />
                  <Button
                    mode="contained"
                    onPress={saveUsername}
                    loading={isLoading}
                    disabled={isLoading}
                    compact
                  >
                    Save
                  </Button>
                </View>
              ) : (
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={{ flex: 1, fontSize: 18, color: Colors.onSurface, ...Fonts.black }}>
                    {user?.username}
                  </Text>
                  <IconButton
                    icon="pencil"
                    size={18}
                    iconColor={Colors.primary}
                    style={{ margin: 0, marginRight: -8 }}
                    onPress={startEdit}
                  />
                </View>
              )}
              <Text style={{ fontSize: 12, color: Colors.onSurfaceVariant, ...Fonts.semiBold }}>
                {user?.email}
              </Text>
              {user?.created_at ? (
                <Text
                  style={{ fontSize: 11, color: `${Colors.onSurfaceVariant}AA`, ...Fonts.semiBold }}
                >
                  {formatMemberSince(user.created_at)}
                </Text>
              ) : null}
            </View>
          </View>

          <Divider style={{ marginBottom: 14 }} />

          <View style={{ gap: 8 }}>
            <Pressable
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 14,
                backgroundColor: `${Colors.onSurface}08`,
                borderRadius: 14,
                padding: 14,
              }}
              onPress={handleLogout}
            >
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: `${Colors.secondary}40`,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <MaterialIcons name="logout" size={16} color={Colors.onSurface} />
              </View>
              <Text style={{ flex: 1, fontSize: 14, color: Colors.onSurface, ...Fonts.bold }}>
                Log out
              </Text>
              <MaterialIcons name="chevron-right" size={20} color={Colors.onSurfaceVariant} />
            </Pressable>

            {!showDeleteConfirm ? (
              <Pressable
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 14,
                  backgroundColor: `${Colors.tertiary}18`,
                  borderRadius: 14,
                  padding: 14,
                }}
                onPress={() => setShowDeleteConfirm(true)}
              >
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 18,
                    backgroundColor: `${Colors.tertiary}40`,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <MaterialIcons name="delete-forever" size={16} color={Colors.tertiary} />
                </View>
                <Text style={{ flex: 1, fontSize: 14, color: Colors.tertiary, ...Fonts.bold }}>
                  Delete account
                </Text>
              </Pressable>
            ) : (
              <View
                style={{ backgroundColor: `${Colors.tertiary}18`, borderRadius: 14, padding: 16 }}
              >
                <Text
                  style={{
                    fontSize: 14,
                    color: Colors.onSurface,
                    ...Fonts.extraBold,
                    marginBottom: 6,
                  }}
                >
                  Delete your account?
                </Text>
                <Text
                  style={{
                    fontSize: 12,
                    color: Colors.onSurfaceVariant,
                    ...Fonts.semiBold,
                    lineHeight: 18,
                    marginBottom: 14,
                  }}
                >
                  All your cats, scans, and data will be permanently removed. This cannot be undone.
                </Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button
                    mode="outlined"
                    onPress={() => setShowDeleteConfirm(false)}
                    style={{ flex: 1 }}
                  >
                    Cancel
                  </Button>
                  <Button
                    mode="contained"
                    onPress={handleDelete}
                    loading={isLoading}
                    disabled={isLoading}
                    buttonColor={Colors.tertiary}
                    style={{ flex: 1 }}
                  >
                    Delete
                  </Button>
                </View>
              </View>
            )}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}
