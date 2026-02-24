import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import GlassCard from '../components/GlassCard';
import { colors, spacing, typography, radii } from '../theme/tokens';
import api from '../api';

interface Badge {
  id: number;
  name: string;
  description?: string;
  emoji?: string;
  icon?: string;
  earnedAt?: string;
  earned?: boolean;
  category?: string;
}

export default function BadgeCaseScreen() {
  const [badges, setBadges] = useState<Badge[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadBadges = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      const data = await api.getBadgeCase() as Badge[] | { badges?: Badge[] };
      const badgeList = Array.isArray(data) ? data : (data as any)?.badges || [];
      setBadges(badgeList);
    } catch {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { loadBadges(); }, [loadBadges]);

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
        data={badges}
        keyExtractor={(item) => String(item.id)}
        numColumns={3}
        columnWrapperStyle={styles.row}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadBadges(true)} tintColor={colors.neon.cyan} />}
        ListEmptyComponent={
          <GlassCard glowColor="purple">
            <View style={styles.emptyState}>
              <Text style={styles.emptyEmoji}>🏆</Text>
              <Text style={styles.emptyTitle}>No Badges Yet</Text>
              <Text style={styles.emptyDesc}>Start exploring and interacting to earn badges!</Text>
            </View>
          </GlassCard>
        }
        renderItem={({ item }) => {
          const isEarned = item.earned !== false && !!item.earnedAt;
          return (
            <View style={styles.gridItem}>
              <GlassCard style={!isEarned ? styles.unearnedCard : undefined}>
                <View style={styles.badgeCard}>
                  <Text style={[styles.badgeEmoji, !isEarned && styles.unearnedEmoji]}>
                    {item.emoji || item.icon || '🏅'}
                  </Text>
                  <Text style={[styles.badgeName, !isEarned && styles.unearnedText]} numberOfLines={2}>
                    {item.name}
                  </Text>
                  {isEarned && item.earnedAt && (
                    <Text style={styles.badgeDate}>
                      {new Date(item.earnedAt).toLocaleDateString()}
                    </Text>
                  )}
                  {!isEarned && <Text style={styles.lockedText}>🔒</Text>}
                </View>
              </GlassCard>
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { paddingVertical: spacing.lg },
  row: { paddingHorizontal: spacing.xs },
  emptyState: { alignItems: 'center', paddingVertical: spacing.xl },
  emptyEmoji: { fontSize: 48, marginBottom: spacing.lg },
  emptyTitle: { fontSize: typography.fontSize.xl, fontWeight: '700', color: colors.text.primary },
  emptyDesc: { fontSize: typography.fontSize.sm, color: colors.text.secondary, textAlign: 'center', marginTop: spacing.sm },
  gridItem: { flex: 1, maxWidth: '33.33%' },
  badgeCard: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.sm, minHeight: 100 },
  badgeEmoji: { fontSize: 36 },
  unearnedEmoji: { opacity: 0.3 },
  badgeName: { fontSize: typography.fontSize.xs, fontWeight: '600', color: colors.text.primary, textAlign: 'center' },
  badgeDate: { fontSize: 10, color: colors.text.muted },
  unearnedCard: { opacity: 0.5 },
  unearnedText: { color: colors.text.muted },
  lockedText: { fontSize: 14, marginTop: 2 },
});
