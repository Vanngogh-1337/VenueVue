import React from 'react';
import { View, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { colors, radii, shadows, spacing } from '../theme/tokens';

interface GlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  glowColor?: 'cyan' | 'magenta' | 'purple';
  elevated?: boolean;
}

export default function GlassCard({
  children,
  style,
  glowColor,
  elevated = false,
}: GlassCardProps) {
  const glowStyle = glowColor ? shadows.glow[glowColor] : {};
  const elevationStyle = elevated ? shadows.elevated : shadows.card;

  return (
    <View style={[styles.container, elevationStyle, glowStyle, style]}>
      <View style={styles.innerContainer}>{children}</View>
      {glowColor && <View style={[styles.neonBorder, { borderColor: colors.neon[glowColor] }]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    backgroundColor: 'rgba(26, 26, 46, 0.75)',
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border.soft,
    overflow: 'hidden',
    margin: spacing.md,
  },
  innerContainer: {
    padding: spacing.lg,
  },
  neonBorder: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: radii.xl,
    borderWidth: 1,
    pointerEvents: 'none',
  },
});
