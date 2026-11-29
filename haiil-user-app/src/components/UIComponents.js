import React, { useRef, useCallback } from 'react';
import { Animated, Pressable, TouchableOpacity, View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Typography, Radius, Shadow, Spacing } from '../theme';
import { useGlobalContext } from '../context/GlobalContext';

// ─── Animated Button ───────────────────────────────────────────────────────
export const HaiilButton = ({
  title, onPress, variant = 'primary', size = 'md',
  icon, loading = false, disabled = false, style, textStyle,
}) => {
  const { colors } = useGlobalContext();
  const variants = {
    primary: { bg: colors.black, text: colors.white, border: 'transparent' },
    secondary: { bg: colors.white, text: colors.black, border: colors.border },
    outline: { bg: colors.white, text: colors.black, border: colors.black },
    ghost: { bg: 'transparent', text: colors.textTertiary, border: 'transparent' },
    danger: { bg: colors.danger, text: colors.white, border: 'transparent' },
    dark: { bg: colors.charcoal, text: colors.white, border: 'transparent' },
  };
  const sizes = {
    sm: { py: 10, px: 16, fs: Typography.sm, h: 40 },
    md: { py: 15, px: 24, fs: Typography.base, h: 52 },
    lg: { py: 18, px: 32, fs: Typography.md, h: 60 },
  };
  const v = variants[variant] || variants.primary;
  const s = sizes[size] || sizes.md;
  const flatStyle = StyleSheet.flatten(style) || {};
  const {
    backgroundColor: customBg,
    borderColor: customBorderColor,
    borderWidth: customBorderWidth,
    borderRadius: customBorderRadius,
    height: customHeight,
    paddingHorizontal: customPx,
    paddingVertical: customPy,
    shadowColor,
    shadowOffset,
    shadowOpacity,
    shadowRadius,
    elevation,
    ...containerStyle
  } = flatStyle;
  const resolvedBg = disabled
    ? '#D1D5DB'
    : (customBg || (variant === 'primary' ? '#111318' : v.bg));
  const resolvedBorderColor = customBorderColor ?? v.border;
  const resolvedBorderWidth = customBorderWidth ?? (resolvedBorderColor !== 'transparent' ? 1 : 0);

  return (
    <Animated.View style={containerStyle}>
      <TouchableOpacity
        onPress={onPress}
        disabled={disabled || loading}
        activeOpacity={0.8}
        style={[
          styles.btn,
          {
            width: '100%',
            backgroundColor: resolvedBg,
            height: customHeight ?? s.h,
            paddingHorizontal: customPx ?? s.px,
            paddingVertical: customPy,
            borderColor: resolvedBorderColor,
            borderWidth: resolvedBorderWidth,
            ...(customBorderRadius !== undefined ? { borderRadius: customBorderRadius } : {}),
            ...(shadowColor !== undefined ? { shadowColor, shadowOffset, shadowOpacity, shadowRadius } : {}),
            ...(elevation !== undefined ? { elevation } : {}),
          },
        ]}
      >
        {loading
          ? <ActivityIndicator color={v.text} size="small" />
          : <View style={styles.btnContent}>
            {icon && <View style={{ marginRight: 8 }}>{icon}</View>}
            <Text style={[styles.btnText, { color: disabled ? '#6B7280' : v.text, fontSize: s.fs }, textStyle]}>{title}</Text>
          </View>
        }
      </TouchableOpacity>
    </Animated.View>
  );
};

// ─── Card ───────────────────────────────────────────────────────────────────
export const HaiilCard = ({ children, style, onPress, padding = Spacing.lg }) => {
  const { colors } = useGlobalContext();
  const scale = useRef(new Animated.Value(1)).current;
  const spring = (v) => onPress && Animated.spring(scale, { toValue: v, tension: 300, friction: 20, useNativeDriver: true }).start();
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        onPress={onPress}
        onPressIn={() => spring(0.985)}
        onPressOut={() => spring(1)}
        style={[styles.card, { padding, backgroundColor: colors.white, borderColor: colors.border }, style]}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
};

// ─── PIN Dot ─────────────────────────────────────────────────────────────────
export const PinDot = ({ filled }) => {
  const { colors } = useGlobalContext();
  return (
    <View style={[styles.pinDot, { borderColor: colors.black }, filled && { backgroundColor: colors.black }]} />
  );
};

// ─── Tag Chip ────────────────────────────────────────────────────────────────
export const Tag = ({ label, bg, color }) => {
  const { colors } = useGlobalContext();
  const bgColor = bg || colors.bgSecondary;
  const textColor = color || colors.textSecondary;
  return (
    <View style={[styles.tag, { backgroundColor: bgColor, borderWidth: 1, borderColor: colors.border }]}>
      <Text style={[styles.tagText, { color: textColor }]}>{label}</Text>
    </View>
  );
};

// ─── Section Header ──────────────────────────────────────────────────────────
export const SectionHeader = ({ title, subtitle, action, onAction }) => {
  const { colors } = useGlobalContext();
  return (
    <View style={styles.sectionHeader}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.sectionTitle, { color: colors.black }]}>{title}</Text>
        {subtitle && <Text style={[styles.sectionSub, { color: colors.textMuted }]}>{subtitle}</Text>}
      </View>
      {action && (
        <Pressable onPress={onAction}>
          <Text style={[styles.sectionAction, { color: colors.textTertiary }]}>{action}</Text>
        </Pressable>
      )}
    </View>
  );
};

// ─── Divider ─────────────────────────────────────────────────────────────────
export const Divider = ({ style }) => {
  const { colors } = useGlobalContext();
  return (
    <View style={[{ height: 1, backgroundColor: colors.border, marginVertical: Spacing.md }, style]} />
  );
};

const styles = StyleSheet.create({
  btn: {
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  btnText: { fontWeight: Typography.semiBold, letterSpacing: -0.2 },
  card: {
    backgroundColor: Colors.white,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.sm,
  },
  pinDot: {
    width: 16, height: 16, borderRadius: 8,
    borderWidth: 2, borderColor: Colors.black, marginHorizontal: 10,
  },
  pinDotFilled: { backgroundColor: Colors.black },
  tag: { paddingHorizontal: 11, paddingVertical: 5, borderRadius: Radius.full, marginRight: 6, marginBottom: 4 },
  tagText: { fontSize: Typography.xs, fontWeight: Typography.semiBold },
  sectionHeader: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: Spacing.md, marginTop: Spacing.md },
  sectionTitle: { fontSize: Typography.xl, fontWeight: Typography.bold, color: Colors.black, letterSpacing: -0.5 },
  sectionSub: { fontSize: Typography.xs, color: Colors.textMuted, marginTop: 2 },
  sectionAction: { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: Colors.textTertiary },
});

// ─── Haiil Logo ─────────────────────────────────────────────────────────────
export const HaiilLogo = ({ size = 40, style }) => {
  const s = size / 40;
  const sw = 3 * s;
  return (
    <View style={[{ width: size, height: size, borderRadius: 10 * s, overflow: 'hidden' }, style]}>
      <LinearGradient colors={['#6D28D9', '#A78BFA']} style={StyleSheet.absoluteFillObject} />
      <View style={{ position: 'relative', width: '100%', height: '100%' }}>
        {/* Left vertical */}
        <View style={{ position: 'absolute', left: 10.5 * s, top: 10.5 * s, width: sw, height: 19 * s, backgroundColor: '#fff', borderRadius: 2 * s }} />
        {/* Right vertical */}
        <View style={{ position: 'absolute', left: 26.5 * s, top: 10.5 * s, width: sw, height: 19 * s, backgroundColor: '#fff', borderRadius: 2 * s }} />
        {/* Middle horizontal */}
        <View style={{ position: 'absolute', left: 12 * s, top: 18.5 * s, width: 8 * s, height: sw, backgroundColor: '#fff', borderRadius: 2 * s }} />
        {/* Bottom horizontal */}
        <View style={{ position: 'absolute', left: 20 * s, top: 26.5 * s, width: 8 * s, height: sw, backgroundColor: '#fff', borderRadius: 2 * s }} />
      </View>
    </View>
  );
};

// ─── Smooth Collapsible ──────────────────────────────────────────────────
export const SmoothCollapsible = ({ expanded, children }) => {
  const [contentHeight, setContentHeight] = React.useState(0);
  const animatedHeight = React.useRef(new Animated.Value(expanded ? 1000 : 0)).current;
  const isFirstMount = React.useRef(true);

  React.useEffect(() => {
    if (contentHeight > 0) {
      if (isFirstMount.current && expanded) {
        animatedHeight.setValue(contentHeight);
      } else {
        Animated.spring(animatedHeight, {
          toValue: expanded ? contentHeight : 0,
          tension: 80,
          friction: 14,
          useNativeDriver: false,
        }).start();
      }
      isFirstMount.current = false;
    }
  }, [expanded, contentHeight]);

  return (
    <Animated.View style={{ height: contentHeight > 0 ? animatedHeight : (expanded ? undefined : 0), overflow: 'hidden' }}>
      <View
        style={{ position: contentHeight > 0 ? 'absolute' : 'relative', top: 0, left: 0, right: 0 }}
        onLayout={(e) => {
          const h = e.nativeEvent.layout.height;
          if (h > 0 && h !== contentHeight) setContentHeight(h);
        }}
      >
        {children}
      </View>
    </Animated.View>
  );
};
