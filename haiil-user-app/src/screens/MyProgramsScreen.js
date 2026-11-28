import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, SafeAreaView, ScrollView, ActivityIndicator, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors, Typography, Spacing, Radius, Shadow } from '../theme';
import { useGlobalContext } from '../context/GlobalContext';
import { fetchWithFailover } from '../utils/apiFailover';
import { useIsFocused } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';

export const MyProgramsScreen = ({ navigation }) => {
  const { colors, userContact } = useGlobalContext();
  const { t } = useTranslation();
  const isFocused = useIsFocused();
  const st = getStyles(colors);
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadEnrollments = useCallback(async () => {
    try {
      const contact = userContact || await AsyncStorage.getItem('@haiil_user_contact');
      if (!contact) {
        setLoading(false);
        return;
      }
      const cacheKey = `@haiil_my_enrollments_${contact}`;
      const cached = await AsyncStorage.getItem(cacheKey);
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed)) {
            setEnrollments(parsed);
            setLoading(false);
          }
        } catch { }
      }
      const res = await fetchWithFailover(`/group-programs/member/${encodeURIComponent(contact)}/enrollments`);
      if (res.ok) {
        const data = await res.json();
        const arr = Array.isArray(data) ? data : [];
        setEnrollments(arr);
        await AsyncStorage.setItem(cacheKey, JSON.stringify(arr)).catch(() => { });
      }
    } catch { }
    finally {
      setLoading(false);
    }
  }, [userContact]);

  useEffect(() => {
    if (isFocused) loadEnrollments();
  }, [isFocused, loadEnrollments]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bgSecondary }}>
      <View style={st.header}>
        <Pressable onPress={() => navigation.goBack()} style={st.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.black} />
        </Pressable>
        <Text style={st.headerTitle}>{t('programs.mySchedule')}</Text>
        <View style={{ width: 24 }} />
      </View>

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : enrollments.length === 0 ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl }}>
          <Ionicons name="calendar-outline" size={64} color={colors.textMuted} style={{ marginBottom: Spacing.md }} />
          <Text style={{ fontSize: 18, fontWeight: Typography.bold, color: colors.black, marginBottom: Spacing.sm }}>{t('programs.noScheduledClasses')}</Text>
          <Text style={{ textAlign: 'center', color: colors.textMuted }}>{t('programs.noScheduledClassesSub')}</Text>

          <Pressable
            style={{ marginTop: Spacing.xl, backgroundColor: colors.primary, paddingHorizontal: Spacing.xl, paddingVertical: Spacing.md, borderRadius: 100 }}
            onPress={() => navigation.navigate('GroupPrograms')}
          >
            <Text style={{ color: colors.white, fontWeight: Typography.bold }}>{t('programs.explorePrograms')}</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: Spacing.lg, gap: Spacing.md }}>
          {enrollments.map((item) => {
            const prog = item.program || item;
            const schedule = typeof prog.schedule === 'string'
              ? (() => { try { return JSON.parse(prog.schedule); } catch { return {}; } })()
              : (prog.schedule || {});
            return (
              <Pressable
                key={item.id || prog.id}
                onPress={() => navigation.navigate('ProgramDetail', { programId: prog.id })}
                style={{ backgroundColor: colors.white, borderRadius: Radius.xl, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' }}
              >
                {prog.imageUrl ? (
                  <Image source={{ uri: prog.imageUrl }} style={{ width: '100%', height: 120 }} resizeMode="cover" />
                ) : null}
                <View style={{ padding: Spacing.lg }}>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: '#059669', textTransform: 'uppercase', letterSpacing: 0.9, marginBottom: 4 }}>
                    {item.status === 'waitlist' ? t('programs.waitlist') : t('programs.enrolled')}
                  </Text>
                  <Text style={{ fontSize: 18, fontWeight: Typography.bold, color: colors.black, marginBottom: 4 }}>{prog.name}</Text>
                  <Text style={{ fontSize: 13, color: colors.textMuted }}>
                    {(schedule?.days || []).map(d => t(`common.days.${d}`, { defaultValue: t(`common.daysShort.${d}`, { defaultValue: d }) })).join(', ')} {schedule?.startTime ? `· ${schedule.startTime}` : ''}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const getStyles = (colors) => StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, backgroundColor: colors.white },
  headerTitle: { fontSize: 18, fontWeight: Typography.bold, color: colors.black },
  backBtn: { padding: 4 },
});
