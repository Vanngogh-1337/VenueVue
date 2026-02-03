import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import GlassCard from '../components/GlassCard';
import { colors, spacing, typography } from '../theme/tokens';

export default function ProfileScreen() {
  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <GlassCard glowColor="purple">
          <View style={styles.placeholderContent}>
            <Text style={styles.emoji}>👤</Text>
            <Text style={styles.title}>Profile</Text>
            <Text style={styles.subtitle}>Mobile version in development</Text>
            <Text style={styles.description}>
              Manage your profile, view check-in history, and customize your
              VenueVue experience.
            </Text>
          </View>
        </GlassCard>

        <GlassCard>
          <Text style={styles.sectionTitle}>Coming Soon</Text>
          <View style={styles.featureList}>
            <Text style={styles.featureItem}>• Profile editing</Text>
            <Text style={styles.featureItem}>• Check-in history</Text>
            <Text style={styles.featureItem}>• Privacy settings</Text>
            <Text style={styles.featureItem}>• Dating mode toggle</Text>
            <Text style={styles.featureItem}>• QR code check-in</Text>
          </View>
        </GlassCard>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingVertical: spacing.lg,
  },
  placeholderContent: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  emoji: {
    fontSize: 48,
    marginBottom: spacing.lg,
  },
  title: {
    fontSize: typography.fontSize['2xl'],
    fontWeight: '700',
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  subtitle: {
    fontSize: typography.fontSize.base,
    color: colors.neon.purple,
    marginBottom: spacing.lg,
  },
  description: {
    fontSize: typography.fontSize.sm,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  sectionTitle: {
    fontSize: typography.fontSize.lg,
    fontWeight: '600',
    color: colors.text.primary,
    marginBottom: spacing.md,
  },
  featureList: {
    gap: spacing.sm,
  },
  featureItem: {
    fontSize: typography.fontSize.sm,
    color: colors.text.secondary,
  },
});
