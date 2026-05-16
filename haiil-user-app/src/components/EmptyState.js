import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { useGlobalContext } from '../context/GlobalContext';
import { Typography, Spacing, Radius } from '../theme';
import { HaiilButton } from './UIComponents';

export const EmptyState = ({ 
  iconName = 'box-open', 
  title = 'No Data Found', 
  message = 'There is nothing to show here right now.', 
  actionLabel, 
  onAction 
}) => {
  const { colors } = useGlobalContext();

  return (
    <View style={styles.container}>
      <View style={[styles.iconWrap, { backgroundColor: colors.bgTertiary }]}>
        <FontAwesome5 name={iconName} size={40} color={colors.textMuted} />
      </View>
      
      <Text style={[styles.title, { color: colors.black }]}>{title}</Text>
      <Text style={[styles.message, { color: colors.textSecondary }]}>{message}</Text>
      
      {actionLabel && onAction && (
        <HaiilButton 
          title={actionLabel} 
          onPress={onAction} 
          style={{ marginTop: Spacing.xl, minWidth: 200 }} 
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xxxl,
    minHeight: 300,
  },
  iconWrap: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xl,
  },
  title: {
    fontSize: Typography.lg,
    fontWeight: Typography.bold,
    marginBottom: Spacing.xs,
    textAlign: 'center',
  },
  message: {
    fontSize: Typography.sm,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: '80%',
  }
});
