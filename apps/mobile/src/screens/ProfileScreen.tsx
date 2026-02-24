import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import GlassCard from '../components/GlassCard';
import { colors, spacing, typography, radii } from '../theme/tokens';
import api from '../api';

interface UserProfile {
  id: number;
  username: string;
  displayName?: string;
  bio?: string;
  profilePictureUrl?: string;
  followersCount?: number;
  followingCount?: number;
  checkinCount?: number;
}

interface ProfileScreenProps {
  onLogout?: () => Promise<void>;
}

export default function ProfileScreen({ onLogout }: ProfileScreenProps) {
  const navigation = useNavigation<any>();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getCurrentUser().then((user) => {
      setProfile(user as UserProfile);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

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
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <GlassCard glowColor="cyan">
          <View style={styles.profileHeader}>
            {profile?.profilePictureUrl ? (
              <Image source={{ uri: profile.profilePictureUrl }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarPlaceholder]}>
                <Text style={styles.avatarText}>{(profile?.displayName || profile?.username || '?')[0].toUpperCase()}</Text>
              </View>
            )}
            <Text style={styles.displayName}>{profile?.displayName || profile?.username || 'User'}</Text>
            <Text style={styles.username}>@{profile?.username}</Text>
            {profile?.bio && <Text style={styles.bio}>{profile.bio}</Text>}
          </View>

          <View style={styles.statsRow}>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{profile?.followersCount ?? 0}</Text>
              <Text style={styles.statLabel}>Followers</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.stat}>
              <Text style={styles.statValue}>{profile?.followingCount ?? 0}</Text>
              <Text style={styles.statLabel}>Following</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.stat}>
              <Text style={styles.statValue}>{profile?.checkinCount ?? 0}</Text>
              <Text style={styles.statLabel}>Check-ins</Text>
            </View>
          </View>
        </GlassCard>

        <GlassCard>
          <TouchableOpacity style={styles.menuRow} onPress={() => navigation.navigate('Notifications')}>
            <Ionicons name="notifications-outline" size={20} color={colors.neon.cyan} />
            <Text style={styles.menuText}>Notifications</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.text.muted} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.menuRow} onPress={() => navigation.navigate('BadgeCase')}>
            <Ionicons name="trophy-outline" size={20} color={colors.neon.cyan} />
            <Text style={styles.menuText}>Badge Case</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.text.muted} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.menuRow} onPress={() => navigation.navigate('Store')}>
            <Ionicons name="cart-outline" size={20} color={colors.neon.cyan} />
            <Text style={styles.menuText}>Store</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.text.muted} />
          </TouchableOpacity>
          <TouchableOpacity style={[styles.menuRow, styles.menuRowLast]} onPress={() => navigation.navigate('Settings')}>
            <Ionicons name="settings-outline" size={20} color={colors.neon.cyan} />
            <Text style={styles.menuText}>Settings</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.text.muted} />
          </TouchableOpacity>
        </GlassCard>

        {onLogout && (
          <GlassCard>
            <TouchableOpacity style={styles.logoutBtn} onPress={onLogout}>
              <Text style={styles.logoutText}>Sign Out</Text>
            </TouchableOpacity>
          </GlassCard>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollContent: { paddingVertical: spacing.lg },
  profileHeader: { alignItems: 'center', paddingVertical: spacing.xl },
  avatar: { width: 80, height: 80, borderRadius: 40, marginBottom: spacing.md },
  avatarPlaceholder: { backgroundColor: colors.surface.elevated, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: colors.neon.cyan },
  avatarText: { fontSize: typography.fontSize['2xl'], fontWeight: '700', color: colors.neon.cyan },
  displayName: { fontSize: typography.fontSize.xl, fontWeight: '700', color: colors.text.primary },
  username: { fontSize: typography.fontSize.sm, color: colors.text.muted, marginTop: 2 },
  bio: { fontSize: typography.fontSize.sm, color: colors.text.secondary, textAlign: 'center', marginTop: spacing.sm, paddingHorizontal: spacing.lg },
  statsRow: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: spacing.lg, borderTopWidth: 1, borderTopColor: colors.border.soft },
  stat: { alignItems: 'center' },
  statValue: { fontSize: typography.fontSize.lg, fontWeight: '700', color: colors.text.primary },
  statLabel: { fontSize: typography.fontSize.xs, color: colors.text.muted, marginTop: 2 },
  statDivider: { width: 1, backgroundColor: colors.border.soft },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.soft,
    gap: spacing.md,
  },
  menuRowLast: { borderBottomWidth: 0 },
  menuText: { flex: 1, fontSize: typography.fontSize.base, color: colors.text.primary },
  logoutBtn: { alignItems: 'center', paddingVertical: spacing.md, borderWidth: 1, borderColor: colors.status.error, borderRadius: radii.md },
  logoutText: { color: colors.status.error, fontSize: typography.fontSize.base, fontWeight: '600' },
});
