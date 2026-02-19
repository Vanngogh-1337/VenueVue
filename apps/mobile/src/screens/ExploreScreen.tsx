import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import GlassCard from '../components/GlassCard';
import { colors, spacing, typography } from '../theme/tokens';
import api from '../api';

interface Venue {
  id: number;
  name: string;
  description?: string;
  venueType?: string;
  address?: string;
  city?: string;
  currentOccupancy?: number;
}

export default function ExploreScreen() {
  const [venues, setVenues] = useState<Venue[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadVenues = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      const data = await api.getVenues() as Venue[];
      setVenues(data);
    } catch (err: any) {
      setError(err?.message || 'Failed to load venues');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { loadVenues(); }, []);

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.neon.cyan} />
          <Text style={styles.loadingText}>Loading venues...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadVenues(true)} tintColor={colors.neon.cyan} />}
      >
        {error ? (
          <GlassCard>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity onPress={() => loadVenues()} style={styles.retryBtn}>
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </GlassCard>
        ) : venues.length === 0 ? (
          <GlassCard glowColor="cyan">
            <View style={styles.emptyState}>
              <Text style={styles.emptyEmoji}>🏙️</Text>
              <Text style={styles.emptyTitle}>No Venues Yet</Text>
              <Text style={styles.emptyDesc}>Venues will appear here once they're added to VenueVue.</Text>
            </View>
          </GlassCard>
        ) : (
          venues.map((venue) => (
            <GlassCard key={venue.id} glowColor="cyan">
              <View style={styles.venueCard}>
                <View style={styles.venueHeader}>
                  <Text style={styles.venueName}>{venue.name}</Text>
                  {venue.venueType && <Text style={styles.venueType}>{venue.venueType}</Text>}
                </View>
                {venue.description && <Text style={styles.venueDesc} numberOfLines={2}>{venue.description}</Text>}
                {(venue.address || venue.city) && (
                  <Text style={styles.venueLocation}>📍 {[venue.address, venue.city].filter(Boolean).join(', ')}</Text>
                )}
                {venue.currentOccupancy !== undefined && venue.currentOccupancy > 0 && (
                  <View style={styles.occupancyBadge}>
                    <Text style={styles.occupancyText}>👥 {venue.currentOccupancy} here now</Text>
                  </View>
                )}
              </View>
            </GlassCard>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { color: colors.text.secondary, marginTop: spacing.md, fontSize: typography.fontSize.sm },
  scrollContent: { paddingVertical: spacing.lg },
  errorText: { color: colors.status.error, fontSize: typography.fontSize.sm, textAlign: 'center' },
  retryBtn: { marginTop: spacing.md, alignSelf: 'center', paddingHorizontal: spacing.xl, paddingVertical: spacing.sm, backgroundColor: colors.neon.cyan, borderRadius: 20 },
  retryText: { color: '#000', fontWeight: '600' },
  emptyState: { alignItems: 'center', paddingVertical: spacing.xl },
  emptyEmoji: { fontSize: 48, marginBottom: spacing.lg },
  emptyTitle: { fontSize: typography.fontSize.xl, fontWeight: '700', color: colors.text.primary },
  emptyDesc: { fontSize: typography.fontSize.sm, color: colors.text.secondary, textAlign: 'center', marginTop: spacing.sm },
  venueCard: { gap: spacing.sm },
  venueHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  venueName: { fontSize: typography.fontSize.lg, fontWeight: '700', color: colors.text.primary, flex: 1 },
  venueType: { fontSize: typography.fontSize.xs, color: colors.neon.purple, backgroundColor: 'rgba(122,92,255,0.15)', paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: 8, overflow: 'hidden' },
  venueDesc: { fontSize: typography.fontSize.sm, color: colors.text.secondary, lineHeight: 20 },
  venueLocation: { fontSize: typography.fontSize.xs, color: colors.text.muted },
  occupancyBadge: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.xs },
  occupancyText: { fontSize: typography.fontSize.xs, color: colors.neon.cyan },
});
