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
import { useNavigation } from '@react-navigation/native';
import { HaiilButton, HaiilCard, SectionHeader, Divider, SmoothCollapsible } from '../components/UIComponents';
import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { EMPTY_USER } from '../data/mockData';
import { useNotification } from '../components/NotificationProvider';
import { useTranslation } from 'react-i18next';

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
  const st = getStyles(colors);
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const [monthIdx, setMonthIdx] = useState(new Date().getMonth());
  const [year, setYear] = useState(new Date().getFullYear());
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const { t } = useTranslation();

  useEffect(() => {
    const fetchAttendance = async () => {
      try {
        let currentContact = userContact;
        if (!currentContact) {
          currentContact = await import('@react-native-async-storage/async-storage').then(m => m.default.getItem('@haiil_user_contact'));
        }
        if (!currentContact) return;
        const res = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/members/attendance/${encodeURIComponent(currentContact)}`);
        if (res.ok) {
          const data = await res.json();
          setAttendanceRecords(data.map(d => d.date)); // e.g., ["2026-05-31", ...]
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
    if (visible) Animated.spring(slideY, { toValue: 0, tension: 70, friction: 12, useNativeDriver: true }).start();
    else slideY.setValue(800);
  }, [visible]);

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <View style={st.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <Animated.View style={[st.sheet, { transform: [{ translateY: slideY }], paddingBottom: 0, maxHeight: '85%' }]}>
          <View style={{ flex: 1, paddingBottom: 40 }}>
            <View style={st.handle} />
            <Text style={[st.sheetTitle, { textAlign: 'center', marginBottom: Spacing.xl }]}>{t('profile.updateBiometrics')}</Text>
            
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
                  {['muscle_gain', 'fat_loss', 'endurance'].map((g) => {
                    const isSelected = form.goal === g;
                    return (
                      <Pressable 
                        key={g} 
                        onPress={() => setForm(d => ({ ...d, goal: g }))}
                        style={{ 
                          paddingHorizontal: 16, paddingVertical: 10, borderRadius: Radius.full, 
                          backgroundColor: isSelected ? colors.black : colors.bgSecondary,
                          borderWidth: 1, borderColor: isSelected ? colors.black : colors.border
                        }}
                      >
                        <Text style={{ fontSize: 13, fontWeight: '600', color: isSelected ? '#FFFFFF' : colors.textSecondary }}>
                          {g.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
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
                  showNotification('Biometrics Updated', 'Your physical stats have been saved.', 'success');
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

const PaymentModal = ({ visible, invoice, onClose, onConfirm }) => {
  const { colors } = useGlobalContext();
  const st = getStyles(colors);
  const { showNotification } = useNotification();
  const [method, setMethod] = useState('chapa');
  const [step, setStep] = useState('select'); // select | details | otp | confirm | done
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const slideY = useRef(new Animated.Value(600)).current;

  useEffect(() => {
    if (visible) Animated.spring(slideY, { toValue: 0, tension: 80, friction: 14, useNativeDriver: true }).start();
    else { slideY.setValue(600); setTimeout(() => setStep('select'), 400); }
  }, [visible]);

  const methods = [
    { id: 'chapa', label: 'Chapa', icon: 'credit-card', brandColor: '#8B5CF6' },
  ];

  if (!invoice) return null;
  const selected = methods.find(m => m.id === method);

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <View style={st.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <Animated.View style={[st.sheet, { transform: [{ translateY: slideY }], paddingBottom: 0, maxHeight: '90%' }]}>
          <View style={{ flex: 1, paddingBottom: 40 }}>
            <View style={st.handle} />
            {step === 'select' && (
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
                {/* Checkout Summary Box */}
                <View style={st.checkoutSummary}>
                  <Text style={st.checkoutLabel}>Total Due</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginBottom: 16 }}>
                    <Text style={st.checkoutAmount}>{invoice.amount}</Text>
                    <Text style={{ fontSize: 20, color: colors.textMuted, fontWeight: Typography.bold }}>ETB</Text>
                  </View>
                  <View style={st.checkoutDivider} />
                  <View style={st.checkoutRow}>
                    <Text style={st.checkoutRowLabel}>Invoice Period</Text>
                    <Text style={st.checkoutRowVal}>{invoice.month}</Text>
                  </View>
                </View>

                <Text style={st.paySub}>Payment Method</Text>

                <View style={{ gap: 12 }}>
                  {methods.map(m => {
                    const isActive = method === m.id;
                    return (
                      <Pressable key={m.id} style={[st.methodRowCard, isActive && st.methodRowCardActive]} onPress={() => setMethod(m.id)}>
                        <View style={[st.methodIconWrap, { backgroundColor: m.brandColor + '15' }]}>
                          <FontAwesome5 name={m.icon} size={18} color={m.brandColor} />
                        </View>
                        <Text style={st.methodRowLabel}>{m.label}</Text>
                        <View style={[st.radioCircle, isActive && st.radioCircleActive]}>
                          {isActive && <View style={st.radioDot} />}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>

                <HaiilButton title={`Continue with ${selected?.label}`} onPress={() => setStep('confirm')} style={{ marginTop: Spacing.xxl }} />
              </ScrollView>
            )}

            {step === 'details' && (
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
                <View style={{ alignItems: 'center', marginBottom: Spacing.xl, marginTop: Spacing.md }}>
                  <Text style={{ fontSize: 48, marginBottom: Spacing.sm }}>{selected?.emoji}</Text>
                  <Text style={{ fontSize: Typography.xl, fontWeight: Typography.bold, color: colors.black }}>{selected?.label} Gateway</Text>
                  <Text style={{ fontSize: Typography.sm, color: colors.textMuted }}>Amount: {invoice.amount} ETB</Text>
                </View>
                <Text style={{ fontSize: Typography.sm, fontWeight: Typography.bold, color: colors.textSecondary, marginBottom: Spacing.sm }}>Enter Phone Number / Account</Text>
                <TextInput style={st.editInput} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+251 911 234 567" placeholderTextColor={colors.textMuted} />

                <HaiilButton title="Send Verification Code" onPress={() => setStep('otp')} style={{ marginTop: Spacing.xl }} />
                <HaiilButton title="Back" onPress={() => setStep('select')} variant="ghost" style={{ marginTop: Spacing.sm }} />
              </ScrollView>
            )}

            {step === 'otp' && (
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
                <View style={{ alignItems: 'center', marginBottom: Spacing.xl, marginTop: Spacing.md }}>
                  <Text style={{ fontSize: Typography.xl, fontWeight: Typography.bold, color: colors.black }}>Verification</Text>
                  <Text style={{ fontSize: Typography.sm, color: colors.textMuted }}>We've sent a 6-digit code to {phone || 'your phone'}</Text>
                </View>
                <Text style={{ fontSize: Typography.sm, fontWeight: Typography.bold, color: colors.textSecondary, marginBottom: Spacing.sm }}>Enter OTP Code</Text>
                <TextInput style={[st.editInput, { textAlign: 'center', fontSize: Typography.xxl, letterSpacing: 10 }]} value={otp} onChangeText={setOtp} keyboardType="number-pad" placeholder="------" placeholderTextColor={colors.borderStrong} maxLength={6} />

                <HaiilButton title="Verify & Continue ✓" onPress={() => setStep('confirm')} style={{ marginTop: Spacing.xl }} />
                <HaiilButton title="Back" onPress={() => setStep('details')} variant="ghost" style={{ marginTop: Spacing.sm }} />
              </ScrollView>
            )}

            {step === 'confirm' && (
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
                {[['Gym', invoice.gymName || user?.gym?.name], ['Period', invoice.month], ['Amount', `${invoice.amount} ETB`], ['Method', selected?.label]].map(([k, v]) => (
                  <View key={k} style={st.confirmRow}>
                    <Text style={st.confirmKey}>{k}</Text>
                    <Text style={[st.confirmVal, k === 'Amount' && { fontWeight: Typography.bold, fontSize: Typography.md }]}>{v}</Text>
                  </View>
                ))}
                <HaiilButton title="Confirm Payment ✓" onPress={() => {
                  if (onConfirm) onConfirm(method);
                  if (method !== 'chapa') {
                    setStep('done');
                    showNotification('Payment Successful', 'Your gym membership is active.', 'success');
                  }
                }} style={{ marginTop: Spacing.xl }} />
                <HaiilButton title="Back" onPress={() => setStep('select')} variant="ghost" style={{ marginTop: Spacing.sm }} />
              </ScrollView>
            )}

            {step === 'done' && (
              <View style={st.doneWrap}>
                <Text style={{ fontSize: 72, marginBottom: Spacing.md }}>✅</Text>
                <Text style={st.sheetTitle}>Payment Complete</Text>
                <Text style={st.doneSub}>Payment of {invoice.amount} ETB processed successfully.</Text>
                <Text style={st.doneEmail}>Receipt sent to {user?.email}</Text>
                <HaiilButton title="Close" onPress={onClose} style={{ marginTop: Spacing.xl }} />
              </View>
            )}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

// ── Workout Plan Modal ─────────────────────────────────────────────────────
const WorkoutPlanModal = ({ visible, plan, onClose, onSave }) => {
  const { colors } = useGlobalContext();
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
  const BODY_PARTS = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Legs', 'Abs', 'Forearms', 'Glutes', 'Cardio', 'Rest'];

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <View style={st.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <Animated.View style={[st.sheet, { transform: [{ translateY: slideY }], paddingBottom: 0, maxHeight: '95%' }]}>
          <View style={{ flex: 1, paddingBottom: 40 }}>
            <View style={st.handle} />
            <Text style={st.sheetTitle}>Weekly Workout Plan</Text>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
              {DAYS.map(day => (
                <View key={day} style={{ marginBottom: Spacing.lg }}>
                  <Text style={st.editLabel}>{day}</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {BODY_PARTS.map(part => {
                      const selected = form[day].includes(part);
                      return (
                        <Pressable key={part} style={[st.partTag, selected && st.partTagActive]} onPress={() => togglePart(day, part)}>
                          <Text style={[st.partTagText, selected && st.partTagTextActive]}>{part}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ))}
              <HaiilButton title="Save Weekly Plan" onPress={() => {
                onSave(form);
                showNotification('Plan Updated', 'Your weekly schedule has been saved.');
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

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <View style={st.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <Animated.View style={[st.sheet, { transform: [{ translateY: slideY }], paddingBottom: 0, maxHeight: '80%' }]}>
          <View style={{ flex: 1, paddingBottom: 40 }}>
            <View style={st.handle} />
            <Text style={[st.sheetTitle, { textAlign: 'center', marginBottom: 10 }]}>Special Gift Awaits! 🎉</Text>
            <Text style={{ textAlign: 'center', color: colors.textSecondary, marginBottom: Spacing.xl, fontSize: 14, lineHeight: 20 }}>
              Complete your date of birth to receive a special birthday gift from us.
            </Text>
            
            <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'center', marginBottom: Spacing.xxl }}>
              <View style={{ alignItems: 'center' }}>
                <Text style={st.editLabel}>Month</Text>
                <TextInput 
                  style={[st.editInput, { width: 70, textAlign: 'center', outlineStyle: 'none' }]} 
                  keyboardType="numeric" 
                  maxLength={2} 
                  placeholder="MM" 
                  placeholderTextColor={colors.textMuted}
                  value={month} 
                  onChangeText={setMonth} 
                />
              </View>
              <View style={{ alignItems: 'center' }}>
                <Text style={st.editLabel}>Day</Text>
                <TextInput 
                  style={[st.editInput, { width: 70, textAlign: 'center', outlineStyle: 'none' }]} 
                  keyboardType="numeric" 
                  maxLength={2} 
                  placeholder="DD" 
                  placeholderTextColor={colors.textMuted}
                  value={day} 
                  onChangeText={setDay} 
                />
              </View>
              <View style={{ alignItems: 'center' }}>
                <Text style={st.editLabel}>Year</Text>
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
              <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#FFFFFF' }}>Claim My Gift</Text>
            </Pressable>
            
            <Pressable onPress={onClose} style={{ alignItems: 'center', marginTop: 16, paddingVertical: 8 }}>
              <Text style={{ fontSize: 14, fontWeight: '600', color: colors.textMuted }}>Maybe Later</Text>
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
  const { showNotification } = useNotification();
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
  const [refreshing, setRefreshing] = useState(false);

  const opacity = useRef(new Animated.Value(0)).current;
  const slideY = useRef(new Animated.Value(24)).current;

  const fetchProfile = async () => {
    try {
      let currentContact = userContact;
      if (!currentContact) {
        currentContact = await import('@react-native-async-storage/async-storage').then(m => m.default.getItem('@haiil_user_contact'));
      }
      if (!currentContact) return;
      const res = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/members/mobile-profile/${encodeURIComponent(currentContact)}`);
      if (res.ok) {
        const data = await res.json();
        setUser(data);
        // Fetch dynamic gamification/streak data
        if (data.id) fetchRewardData(data.id);
        if (data.schedule && data.schedule.customSplit) {
          setWeeklyPlan(data.schedule.customSplit);
        }
        
        // Sync or generate avatar color
        if (!data.personal?.avatarColor) {
          const generatedColor = getAvatarColor(data.name);
          setUser(prev => ({ ...prev, personal: { ...prev.personal, avatarColor: generatedColor } }));
          // Save to backend quietly
          fetch(`${process.env.EXPO_PUBLIC_API_URL}/members/avatar-color/${encodeURIComponent(currentContact)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ avatarColor: generatedColor }),
          }).catch(console.error);
        }

        // Check if we should show birthday popup
        if (!data.personal?.dateOfBirth) {
          const hasSeen = await import('@react-native-async-storage/async-storage').then(m => m.default.getItem('@has_seen_birthday_popup'));
          if (!hasSeen && Math.random() < 0.3) {
            setBirthdayVisible(true);
          }
        }
      }
    } catch (err) {
      console.log('Failed to fetch real profile', err);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchProfile();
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
        currentContact = await import('@react-native-async-storage/async-storage').then(m => m.default.getItem('@haiil_user_contact'));
      }
      if (!currentContact) return;

      const res = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/members/birthday/${encodeURIComponent(currentContact)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dateOfBirth: dobString }),
      });

      if (res.ok) {
        showNotification('Gift Unlocked!', 'Your birthday has been saved.', 'success');
        handleBirthdayDismiss();
        fetchProfile();
      } else {
        console.error('Failed to update birthday');
      }
    } catch (error) {
      console.error('Network error updating birthday:', error);
    }
  };

  const fetchBills = async () => {
    try {
      let currentContact = userContact;
      if (!currentContact) {
        currentContact = await import('@react-native-async-storage/async-storage').then(m => m.default.getItem('@haiil_user_contact'));
      }
      if (!currentContact) return;
      const res = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/members/bills/${encodeURIComponent(currentContact)}`);
      if (res.ok) {
        const data = await res.json();
        setRealBills(data);
      }
    } catch (err) {
      console.log('Failed to fetch real bills', err);
    }
  };

  const handleBiometricsSave = async (form) => {
    try {
      let currentContact = userContact;
      if (!currentContact) {
        currentContact = await import('@react-native-async-storage/async-storage').then(m => m.default.getItem('@haiil_user_contact'));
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

      const res = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/members/biometrics/${encodeURIComponent(currentContact)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        fetchProfile();
      } else {
        console.error('Failed to update biometrics on backend');
      }
    } catch (error) {
      console.error('Network error updating biometrics:', error);
    }
  };

  const handleScheduleSave = async (form) => {
    try {
      let currentContact = userContact;
      if (!currentContact) {
        currentContact = await import('@react-native-async-storage/async-storage').then(m => m.default.getItem('@haiil_user_contact'));
      }
      if (!currentContact) return;

      const res = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/members/schedule/${encodeURIComponent(currentContact)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });

      if (res.ok) {
        fetchProfile();
      } else {
        console.error('Failed to update schedule on backend');
      }
    } catch (error) {
      console.error('Network error updating schedule:', error);
    }
  };

  const fetchRewardData = async (userId) => {
    if (!userId || userId === 'u_001') return;
    try {
      const res = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/admin/gamification/next-reward/${userId}`);
      if (res.ok) {
        const data = await res.json();
        setRewardData(data);
      }
    } catch (err) {
      console.log('Failed to fetch reward data', err);
    }
  };

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.spring(slideY, { toValue: 0, tension: 80, friction: 14, useNativeDriver: true }),
    ]).start();
    fetchProfile();
    fetchBills();

    // Listen to AppState (mobile) and window visibility (web) to refresh on foreground
    if (Platform.OS === 'web') {
      const handleVisibilityChange = () => {
        if (document.visibilityState === 'visible') {
          fetchBills();
          fetchProfile();
        }
      };
      document.addEventListener('visibilitychange', handleVisibilityChange);
      return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
    } else {
      const subscription = AppState.addEventListener('change', nextAppState => {
        if (nextAppState === 'active') {
          fetchBills();
          fetchProfile();
        }
      });
      return () => subscription.remove();
    }
  }, [userContact]);

  const combinedInvoices = realBills.map(b => ({
    id: b.id,
    month: new Date(b.createdAt).toLocaleDateString('default', { month: 'long', year: 'numeric' }),
    amount: b.amount,
    status: b.status === 'paid' ? 'Paid' : 'Pending',
    paidDate: b.paidAt ? new Date(b.paidAt).toLocaleDateString('default', { month: 'short', day: 'numeric' }) : null,
    dueDate: new Date(b.dueDate).toISOString().split('T')[0],
    gymName: b.gymName,
    isReal: true
  }));

  const handlePaymentConfirm = async (invoice, method) => {
    if (invoice.isReal) {
      if (method === 'chapa') {
        try {
          const returnUrl = Platform.OS === 'web' ? window.location.href : 'haiiluserapp://';
          const res = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/members/bills/${invoice.id}/pay-chapa`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ returnUrl })
          });
          if (res.ok) {
            const data = await res.json();
            if (Platform.OS === 'web') {
              window.open(data.checkout_url, '_blank');
            } else {
              import('react-native').then(({ Linking }) => Linking.openURL(data.checkout_url));
            }
          }
        } catch (err) {
          console.error('Chapa init error', err);
        }
      } else {
        try {
          await fetch(`${process.env.EXPO_PUBLIC_API_URL}/members/bills/${invoice.id}/pay`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ appUserId: user.id })
          });
          fetchBills(); // Refresh after payment
        } catch (err) {
          console.error('Payment error', err);
        }
      }
    }
  };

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
      <PaymentModal 
        visible={payVisible} 
        invoice={payInvoice} 
        onClose={() => setPayVisible(false)} 
        onConfirm={(method) => handlePaymentConfirm(payInvoice, method)}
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
                <View style={[st.avatar, { backgroundColor: user.personal?.avatarColor || getAvatarColor(user.name) }]}>
                  <Text style={st.avatarText}>{getInitials(user.name)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={st.profileName}>{user.name}</Text>
                  <Text style={st.profileGym}>{user.gym.name}</Text>
                  <View style={[st.memberBadge, { backgroundColor: (user.personal?.avatarColor || colors.bgTertiary) + '20' }]}>
                    <Text style={[st.memberBadgeText, { color: user.personal?.avatarColor || colors.textSecondary }]}>{user.gym.membershipType}</Text>
                  </View>
                </View>
                <Pressable style={st.editBtn} onPress={() => navigation.navigate('EditProfile', { user })}>
                  <Text style={st.editBtnText}>{t('common.edit')}</Text>
                </Pressable>
              </Animated.View>

              {/* Streak Reward Banner */}
              {(() => {
                const dynStreak = rewardData ? rewardData.currentStreak : (user.stats.streak || 0);
                const dynDaysLeft = rewardData?.nextRule?.daysLeft ?? (30 - (dynStreak % 30));
                const dynProgress = rewardData?.nextRule ? Math.min((dynStreak / rewardData.nextRule.targetDays) * 100, 100) : (dynStreak % 30) / 30 * 100;
                const dynReward = rewardData?.nextRule?.reward || 'Special Reward';
                const accentColor = user.personal?.avatarColor || '#FF5E5E';
                const isCompleted = dynDaysLeft === 0;
                return (
                  <HaiilCard style={{ backgroundColor: isCompleted ? '#064E3B' : colors.black, marginBottom: Spacing.xl, overflow: 'hidden' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: Typography.xs, fontWeight: Typography.bold, textTransform: 'uppercase', letterSpacing: 1 }}>{t('profile.currentStreak')}</Text>
                        <Text style={{ color: colors.white, fontSize: Typography.xxxl, fontWeight: Typography.black_w }}>{dynStreak} {t('profile.days')}</Text>
                      </View>
                      <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: (isCompleted ? '#10B981' : accentColor) + '25', alignItems: 'center', justifyContent: 'center' }}>
                        <FontAwesome5 name={isCompleted ? 'trophy' : 'fire'} size={24} color={isCompleted ? '#10B981' : accentColor} />
                      </View>
                    </View>
                    <View style={{ marginTop: Spacing.lg }}>
                      {isCompleted ? (
                        <Text style={{ color: colors.white, fontSize: Typography.sm, marginBottom: 8, fontWeight: Typography.semiBold }}>
                          🎉 <Text style={{ color: '#10B981', fontWeight: Typography.bold }}>Congrats!</Text> We sent you <Text style={{ color: '#FFB703', fontWeight: Typography.bold }}>{dynReward}</Text> to your gym!
                        </Text>
                      ) : (
                        <Text style={{ color: colors.white, fontSize: Typography.sm, marginBottom: 8, fontWeight: Typography.semiBold }}>
                          {dynDaysLeft} days left to unlock <Text style={{ color: accentColor || '#FFB703', fontWeight: Typography.bold }}>{dynReward}</Text>!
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
                    <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.04)', alignItems: 'center', justifyContent: 'center' }}>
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
                          ['Weight', `${user.stats.weight || '-'} kg`, 'weight'],
                          ['Height', `${user.stats.height || '-'} cm`, 'ruler-vertical'],
                          ['Waist', `${user.stats.waist || '-'} cm`, 'child'],
                          ['Body Fat', `${user.stats.bodyFat || '-'} %`, 'percentage'],
                          ['Chest', `${user.stats.chest || '-'} cm`, 'heartbeat'],
                          ['Goal', user.stats.goal || '-', 'bullseye'],
                        ].map(([k, v, iconName]) => (
                          <View key={k} style={{ width: '48%', backgroundColor: colors.bgSecondary, padding: 12, borderRadius: Radius.lg, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                            <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' }}>
                              <FontAwesome5 name={iconName} size={14} color={colors.black} />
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
                    <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.04)', alignItems: 'center', justifyContent: 'center' }}>
                      <FontAwesome5 name="calendar-alt" size={18} color={colors.black} />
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
                      <Pressable style={[st.editBtn, { alignSelf: 'flex-start', marginBottom: Spacing.md }]} onPress={() => setPlanVisible(true)}>
                        <Text style={st.editBtnText}>{t('profile.editSchedule')}</Text>
                      </Pressable>
                      <View style={{ backgroundColor: colors.bgSecondary, borderRadius: Radius.lg, padding: Spacing.md }}>
                        {Object.entries(weeklyPlan).map(([day, parts], i) => (
                          <View key={day} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: Spacing.sm, borderBottomWidth: i === 6 ? 0 : 1, borderColor: colors.border }}>
                            <Text style={{ fontSize: Typography.sm, fontWeight: Typography.semiBold, color: colors.textSecondary }}>{day.substring(0, 3)}</Text>
                            <Text style={{ fontSize: Typography.sm, color: colors.black }}>{parts.join(', ')}</Text>
                          </View>
                        ))}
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
                <Text style={st.memberCardNext}>{t('profile.nextPayment')}: {user.gym.nextPaymentDate}  ·  {user.gym.monthlyFee} ETB/mo</Text>
              </View>

              {/* Billing */}
              <SectionHeader title={t('profile.billing')} subtitle={t('profile.yourInvoices')} />
              <HaiilCard style={{ padding: 0, overflow: 'hidden' }}>

                {/* Always show the first invoice */}
                {combinedInvoices.slice(0, 1).map((inv, i) => (
                  <View key={inv.id} style={[{ padding: Spacing.lg, borderBottomWidth: showAllInvoices ? 1 : 0, borderColor: colors.border }, inv.status === 'Pending' ? { backgroundColor: 'rgba(245, 158, 11, 0.04)' } : {}]}>
                    <View style={st.invoiceRow}>
                      <View>
                        <Text style={st.invoiceMonth}>{inv.month}</Text>
                        <Text style={st.invoiceDue}>{inv.status === 'Paid' ? `Paid ${inv.paidDate}` : `Due ${inv.dueDate}`}</Text>
                      </View>
                      <View style={st.invoiceRight}>
                        <Text style={st.invoiceAmt}>{inv.amount} ETB</Text>
                        {inv.status === 'Pending'
                          ? <Pressable style={st.payNowBtn} onPress={() => { setPayInvoice(inv); setPayVisible(true); }}>
                            <Text style={st.payNowText}>Pay Now</Text>
                          </Pressable>
                          : <View style={st.paidBadge}><Text style={st.paidText}>✓ Paid</Text></View>
                        }
                      </View>
                    </View>
                    {inv.gymName && (
                      <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 4 }}>Gym: {inv.gymName}</Text>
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
                            <Text style={st.invoiceDue}>{inv.status === 'Paid' ? `Paid ${inv.paidDate}` : `Due ${inv.dueDate}`}</Text>
                          </View>
                          <View style={st.invoiceRight}>
                            <Text style={st.invoiceAmt}>{inv.amount} ETB</Text>
                            {inv.status === 'Pending'
                              ? <Pressable style={st.payNowBtn} onPress={() => { setPayInvoice(inv); setPayVisible(true); }}>
                                <Text style={st.payNowText}>Pay Now</Text>
                              </Pressable>
                              : <View style={st.paidBadge}><Text style={st.paidText}>✓ Paid</Text></View>
                            }
                          </View>
                        </View>
                        {inv.gymName && (
                          <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 4 }}>Gym: {inv.gymName}</Text>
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

  actionBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', shadowColor: colors.black, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  profileHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginBottom: Spacing.lg },
  avatar: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 8, elevation: 4 },
  avatarText: { fontSize: 22, fontWeight: '900', color: '#FFFFFF', letterSpacing: 1 },
  profileName: { fontSize: Typography.xl, fontWeight: Typography.bold, color: colors.black, letterSpacing: -0.5 },
  profileGym: { fontSize: Typography.sm, color: colors.textTertiary, marginTop: 2 },
  memberBadge: { alignSelf: 'flex-start', backgroundColor: colors.bgTertiary, paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radius.full, marginTop: 6 },
  memberBadgeText: { fontSize: Typography.xs, fontWeight: Typography.semiBold, color: colors.textSecondary },
  editBtn: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, backgroundColor: colors.bgSecondary, borderRadius: Radius.full, borderWidth: 1.5, borderColor: colors.border },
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

  memberCard: { backgroundColor: colors.charcoal, borderRadius: Radius.xl, padding: Spacing.lg, marginBottom: Spacing.md, ...Shadow.md },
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
