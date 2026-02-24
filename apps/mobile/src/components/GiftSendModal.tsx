import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, FlatList, ActivityIndicator, Alert } from 'react-native';
import { colors, spacing, typography, radii } from '../theme/tokens';
import api from '../api';

interface Gift {
  id: number;
  name: string;
  emoji?: string;
  cost?: number;
  price?: number;
  isRomance?: boolean;
  description?: string;
}

interface GiftSendModalProps {
  visible: boolean;
  onClose: () => void;
  receiverId: number;
  receiverName?: string;
  isMinor?: boolean;
}

export default function GiftSendModal({ visible, onClose, receiverId, receiverName, isMinor }: GiftSendModalProps) {
  const [gifts, setGifts] = useState<Gift[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState<number | null>(null);

  useEffect(() => {
    if (visible) {
      setLoading(true);
      api.getGiftCatalog().then((data) => {
        const giftList = Array.isArray(data) ? data : (data as any)?.gifts || [];
        setGifts(giftList);
      }).catch(() => {}).finally(() => setLoading(false));
    }
  }, [visible]);

  const handleSend = async (gift: Gift) => {
    if (isMinor && gift.isRomance) {
      Alert.alert('Not Available', 'This gift is not available for your account.');
      return;
    }

    const idempotencyKey = `gift_${receiverId}_${gift.id}_${Date.now()}`;
    setSending(gift.id);
    try {
      await api.sendGift(receiverId, gift.id, idempotencyKey);
      Alert.alert('Gift Sent!', `You sent ${gift.emoji || '🎁'} ${gift.name} to ${receiverName || 'this user'}!`);
      onClose();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to send gift');
    } finally {
      setSending(null);
    }
  };

  const displayGifts = isMinor ? gifts.filter((g) => !g.isRomance) : gifts;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <View style={styles.header}>
            <Text style={styles.title}>Send a Gift</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>
          {receiverName && <Text style={styles.subtitle}>To {receiverName}</Text>}

          {loading ? (
            <View style={styles.centered}>
              <ActivityIndicator size="large" color={colors.neon.cyan} />
            </View>
          ) : (
            <FlatList
              data={displayGifts}
              keyExtractor={(item) => String(item.id)}
              numColumns={3}
              columnWrapperStyle={styles.row}
              contentContainerStyle={styles.listContent}
              ListEmptyComponent={
                <View style={styles.centered}>
                  <Text style={styles.emptyText}>No gifts available</Text>
                </View>
              }
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.giftCard}
                  onPress={() => handleSend(item)}
                  disabled={sending === item.id}
                  activeOpacity={0.7}
                >
                  <Text style={styles.giftEmoji}>{item.emoji || '🎁'}</Text>
                  <Text style={styles.giftName} numberOfLines={1}>{item.name}</Text>
                  <Text style={styles.giftCost}>🪙 {item.cost ?? item.price ?? 0}</Text>
                  {sending === item.id && <ActivityIndicator size="small" color={colors.neon.cyan} style={styles.sendingIndicator} />}
                </TouchableOpacity>
              )}
            />
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modal: {
    backgroundColor: colors.surface.primary,
    borderTopLeftRadius: radii.xxl,
    borderTopRightRadius: radii.xxl,
    borderWidth: 1,
    borderColor: colors.border.soft,
    maxHeight: '70%',
    paddingBottom: spacing.xxxl,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.soft,
  },
  title: { fontSize: typography.fontSize.lg, fontWeight: '700', color: colors.text.primary },
  subtitle: { fontSize: typography.fontSize.sm, color: colors.text.muted, paddingHorizontal: spacing.xl, paddingTop: spacing.sm },
  closeBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', alignItems: 'center' },
  closeBtnText: { fontSize: 16, color: colors.text.muted },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', minHeight: 200 },
  emptyText: { color: colors.text.muted, fontSize: typography.fontSize.sm },
  listContent: { paddingHorizontal: spacing.md, paddingVertical: spacing.lg },
  row: { gap: spacing.sm },
  giftCard: {
    flex: 1,
    alignItems: 'center',
    padding: spacing.md,
    backgroundColor: 'rgba(26, 26, 46, 0.75)',
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.soft,
    margin: spacing.xs,
    minHeight: 100,
    justifyContent: 'center',
    gap: spacing.xs,
  },
  giftEmoji: { fontSize: 28 },
  giftName: { fontSize: typography.fontSize.xs, fontWeight: '600', color: colors.text.primary, textAlign: 'center' },
  giftCost: { fontSize: typography.fontSize.xs, color: colors.neon.cyan },
  sendingIndicator: { position: 'absolute', top: spacing.sm, right: spacing.sm },
});
