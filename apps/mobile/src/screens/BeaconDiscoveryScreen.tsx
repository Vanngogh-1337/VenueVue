import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import GlassCard from '../components/GlassCard';
import { colors, spacing, typography, radii, shadows } from '../theme/tokens';
import api from '../api';
import CurfewOverlay from '../components/CurfewOverlay';

interface BeaconUser {
  id: number;
  username: string;
  displayName?: string;
  age?: number;
  status?: string;
  distance?: string;
  profilePictureUrl?: string;
  mode?: string;
}

const MODES = ['Social', 'Dating', 'Business', 'Academic'] as const;

export default function BeaconDiscoveryScreen() {
  const [users, setUsers] = useState<BeaconUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeMode, setActiveMode] = useState<string>('Social');
  const [currentUser, setCurrentUser] = useState<any>(null);

  useEffect(() => {
    api.getCurrentUser().then((u) => setCurrentUser(u)).catch(() => {});
  }, []);

  const isMinor = currentUser?.dateOfBirth
    ? (new Date().getFullYear() - new Date(currentUser.dateOfBirth).getFullYear()) < 18
    : false;

  const availableModes = isMinor ? MODES.filter((m) => m !== 'Dating') : MODES;

  const loadUsers = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      const data = await api.getBeaconDiscovery({ mode: activeMode.toLowerCase() }) as { users?: BeaconUser[] } | BeaconUser[];
      const userList = Array.isArray(data) ? data : (data as any)?.users || [];
      setUsers(userList);
    } catch {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeMode]);

  useEffect(() => { loadUsers(); }, [loadUsers]);

  const handleWave = async (userId: number) => {
    try {
      await api.sendWave(userId);
      Alert.alert('Wave Sent!', 'They\'ll see your wave.');
    } catch {
      Alert.alert('Error', 'Could not send wave.');
    }
  };

  const handleLike = async (userId: number) => {
    try {
      await api.sendLike(userId);
      Alert.alert('Like Sent!', 'If they like you back, it\'s a match!');
    } catch {
      Alert.alert('Error', 'Could not send like.');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <CurfewOverlay isMinor={isMinor} featureName="Beacon">
        <View style={styles.modeBar}>
          {availableModes.map((mode) => (
            <TouchableOpacity
              key={mode}
              style={[styles.modeBtn, activeMode === mode && styles.modeBtnActive]}
              onPress={() => setActiveMode(mode)}
            >
              <Text style={[styles.modeBtnText, activeMode === mode && styles.modeBtnTextActive]}>
                {mode}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {isMinor && (
          <View style={styles.minorNotice}>
            <Text style={styles.minorNoticeText}>Dating mode is not available for users under 18</Text>
          </View>
        )}

        {loading ? (
          <View style={styles.centered}>
            <ActivityIndicator size="large" color={colors.neon.cyan} />
          </View>
        ) : (
          <FlatList
            data={users}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={styles.listContent}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadUsers(true)} tintColor={colors.neon.cyan} />}
            ListEmptyComponent={
              <GlassCard glowColor="purple">
                <View style={styles.emptyState}>
                  <Text style={styles.emptyEmoji}>📡</Text>
                  <Text style={styles.emptyTitle}>No One Nearby</Text>
                  <Text style={styles.emptyDesc}>Enable your beacon and check back later to discover people near you.</Text>
                </View>
              </GlassCard>
            }
            renderItem={({ item }) => (
              <GlassCard glowColor="cyan">
                <View style={styles.userCard}>
                  <View style={styles.userAvatar}>
                    <Text style={styles.userAvatarText}>
                      {(item.displayName || item.username)[0].toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.userInfo}>
                    <Text style={styles.userName}>{item.displayName || item.username}</Text>
                    <View style={styles.userMeta}>
                      {item.age && <Text style={styles.userAge}>{item.age}</Text>}
                      {item.distance && <Text style={styles.userDistance}>{item.distance}</Text>}
                    </View>
                    {item.status && <Text style={styles.userStatus} numberOfLines={1}>{item.status}</Text>}
                  </View>
                  <View style={styles.actionBtns}>
                    <TouchableOpacity style={styles.waveBtn} onPress={() => handleWave(item.id)}>
                      <Text style={styles.waveBtnText}>👋</Text>
                    </TouchableOpacity>
                    {activeMode === 'Dating' && (
                      <TouchableOpacity style={styles.likeBtn} onPress={() => handleLike(item.id)}>
                        <Text style={styles.likeBtnText}>❤️</Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity style={styles.skipBtn}>
                      <Text style={styles.skipBtnText}>✕</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </GlassCard>
            )}
          />
        )}
      </CurfewOverlay>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { paddingVertical: spacing.sm },
  modeBar: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radii.full,
    backgroundColor: colors.surface.primary,
    borderWidth: 1,
    borderColor: colors.border.soft,
    alignItems: 'center',
  },
  modeBtnActive: {
    backgroundColor: 'rgba(0, 212, 255, 0.15)',
    borderColor: colors.neon.cyan,
    ...shadows.glow.cyan,
  },
  modeBtnText: { fontSize: typography.fontSize.xs, color: colors.text.muted, fontWeight: '600' },
  modeBtnTextActive: { color: colors.neon.cyan },
  minorNotice: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  minorNoticeText: { fontSize: typography.fontSize.xs, color: colors.status.warning, textAlign: 'center' },
  emptyState: { alignItems: 'center', paddingVertical: spacing.xl },
  emptyEmoji: { fontSize: 48, marginBottom: spacing.lg },
  emptyTitle: { fontSize: typography.fontSize.xl, fontWeight: '700', color: colors.text.primary },
  emptyDesc: { fontSize: typography.fontSize.sm, color: colors.text.secondary, textAlign: 'center', marginTop: spacing.sm },
  userCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  userAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.surface.elevated,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.neon.cyan,
  },
  userAvatarText: { fontSize: typography.fontSize.xl, fontWeight: '700', color: colors.neon.cyan },
  userInfo: { flex: 1 },
  userName: { fontSize: typography.fontSize.base, fontWeight: '700', color: colors.text.primary },
  userMeta: { flexDirection: 'row', gap: spacing.sm, marginTop: 2 },
  userAge: { fontSize: typography.fontSize.xs, color: colors.text.muted },
  userDistance: { fontSize: typography.fontSize.xs, color: colors.neon.purple },
  userStatus: { fontSize: typography.fontSize.sm, color: colors.text.secondary, marginTop: 2 },
  actionBtns: { flexDirection: 'row', gap: spacing.sm },
  waveBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 212, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.neon.cyan,
  },
  waveBtnText: { fontSize: 18 },
  likeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 0, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.neon.magenta,
  },
  likeBtnText: { fontSize: 18 },
  skipBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  skipBtnText: { fontSize: 16, color: colors.text.muted },
});
