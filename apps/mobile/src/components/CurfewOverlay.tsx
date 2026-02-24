import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, spacing, typography, radii } from '../theme/tokens';

interface CurfewOverlayProps {
  isMinor: boolean;
  featureName?: string;
  children: React.ReactNode;
}

export default function CurfewOverlay({ isMinor, featureName, children }: CurfewOverlayProps) {
  const [isCurfew, setIsCurfew] = useState(false);

  useEffect(() => {
    const checkCurfew = () => {
      if (!isMinor) {
        setIsCurfew(false);
        return;
      }
      const hour = new Date().getHours();
      setIsCurfew(hour >= 22 || hour < 6);
    };

    checkCurfew();
    const interval = setInterval(checkCurfew, 60000);
    return () => clearInterval(interval);
  }, [isMinor]);

  if (isCurfew) {
    return (
      <View style={styles.container}>
        <View style={styles.content}>
          <Text style={styles.emoji}>🌙</Text>
          <Text style={styles.title}>Time to Rest</Text>
          <Text style={styles.message}>
            {featureName ? `${featureName} is` : 'This feature is'} not available between 10 PM and 6 AM for users under 18.
          </Text>
          <Text style={styles.cta}>Come back tomorrow!</Text>
        </View>
      </View>
    );
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'rgba(10, 10, 15, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xxxl,
  },
  content: {
    alignItems: 'center',
    backgroundColor: colors.surface.primary,
    borderRadius: radii.xxl,
    borderWidth: 1,
    borderColor: colors.border.soft,
    padding: spacing.xxxl,
    gap: spacing.md,
  },
  emoji: { fontSize: 64 },
  title: { fontSize: typography.fontSize['2xl'], fontWeight: '700', color: colors.text.primary },
  message: { fontSize: typography.fontSize.sm, color: colors.text.secondary, textAlign: 'center', lineHeight: 22 },
  cta: { fontSize: typography.fontSize.base, color: colors.neon.cyan, fontWeight: '600', marginTop: spacing.md },
});
