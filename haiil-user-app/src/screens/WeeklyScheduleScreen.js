import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, Modal,
  Animated, ActivityIndicator, Platform, useWindowDimensions
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTranslation } from 'react-i18next';
import { Typography, Radius, Spacing, Shadow } from '../theme';
import { useGlobalContext } from '../context/GlobalContext';
import { HaiilButton } from '../components/UIComponents';
import { useNotification } from '../components/NotificationProvider';
import { useSwipeToDismiss, SheetDragHandle } from '../components/SwipeToDismiss';
import { fetchWithFailover } from '../utils/apiFailover';

const DAYS_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const ALL_BODY_PARTS = [
  'Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps',
  'Legs', 'Glutes', 'Abs', 'Core', 'Forearms', 'Calves',
  'Cardio', 'Boxing', 'Mobility', 'Rest'
];

const normalizeSplit = (raw) => {
  const out = {};
  for (const d of DAYS_ORDER) {
    const val = raw && raw[d];
    out[d] = Array.isArray(val) && val.length > 0
      ? val.map(String)
      : (typeof val === 'string' && val.trim() ? [val.trim()] : ['Rest']);
  }
  return out;
};

const listsEqual = (a = [], b = []) => {
  if (a.length !== b.length) return false;
  const sa = [...a].sort();
  const sb = [...b].sort();
  return sa.every((v, i) => v === sb[i]);
};

export const WeeklyScheduleScreen = ({ navigation, route }) => {
  const { colors, userContact } = useGlobalContext();
  const { t } = useTranslation();
  const { showNotification, showOfflineAlert } = useNotification();
  const { width: winWidth } = useWindowDimensions();
  const st = getStyles(colors);

  const params = route?.params || {};
  const hasInitialParams = Boolean(params.suggestedSplit && params.currentSplit);

  const [newPlan, setNewPlan] = useState(() => normalizeSplit(params.suggestedSplit || {}));
  const [oldPlan, setOldPlan] = useState(() => normalizeSplit(params.currentSplit || {}));
  const [styleKey, setStyleKey] = useState(params.newStyle || 'balanced');
  const [goalKey, setGoalKey] = useState(params.goal || 'muscle_gain');
  const [loading, setLoading] = useState(!hasInitialParams);
  const [saving, setSaving] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0); // 0 = New Plan, 1 = Previous Plan
  const [editingTarget, setEditingTarget] = useState(null); // { planKey: 'new'|'old', day: 'Monday' }
  const [editedFlags, setEditedFlags] = useState({ new: false, old: false });

  const deckScrollRef = useRef(null);
  const lastScrollXRef = useRef(0);
  const dragStateRef = useRef({ active: false, startX: 0, startScrollX: 0 });
  const stageWidth = Math.min(480, Math.max(300, winWidth));
  const cardWidth = stageWidth - Spacing.lg * 2;

  useEffect(() => {
    if (hasInitialParams) return;
    let mounted = true;
    (async () => {
      try {
        const contact = userContact || await AsyncStorage.getItem('@haiil_user_contact');
        if (!contact) return;
        const qs = params.newStyle ? `?style=${encodeURIComponent(params.newStyle)}` : '';
        const res = await fetchWithFailover(`/members/schedule/compare/${encodeURIComponent(contact)}${qs}`);
        if (res.ok && mounted) {
          const data = await res.json();
          if (data.suggestedSplit) setNewPlan(normalizeSplit(data.suggestedSplit));
          if (data.currentSplit) setOldPlan(normalizeSplit(data.currentSplit));
          if (data.style) setStyleKey(data.style);
          if (data.goal) setGoalKey(data.goal);
        }
      } catch (e) {
        console.warn('Schedule compare load warning:', e?.message);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [userContact, hasInitialParams]);

  const scrollToPage = (pageIdx, animated = true) => {
    const clamped = pageIdx === 1 ? 1 : 0;
    const x = clamped * stageWidth;
    setActiveIdx(clamped);
    lastScrollXRef.current = x;
    if (deckScrollRef.current) {
      deckScrollRef.current.scrollTo({ x, animated });
    }
  };

  const handleDeckScroll = (e) => {
    const x = Math.max(0, e?.nativeEvent?.contentOffset?.x || 0);
    lastScrollXRef.current = x;
    const nextIdx = x >= stageWidth * 0.5 ? 1 : 0;
    if (nextIdx !== activeIdx) setActiveIdx(nextIdx);
  };

  const handleWebMouseDown = (e) => {
    if (Platform.OS !== 'web' || e.button !== 0) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startScrollX: lastScrollXRef.current,
    };
    const onMove = (ev) => {
      if (!dragStateRef.current.active) return;
      const dx = ev.clientX - dragStateRef.current.startX;
      const x = Math.max(0, Math.min(stageWidth, dragStateRef.current.startScrollX - dx));
      lastScrollXRef.current = x;
      if (deckScrollRef.current) deckScrollRef.current.scrollTo({ x, animated: false });
      setActiveIdx(x >= stageWidth * 0.5 ? 1 : 0);
    };
    const onUp = () => {
      dragStateRef.current.active = false;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      const snap = lastScrollXRef.current >= stageWidth * 0.5 ? 1 : 0;
      scrollToPage(snap, true);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const toggleDayMuscle = (part) => {
    if (!editingTarget) return;
    const { planKey, day } = editingTarget;
    const setter = planKey === 'new' ? setNewPlan : setOldPlan;
    setter(prev => {
      const cur = Array.isArray(prev[day]) ? prev[day] : ['Rest'];
      let updated;
      if (part === 'Rest') {
        updated = ['Rest'];
      } else {
        updated = cur.includes(part) ? cur.filter(x => x !== part) : [...cur.filter(x => x !== 'Rest'), part];
        if (updated.length === 0) updated = ['Rest'];
      }
      return { ...prev, [day]: updated };
    });
    setEditedFlags(f => ({ ...f, [planKey]: true }));
  };

  const handleSaveSelected = async () => {
    const chosenPlan = activeIdx === 0 ? newPlan : oldPlan;
    setSaving(true);
    try {
      const contact = userContact || await AsyncStorage.getItem('@haiil_user_contact');
      if (!contact) return;
      const res = await fetchWithFailover(`/members/schedule/${encodeURIComponent(contact)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(chosenPlan),
      });
      if (!res.ok) throw new Error('Failed to save weekly schedule');
      await AsyncStorage.multiRemove([
        '@haiil_workout_today',
        '@haiil_workout_progress',
        `@haiil_profile_cache_${contact}`,
      ]).catch(() => { });
      showNotification(t('profile.planUpdated'), t('profile.planUpdatedMsg'), 'success');
      if (typeof params.onApplied === 'function') params.onApplied(chosenPlan);
      navigation.goBack();
    } catch (e) {
      if (e?.isOffline || /network|fetch|offline/i.test(String(e?.message || ''))) {
        showOfflineAlert({
          title: t('common.connectionRequired'),
          message: t('profile.planOfflineMsg'),
          actionLabel: t('common.retry'),
          onRetry: handleSaveSelected,
        });
      } else {
        showNotification(t('profile.updateFailed'), t('profile.planSaveFailed'), 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  const dayDrag = useSwipeToDismiss(() => setEditingTarget(null), Boolean(editingTarget));

  const styleLabel = t(`workout.styles.${styleKey}`, { defaultValue: styleKey });
  const changedDaysCount = DAYS_ORDER.filter(d => !listsEqual(newPlan[d], oldPlan[d])).length;

  const renderPlanCard = (planKey, planObj) => {
    const isNew = planKey === 'new';
    return (
      <View key={planKey} style={{ width: stageWidth, paddingHorizontal: Spacing.lg }}>
        <View style={[
          st.planCard,
          isNew && { borderColor: '#111318', borderWidth: 1.5 }
        ]}>
          <View style={[st.planBanner, { backgroundColor: isNew ? '#111318' : colors.bgSecondary }]}>
            <View style={{ flex: 1 }}>
              <Text style={[st.planEyebrow, { color: isNew ? '#34D399' : colors.textMuted }]}>
                {isNew ? t('schedule.newRecommendedBadge') : t('schedule.previousPlanBadge')}
              </Text>
              <Text style={[st.planTitle, { color: isNew ? '#FFFFFF' : colors.black }]}>
                {isNew ? styleLabel : t('schedule.previousPlanTitle')}
              </Text>
            </View>
            <View style={[
              st.diffPill,
              { backgroundColor: isNew ? 'rgba(255,255,255,0.14)' : colors.white, borderWidth: isNew ? 0 : 1, borderColor: colors.border }
            ]}>
              <Text style={{ fontSize: 10, fontWeight: '800', color: isNew ? '#FFFFFF' : colors.textSecondary }}>
                {changedDaysCount > 0 ? t('schedule.daysDiffer', { count: changedDaysCount }) : t('schedule.identicalDays')}
              </Text>
            </View>
          </View>

          <View style={{ padding: Spacing.md }}>
            {DAYS_ORDER.map((day, idx) => {
              const parts = planObj[day] || ['Rest'];
              const otherParts = (isNew ? oldPlan[day] : newPlan[day]) || ['Rest'];
              const differs = !listsEqual(parts, otherParts);
              return (
                <Pressable
                  key={day}
                  onPress={() => setEditingTarget({ planKey, day })}
                  style={({ pressed }) => [
                    st.dayRow,
                    idx === DAYS_ORDER.length - 1 && { borderBottomWidth: 0 },
                    pressed && { backgroundColor: colors.bgSecondary },
                  ]}
                >
                  <View style={{ width: 92 }}>
                    <Text style={st.dayName}>{t(`common.days.${day}`, { defaultValue: day })}</Text>
                    {differs && (
                      <Text style={{ fontSize: 9, fontWeight: '800', color: isNew ? '#059669' : '#D97706', textTransform: 'uppercase', marginTop: 2 }}>
                        {isNew ? t('schedule.updatedTag') : t('schedule.priorTag')}
                      </Text>
                    )}
                  </View>
                  <View style={st.dayPartsWrap}>
                    {parts.map((p) => {
                      const isRest = p === 'Rest';
                      return (
                        <View
                          key={p}
                          style={[
                            st.muscleChip,
                            isRest
                              ? { backgroundColor: colors.bgSecondary, borderColor: colors.border }
                              : (isNew ? { backgroundColor: '#111318', borderColor: '#111318' } : { backgroundColor: colors.white, borderColor: colors.borderStrong })
                          ]}
                        >
                          <Text style={[
                            st.muscleChipText,
                            isRest ? { color: colors.textMuted } : (isNew ? { color: '#FFFFFF' } : { color: colors.black })
                          ]}>
                            {t(`workout.muscles.${p}`, { defaultValue: p })}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                  <Feather name="edit-2" size={13} color={colors.textMuted} style={{ marginLeft: 6 }} />
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    );
  };

  const activeDayList = editingTarget
    ? ((editingTarget.planKey === 'new' ? newPlan : oldPlan)[editingTarget.day] || ['Rest'])
    : [];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bgSecondary }}>
      {/* Header */}
      <View style={st.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={({ pressed }) => [st.backBtn, pressed && { opacity: 0.75 }]}
        >
          <Feather name="arrow-left" size={18} color={colors.black} />
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={st.headerEyebrow}>{t('schedule.compareEyebrow')}</Text>
          <Text style={st.headerTitle}>{t('profile.weeklySchedule')}</Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color={colors.black} />
        </View>
      ) : (
        <>
          {/* Top Switcher Tabs (Bidirectionally synced with horizontal swipe) */}
          <View style={st.tabStripWrap}>
            <View style={[st.tabStrip, { maxWidth: stageWidth - Spacing.lg * 2 }]}>
              {[
                { idx: 0, label: t('schedule.newPlanTab', { style: styleLabel }) },
                { idx: 1, label: t('schedule.oldPlanTab') },
              ].map((tab) => {
                const selected = activeIdx === tab.idx;
                return (
                  <Pressable
                    key={tab.idx}
                    onPress={() => scrollToPage(tab.idx, true)}
                    style={[st.tabPill, selected && st.tabPillActive]}
                  >
                    <Text style={[st.tabPillText, selected && st.tabPillTextActive]} numberOfLines={1}>
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={st.swipeHintRow}>
              <Feather name="repeat" size={12} color={colors.textMuted} />
              <Text style={st.swipeHintText}>{t('schedule.swipeHint')}</Text>
            </View>
          </View>

          {/* Vertical container holding the horizontally swipeable 2-plan comparison cards */}
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
            <View
              style={{ width: stageWidth, alignSelf: 'center', ...(Platform.OS === 'web' ? { cursor: 'grab', userSelect: 'none' } : {}) }}
              {...(Platform.OS === 'web' ? { onMouseDown: handleWebMouseDown } : {})}
            >
              <ScrollView
                ref={deckScrollRef}
                horizontal
                pagingEnabled
                decelerationRate="fast"
                showsHorizontalScrollIndicator={false}
                scrollEventThrottle={16}
                onScroll={handleDeckScroll}
                onMomentumScrollEnd={handleDeckScroll}
              >
                {renderPlanCard('new', newPlan)}
                {renderPlanCard('old', oldPlan)}
              </ScrollView>
            </View>

            {/* Pagination dots */}
            <View style={st.dotsRow}>
              {[0, 1].map((i) => (
                <Pressable
                  key={i}
                  onPress={() => scrollToPage(i, true)}
                  style={[st.dot, activeIdx === i && st.dotActive]}
                />
              ))}
            </View>
          </ScrollView>

          {/* Sticky Confirm Footer */}
          <View style={st.footer}>
            <HaiilButton
              title={
                saving
                  ? t('schedule.saving')
                  : activeIdx === 0
                    ? (editedFlags.new ? t('schedule.saveCustomizedNew') : t('schedule.applyNewPlan', { style: styleLabel }))
                    : (editedFlags.old ? t('schedule.saveCustomizedOld') : t('schedule.keepOldPlan'))
              }
              loading={saving}
              onPress={handleSaveSelected}
              style={{ width: '100%', maxWidth: 440, alignSelf: 'center' }}
            />
          </View>
        </>
      )}

      {/* Day Muscle Group Inline Customizer Sheet */}
      <Modal
        visible={Boolean(editingTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingTarget(null)}
      >
        <View style={st.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setEditingTarget(null)} />
          <Animated.View style={[st.modalSheet, { transform: [{ translateY: dayDrag.dragY }] }]}>
            <View
              {...dayDrag.headerPanHandlers}
              style={Platform.OS === 'web' ? { touchAction: 'pan-x', userSelect: 'none' } : undefined}
            >
              <SheetDragHandle panHandlers={dayDrag.handlePanHandlers} barColor={colors.border} />
              <View style={st.modalHeader}>
                <View>
                  <Text style={st.modalEyebrow}>{t('schedule.tapToCustomizeDay')}</Text>
                  <Text style={st.modalTitle}>
                    {editingTarget ? t(`common.days.${editingTarget.day}`, { defaultValue: editingTarget.day }) : ''}
                  </Text>
                </View>
                <Pressable onPress={() => setEditingTarget(null)} style={st.modalCloseBtn}>
                  <Feather name="x" size={16} color={colors.textSecondary} />
                </Pressable>
              </View>
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: Spacing.xl }}>
              {ALL_BODY_PARTS.map((part) => {
                const selected = activeDayList.includes(part);
                return (
                  <Pressable
                    key={part}
                    onPress={() => toggleDayMuscle(part)}
                    style={[st.editChip, selected && st.editChipActive]}
                  >
                    <Text style={[st.editChipText, selected && st.editChipTextActive]}>
                      {t(`workout.muscles.${part}`, { defaultValue: part })}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <HaiilButton title={t('common.gotIt')} onPress={() => setEditingTarget(null)} />
          </Animated.View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const getStyles = (colors) => StyleSheet.create({
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg, paddingVertical: 12,
    backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: colors.bgSecondary, borderWidth: 1, borderColor: colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  headerEyebrow: {
    fontSize: 9, fontWeight: '800', color: colors.textMuted,
    letterSpacing: 1.4, textTransform: 'uppercase', marginBottom: 1,
  },
  headerTitle: { fontSize: 17, fontWeight: '800', color: colors.black, letterSpacing: -0.3 },

  tabStripWrap: { alignItems: 'center', paddingTop: Spacing.md, paddingBottom: Spacing.sm, paddingHorizontal: Spacing.lg },
  tabStrip: {
    width: '100%', flexDirection: 'row', backgroundColor: colors.bgTertiary,
    borderRadius: Radius.full, padding: 4, borderWidth: 1, borderColor: colors.border,
  },
  tabPill: { flex: 1, paddingVertical: 9, paddingHorizontal: 10, borderRadius: Radius.full, alignItems: 'center', justifyContent: 'center' },
  tabPillActive: { backgroundColor: '#111318' },
  tabPillText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  tabPillTextActive: { color: '#FFFFFF' },

  swipeHintRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  swipeHintText: { fontSize: 11, fontWeight: '600', color: colors.textMuted },

  planCard: {
    backgroundColor: colors.white, borderRadius: 24, borderWidth: 1, borderColor: colors.border,
    overflow: 'hidden', ...Shadow.sm,
  },
  planBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.lg },
  planEyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 3 },
  planTitle: { fontSize: 18, fontWeight: '800', letterSpacing: -0.4 },
  diffPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: Radius.full },

  dayRow: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 11, paddingHorizontal: 6,
    borderBottomWidth: 1, borderBottomColor: colors.border, borderRadius: 10,
  },
  dayName: { fontSize: 13, fontWeight: '700', color: colors.black },
  dayPartsWrap: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  muscleChip: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: Radius.full, borderWidth: 1 },
  muscleChipText: { fontSize: 11, fontWeight: '700' },

  dotsRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: Spacing.md },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.borderStrong },
  dotActive: { width: 22, backgroundColor: '#111318' },

  footer: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.border,
    paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, paddingBottom: Platform.OS === 'ios' ? 28 : Spacing.md,
  },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(12, 14, 18, 0.45)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: colors.white, borderTopLeftRadius: 28, borderTopRightRadius: 28,
    paddingHorizontal: Spacing.xl, paddingBottom: Platform.OS === 'ios' ? 34 : Spacing.xl,
    maxWidth: 480, width: '100%', alignSelf: 'center',
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.lg },
  modalEyebrow: { fontSize: 10, fontWeight: '700', color: colors.textMuted, letterSpacing: 1.2, textTransform: 'uppercase' },
  modalTitle: { fontSize: 22, fontWeight: '800', color: colors.black, letterSpacing: -0.4 },
  modalCloseBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.bgSecondary, alignItems: 'center', justifyContent: 'center' },
  editChip: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: Radius.full, backgroundColor: colors.bgSecondary, borderWidth: 1, borderColor: colors.border },
  editChipActive: { backgroundColor: '#111318', borderColor: '#111318' },
  editChipText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  editChipTextActive: { color: '#FFFFFF' },
});
