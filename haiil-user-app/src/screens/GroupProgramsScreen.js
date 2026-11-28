import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useGlobalContext } from '../context/GlobalContext';
import { Typography, Radius, Shadow, Spacing } from '../theme';
import { fetchWithFailover } from '../utils/apiFailover';
import { HaiilCard } from '../components/UIComponents';
import { useTranslation } from 'react-i18next';

export const GroupProgramsScreen = ({ navigation }) => {
  const { colors, userContact } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    const fetchPrograms = async () => {
      try {
        let gymId = 'g_001';
        try {
          const resUser = await fetchWithFailover(`/members/mobile-profile/${encodeURIComponent(userContact)}`);
          if (resUser.ok) {
            const user = await resUser.json();
            gymId = user?.gym?.id || 'g_001';
          }
        } catch (e) {
          console.warn('Failed to fetch user profile, using fallback gymId');
        }
        
        if (gymId && gymId !== 'g_001') {
          const resPrograms = await fetchWithFailover(`/group-programs/gym/${gymId}/programs`);
          if (resPrograms.ok) {
            const data = await resPrograms.json();
            setPrograms(data.filter(p => p.status === 'active'));
          }
        }
      } catch (err) {
        console.warn('Failed to fetch programs', err);
      } finally {
        setLoading(false);
      }
    };
    fetchPrograms();
  }, [userContact]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bgSecondary }}>
      <View style={st.header}>
        <Pressable onPress={() => navigation.goBack()} style={st.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.black} />
        </Pressable>
        <Text style={st.headerTitle}>{t('programs.title')}</Text>
        <View style={{ width: 24 }} />
      </View>
      
      <ScrollView contentContainerStyle={st.scroll}>
        <View style={st.tabBar}>
          <View style={st.tabActive}>
            <Text style={st.tabTextActive}>{t('programs.explore')}</Text>
          </View>
          <Pressable style={st.tabInactive} onPress={() => navigation.navigate('MyPrograms')}>
            <Text style={st.tabTextInactive}>{t('programs.mySchedule')}</Text>
          </Pressable>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
        ) : programs.length === 0 ? (
          <Text style={{ textAlign: 'center', marginTop: 40, color: colors.textMuted }}>{t('programs.noPrograms')}</Text>
        ) : (
          programs.map(prog => {
            const schedule = typeof prog.schedule === 'string' ? JSON.parse(prog.schedule) : prog.schedule;
            
            return (
              <HaiilCard key={prog.id} style={[st.card, { padding: 0, overflow: 'hidden' }]} onPress={() => navigation.navigate('ProgramDetail', { programId: prog.id })}>
                {prog.imageUrl && (
                  <Image source={{ uri: prog.imageUrl }} style={{ width: '100%', height: 140, resizeMode: 'cover' }} />
                )}
                <View style={{ padding: Spacing.lg }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: Spacing.sm }}>
                    <View style={st.badgeRow}>
                      <View style={st.badge}><Text style={st.badgeText}>{prog.type.replace('_', ' ').toUpperCase()}</Text></View>
                      {prog.isPremium && <View style={[st.badge, { backgroundColor: '#FFD700' }]}><Text style={[st.badgeText, { color: '#000' }]}>{t('programs.premium')}</Text></View>}
                    </View>
                    <Text style={st.difficulty}>{prog.difficulty.toUpperCase()}</Text>
                  </View>
                  
                  <Text style={st.title}>{prog.name}</Text>
                  
                  <View style={st.infoRow}>
                    <Ionicons name="time-outline" size={16} color={colors.textMuted} />
                    <Text style={st.infoText}>
                      {(schedule?.days || []).map(d => t(`common.days.${d}`, { defaultValue: t(`common.daysShort.${d}`, { defaultValue: d }) })).join(', ')} • {schedule?.startTime} - {schedule?.endTime}
                    </Text>
                  </View>
                  
                  {prog.trainer && (
                    <View style={st.trainerRow}>
                      <View style={st.avatar}>
                        {prog.trainer.avatar ? (
                          <Image source={{ uri: prog.trainer.avatar }} style={{ width: 32, height: 32, borderRadius: 16 }} />
                        ) : (
                          <Text style={{ fontSize: 12, fontWeight: 'bold' }}>{prog.trainer.name.slice(0, 2).toUpperCase()}</Text>
                        )}
                      </View>
                      <Text style={st.trainerName}>{t('programs.withInstructor')} {prog.trainer.name}</Text>
                    </View>
                  )}
                </View>
              </HaiilCard>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const getStyles = (colors) => StyleSheet.create({
  scroll: { padding: Spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, backgroundColor: colors.white },
  headerTitle: { fontSize: 18, fontWeight: Typography.bold, color: colors.black },
  backBtn: { padding: 4 },
  
  tabBar: { flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.05)', borderRadius: Radius.full, padding: 4, marginBottom: Spacing.lg },
  tabActive: { flex: 1, backgroundColor: colors.white, borderRadius: Radius.full, paddingVertical: 10, alignItems: 'center', ...Shadow.sm },
  tabInactive: { flex: 1, paddingVertical: 10, alignItems: 'center' },
  tabTextActive: { fontWeight: Typography.bold, color: colors.black },
  tabTextInactive: { fontWeight: Typography.medium, color: colors.textMuted },
  
  card: { marginBottom: Spacing.md },
  badgeRow: { flexDirection: 'row', gap: 8 },
  badge: { backgroundColor: colors.primary, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 4 },
  badgeText: { color: colors.white, fontSize: 10, fontWeight: 'bold' },
  difficulty: { fontSize: 12, color: colors.textMuted, fontWeight: 'bold' },
  
  title: { fontSize: 20, fontWeight: Typography.black_w, color: colors.black, marginBottom: Spacing.sm },
  
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: Spacing.md },
  infoText: { color: colors.textMuted, fontSize: 13 },
  
  trainerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: Spacing.md, borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.05)' },
  avatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.1)', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  trainerName: { fontSize: 14, fontWeight: Typography.semiBold, color: colors.black },
});
