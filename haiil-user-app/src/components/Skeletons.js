import React, { useEffect, useRef } from 'react';
import { View, Animated, StyleSheet } from 'react-native';
import { useGlobalContext } from '../context/GlobalContext';
import { Radius, Spacing } from '../theme';

export const ShimmerSkeleton = ({ width, height, borderRadius = Radius.sm, style }) => {
  const { colors } = useGlobalContext();
  const animatedValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(animatedValue, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(animatedValue, {
          toValue: 0,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  const opacity = animatedValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0.3, 0.7],
  });

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: colors.borderStrong,
          opacity,
        },
        style,
      ]}
    />
  );
};

export const WorkoutSkeleton = () => {
  const { colors } = useGlobalContext();
  
  return (
    <View style={[styles.card, { backgroundColor: colors.bgSecondary, borderColor: colors.border }]}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <ShimmerSkeleton width="60%" height={24} style={{ marginBottom: 8 }} />
          <ShimmerSkeleton width="40%" height={14} />
        </View>
        <ShimmerSkeleton width={48} height={48} borderRadius={24} />
      </View>
      <View style={styles.footer}>
        <ShimmerSkeleton width="20%" height={16} />
        <ShimmerSkeleton width="20%" height={16} />
        <ShimmerSkeleton width="20%" height={16} />
      </View>
    </View>
  );
};

export const MealSkeleton = () => {
  const { colors } = useGlobalContext();

  return (
    <View style={[styles.mealCard, { backgroundColor: colors.bgSecondary, borderColor: colors.border }]}>
      <ShimmerSkeleton width={56} height={56} borderRadius={28} />
      <View style={{ flex: 1, marginLeft: Spacing.md }}>
        <ShimmerSkeleton width="80%" height={18} style={{ marginBottom: 6 }} />
        <ShimmerSkeleton width="40%" height={14} style={{ marginBottom: 6 }} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <ShimmerSkeleton width={40} height={20} borderRadius={10} />
          <ShimmerSkeleton width={40} height={20} borderRadius={10} />
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: Spacing.lg,
    borderRadius: Radius.xl,
    borderWidth: 1,
    marginBottom: Spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  footer: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  mealCard: {
    flexDirection: 'row',
    padding: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    marginBottom: Spacing.md,
    alignItems: 'center',
  }
});
