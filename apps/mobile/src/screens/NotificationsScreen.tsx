import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import GlassCard from '../components/GlassCard';
import { colors, spacing, typography } from '../theme/tokens';
import api from '../api';

interface Notification {
  id: number;
  type: string;
  title?: string;
  body?: string;
  message?: string;
  read?: boolean;
  createdAt: string;
  fromUserId?: number;
  fromUsername?: string;
}

const NOTIF_ICONS: Record<string, string> = {
  gift_received: '🎁',
  follow: '👤',
  follow_request: '🤝',
  match: '💘',
  like: '❤️',
  wave: '👋',
  message: '💬',
  checkin: '📍',
  badge_earned: '🏆',
  boost: '⚡',
  system: '🔔',
};

export default function NotificationsScreen() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadNotifications = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      const data = await api.getNotifications() as Notification[] | { notifications?: Notification[] };
      const notifs = Array.isArray(data) ? data : (data as any)?.notifications || [];
      setNotifications(notifs);
    } catch {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { loadNotifications(); }, [loadNotifications]);

  const handleTap = async (notif: Notification) => {
    if (!notif.read) {
      try {
        await api.markNotificationRead(notif.id);
        setNotifications((prev) => prev.map((n) => n.id === notif.id ? { ...n, read: true } : n));
      } catch {}
    }
  };

  const formatTime = (dateStr: string) => {
    const d = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return 'now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d ago`;
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.neon.cyan} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <FlatList
        data={notifications}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadNotifications(true)} tintColor={colors.neon.cyan} />}
        ListEmptyComponent={
          <GlassCard glowColor="cyan">
            <View style={styles.emptyState}>
              <Text style={styles.emptyEmoji}>🔔</Text>
              <Text style={styles.emptyTitle}>No Notifications</Text>
              <Text style={styles.emptyDesc}>You're all caught up!</Text>
            </View>
          </GlassCard>
        }
        renderItem={({ item }) => (
          <TouchableOpacity onPress={() => handleTap(item)} activeOpacity={0.7}>
            <GlassCard style={item.read ? styles.readCard : undefined}>
              <View style={styles.notifRow}>
                <View style={styles.notifIcon}>
                  <Text style={styles.notifEmoji}>{NOTIF_ICONS[item.type] || '🔔'}</Text>
                </View>
                <View style={styles.notifContent}>
                  <Text style={styles.notifText} numberOfLines={2}>
                    {item.title || item.body || item.message || 'Notification'}
                  </Text>
                  <Text style={styles.notifTime}>{formatTime(item.createdAt)}</Text>
                </View>
                {!item.read && <View style={styles.unreadDot} />}
              </View>
            </GlassCard>
          </TouchableOpacity>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { paddingVertical: spacing.lg },
  emptyState: { alignItems: 'center', paddingVertical: spacing.xl },
  emptyEmoji: { fontSize: 48, marginBottom: spacing.lg },
  emptyTitle: { fontSize: typography.fontSize.xl, fontWeight: '700', color: colors.text.primary },
  emptyDesc: { fontSize: typography.fontSize.sm, color: colors.text.secondary, textAlign: 'center', marginTop: spacing.sm },
  readCard: { opacity: 0.6 },
  notifRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  notifIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface.elevated, justifyContent: 'center', alignItems: 'center' },
  notifEmoji: { fontSize: 20 },
  notifContent: { flex: 1 },
  notifText: { fontSize: typography.fontSize.sm, color: colors.text.primary, lineHeight: 20 },
  notifTime: { fontSize: typography.fontSize.xs, color: colors.text.muted, marginTop: 2 },
  unreadDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.neon.cyan },
});
