import { fetchWithFailover } from '../utils/apiFailover';
import { isNetworkError } from '../utils/offlineSync';
import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable,
  Animated, Modal, TextInput, LayoutAnimation, Platform, UIManager, AppState, RefreshControl
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

if (Platform.OS === 'android') {
  if (UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
  }
}
import { Typography, Radius, Shadow, Spacing } from '../theme';
import { useGlobalContext } from '../context/GlobalContext';
import { useNavigation, useIsFocused } from '@react-navigation/native';
import { HaiilButton, HaiilCard, SectionHeader, Divider, SmoothCollapsible } from '../components/UIComponents';
import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { EMPTY_USER } from '../data/emptyUser';
import { ChapaPaymentSheet } from '../components/ChapaPaymentSheet';
import { chapaService } from '../services/chapaService';
import { useNotification } from '../components/NotificationProvider';
import { useDelivery } from '../components/DeliveryProvider';
import { useSwipeToDismiss, SheetDragHandle } from '../components/SwipeToDismiss';
import { useTranslation } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ── Deterministic avatar color from name ────────────────────────────────────
const AVATAR_COLORS = [
  '#FF6B6B', '#845EF7', '#339AF0', '#20C997', '#FCC419',
  '#FF922B', '#F06595', '#5C7CFA', '#22B8CF', '#51CF66',
  '#E64980', '#7950F2', '#4C6EF5', '#15AABF', '#82C91E',
];
const getAvatarColor = (name) => {
  let hash = 0;
  for (let i = 0; i < (name || '').length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
};
const getInitials = (name) => {
  if (!name) return '??';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.substring(0, 2).toUpperCase();
};

// ── Attendance Heat Map ────────────────────────────────────────────────────
const HeatMap = () => {
  const { colors, userContact } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  const months = [
    t('common.months.January'), t('common.months.February'), t('common.months.March'),
    t('common.months.April'), t('common.months.May'), t('common.months.June'),
    t('common.months.July'), t('common.months.August'), t('common.months.September'),
    t('common.months.October'), t('common.months.November'), t('common.months.December'),
  ];
  const [monthIdx, setMonthIdx] = useState(new Date().getMonth());
  const [year, setYear] = useState(new Date().getFullYear());
  const [attendanceRecords, setAttendanceRecords] = useState([]);

  useEffect(() => {
    const fetchAttendance = async () => {
      try {
        let currentContact = userContact;
        if (!currentContact) {
          currentContact = await import('@react-native-async-storage/async-storage').then(m => m.default.getItem('@haiil_user_contact'));
        }
        if (!currentContact) return;
        const res = await fetchWithFailover(`/members/attendance/${encodeURIComponent(currentContact)}`);
        if (res.ok) {
          const data = await res.json();
          setAttendanceRecords(Array.isArray(data) ? data.map(d => d.date || d) : []); // e.g., ["2026-05-31", ...]
        }
      } catch (err) {
        console.error('Failed to fetch attendance', err);
      }
    };
    fetchAttendance();
  }, [userContact]);

  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  const monthData = Array.from({ length: daysInMonth }, (_, i) => {
    const day = String(i + 1).padStart(2, '0');
    const monthStr = String(monthIdx + 1).padStart(2, '0');
    const dateStr = `${year}-${monthStr}-${day}`;
    return {
      attended: attendanceRecords.includes(dateStr)
    };
  });

  const nextMonth = () => setMonthIdx(m => (m + 1) % 12);
  const prevMonth = () => setMonthIdx(m => (m - 1 + 12) % 12);

  return (
    <HaiilCard style={{ shadowOpacity: 0, elevation: 0, borderWidth: 1, borderColor: colors.border }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.lg }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: Typography.xl, fontWeight: Typography.bold, color: colors.black, letterSpacing: -0.5 }}>{t('profile.gymAttendance')}</Text>
          <Text style={{ fontSize: Typography.xs, color: colors.textMuted, marginTop: 2 }}>{new Date().getFullYear().toString()}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.md }}>
          <Pressable onPress={prevMonth} hitSlop={10}><FontAwesome5 name="chevron-left" size={14} color={colors.textMuted} /></Pressable>
          <Text style={{ fontWeight: Typography.bold, minWidth: 70, textAlign: 'center', color: colors.black }}>{months[monthIdx]}</Text>
          <Pressable onPress={nextMonth} hitSlop={10}><FontAwesome5 name="chevron-right" size={14} color={colors.textMuted} /></Pressable>
        </View>
      </View>

      <View style={st.heatGrid}>
        {monthData.map((d, i) => (
          <View key={i} style={[st.heatCell, d.attended ? st.heatOn : st.heatOff]} />
        ))}
      </View>
      <View style={st.heatLegend}>
        <View style={st.heatLegendItem}><View style={[st.heatCell, st.heatOn, { width: 12, height: 12 }]} /><Text style={st.heatLegendText}>{t('profile.attended')}</Text></View>
        <View style={st.heatLegendItem}><View style={[st.heatCell, st.heatOff, { width: 12, height: 12 }]} /><Text style={st.heatLegendText}>{t('profile.missed')}</Text></View>
      </View>
    </HaiilCard>
  );
};

// ── Biometrics Modal ─────────────────────────────────────────────────────────
const BiometricsModal = ({ visible, user, onClose, onSave }) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  const { showNotification } = useNotification();
  const [form, setForm] = useState({
    weight: String(user.stats.weight || ''),
    height: String(user.stats.height || ''),
    waist: String(user.stats.waist || ''),
    chest: String(user.stats.chest || ''),
    bodyFat: String(user.stats.bodyFat || ''),
    goal: user.stats.goal || 'muscle_gain',
  });
  const slideY = useRef(new Animated.Value(800)).current;

  useEffect(() => {
    if (visible) {
      setForm({
        weight: String(user?.stats?.weight || ''),
        height: String(user?.stats?.height || ''),
        waist: String(user?.stats?.waist || ''),
        chest: String(user?.stats?.chest || ''),
        bodyFat: String(user?.stats?.bodyFat || ''),
        goal: user?.stats?.goal || 'muscle_gain',
      });
      Animated.spring(slideY, { toValue: 0, tension: 70, friction: 12, useNativeDriver: true }).start();
    } else {
      slideY.setValue(800);
    }
  }, [visible, user]);

  const bioDrag = useSwipeToDismiss(onClose, visible);

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <View style={st.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <Animated.View style={[st.sheet, { transform: [{ translateY: slideY }, { translateY: bioDrag.dragY }], paddingTop: 0, paddingBottom: 0, maxHeight: '85%' }]}>
          <View style={{ flex: 1, paddingBottom: 40 }}>
            <View
              {...bioDrag.headerPanHandlers}
              style={Platform.OS === 'web' ? { touchAction: 'pan-x', userSelect: 'none' } : undefined}
            >
              <SheetDragHandle panHandlers={bioDrag.handlePanHandlers} barColor={colors.border} />
              <Text style={[st.sheetTitle, { textAlign: 'center', marginBottom: Spacing.xl }]}>{t('profile.updateBiometrics')}</Text>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40, paddingHorizontal: 4 }}>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
                {[
                  { key: 'weight', label: t('profile.weightLabel'), suffix: 'kg', icon: 'weight' },
                  { key: 'height', label: t('profile.heightLabel'), suffix: 'cm', icon: 'ruler-vertical' },
                  { key: 'waist', label: t('profile.waistLabel'), suffix: 'cm', icon: 'child' },
                  { key: 'chest', label: t('profile.chestLabel'), suffix: 'cm', icon: 'heartbeat' },
                  { key: 'bodyFat', label: t('profile.bodyFatLabel'), suffix: '%', icon: 'percentage' },
                ].map((f) => (
                  <View key={f.key} style={{ width: '48%', marginBottom: Spacing.lg }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                      <FontAwesome5 name={f.icon} size={12} color={colors.textSecondary} />
                      <Text style={{ fontSize: 11, fontWeight: '700', textTransform: 'uppercase', color: colors.textSecondary }}>{f.label}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.bgSecondary, borderRadius: Radius.lg, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12 }}>
                      <TextInput
                        style={{ flex: 1, height: 48, fontSize: 18, fontWeight: '600', color: colors.black, outlineStyle: 'none' }}
                        value={form[f.key]}
                        onChangeText={t => setForm(d => ({ ...d, [f.key]: t }))}
                        keyboardType="numeric"
                        placeholderTextColor={colors.textMuted}
                        placeholder="0"
                      />
                      <Text style={{ fontSize: 14, fontWeight: '600', color: colors.textMuted }}>{f.suffix}</Text>
                    </View>
                  </View>
                ))}
              </View>

              {/* Goal Selector */}
              <View style={{ marginTop: Spacing.sm, marginBottom: Spacing.xl }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                  <FontAwesome5 name="bullseye" size={12} color={colors.textSecondary} />
                  <Text style={{ fontSize: 11, fontWeight: '700', textTransform: 'uppercase', color: colors.textSecondary }}>{t('profile.primaryGoal')}</Text>
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {[
                    { id: 'muscle_gain', label: t('profile.goals.muscle_gain') },
                    { id: 'fat_loss', label: t('profile.goals.fat_loss') },
                    { id: 'endurance', label: t('profile.goals.endurance') },
                    { id: 'performance', label: t('profile.goals.performance') },
                    { id: 'health_improvement', label: t('profile.goals.health_longevity') },
                  ].map((g) => {
                    const isSelected = form.goal === g.id;
                    return (
                      <Pressable
                        key={g.id}
                        onPress={() => setForm(d => ({ ...d, goal: g.id }))}
                        style={{
                          paddingHorizontal: 16, paddingVertical: 10, borderRadius: Radius.full,
                          backgroundColor: isSelected ? colors.black : colors.bgSecondary,
                          borderWidth: 1, borderColor: isSelected ? colors.black : colors.border
                        }}
                      >
                        <Text style={{ fontSize: 13, fontWeight: '600', color: isSelected ? '#FFFFFF' : colors.textSecondary }}>
                          {g.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <Pressable
                style={{ backgroundColor: colors.black, height: 56, borderRadius: Radius.full, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 8, elevation: 5 }}
                onPress={() => {
                  onSave(form);
                  showNotification(t('profile.biometricsUpdated'), t('profile.biometricsUpdatedMsg'), 'success');
                  onClose();
                }}
              >
                <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#FFFFFF' }}>{t('profile.saveBiometrics')}</Text>
              </Pressable>

              <Pressable onPress={onClose} style={{ alignItems: 'center', marginTop: 16, paddingVertical: 8 }}>
                <Text style={{ fontSize: 14, fontWeight: '600', color: colors.textMuted }}>{t('common.cancel')}</Text>
              </Pressable>

            </ScrollView>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};



// ── Workout Plan Modal ─────────────────────────────────────────────────────
const WorkoutPlanModal = ({ visible, plan, onClose, onSave }) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  const { showNotification } = useNotification();
  const [form, setForm] = useState(plan);
  const slideY = useRef(new Animated.Value(800)).current;

  useEffect(() => {
    if (visible) {
      setForm(plan);
      Animated.spring(slideY, { toValue: 0, tension: 80, friction: 14, useNativeDriver: true }).start();
    } else slideY.setValue(800);
  }, [visible, plan]);

  const togglePart = (day, part) => {
    setForm(f => {
      const current = f[day];
      if (part === 'Rest') return { ...f, [day]: ['Rest'] };
      let updated = current.includes(part) ? current.filter(x => x !== part) : [...current.filter(x => x !== 'Rest'), part];
      if (updated.length === 0) updated = ['Rest'];
      return { ...f, [day]: updated };
    });
  };

  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const BODY_PARTS = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Legs', 'Glutes', 'Abs', 'Core', 'Forearms', 'Calves', 'Cardio', 'Boxing', 'Mobility', 'Rest'];
  const planDrag = useSwipeToDismiss(onClose, visible);

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <View style={st.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <Animated.View style={[st.sheet, { transform: [{ translateY: slideY }, { translateY: planDrag.dragY }], paddingTop: 0, paddingBottom: 0, maxHeight: '95%' }]}>
          <View style={{ flex: 1, paddingBottom: 40 }}>
            <View
              {...planDrag.headerPanHandlers}
              style={Platform.OS === 'web' ? { touchAction: 'pan-x', userSelect: 'none' } : undefined}
            >
              <SheetDragHandle panHandlers={planDrag.handlePanHandlers} barColor={colors.border} />
              <Text style={st.sheetTitle}>{t('profile.weeklyWorkoutPlan')}</Text>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
              {DAYS.map(day => (
                <View key={day} style={{ marginBottom: Spacing.lg }}>
                  <Text style={st.editLabel}>{t(`common.days.${day}`, { defaultValue: day })}</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {BODY_PARTS.map(part => {
                      const selected = form[day].includes(part);
                      return (
                        <Pressable key={part} style={[st.partTag, selected && st.partTagActive]} onPress={() => togglePart(day, part)}>
                          <Text style={[st.partTagText, selected && st.partTagTextActive]}>{t(`workout.muscles.${part}`, { defaultValue: part })}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ))}
              <HaiilButton title={t('profile.saveWeeklyPlan')} onPress={() => {
                onSave(form);
                showNotification(t('profile.planUpdated'), t('profile.planUpdatedMsg'));
                onClose();
              }} style={{ marginTop: Spacing.lg }} />
            </ScrollView>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

// ── Birthday Modal ────────────────────────────────────────────────────────
const BirthdayModal = ({ visible, userAge, onClose, onSave }) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);

  const currentYear = new Date().getFullYear();
  const autoYear = userAge ? currentYear - userAge : currentYear - 20;

  const [month, setMonth] = useState('');
  const [day, setDay] = useState('');

  const slideY = useRef(new Animated.Value(600)).current;

  useEffect(() => {
    if (visible) Animated.spring(slideY, { toValue: 0, tension: 80, friction: 14, useNativeDriver: true }).start();
    else slideY.setValue(600);
  }, [visible]);

  const bdayDrag = useSwipeToDismiss(onClose, visible);

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <View style={st.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <Animated.View style={[st.sheet, { transform: [{ translateY: slideY }, { translateY: bdayDrag.dragY }], paddingTop: 0, paddingBottom: 0, maxHeight: '80%' }]}>
          <View style={{ flex: 1, paddingBottom: 40 }}>
            <View
              {...bdayDrag.headerPanHandlers}
              style={Platform.OS === 'web' ? { touchAction: 'pan-x', userSelect: 'none' } : undefined}
            >
              <SheetDragHandle panHandlers={bdayDrag.handlePanHandlers} barColor={colors.border} />
              <Text style={[st.sheetTitle, { textAlign: 'center', marginBottom: 10 }]}>{t('profile.specialGift')}</Text>
            </View>
            <Text style={{ textAlign: 'center', color: colors.textSecondary, marginBottom: Spacing.xl, fontSize: 14, lineHeight: 20 }}>
              {t('profile.completeDob')}
            </Text>

            <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'center', marginBottom: Spacing.xxl }}>
              <View style={{ alignItems: 'center' }}>
                <Text style={st.editLabel}>{t('profile.month')}</Text>
                <TextInput
                  style={[st.editInput, { width: 70, textAlign: 'center', outlineStyle: 'none' }]}
                  keyboardType="numeric"
                  maxLength={2}
                  placeholder={t('profile.mmPlaceholder')}
                  placeholderTextColor={colors.textMuted}
                  value={month}
                  onChangeText={setMonth}
                />
              </View>
              <View style={{ alignItems: 'center' }}>
                <Text style={st.editLabel}>{t('profile.day')}</Text>
                <TextInput
                  style={[st.editInput, { width: 70, textAlign: 'center', outlineStyle: 'none' }]}
                  keyboardType="numeric"
                  maxLength={2}
                  placeholder={t('profile.ddPlaceholder')}
                  placeholderTextColor={colors.textMuted}
                  value={day}
                  onChangeText={setDay}
                />
              </View>
              <View style={{ alignItems: 'center' }}>
                <Text style={st.editLabel}>{t('profile.year')}</Text>
                <TextInput
                  style={[st.editInput, { width: 90, textAlign: 'center', backgroundColor: colors.bgTertiary, outlineStyle: 'none' }]}
                  editable={false}
                  value={String(autoYear)}
                />
              </View>
            </View>

            <Pressable
              style={{ backgroundColor: colors.black, height: 56, borderRadius: Radius.full, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 8, elevation: 5 }}
              onPress={() => {
                if (!month || !day) return;
                const dobString = `${autoYear}-${month.padStart(2, '0')}-${day.padStart(2, '0')}T00:00:00Z`;
                onSave(dobString);
              }}
            >
              <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#FFFFFF' }}>{t('profile.claimGift')}</Text>
            </Pressable>

            <Pressable onPress={onClose} style={{ alignItems: 'center', marginTop: 16, paddingVertical: 8 }}>
              <Text style={{ fontSize: 14, fontWeight: '600', color: colors.textMuted }}>{t('common.maybeLater')}</Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

// ── PROFILE SCREEN ─────────────────────────────────────────────────────────
export const ProfileScreen = ({ onLogout }) => {
  const { colors, userContact } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  const navigation = useNavigation();
  const { showNotification, showOfflineAlert } = useNotification();
  const [user, setUser] = useState(EMPTY_USER);
  const [editVisible, setEditVisible] = useState(false);
  const [payInvoice, setPayInvoice] = useState(null);
  const [payVisible, setPayVisible] = useState(false);
  const [birthdayVisible, setBirthdayVisible] = useState(false);
  const [rewardData, setRewardData] = useState(null);

  const [weeklyPlan, setWeeklyPlan] = useState({
    Monday: ['Shoulders', 'Biceps'],
    Tuesday: ['Legs'],
    Wednesday: ['Abs', 'Forearms'],
    Thursday: ['Chest', 'Triceps'],
    Friday: ['Back'],
    Saturday: ['Cardio'],
    Sunday: ['Rest']
  });
  const [planVisible, setPlanVisible] = useState(false);
  const [scheduleExpanded, setScheduleExpanded] = useState(false);
  const [bioExpanded, setBioExpanded] = useState(false);
  const [showAllInvoices, setShowAllInvoices] = useState(false);
  const [realBills, setRealBills] = useState([]);
  const [deliveryOrders, setDeliveryOrders] = useState([]);
  const [showAllDeliveries, setShowAllDeliveries] = useState(false);
  const { openOrderDetails } = useDelivery();
  const [refreshing, setRefreshing] = useState(false);
  const isFocused = useIsFocused();

  const opacity = useRef(new Animated.Value(0)).current;
  const slideY = useRef(new Animated.Value(24)).current;

  const fetchProfile = async () => {
    try {
      let currentContact = userContact;
      if (!currentContact) {
        currentContact = await AsyncStorage.getItem('@haiil_user_contact');
      }
      if (!currentContact) return;
      const cacheKey = `@haiil_profile_cache_${currentContact}`;

      try {
        const cachedRaw = await AsyncStorage.getItem(cacheKey);
        if (cachedRaw) {
          const cachedUser = JSON.parse(cachedRaw);
          if (cachedUser?.id) setUser(cachedUser);
          if (cachedUser?.schedule?.customSplit) setWeeklyPlan(cachedUser.schedule.customSplit);
        }
      } catch { }

      const res = await fetchWithFailover(`/members/mobile-profile/${encodeURIComponent(currentContact)}`);
      if (res.ok) {
        const data = await res.json();
        const userData = data.user || data;
        const formattedUser = {
          ...EMPTY_USER,
          ...data,
          ...userData,
          id: userData.id || userData.user_id || data.id,
          name: userData.name || data.name || 'Member',
          email: userData.email || data.email,
          phone: userData.phone || data.phone,
          gym: {
            ...EMPTY_USER.gym,
            ...(data.gym || userData.gym || {})
          },
          stats: {
            ...EMPTY_USER.stats,
            ...(data.stats || userData.stats || {})
          },
          personal: {
            ...EMPTY_USER.personal,
            ...(data.personal || userData.personal || {})
          }
        };
        setUser(formattedUser);
        await AsyncStorage.setItem(cacheKey, JSON.stringify(formattedUser)).catch(() => { });
        // Fetch dynamic gamification/streak data
        if (formattedUser.id) fetchRewardData(formattedUser.id);
        if (data.schedule && data.schedule.customSplit) {
          setWeeklyPlan(data.schedule.customSplit);
        }

        // Sync or generate avatar color
        if (!formattedUser.personal?.avatarColor) {
          const generatedColor = getAvatarColor(formattedUser.name);
          setUser(prev => ({ ...prev, personal: { ...prev.personal, avatarColor: generatedColor } }));
          // Save to backend quietly
          fetchWithFailover(`/members/avatar-color/${encodeURIComponent(currentContact)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ avatarColor: generatedColor }),
          }).catch(() => { });
        }

        // Check if we should show birthday popup
        if (!data.personal?.dateOfBirth) {
          const hasSeen = await AsyncStorage.getItem('@has_seen_birthday_popup');
          if (!hasSeen && Math.random() < 0.3) {
            setBirthdayVisible(true);
          }
        }
      }
    } catch (err) {
      console.log('Profile loaded from offline cache:', err?.message || err);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchProfile(), fetchBills(), fetchDeliveryHistory()]);
    setRefreshing(false);
  };

  const handleBirthdayDismiss = async () => {
    setBirthdayVisible(false);
    await import('@react-native-async-storage/async-storage').then(m => m.default.setItem('@has_seen_birthday_popup', 'true'));
  };

  const handleBirthdaySave = async (dobString) => {
    try {
      let currentContact = userContact;
      if (!currentContact) {
        currentContact = await AsyncStorage.getItem('@haiil_user_contact');
      }
      if (!currentContact) return;

      const res = await fetchWithFailover(`/members/birthday/${encodeURIComponent(currentContact)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dateOfBirth: dobString }),
      });

      if (res.ok) {
        showNotification(t('profile.giftUnlocked'), t('profile.giftUnlockedMsg'), 'success');
        handleBirthdayDismiss();
        fetchProfile();
      } else {
        showNotification(t('profile.updateFailed'), t('profile.giftSaveFailed'), 'error');
      }
    } catch (error) {
      if (isNetworkError(error)) {
        showOfflineAlert({
          title: t('common.connectionRequired'),
          message: t('profile.giftOfflineMsg'),
          actionLabel: t('common.retry'),
          onRetry: () => handleBirthdaySave(dobString),
        });
      } else {
        console.error('Network error updating birthday:', error);
      }
    }
  };

  const fetchBills = async () => {
    let currentContact = userContact;
    try {
      if (!currentContact) {
        currentContact = await AsyncStorage.getItem('@haiil_user_contact');
      }
      if (!currentContact) return;
      const cacheKey = `@haiil_bills_cache_${currentContact}`;
      const cachedBills = await AsyncStorage.getItem(cacheKey);
      if (cachedBills) {
        try {
          const parsedBills = JSON.parse(cachedBills);
          if (Array.isArray(parsedBills)) setRealBills(parsedBills);
        } catch (e) { }
      }
      const res = await fetchWithFailover(`/members/bills/${encodeURIComponent(currentContact)}`);
      if (res.ok) {
        const data = await res.json();
        const normalized = Array.isArray(data) ? data : (data?.bills || []);
        setRealBills(normalized);
        await AsyncStorage.setItem(cacheKey, JSON.stringify(normalized)).catch(() => { });
      }
    } catch (err) {
      console.log('Bills using cached data (offline or unreachable)', err?.message);
    }
  };

  const handleBiometricsSave = async (form) => {
    try {
      let currentContact = userContact;
      if (!currentContact) {
        currentContact = await AsyncStorage.getItem('@haiil_user_contact');
      }
      if (!currentContact) return;

      const payload = {
        weight: form.weight ? Number(form.weight) : null,
        height: form.height ? Number(form.height) : null,
        waist: form.waist ? Number(form.waist) : null,
        chest: form.chest ? Number(form.chest) : null,
        bodyFat: form.bodyFat ? Number(form.bodyFat) : null,
        goal: form.goal,
      };

      const res = await fetchWithFailover(`/members/biometrics/${encodeURIComponent(currentContact)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        await AsyncStorage.multiRemove(['@haiil_workout_today', '@haiil_workout_progress', '@haiil_nutrition_today']).catch(() => { });
        fetchProfile();
      } else {
        showNotification(t('profile.updateFailed'), t('profile.biometricsSaveFailed'), 'error');
      }
    } catch (error) {
      if (isNetworkError(error)) {
        showOfflineAlert({
          title: t('common.connectionRequired'),
          message: t('profile.biometricsOfflineMsg'),
          actionLabel: t('common.retry'),
          onRetry: () => handleBiometricsSave(form),
        });
      } else {
        console.error('Network error updating biometrics:', error);
      }
    }
  };

  const handleScheduleSave = async (form) => {
    try {
      let currentContact = userContact;
      if (!currentContact) {
        currentContact = await AsyncStorage.getItem('@haiil_user_contact');
      }
      if (!currentContact) return;

      const res = await fetchWithFailover(`/members/schedule/${encodeURIComponent(currentContact)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });

      if (res.ok) {
        await AsyncStorage.multiRemove(['@haiil_workout_today', '@haiil_workout_progress', '@haiil_nutrition_today']).catch(() => { });
        fetchProfile();
      } else {
        showNotification(t('profile.updateFailed'), t('profile.planSaveFailed'), 'error');
      }
    } catch (error) {
      if (isNetworkError(error)) {
        showOfflineAlert({
          title: t('common.connectionRequired'),
          message: t('profile.planOfflineMsg'),
          actionLabel: t('common.retry'),
          onRetry: () => handleScheduleSave(form),
        });
      } else {
        console.error('Network error updating schedule:', error);
      }
    }
  };

  const fetchRewardData = async (userId) => {
    if (!userId || userId === 'u_001') return;
    try {
      const res = await fetchWithFailover(`/admin/gamification/next-reward/${userId}`);
      if (res.ok) {
        const data = await res.json();
        setRewardData(data);
      }
    } catch (err) {
      console.log('Failed to fetch reward data', err);
    }
  };

  const fetchDeliveryHistory = async () => {
    try {
      const currentContact = userContact || (await AsyncStorage.getItem('@haiil_user_contact'));
      if (!currentContact) return;
      const res = await fetchWithFailover(`/nutrition/orders/mine/${encodeURIComponent(currentContact)}`);
      if (res.ok) {
        const list = await res.json();
        if (Array.isArray(list)) setDeliveryOrders(list);
      }
    } catch {
      // ignore offline
    }
  };

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.spring(slideY, { toValue: 0, tension: 80, friction: 14, useNativeDriver: true }),
    ]).start();
    fetchProfile();
    fetchBills();
    fetchDeliveryHistory();

    // Listen to AppState (mobile) and window visibility (web) to refresh on foreground
    if (Platform.OS === 'web') {
      const handleVisibilityChange = () => {
        if (document.visibilityState === 'visible') {
          fetchBills();
          fetchProfile();
          fetchDeliveryHistory();
        }
      };
      document.addEventListener('visibilitychange', handleVisibilityChange);
      return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
    } else {
      const subscription = AppState.addEventListener('change', nextAppState => {
        if (nextAppState === 'active') {
          fetchBills();
          fetchProfile();
          fetchDeliveryHistory();
        }
      });
      return () => subscription.remove();
    }
  }, [userContact]);

  const recoverPendingBillPayment = async () => {
    try {
      const pending = await chapaService.getPendingPayment();
      if (pending?.type === 'bill' && pending.txRef) {
        const res = await chapaService.verifyPayment(pending.txRef, 'bill', pending.id).catch(() => null);
        if (res?.status === 'success' || res?.success) {
          await chapaService.clearPendingPayment();
          showNotification(t('profile.paymentSuccessful'), t('profile.membershipActiveMsg'), 'success');
          fetchBills();
          fetchProfile();
        }
      }
    } catch { }
  };

  useEffect(() => {
    if (isFocused) {
      fetchProfile();
      fetchBills();
      fetchDeliveryHistory();
      recoverPendingBillPayment();
    }
  }, [isFocused, userContact]);

  const combinedInvoices = (Array.isArray(realBills) ? realBills : []).map(b => ({
    id: b.id,
    month: b.createdAt ? new Date(b.createdAt).toLocaleDateString('default', { month: 'long', year: 'numeric' }) : 'November 2026',
    amount: b.amount,
    status: (b.status === 'paid' || b.status === 'Success') ? 'Paid' : 'Pending',
    paidDate: b.paidAt ? new Date(b.paidAt).toLocaleDateString('default', { month: 'short', day: 'numeric' }) : null,
    dueDate: b.dueDate ? new Date(b.dueDate).toISOString().split('T')[0] : '2026-11-30',
    gymName: b.gymName,
    isReal: true
  }));



  const bioRotation = useRef(new Animated.Value(0)).current;
  const scheduleRotation = useRef(new Animated.Value(0)).current;

  const springAnim = {
    duration: 400,
    create: { type: LayoutAnimation.Types.spring, property: LayoutAnimation.Properties.opacity, springDamping: 0.8 },
    update: { type: LayoutAnimation.Types.spring, springDamping: 0.8 },
    delete: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity },
  };

  const toggleBio = () => {
    Animated.spring(bioRotation, { toValue: bioExpanded ? 0 : 1, useNativeDriver: true }).start();
    setBioExpanded(!bioExpanded);
  };

  const toggleSchedule = () => {
    Animated.spring(scheduleRotation, { toValue: scheduleExpanded ? 0 : 1, useNativeDriver: true }).start();
    setScheduleExpanded(!scheduleExpanded);
  };

  const spinBio = bioRotation.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  const spinSchedule = scheduleRotation.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });

  return (
    <>
      <ChapaPaymentSheet
        visible={payVisible}
        amount={payInvoice?.amount}
        description={`${t('profile.membership')} - ${payInvoice?.month}`}
        details={[
          { label: t('profile.gym'), value: payInvoice?.gymName || user?.gym?.name },
          { label: t('profile.invoicePeriod'), value: payInvoice?.month }
        ]}
        itemId={payInvoice?.id}
        type="bill"
        onInitialize={() => chapaService.initBillPayment(payInvoice.id, user.id)}
        onVerified={() => {
          setPayVisible(false);
          showNotification(t('profile.paymentSuccessful'), t('profile.membershipActiveMsg'), 'success');
          fetchBills();
          fetchProfile();
        }}
        onClose={() => setPayVisible(false)}
      />
      <WorkoutPlanModal
        visible={planVisible}
        plan={weeklyPlan}
        onClose={() => setPlanVisible(false)}
        onSave={(newPlan) => {
          setWeeklyPlan(newPlan);
          handleScheduleSave(newPlan);
          setPlanVisible(false);
        }}
      />

      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bgSecondary }}>
        <>
          <BirthdayModal
            visible={birthdayVisible}
            userAge={user?.personal?.age || 21}
            onClose={handleBirthdayDismiss}
            onSave={handleBirthdaySave}
          />
          <BiometricsModal visible={editVisible} user={user} onClose={() => setEditVisible(false)} onSave={handleBiometricsSave} />

          <Animated.ScrollView style={[st.screen, { opacity }]}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
            contentContainerStyle={st.scroll} showsVerticalScrollIndicator={false}>

            {/* Header */}
            <Animated.View style={[st.profileHeader, { transform: [{ translateY: slideY }] }]}>
              <View style={[st.avatar, { backgroundColor: user?.personal?.avatarColor || getAvatarColor(user?.name) }]}>
                <Text style={st.avatarText}>{getInitials(user?.name)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={st.profileName}>{user?.name || 'Hamza Adem'}</Text>
                <Text style={st.profileGym}>{user?.gym?.name || 'Iron fit gym'}</Text>
                <View style={[st.memberBadge, { backgroundColor: (user?.personal?.avatarColor || colors.bgTertiary) + '20' }]}>
                  <Text style={[st.memberBadgeText, { color: user?.personal?.avatarColor || colors.textSecondary }]}>{user?.gym?.membershipType || 'Premium'}</Text>
                </View>
              </View>
              <Pressable
                style={[st.editBtn, { width: 42, height: 42, paddingHorizontal: 0, paddingVertical: 0, alignItems: 'center', justifyContent: 'center' }]}
                onPress={() => navigation.navigate('EditProfile', { user })}
                accessibilityLabel={t('editProfile.title')}
              >
                <Ionicons name="settings-outline" size={20} color={colors.black} />
              </Pressable>
            </Animated.View>

            {/* Streak Reward Banner */}
            {(() => {
              const dynStreak = rewardData ? rewardData.currentStreak : (user?.stats?.streak || 0);
              const dynDaysLeft = rewardData?.nextRule?.daysLeft ?? (30 - (dynStreak % 30));
              const dynProgress = rewardData?.nextRule ? Math.min((dynStreak / rewardData.nextRule.targetDays) * 100, 100) : (dynStreak % 30) / 30 * 100;
              const dynReward = rewardData?.nextRule?.reward || t('profile.specialReward');
              const accentColor = user?.personal?.avatarColor || '#FF5E5E';
              const isCompleted = dynDaysLeft === 0;
              return (
                <HaiilCard style={{ backgroundColor: isCompleted ? '#064E3B' : '#111318', borderColor: isCompleted ? '#059669' : 'rgba(255,255,255,0.08)', marginBottom: Spacing.xl, overflow: 'hidden' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: Typography.xs, fontWeight: Typography.bold, textTransform: 'uppercase', letterSpacing: 1 }}>{t('profile.currentStreak')}</Text>
                      <Text style={{ color: colors.white, fontSize: Typography.xxxl, fontWeight: Typography.black_w }}>{dynStreak} {t('profile.days')}</Text>
                    </View>
                    <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: (isCompleted ? '#10B981' : '#F59E0B') + '26', alignItems: 'center', justifyContent: 'center' }}>
                      <FontAwesome5 name={isCompleted ? 'trophy' : 'fire'} size={20} color={isCompleted ? '#34D399' : '#FBBF24'} />
                    </View>
                  </View>
                  <View style={{ marginTop: Spacing.lg }}>
                    {isCompleted ? (
                      <Text style={{ color: colors.white, fontSize: Typography.sm, marginBottom: 8, fontWeight: Typography.semiBold }}>
                        🎉 <Text style={{ color: '#10B981', fontWeight: Typography.bold }}>{t('home.congrats')}</Text> {t('home.sentReward')} <Text style={{ color: '#FFB703', fontWeight: Typography.bold }}>{dynReward}</Text> {t('home.toYourGym')}
                      </Text>
                    ) : (
                      <Text style={{ color: colors.white, fontSize: Typography.sm, marginBottom: 8, fontWeight: Typography.semiBold }}>
                        {dynDaysLeft} {t('profile.daysLeftToUnlock')} <Text style={{ color: accentColor || '#FFB703', fontWeight: Typography.bold }}>{dynReward}</Text>!
                      </Text>
                    )}
                    <View style={{ width: '100%', height: 8, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: Radius.full }}>
                      <Animated.View style={{ width: `${Math.min(dynProgress, 100)}%`, height: '100%', backgroundColor: isCompleted ? '#10B981' : (accentColor || '#FFB703'), borderRadius: Radius.full }} />
                    </View>
                  </View>
                </HaiilCard>
              );
            })()}

            {/* Stats & Analytics */}
            <HaiilCard style={{ marginBottom: Spacing.xl, padding: 0, overflow: 'hidden', elevation: 0, shadowOpacity: 0, borderWidth: 1, borderColor: colors.border }}>
              <View style={{ flexDirection: 'row', paddingVertical: Spacing.lg }}>
                {[
                  [`${rewardData ? rewardData.currentStreak : user.stats.streak}d`, t('profile.streak')],
                  [`${user.stats.totalWorkouts}`, t('profile.workouts')],
                  [`${user.stats.attendance}%`, t('profile.attendance')],
                ].map(([v, k], i) => (
                  <View key={k} style={{ flex: 1, alignItems: 'center', borderRightWidth: i < 2 ? 1 : 0, borderColor: colors.border }}>
                    <Text style={{ fontSize: 22, fontWeight: '900', color: colors.black, letterSpacing: -1 }}>{v}</Text>
                    <Text style={{ fontSize: 10, color: colors.textMuted, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1, marginTop: 4 }}>{k}</Text>
                  </View>
                ))}
              </View>

              <Pressable
                style={{ padding: Spacing.md, backgroundColor: colors.bgSecondary, borderTopWidth: 1, borderColor: colors.border, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 }}
                onPress={() => navigation.navigate('Analytics')}
              >
                <Text style={{ fontSize: 13, fontWeight: '800', color: colors.black, textTransform: 'uppercase', letterSpacing: 1 }}>{t('profile.viewAnalytics')}</Text>
                <FontAwesome5 name="arrow-right" size={10} color={colors.black} />
              </Pressable>
            </HaiilCard>

            {/* Formal Settings Group (Biometrics & Schedule) */}
            <HaiilCard style={{ padding: 0, overflow: 'hidden', marginBottom: Spacing.xl, elevation: 0, shadowOpacity: 0, borderWidth: 1, borderColor: colors.border }}>

              {/* Biometrics & Profile */}
              <View style={{ borderBottomWidth: 1, borderColor: colors.border }}>
                <Pressable
                  style={{ padding: Spacing.lg, flexDirection: 'row', alignItems: 'center', gap: Spacing.md }}
                  onPress={toggleBio}
                >
                  <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center' }}>
                    <FontAwesome5 name="fingerprint" size={18} color={colors.black} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: Typography.base, fontWeight: Typography.bold, color: colors.black }}>{t('profile.biometrics')}</Text>
                    <Text style={{ fontSize: Typography.xs, color: colors.textMuted, marginTop: 2 }}>{t('profile.biometricsSub')}</Text>
                  </View>
                  <Animated.View style={{ transform: [{ rotate: spinBio }] }}>
                    <FontAwesome5 name="chevron-down" size={16} color={colors.textMuted} />
                  </Animated.View>
                </Pressable>

                <SmoothCollapsible expanded={bioExpanded}>
                  <View style={{ paddingHorizontal: Spacing.lg, paddingBottom: Spacing.lg }}>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' }}>
                      {[
                        [t('profile.weightLabel'), `${user.stats.weight || '-'} ${t('common.kg')}`, 'weight', '#F3F4F6', '#111827'],
                        [t('profile.heightLabel'), `${user.stats.height || '-'} ${t('common.cm')}`, 'ruler-vertical', '#EFF6FF', '#2563EB'],
                        [t('profile.waistLabel'), `${user.stats.waist || '-'} ${t('common.cm')}`, 'child', '#ECFDF5', '#059669'],
                        [t('profile.bodyFatLabel'), `${user.stats.bodyFat || '-'} %`, 'percentage', '#FEF3C7', '#D97706'],
                        [t('profile.chestLabel'), `${user.stats.chest || '-'} ${t('common.cm')}`, 'heartbeat', '#FFF1F2', '#E11D48'],
                        [t('profile.goalLabel'), user.stats.goal ? t(`profile.goals.${user.stats.goal}`, { defaultValue: t(`onboarding.${user.stats.goal === 'fat_loss' ? 'fatLoss' : user.stats.goal === 'muscle_gain' ? 'muscleGain' : user.stats.goal === 'health_improvement' ? 'healthImprovement' : user.stats.goal}`, { defaultValue: user.stats.goal }) }) : '-', 'bullseye', '#ECFDF5', '#059669'],
                      ].map(([k, v, iconName, tint, tintColor]) => (
                        <View key={k} style={{ width: '48%', backgroundColor: colors.bgSecondary, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                          <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }}>
                            <FontAwesome5 name={iconName} size={13} color={tintColor} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 10, color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5 }}>{k}</Text>
                            <Text style={{ fontSize: 14, fontWeight: Typography.bold, color: colors.black }} numberOfLines={1}>{v}</Text>
                          </View>
                        </View>
                      ))}
                    </View>
                    <Pressable style={[st.editBtn, { alignSelf: 'center', marginTop: Spacing.lg, width: '100%', alignItems: 'center' }]} onPress={() => setEditVisible(true)}>
                      <Text style={st.editBtnText}>{t('profile.updateBiometrics')}</Text>
                    </Pressable>
                  </View>
                </SmoothCollapsible>
              </View>

              {/* Weekly Schedule */}
              <View>
                <Pressable
                  style={{ padding: Spacing.lg, flexDirection: 'row', alignItems: 'center', gap: Spacing.md }}
                  onPress={toggleSchedule}
                >
                  <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: '#EFF6FF', alignItems: 'center', justifyContent: 'center' }}>
                    <FontAwesome5 name="calendar-alt" size={18} color="#2563EB" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: Typography.base, fontWeight: Typography.bold, color: colors.black }}>{t('profile.weeklySchedule')}</Text>
                    <Text style={{ fontSize: Typography.xs, color: colors.textMuted, marginTop: 2 }}>{t('profile.weeklyScheduleSub')}</Text>
                  </View>
                  <Animated.View style={{ transform: [{ rotate: spinSchedule }] }}>
                    <FontAwesome5 name="chevron-down" size={16} color={colors.textMuted} />
                  </Animated.View>
                </Pressable>

                <SmoothCollapsible expanded={scheduleExpanded}>
                  <View style={{ paddingHorizontal: Spacing.lg, paddingBottom: Spacing.lg }}>
                    <View style={{ flexDirection: 'row', gap: 8, marginBottom: Spacing.md, flexWrap: 'wrap' }}>
                      <Pressable style={[st.editBtn]} onPress={() => setPlanVisible(true)}>
                        <Text style={st.editBtnText}>{t('profile.editSchedule')}</Text>
                      </Pressable>
                      <Pressable
                        style={[st.editBtn, { backgroundColor: '#111318', borderColor: '#111318' }]}
                        onPress={() => navigation.navigate('WeeklySchedule')}
                      >
                        <Text style={[st.editBtnText, { color: '#FFFFFF' }]}>{t('schedule.comparePlans')}</Text>
                      </Pressable>
                    </View>
                    <View style={{ backgroundColor: colors.bgSecondary, borderRadius: Radius.lg, padding: Spacing.md }}>
                      {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day, i) => {
                        const parts = Array.isArray(weeklyPlan?.[day]) && weeklyPlan[day].length > 0 ? weeklyPlan[day] : ['Rest'];
                        return (
                          <View key={day} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: Spacing.sm, borderBottomWidth: i === 6 ? 0 : 1, borderColor: colors.border }}>
                            <Text style={{ fontSize: Typography.sm, fontWeight: Typography.semiBold, color: colors.textSecondary }}>{t(`common.daysShort.${day.substring(0, 3)}`, { defaultValue: day.substring(0, 3) })}</Text>
                            <Text style={{ fontSize: Typography.sm, color: colors.black }}>{parts.map(p => t(`workout.muscles.${p}`, { defaultValue: p })).join(', ')}</Text>
                          </View>
                        );
                      })}
                    </View>
                  </View>
                </SmoothCollapsible>
              </View>
            </HaiilCard>

            {/* Attendance Heatmap */}
            <HeatMap />

            {/* Membership Card (dark) */}
            <View style={st.memberCard}>
              <View style={st.memberCardTop}>
                <View>
                  <Text style={st.memberCardLabel}>{t('profile.membership')}</Text>
                  <Text style={st.memberCardGym}>{user.gym.name}</Text>
                  <Text style={st.memberCardType}>{user.gym.membershipType}</Text>
                </View>
                <View>
                  <Text style={st.memberCardSinceLabel}>{t('profile.since')}</Text>
                  <Text style={st.memberCardSince}>{user.gym.memberSince}</Text>
                </View>
              </View>
              <View style={{ height: 1, backgroundColor: 'rgba(255,255,255,0.15)', marginVertical: Spacing.md }} />
              <Text style={st.memberCardNext}>{t('profile.nextPayment')}: {user.gym.nextPaymentDate}  ·  {user.gym.monthlyFee} {t('common.etbPerMo')}</Text>
            </View>

            {/* Billing */}
            <SectionHeader title={t('profile.billing')} subtitle={t('profile.yourInvoices')} />
            <HaiilCard style={{ padding: 0, overflow: 'hidden', marginBottom: Spacing.xl }}>

              {/* Always show the first invoice */}
              {combinedInvoices.slice(0, 1).map((inv, i) => (
                <View key={inv.id} style={[{ padding: Spacing.lg, borderBottomWidth: showAllInvoices ? 1 : 0, borderColor: colors.border }, inv.status === 'Pending' ? { backgroundColor: 'rgba(245, 158, 11, 0.04)' } : {}]}>
                  <View style={st.invoiceRow}>
                    <View>
                      <Text style={st.invoiceMonth}>{inv.month}</Text>
                      <Text style={st.invoiceDue}>{inv.status === 'Paid' ? `${t('profile.paidPrefix')} ${inv.paidDate}` : `${t('profile.duePrefix')} ${inv.dueDate}`}</Text>
                    </View>
                    <View style={st.invoiceRight}>
                      <Text style={st.invoiceAmt}>{inv.amount} {t('common.etb')}</Text>
                      {inv.status === 'Pending'
                        ? <Pressable style={st.payNowBtn} onPress={() => { setPayInvoice(inv); setPayVisible(true); }}>
                          <Text style={st.payNowText}>{t('profile.payNow')}</Text>
                        </Pressable>
                        : <View style={st.paidBadge}><Text style={st.paidText}>{t('profile.paid')}</Text></View>
                      }
                    </View>
                  </View>
                  {inv.gymName && (
                    <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 4 }}>{t('profile.gym')}: {inv.gymName}</Text>
                  )}
                </View>
              ))}

              {/* Smoothly expand the remaining invoices */}
              <SmoothCollapsible expanded={showAllInvoices}>
                <View>
                  {combinedInvoices.slice(1).map((inv, i) => (
                    <View key={inv.id} style={[{ padding: Spacing.lg, borderBottomWidth: i === combinedInvoices.length - 2 ? 0 : 1, borderColor: colors.border }, inv.status === 'Pending' ? { backgroundColor: 'rgba(245, 158, 11, 0.04)' } : {}]}>
                      <View style={st.invoiceRow}>
                        <View>
                          <Text style={st.invoiceMonth}>{inv.month}</Text>
                          <Text style={st.invoiceDue}>{inv.status === 'Paid' ? `${t('profile.paidPrefix')} ${inv.paidDate}` : `${t('profile.duePrefix')} ${inv.dueDate}`}</Text>
                        </View>
                        <View style={st.invoiceRight}>
                          <Text style={st.invoiceAmt}>{inv.amount} {t('common.etb')}</Text>
                          {inv.status === 'Pending'
                            ? <Pressable style={st.payNowBtn} onPress={() => { setPayInvoice(inv); setPayVisible(true); }}>
                              <Text style={st.payNowText}>{t('profile.payNow')}</Text>
                            </Pressable>
                            : <View style={st.paidBadge}><Text style={st.paidText}>{t('profile.paid')}</Text></View>
                          }
                        </View>
                      </View>
                      {inv.gymName && (
                        <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 4 }}>{t('profile.gym')}: {inv.gymName}</Text>
                      )}
                    </View>
                  ))}
                </View>
              </SmoothCollapsible>

              {combinedInvoices.length > 1 && (
                <Pressable
                  style={{ padding: Spacing.md, backgroundColor: colors.bgSecondary, borderTopWidth: 1, borderColor: colors.border, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 }}
                  onPress={() => setShowAllInvoices(!showAllInvoices)}
                >
                  <Text style={{ fontSize: 13, fontWeight: '800', color: colors.black, textTransform: 'uppercase', letterSpacing: 1 }}>{showAllInvoices ? t('profile.showLess') : t('profile.seeAllInvoices')}</Text>
                  <FontAwesome5 name={showAllInvoices ? 'chevron-up' : 'chevron-down'} size={10} color={colors.black} />
                </Pressable>
              )}
            </HaiilCard>

            {/* Delivery History */}
            <SectionHeader title={t('delivery.historyTitle')} subtitle={t('delivery.historySub')} />
            <HaiilCard style={{ padding: 0, overflow: 'hidden', marginBottom: Spacing.xl }}>
              {deliveryOrders.length === 0 ? (
                <View style={{ padding: Spacing.lg, alignItems: 'center' }}>
                  <Text style={{ fontSize: Typography.sm, color: colors.textMuted }}>{t('delivery.noHistory')}</Text>
                </View>
              ) : (
                <>
                  {(showAllDeliveries ? deliveryOrders : deliveryOrders.slice(0, 2)).map((ord, idx, arr) => {
                    const ordItems = Array.isArray(ord.items) ? ord.items : [];
                    const leadName = ordItems[0]?.foodName || t('delivery.itemsOrdered');
                    const extraCount = ordItems.length > 1 ? ` (+${ordItems.length - 1})` : '';
                    const s = String(ord.status || 'pending').toLowerCase();
                    const statusLabel =
                      s === 'paid' ? t('delivery.statusPaid')
                        : s === 'preparing' ? t('delivery.statusPreparing')
                          : (s === 'delivering' || s === 'on_the_way') ? t('delivery.statusDelivering')
                            : s === 'delivered' ? t('delivery.statusDelivered')
                              : s === 'cancelled' ? t('delivery.statusCancelled')
                                : t('delivery.statusPending');
                    const statusColor =
                      (s === 'delivered' || s === 'paid') ? colors.success
                        : s === 'cancelled' ? colors.danger
                          : (s === 'delivering' || s === 'on_the_way') ? colors.info
                            : colors.warning;
                    return (
                      <Pressable
                        key={ord.id}
                        onPress={() => openOrderDetails(ord)}
                        style={{
                          padding: Spacing.lg,
                          borderBottomWidth: idx === arr.length - 1 && deliveryOrders.length <= 2 ? 0 : 1,
                          borderColor: colors.border,
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                        }}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: Typography.base, fontWeight: Typography.bold, color: colors.black }} numberOfLines={1}>
                            {leadName}{extraCount}
                          </Text>
                          <Text style={{ fontSize: Typography.xs, color: colors.textMuted, marginTop: 3 }} numberOfLines={1}>
                            {ord.createdAt ? new Date(ord.createdAt).toLocaleDateString() : ''}
                            {ord.deliveryType === 'gym' ? ` · ${t('delivery.gymPickup')}` : (ord.deliveryAddress ? ` · ${ord.deliveryAddress}` : '')}
                          </Text>
                          {ord.courierName ? (
                            <Text style={{ fontSize: Typography.xs, color: colors.textSecondary, marginTop: 2 }} numberOfLines={1}>
                              {t('delivery.courierPrefix')}: {ord.courierName}{ord.courierPhone ? ` (${ord.courierPhone})` : ''}
                            </Text>
                          ) : null}
                        </View>
                        <View style={{ alignItems: 'flex-end', gap: 6 }}>
                          <Text style={{ fontSize: Typography.base, fontWeight: Typography.bold, color: colors.black }}>
                            {ord.totalAmount} {t('common.etb')}
                          </Text>
                          <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radius.full, backgroundColor: statusColor + '20' }}>
                            <Text style={{ fontSize: 11, fontWeight: '700', color: statusColor }}>{statusLabel}</Text>
                          </View>
                        </View>
                      </Pressable>
                    );
                  })}

                  {deliveryOrders.length > 2 && (
                    <Pressable
                      style={{ padding: Spacing.md, backgroundColor: colors.bgSecondary, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 }}
                      onPress={() => setShowAllDeliveries(!showAllDeliveries)}
                    >
                      <Text style={{ fontSize: 13, fontWeight: '800', color: colors.black, textTransform: 'uppercase', letterSpacing: 1 }}>
                        {showAllDeliveries ? t('profile.showLess') : t('delivery.seeAllDeliveries')}
                      </Text>
                      <FontAwesome5 name={showAllDeliveries ? 'chevron-up' : 'chevron-down'} size={10} color={colors.black} />
                    </Pressable>
                  )}
                </>
              )}
            </HaiilCard>

            {/* Settings */}
            <HaiilButton
              title={t('settings.settingsPreferences')}
              variant="outline"
              onPress={() => navigation.navigate('Settings')}
              style={{ marginBottom: Spacing.xxl }}
            />
            <View style={{ height: Spacing.xl }} />
          </Animated.ScrollView>
        </>
      </SafeAreaView>
    </>
  );
};

const getStyles = (colors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgSecondary },
  scroll: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, paddingBottom: 140 },

  actionBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
  profileHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginBottom: Spacing.lg },
  avatar: { width: 72, height: 72, borderRadius: 24, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)' },
  avatarText: { fontSize: 22, fontWeight: '900', color: '#FFFFFF', letterSpacing: 1 },
  profileName: { fontSize: Typography.xl, fontWeight: Typography.bold, color: colors.black, letterSpacing: -0.5 },
  profileGym: { fontSize: Typography.sm, color: colors.textTertiary, marginTop: 2 },
  memberBadge: { alignSelf: 'flex-start', backgroundColor: colors.bgSecondary, paddingHorizontal: 9, paddingVertical: 4, borderRadius: Radius.full, borderWidth: 1, borderColor: colors.border, marginTop: 6 },
  memberBadgeText: { fontSize: Typography.xs, fontWeight: Typography.semiBold, color: colors.textSecondary },
  editBtn: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, backgroundColor: colors.bgSecondary, borderRadius: Radius.full, borderWidth: 1, borderColor: colors.border },
  editBtnText: { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: colors.black },

  statsRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.sm },
  statCard: { flex: 1, alignItems: 'center' },
  statEmoji: { fontSize: 22, marginBottom: 6 },
  statVal: { fontSize: Typography.xl, fontWeight: Typography.bold, color: colors.black, letterSpacing: -0.5 },
  statKey: { fontSize: Typography.xs, color: colors.textMuted, marginTop: 2 },

  detailRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: Spacing.md },
  detailKey: { fontSize: Typography.base, color: colors.textTertiary },
  detailVal: { fontSize: Typography.base, fontWeight: Typography.semiBold, color: colors.black },

  heatGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginBottom: Spacing.sm },
  heatCell: { width: 17, height: 17, borderRadius: 4 },
  heatOn: { backgroundColor: colors.black },
  heatOff: { backgroundColor: colors.bgTertiary },
  heatLegend: { flexDirection: 'row', gap: Spacing.lg },
  heatLegendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  heatLegendText: { fontSize: Typography.xs, color: colors.textMuted },

  memberCard: { backgroundColor: '#111318', borderRadius: 22, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', padding: Spacing.lg, marginBottom: Spacing.md },
  memberCardTop: { flexDirection: 'row', justifyContent: 'space-between' },
  memberCardLabel: { fontSize: Typography.xs, color: 'rgba(255,255,255,0.45)', textTransform: 'uppercase', letterSpacing: 1 },
  memberCardGym: { fontSize: Typography.xl, fontWeight: Typography.bold, color: colors.white, letterSpacing: -0.5, marginTop: 4 },
  memberCardType: { fontSize: Typography.sm, color: 'rgba(255,255,255,0.65)', marginTop: 2 },
  memberCardSinceLabel: { fontSize: Typography.xs, color: 'rgba(255,255,255,0.45)', textAlign: 'right' },
  memberCardSince: { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: colors.white, textAlign: 'right', marginTop: 4 },
  memberCardNext: { fontSize: Typography.xs, color: 'rgba(255,255,255,0.55)' },

  pendingInvoice: { borderColor: colors.warning, borderWidth: 1.5 },
  invoiceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  invoiceMonth: { fontSize: Typography.base, fontWeight: Typography.semiBold, color: colors.black },
  invoiceDue: { fontSize: Typography.sm, color: colors.textMuted, marginTop: 2 },
  invoiceRight: { alignItems: 'flex-end', gap: 8 },
  invoiceAmt: { fontSize: Typography.xl, fontWeight: Typography.bold, color: colors.black },
  payNowBtn: { backgroundColor: colors.black, paddingHorizontal: Spacing.md, paddingVertical: 6, borderRadius: Radius.full },
  payNowText: { fontSize: Typography.xs, fontWeight: Typography.bold, color: colors.white },
  paidBadge: { backgroundColor: colors.success + '20', paddingHorizontal: 8, paddingVertical: 4, borderRadius: Radius.full },
  paidText: { fontSize: Typography.xs, fontWeight: Typography.semiBold, color: colors.success },



  // Overlay sheets
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.white, borderTopLeftRadius: Radius.xxl, borderTopRightRadius: Radius.xxl, padding: Spacing.xl, minHeight: '60%', ...Shadow.xl },
  handle: { width: 40, height: 4, backgroundColor: colors.border, borderRadius: Radius.full, alignSelf: 'center', marginBottom: Spacing.lg },
  sheetTitle: { fontSize: Typography.xxl, fontWeight: Typography.bold, color: colors.black, letterSpacing: -0.5, marginBottom: Spacing.md },
  editField: { marginBottom: Spacing.md },
  editLabel: { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: colors.textSecondary, marginBottom: 6 },
  editInput: { backgroundColor: colors.bgSecondary, borderRadius: Radius.lg, padding: Spacing.md, fontSize: Typography.base, color: colors.black, borderWidth: 1.5, borderColor: colors.border },
  checkoutSummary: { backgroundColor: '#F8F9FA', borderRadius: Radius.xl, padding: 24, marginBottom: Spacing.xl, borderWidth: 1, borderColor: '#EEE' },
  checkoutLabel: { fontSize: Typography.sm, color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 },
  checkoutAmount: { fontSize: 48, fontWeight: Typography.black_w, color: colors.black, letterSpacing: -2 },
  checkoutDivider: { height: 1, backgroundColor: '#E5E7EB', marginVertical: 16 },
  checkoutRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  checkoutRowLabel: { fontSize: Typography.sm, color: colors.textSecondary },
  checkoutRowVal: { fontSize: Typography.sm, fontWeight: Typography.bold, color: colors.black },

  paySub: { fontSize: Typography.sm, fontWeight: Typography.bold, color: colors.black, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: Spacing.md },

  methodRowCard: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: colors.white, borderRadius: Radius.lg, borderWidth: 1.5, borderColor: colors.border },
  methodRowCardActive: { borderColor: colors.black, backgroundColor: '#FAFAFA' },
  methodIconWrap: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginRight: 16 },
  methodRowLabel: { flex: 1, fontSize: Typography.base, fontWeight: Typography.bold, color: colors.black },
  radioCircle: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.textMuted, alignItems: 'center', justifyContent: 'center' },
  radioCircleActive: { borderColor: colors.black },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.black },
  confirmRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: Spacing.md, borderBottomWidth: 1, borderColor: colors.border },
  confirmKey: { fontSize: Typography.base, color: colors.textTertiary },
  confirmVal: { fontSize: Typography.base, color: colors.black },
  doneWrap: { alignItems: 'center', paddingTop: Spacing.lg },
  doneSub: { fontSize: Typography.base, color: colors.textSecondary, textAlign: 'center', marginTop: Spacing.sm },
  doneEmail: { fontSize: Typography.sm, color: colors.textMuted, marginTop: 6 },

  partTag: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.full, backgroundColor: colors.bgSecondary, borderWidth: 1.5, borderColor: 'transparent' },
  partTagActive: { backgroundColor: colors.black },
  partTagText: { fontSize: Typography.xs, fontWeight: Typography.semiBold, color: colors.textSecondary },
  partTagTextActive: { color: colors.white },
});
