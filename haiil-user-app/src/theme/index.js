// ============================================
// HAIIL USER APP — DESIGN SYSTEM
// Apple/Tesla-inspired luxury light mode
// Pure White, Black, Charcoal only
// ============================================

export const Colors = {
  // Core
  white: '#FFFFFF',
  black: '#000000',
  charcoal: '#1C1C1E',

  // Backgrounds (Apple-style greys)
  bg: '#FFFFFF',
  bgSecondary: '#F5F5F7',
  bgTertiary: '#E8E8ED',

  // Text
  textPrimary: '#000000',
  textSecondary: '#3A3A3C',
  textTertiary: '#6C6C70',
  textMuted: '#AEAEB2',

  // Borders
  border: '#E5E5EA',
  borderStrong: '#C7C7CC',

  // Status Colors (sparingly used)
  success: '#34C759',
  warning: '#FF9F0A',
  danger: '#FF3B30',
  info: '#007AFF',

  // Shadows
  shadowColor: '#000000',
};

export const Typography = {
  light: '300',
  regular: '400',
  medium: '500',
  semiBold: '600',
  bold: '700',
  extraBold: '800',
  black_w: '900',

  xs: 11,
  sm: 13,
  base: 15,
  md: 17,
  lg: 20,
  xl: 24,
  xxl: 28,
  xxxl: 34,
  display: 44,
  hero: 56,
};

export const Spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 48,
};

export const Radius = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 28,
  xxl: 36,
  full: 999,
};

export const Shadow = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.09,
    shadowRadius: 16,
    elevation: 5,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.13,
    shadowRadius: 24,
    elevation: 10,
  },
  xl: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.18,
    shadowRadius: 40,
    elevation: 20,
  },
};
