import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, Image, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, Feather } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Typography, Radius, Spacing } from '../theme';
import { useGlobalContext } from '../context/GlobalContext';
import { useNotification } from '../components/NotificationProvider';
import { HaiilButton } from '../components/UIComponents';
import { fetchWithFailover } from '../utils/apiFailover';
import { isNetworkError } from '../utils/offlineSync';
import { useTranslation } from 'react-i18next';

export const ProgramDetailScreen = ({ route, navigation }) => {
  const { programId } = route?.params || {};
  const { colors, userContact } = useGlobalContext();
  const { t } = useTranslation();
  const { showNotification, showOfflineAlert } = useNotification();
  const st = getStyles(colors);

  const [program, setProgram] = useState(null);
  const [memberId, setMemberId] = useState(null);
  const [enrolled, setEnrolled] = useState(false);
  const [enrollmentStatus, setEnrollmentStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadProgram = useCallback(async () => {
    if (!programId) {
      setLoading(false);
      return;
    }
    const cacheKey = `@haiil_program_detail_${programId}`;
    let hasCached = false;
    try {
      const cachedRaw = await AsyncStorage.getItem(cacheKey);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw);
        if (parsed?.id) {
          setProgram(parsed);
          hasCached = true;
          setLoading(false);
        }
      }

      const activeContact = userContact || await AsyncStorage.getItem('@haiil_user_contact');
      let resolvedMemberId = null;
      if (activeContact) {
        try {
          const profRes = await fetchWithFailover(`/members/mobile-profile/${encodeURIComponent(activeContact)}`);
          if (profRes.ok) {
            const profData = await profRes.json();
            resolvedMemberId = profData?.gym?.memberId || profData?.id || null;
            setMemberId(resolvedMemberId);
          }
        } catch { }
      }

      const res = await fetchWithFailover(`/group-programs/programs/${encodeURIComponent(programId)}`);
      if (res.ok) {
        const data = await res.json();
        setProgram(data);
        await AsyncStorage.setItem(cacheKey, JSON.stringify(data)).catch(() => { });
        const enrList = Array.isArray(data?.enrollments) ? data.enrollments : [];
        const match = resolvedMemberId
          ? enrList.find((e) => e.memberId === resolvedMemberId || e.member?.appUserId === resolvedMemberId)
          : null;
        setEnrolled(Boolean(match));
        setEnrollmentStatus(match?.status || null);
      }
    } catch (err) {
      if (!hasCached && isNetworkError(err)) {
        showOfflineAlert({
          title: t('common.connectionRequired'),
          message: t('programs.detailsOfflineMsg'),
          actionLabel: t('common.retry'),
          onRetry: loadProgram,
        });
      }
    } finally {
      setLoading(false);
    }
  }, [programId, userContact, t]);

  useEffect(() => {
    loadProgram();
  }, [loadProgram]);

  const handleToggleEnroll = async () => {
    const activeContact = userContact || await AsyncStorage.getItem('@haiil_user_contact');
    const targetMember = memberId || activeContact;
    if (!targetMember) {
      showNotification(t('programs.signInRequired'), t('programs.signInToEnroll'), 'info');
      return;
    }

    setSubmitting(true);
    try {
      const url = `/group-programs/programs/${encodeURIComponent(programId)}/enroll/${encodeURIComponent(targetMember)}`;
      const res = await fetchWithFailover(url, {
        method: enrolled ? 'DELETE' : 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      if (res.ok) {
        const result = await res.json().catch(() => ({}));
        if (enrolled) {
          setEnrolled(false);
          setEnrollmentStatus(null);
          showNotification(t('programs.removedFromSchedule'), t('programs.youLeftClass', { name: program?.name || t('programs.thisClass') }), 'info');
        } else {
          setEnrolled(true);
          setEnrollmentStatus(result?.status || 'active');
          showNotification(
            result?.status === 'waitlist' ? t('programs.addedToWaitlist') : t('programs.enrolledTitle'),
            t('programs.bookedForProgram', { name: program?.name || t('programs.thisProgram') }),
            'success'
          );
        }
        await loadProgram();
      } else {
        showNotification(t('programs.bookingUnavailable'), t('programs.bookingUpdateFailed'), 'error');
      }
    } catch (err) {
      if (isNetworkError(err)) {
        showOfflineAlert({
          title: t('common.connectionRequired'),
          message: t('programs.actionOfflineMsg'),
          actionLabel: t('common.retry'),
          onRetry: handleToggleEnroll,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colors.black} />
      </SafeAreaView>
    );
  }

  if (!program) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <View style={st.header}>
          <Pressable onPress={() => navigation.goBack()} style={st.backBtn}>
            <Ionicons name="chevron-back" size={22} color={colors.black} />
          </Pressable>
          <Text style={st.headerTitle}>{t('programs.programLabel')}</Text>
          <View style={{ width: 36 }} />
        </View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl }}>
          <Ionicons name="calendar-outline" size={44} color={colors.textMuted} style={{ marginBottom: 10 }} />
          <Text style={{ fontSize: 17, fontWeight: '700', color: colors.black }}>{t('programs.programUnavailable')}</Text>
          <Text style={{ fontSize: 13, color: colors.textMuted, marginTop: 4, textAlign: 'center' }}>
            {t('programs.programNotFound')}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const schedule = typeof program.schedule === 'string'
    ? (() => { try { return JSON.parse(program.schedule); } catch { return {}; } })()
    : (program.schedule || {});
  const maxSpots = Number(program.maxParticipants || 20);
  const enrolledCount = Number(program.currentEnrolled || (Array.isArray(program.enrollments) ? program.enrollments.filter(e => e.status === 'active').length : 0));
  const spotsLeft = Math.max(0, maxSpots - enrolledCount);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={st.header}>
        <Pressable onPress={() => navigation.goBack()} style={st.backBtn}>
          <Ionicons name="chevron-back" size={22} color={colors.black} />
        </Pressable>
        <Text style={st.headerTitle} numberOfLines={1}>{t('programs.programDetails')}</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={st.scroll}>
        {program.imageUrl ? (
          <Image source={{ uri: program.imageUrl }} style={st.heroImg} resizeMode="cover" />
        ) : (
          <View style={[st.heroImg, { backgroundColor: '#111318', alignItems: 'center', justifyContent: 'center' }]}>
            <Ionicons name="barbell-outline" size={44} color="#FFFFFF" />
          </View>
        )}

        <View style={st.badgeRow}>
          <View style={st.darkBadge}>
            <Text style={st.darkBadgeText}>{String(program.type || 'group_class').replace('_', ' ').toUpperCase()}</Text>
          </View>
          <View style={st.lightBadge}>
            <Text style={st.lightBadgeText}>{t(`programs.difficulty.${String(program.difficulty || 'all levels').toLowerCase()}`, { defaultValue: String(program.difficulty || 'all levels').toUpperCase() })}</Text>
          </View>
          {program.isPremium && (
            <View style={[st.lightBadge, { backgroundColor: '#FEF3C7', borderColor: '#FDE68A' }]}>
              <Text style={[st.lightBadgeText, { color: '#B45309' }]}>
                {t('programs.premium')}{program.extraPrice ? ` · ${program.extraPrice} ${t('common.etb')}` : ''}
              </Text>
            </View>
          )}
        </View>

        <Text style={st.title}>{program.name}</Text>

        {program.description ? (
          <Text style={st.desc}>{program.description}</Text>
        ) : null}

        {/* Minimal Flat Summary Row */}
        <View style={st.infoBox}>
          <View style={st.infoRow}>
            <Feather name="calendar" size={16} color={colors.black} />
            <View style={{ flex: 1 }}>
              <Text style={st.infoLabel}>{t('programs.schedule')}</Text>
              <Text style={st.infoValue}>
                {(Array.isArray(schedule.days) && schedule.days.length > 0 ? schedule.days.map(d => t(`common.days.${d}`, { defaultValue: t(`common.daysShort.${d}`, { defaultValue: d }) })).join(', ') : t('programs.flexibleDays'))}
                {schedule.startTime ? ` · ${schedule.startTime}${schedule.endTime ? ` - ${schedule.endTime}` : ''}` : ''}
              </Text>
            </View>
          </View>

          <View style={st.divider} />

          <View style={st.infoRow}>
            <Feather name="users" size={16} color={colors.black} />
            <View style={{ flex: 1 }}>
              <Text style={st.infoLabel}>{t('programs.availability')}</Text>
              <Text style={st.infoValue}>
                {enrolledCount} / {maxSpots} {t('programs.enrolledSuffix')} · {spotsLeft > 0 ? `${spotsLeft} ${t('programs.spotsLeft')}` : t('programs.waitlistOnly')}
              </Text>
            </View>
          </View>
        </View>

        {program.trainer && (
          <View style={st.trainerCard}>
            <View style={st.avatar}>
              {program.trainer.avatar ? (
                <Image source={{ uri: program.trainer.avatar }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
              ) : (
                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.black }}>
                  {String(program.trainer.name || 'TR').slice(0, 2).toUpperCase()}
                </Text>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={st.infoLabel}>{t('programs.instructor')}</Text>
              <Text style={{ fontSize: 16, fontWeight: '800', color: colors.black }}>{program.trainer.name}</Text>
              {program.trainer.bio ? (
                <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }} numberOfLines={2}>
                  {program.trainer.bio}
                </Text>
              ) : null}
            </View>
          </View>
        )}

        <HaiilButton
          title={
            enrolled
              ? (enrollmentStatus === 'waitlist' ? t('programs.leaveWaitlist') : t('programs.enrolledTapToLeave'))
              : (spotsLeft === 0 ? t('programs.joinWaitlist') : t('programs.enrollInProgram'))
          }
          variant={enrolled ? 'secondary' : 'primary'}
          loading={submitting}
          onPress={handleToggleEnroll}
          style={{ marginTop: Spacing.lg }}
        />
      </ScrollView>
    </SafeAreaView>
  );
};

const getStyles = (colors) => StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 12,
    backgroundColor: colors.bg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.bgSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? { cursor: 'pointer' } : {}),
  },
  headerTitle: { fontSize: 17, fontWeight: '800', color: colors.black, letterSpacing: -0.3 },
  scroll: { padding: Spacing.lg, paddingBottom: 60 },
  heroImg: { width: '100%', height: 196, borderRadius: 20, marginBottom: Spacing.md, overflow: 'hidden' },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  darkBadge: { backgroundColor: '#111318', paddingHorizontal: 10, paddingVertical: 5, borderRadius: Radius.full },
  darkBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800', letterSpacing: 0.7 },
  lightBadge: { backgroundColor: colors.bgSecondary, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 10, paddingVertical: 5, borderRadius: Radius.full },
  lightBadgeText: { color: colors.textSecondary, fontSize: 10, fontWeight: '800', letterSpacing: 0.7 },
  title: { fontSize: 26, fontWeight: '900', color: colors.black, letterSpacing: -0.6, marginBottom: 8 },
  desc: { fontSize: 14, color: colors.textSecondary, lineHeight: 21, marginBottom: Spacing.lg },
  infoBox: {
    backgroundColor: colors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: Spacing.md,
  },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  infoLabel: { fontSize: 10, fontWeight: '800', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.9, marginBottom: 2 },
  infoValue: { fontSize: 14, fontWeight: '700', color: colors.black },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 14 },
  trainerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: Spacing.md,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.bgSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
