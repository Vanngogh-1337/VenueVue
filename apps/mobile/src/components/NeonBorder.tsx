import React from 'react';
import { View, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { colors, radii } from '../theme/tokens';

interface NeonBorderProps {
  children: React.ReactNode;
  color?: 'cyan' | 'magenta' | 'purple';
  style?: StyleProp<ViewStyle>;
  borderWidth?: number;
  animated?: boolean;
}

export default function NeonBorder({
  children,
  color = 'cyan',
  style,
  borderWidth = 1,
}: NeonBorderProps) {
  const borderColor = colors.neon[color];

  return (
    <View style={[styles.container, style]}>
      <View
        style={[
          styles.borderContainer,
          {
            borderColor,
            borderWidth,
            shadowColor: borderColor,
          },
        ]}
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
  },
  borderContainer: {
    borderRadius: radii.lg,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 4,
  },
});
