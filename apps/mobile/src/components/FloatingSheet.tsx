import React from 'react';
import { View, StyleSheet, ViewStyle, StyleProp, Dimensions } from 'react-native';
import { colors, radii, shadows, spacing } from '../theme/tokens';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface FloatingSheetProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  visible?: boolean;
  position?: 'bottom' | 'center';
}

export default function FloatingSheet({
  children,
  style,
  visible = true,
  position = 'bottom',
}: FloatingSheetProps) {
  if (!visible) return null;

  return (
    <View style={[styles.overlay, position === 'center' && styles.centerOverlay]}>
      <View
        style={[
          styles.sheet,
          position === 'center' && styles.centerSheet,
          shadows.elevated,
          style,
        ]}
      >
        <View style={styles.handle} />
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xl,
  },
  centerOverlay: {
    top: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  sheet: {
    backgroundColor: colors.surface.primary,
    borderRadius: radii.xxl,
    borderWidth: 1,
    borderColor: colors.border.soft,
    padding: spacing.lg,
    width: '100%',
    maxWidth: SCREEN_WIDTH - spacing.md * 2,
  },
  centerSheet: {
    maxHeight: '80%',
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: colors.border.strong,
    borderRadius: radii.full,
    alignSelf: 'center',
    marginBottom: spacing.lg,
  },
});
