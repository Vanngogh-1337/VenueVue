import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, TextInput, Alert, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import GlassCard from '../components/GlassCard';
import { colors, spacing, typography, radii } from '../theme/tokens';
import api from '../api';

interface Venue {
  id: number;
  name: string;
  venueType?: string;
  description?: string;
  address?: string;
  city?: string;
  currentOccupancy?: number;
  menuUrl?: string;
  menuItems?: any[];
}

interface Event {
  id: number;
  title: string;
  description?: string;
  startTime?: string;
  endTime?: string;
}

interface CheckinUser {
  id: number;
  username: string;
  displayName?: string;
  status?: string;
}

interface VenueDetailScreenProps {
  route?: { params?: { venueId?: number } };
  navigation?: any;
}

export default function VenueDetailScreen({ route, navigation }: VenueDetailScreenProps) {
  const venueId = route?.params?.venueId;
  const [venue, setVenue] = useState<Venue | null>(null);
  const [events, setEvents] = useState<Event[]>([]);
  const [checkins, setCheckins] = useState<CheckinUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [status, setStatus] = useState('');
  const [checkingIn, setCheckingIn] = useState(false);
  const [showCheckinInput, setShowCheckinInput] = useState(false);

  const loadData = useCallback(async (isRefresh = false) => {
    if (!venueId) return;
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      const [venueData, eventsData, checkinsData] = await Promise.all([
        api.getVenue(venueId),
        api.getVenueEvents(venueId).catch(() => []),
        api.getVenueCheckins(venueId).catch(() => []),
      ]);
      setVenue(venueData as Venue);
      const eventsList = Array.isArray(eventsData) ? eventsData : (eventsData as any)?.events || [];
      setEvents(eventsList);
      const checkinsList = Array.isArray(checkinsData) ? checkinsData : (checkinsData as any)?.checkins || [];
      setCheckins(checkinsList);
    } catch {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [venueId]);

  useEffect(() => { loadData(); }, [loadData]);

  useEffect(() => {
    if (navigation && venue) {
      navigation.setOptions({ title: venue.name });
    }
  }, [navigation, venue]);

  const handleCheckIn = async () => {
    if (!venueId) return;
    setCheckingIn(true);
    try {
      await api.checkIn(venueId, status || 'Just arrived!');
      Alert.alert('Checked In!', `You're now at ${venue?.name}`);
      setShowCheckinInput(false);
      setStatus('');
      loadData(true);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Check-in failed');
    } finally {
      setCheckingIn(false);
    }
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

  if (!venue) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <View style={styles.centered}>
          <Text style={styles.errorText}>Venue not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadData(true)} tintColor={colors.neon.cyan} />}
      >
        <GlassCard glowColor="cyan">
          <View style={styles.venueHeader}>
            <Text style={styles.venueName}>{venue.name}</Text>
            {venue.venueType && (
              <View style={styles.typeBadge}>
                <Text style={styles.typeText}>{venue.venueType}</Text>
              </View>
            )}
          </View>
          {venue.description && <Text style={styles.venueDesc}>{venue.description}</Text>}
          {(venue.address || venue.city) && (
            <Text style={styles.venueAddress}>📍 {[venue.address, venue.city].filter(Boolean).join(', ')}</Text>
          )}
          {venue.currentOccupancy !== undefined && venue.currentOccupancy > 0 && (
            <Text style={styles.occupancy}>👥 {venue.currentOccupancy} people here now</Text>
          )}
        </GlassCard>

        <GlassCard>
          {showCheckinInput ? (
            <View style={styles.checkinForm}>
              <TextInput
                style={styles.statusInput}
                placeholder="What's your vibe? (optional)"
                placeholderTextColor={colors.text.muted}
                value={status}
                onChangeText={setStatus}
                maxLength={100}
              />
              <View style={styles.checkinBtns}>
                <TouchableOpacity style={styles.checkinBtn} onPress={handleCheckIn} disabled={checkingIn}>
                  {checkingIn ? <ActivityIndicator size="small" color="#000" /> : <Text style={styles.checkinBtnText}>Check In</Text>}
                </TouchableOpacity>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowCheckinInput(false)}>
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <TouchableOpacity style={styles.checkinBtn} onPress={() => setShowCheckinInput(true)}>
              <Text style={styles.checkinBtnText}>📍 Check In Here</Text>
            </TouchableOpacity>
          )}
        </GlassCard>

        {checkins.length > 0 && (
          <GlassCard>
            <Text style={styles.sectionTitle}>👥 Guest List ({checkins.length})</Text>
            {checkins.map((user) => (
              <View key={user.id} style={styles.guestRow}>
                <View style={styles.guestAvatar}>
                  <Text style={styles.guestAvatarText}>{(user.displayName || user.username)[0].toUpperCase()}</Text>
                </View>
                <View style={styles.guestInfo}>
                  <Text style={styles.guestName}>{user.displayName || user.username}</Text>
                  {user.status && <Text style={styles.guestStatus}>{user.status}</Text>}
                </View>
              </View>
            ))}
          </GlassCard>
        )}

        {events.length > 0 && (
          <GlassCard glowColor="purple">
            <Text style={styles.sectionTitle}>🎉 Events</Text>
            {events.map((event) => (
              <View key={event.id} style={styles.eventRow}>
                <Text style={styles.eventTitle}>{event.title}</Text>
                {event.description && <Text style={styles.eventDesc} numberOfLines={2}>{event.description}</Text>}
                {event.startTime && (
                  <Text style={styles.eventTime}>{new Date(event.startTime).toLocaleDateString()}</Text>
                )}
              </View>
            ))}
          </GlassCard>
        )}

        {venue.menuItems && venue.menuItems.length > 0 && (
          <GlassCard>
            <Text style={styles.sectionTitle}>📋 Menu</Text>
            {venue.menuItems.map((item: any, i: number) => (
              <View key={i} style={styles.menuRow}>
                <Text style={styles.menuItemName}>{item.name}</Text>
                {item.price && <Text style={styles.menuItemPrice}>${item.price}</Text>}
              </View>
            ))}
          </GlassCard>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { color: colors.status.error, fontSize: typography.fontSize.base },
  scrollContent: { paddingVertical: spacing.lg },
  venueHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
  venueName: { fontSize: typography.fontSize['2xl'], fontWeight: '700', color: colors.text.primary, flex: 1 },
  typeBadge: { backgroundColor: 'rgba(122,92,255,0.15)', paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: 8 },
  typeText: { fontSize: typography.fontSize.xs, color: colors.neon.purple, fontWeight: '600' },
  venueDesc: { fontSize: typography.fontSize.sm, color: colors.text.secondary, lineHeight: 22, marginBottom: spacing.sm },
  venueAddress: { fontSize: typography.fontSize.sm, color: colors.text.muted, marginBottom: spacing.xs },
  occupancy: { fontSize: typography.fontSize.sm, color: colors.neon.cyan, marginTop: spacing.xs },
  sectionTitle: { fontSize: typography.fontSize.lg, fontWeight: '700', color: colors.text.primary, marginBottom: spacing.md },
  checkinForm: { gap: spacing.md },
  statusInput: {
    backgroundColor: colors.surface.primary,
    borderWidth: 1,
    borderColor: colors.border.soft,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    color: colors.text.primary,
    fontSize: typography.fontSize.base,
  },
  checkinBtns: { flexDirection: 'row', gap: spacing.md },
  checkinBtn: {
    flex: 1,
    backgroundColor: colors.neon.cyan,
    borderRadius: radii.full,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  checkinBtnText: { color: '#000', fontWeight: '700', fontSize: typography.fontSize.base },
  cancelBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border.soft,
    borderRadius: radii.full,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  cancelBtnText: { color: colors.text.muted, fontSize: typography.fontSize.base },
  guestRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border.soft },
  guestAvatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface.elevated, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: colors.border.soft },
  guestAvatarText: { fontSize: typography.fontSize.sm, fontWeight: '700', color: colors.neon.cyan },
  guestInfo: { flex: 1 },
  guestName: { fontSize: typography.fontSize.sm, fontWeight: '600', color: colors.text.primary },
  guestStatus: { fontSize: typography.fontSize.xs, color: colors.text.muted, marginTop: 1 },
  eventRow: { paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border.soft },
  eventTitle: { fontSize: typography.fontSize.base, fontWeight: '600', color: colors.text.primary },
  eventDesc: { fontSize: typography.fontSize.sm, color: colors.text.secondary, marginTop: 2 },
  eventTime: { fontSize: typography.fontSize.xs, color: colors.neon.purple, marginTop: 4 },
  menuRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border.soft },
  menuItemName: { fontSize: typography.fontSize.sm, color: colors.text.primary },
  menuItemPrice: { fontSize: typography.fontSize.sm, color: colors.neon.cyan, fontWeight: '600' },
});
