import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Switch, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import GlassCard from '../components/GlassCard';
import { colors, spacing, typography, radii } from '../theme/tokens';
import api from '../api';

interface SettingsScreenProps {
  navigation?: any;
  onLogout?: () => Promise<void>;
}

export default function SettingsScreen({ navigation, onLogout }: SettingsScreenProps) {
  const [notifPrefs, setNotifPrefs] = useState({
    gifts: true,
    matches: true,
    follows: true,
    messages: true,
    system: true,
  });
  const [saving, setSaving] = useState(false);

  const togglePref = async (key: string, value: boolean) => {
    const newPrefs = { ...notifPrefs, [key]: value };
    setNotifPrefs(newPrefs);
    setSaving(true);
    try {
      await api.updateNotificationPrefs(newPrefs);
    } catch {
      setNotifPrefs((prev) => ({ ...prev, [key]: !value }));
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: () => onLogout?.() },
    ]);
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'This action is permanent and cannot be undone. All your data will be deleted.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            api.delete('/api/user/account').then(() => onLogout?.()).catch(() => {
              Alert.alert('Error', 'Failed to delete account. Please try again.');
            });
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <GlassCard glowColor="cyan">
          <Text style={styles.sectionTitle}>Notification Preferences</Text>
          {Object.entries(notifPrefs).map(([key, value]) => (
            <View key={key} style={styles.settingRow}>
              <Text style={styles.settingLabel}>{key.charAt(0).toUpperCase() + key.slice(1)}</Text>
              <Switch
                value={value}
                onValueChange={(v) => togglePref(key, v)}
                trackColor={{ false: colors.surface.primary, true: 'rgba(0, 212, 255, 0.4)' }}
                thumbColor={value ? colors.neon.cyan : colors.text.muted}
              />
            </View>
          ))}
        </GlassCard>

        <GlassCard>
          <Text style={styles.sectionTitle}>Privacy</Text>
          <View style={styles.settingRow}>
            <Text style={styles.settingLabel}>Profile Visibility</Text>
            <Text style={styles.settingValue}>Public</Text>
          </View>
          <View style={styles.settingRow}>
            <Text style={styles.settingLabel}>Show Online Status</Text>
            <Switch
              value={true}
              trackColor={{ false: colors.surface.primary, true: 'rgba(0, 212, 255, 0.4)' }}
              thumbColor={colors.neon.cyan}
            />
          </View>
        </GlassCard>

        <GlassCard>
          <Text style={styles.sectionTitle}>Account</Text>
          <TouchableOpacity style={styles.settingRow}>
            <Text style={styles.settingLabel}>Change Password</Text>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.settingRow} onPress={handleDeleteAccount}>
            <Text style={[styles.settingLabel, { color: colors.status.error }]}>Delete Account</Text>
            <Text style={[styles.chevron, { color: colors.status.error }]}>›</Text>
          </TouchableOpacity>
        </GlassCard>

        <GlassCard>
          <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
            <Text style={styles.signOutText}>Sign Out</Text>
          </TouchableOpacity>
        </GlassCard>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scrollContent: { paddingVertical: spacing.lg },
  sectionTitle: { fontSize: typography.fontSize.lg, fontWeight: '700', color: colors.text.primary, marginBottom: spacing.lg },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.soft,
  },
  settingLabel: { fontSize: typography.fontSize.base, color: colors.text.primary },
  settingValue: { fontSize: typography.fontSize.sm, color: colors.text.muted },
  chevron: { fontSize: typography.fontSize.xl, color: colors.text.muted },
  signOutBtn: {
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderColor: colors.status.error,
    borderRadius: radii.md,
  },
  signOutText: { color: colors.status.error, fontSize: typography.fontSize.base, fontWeight: '600' },
});
