import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, LayoutAnimation, Platform, UIManager } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FontAwesome5 } from '@expo/vector-icons';
import { Typography, Radius, Spacing } from '../theme';
import { useGlobalContext } from '../context/GlobalContext';
import { useTranslation } from '../i18n';

if (Platform.OS === 'android') {
  if (UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
  }
}

const CustomToggle = ({ value, onToggle, colors }) => {
  return (
    <Pressable 
      onPress={() => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        onToggle(!value);
      }}
      style={{ 
        width: 52, height: 32, borderRadius: 16, 
        backgroundColor: value ? colors.black : colors.border, 
        padding: 4, justifyContent: 'center', 
        alignItems: value ? 'flex-end' : 'flex-start' 
      }}
    >
      <View style={{ 
        width: 24, height: 24, borderRadius: 12, 
        backgroundColor: colors.white,
        shadowColor: colors.shadowColor, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 2 
      }} />
    </Pressable>
  );
};

export const SettingsScreen = ({ navigation, onLogout }) => {
  const { 
    isAmharic, toggleAmharic, 
    isDarkMode, toggleDarkMode, 
    isMuted, toggleMute, 
    colors 
  } = useGlobalContext();
  const { t, isAmharic: isAm } = useTranslation();

  return (
    <SafeAreaView style={[st.screen, { backgroundColor: colors.bgSecondary }]}>
      <View style={st.header}>
        <Pressable onPress={() => navigation.goBack()} style={[st.backBtn, { backgroundColor: colors.white, borderColor: colors.border }]}>
          <FontAwesome5 name="arrow-left" size={16} color={colors.black} />
        </Pressable>
      </View>

      <View style={st.content}>
        <Text style={[st.pageTitle, { color: colors.black }]}>{t('settings.preferences')}</Text>

        <View style={st.settingsList}>
          <View style={st.minimalRow}>
            <View>
              <Text style={[st.minimalLabel, { color: colors.black }]}>{t('settings.language')}</Text>
              <Text style={[st.minimalSub, { color: colors.textMuted }]}>{t('settings.language_sub')}</Text>
            </View>
            <CustomToggle value={isAmharic} onToggle={toggleAmharic} colors={colors} />
          </View>

          <View style={st.minimalRow}>
            <View>
              <Text style={[st.minimalLabel, { color: colors.black }]}>{t('settings.dark_mode')}</Text>
              <Text style={[st.minimalSub, { color: colors.textMuted }]}>{t('settings.dark_mode_sub')}</Text>
            </View>
            <CustomToggle value={isDarkMode} onToggle={toggleDarkMode} colors={colors} />
          </View>

          <View style={st.minimalRow}>
            <View>
              <Text style={[st.minimalLabel, { color: colors.black }]}>{t('settings.notifications')}</Text>
              <Text style={[st.minimalSub, { color: colors.textMuted }]}>{t('settings.notifications_sub')}</Text>
            </View>
            <CustomToggle value={isMuted} onToggle={toggleMute} colors={colors} />
          </View>
        </View>
      </View>

      <View style={st.footer}>
        <Pressable onPress={onLogout} style={[st.signOutBtn, { borderColor: colors.black }]}>
          <Text style={[st.signOutText, { color: colors.black }]}>{t('settings.logout')}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
};

const st = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  backBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  
  content: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.md, flex: 1 },
  pageTitle: { fontSize: 36, fontWeight: '900', letterSpacing: -1.5, marginBottom: Spacing.xxl },
  
  settingsList: { gap: Spacing.xl },
  minimalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  minimalLabel: { fontSize: 22, fontWeight: '800', letterSpacing: -0.5, marginBottom: 4 },
  minimalSub: { fontSize: 13, fontWeight: '600' },
  
  footer: { padding: Spacing.xl, paddingBottom: 40 },
  signOutBtn: { paddingVertical: 18, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.full, borderWidth: 1.5 },
  signOutText: { fontSize: 16, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1 },
});
