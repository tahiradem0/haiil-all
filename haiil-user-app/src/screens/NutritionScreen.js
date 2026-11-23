import { fetchWithFailover } from '../utils/apiFailover';
import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable,
  Animated, Modal, TextInput, Platform, Image, Linking, Switch, ActivityIndicator
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Typography, Radius, Shadow, Spacing } from '../theme';
import { useGlobalContext } from '../context/GlobalContext';
import { HaiilButton, HaiilCard, SectionHeader, Tag, Divider } from '../components/UIComponents';
import { FontAwesome5, Feather, Ionicons } from '@expo/vector-icons';
import { useNotification } from '../components/NotificationProvider';
import { useDelivery } from '../components/DeliveryProvider';
import { ChapaPaymentSheet } from '../components/ChapaPaymentSheet';
import { chapaService } from '../services/chapaService';
import { useTranslation } from 'react-i18next';

// ── Ethiopian Cultural Pairing Helper ──────────────────────────────────────
const getEthiopianVehicle = (food) => {
  if (!food) return null;
  const vType = (typeof food === 'object' && (food.vehicleType || food.vehicle_type))
    ? (food.vehicleType || food.vehicle_type).toLowerCase()
    : null;
  if (vType === 'injera') return { type: 'complete', label: 'Served with Injera', vehicle: 'Injera' };
  if (vType === 'dabo_2' || vType === 'dabo') return { type: 'complete', label: 'Served with 2 Dabo', vehicle: '2 Dabo' };
  if (vType === 'side') return { type: 'side', label: 'Vegetable Side', vehicle: 'Injera' };
  if (vType === 'staple') return { type: 'staple', label: 'Teff Injera', vehicle: 'Injera' };

  const foodName = typeof food === 'string' ? food : (food.name || '');
  const n = foodName.toLowerCase().trim();

  // 1. Complete dishes served with Injera (Injera already combined as standard vehicle)
  if (n.includes('with injera') || n.includes('በእንጀራ')) {
    return { type: 'complete', label: 'Served with Injera', vehicle: 'Injera' };
  }

  // 2. Complete dishes standardly served with 2 Dabo
  if (n.includes('with 2 dabo') || n.includes('በዳቦ') || (n.includes('enkulal') && n.includes('firfir')) || (n.includes('egg') && n.includes('firfir'))) {
    return { type: 'complete', label: 'Served with 2 Dabo', vehicle: '2 Dabo' };
  }
  if (n.includes('ful') && (n.includes('breakfast') || n.includes('dabo') || n.includes('ፉል'))) {
    return { type: 'complete', label: '🥖 Served with 2 Dabo', vehicle: '2 Dabo' };
  }

  // 3. Side vegetable dishes (Gomen, Salata, Tikil Gomen, Fosoliya)
  if (n.includes('gomen') || n.includes('salata') || n.includes('tikil') || n.includes('fosoliya')) {
    return { type: 'side', label: 'Vegetable Side', vehicle: 'Injera' };
  }

  // 4. If it's the staple bread/vehicle itself
  if ((n === 'injera' || n.includes('plain injera') || n.includes('injera (teff)')) && !n.includes('fitfit') && !n.includes('firfir') && !n.includes('sauce')) {
    return { type: 'staple', label: 'Teff Injera', vehicle: 'Injera' };
  }
  if (n.includes('dabo') || (n.includes('bread') && !n.includes('pudding'))) {
    return { type: 'staple', label: 'Dabo Bread', vehicle: 'Dabo' };
  }

  // 5. Traditional stews and meats: served standardly with Injera
  const isStewOrMeat = n.includes('wot') || n.includes('wat') || n.includes('tibs') ||
    n.includes('shiro') || n.includes('misir') || n.includes('kik') || n.includes('bakela') ||
    n.includes('siga') || n.includes('doro') || n.includes('asa') || n.includes('dinich') ||
    n.includes('kitfo') || n.includes('dulet') || n.includes('ayib');
  if (isStewOrMeat) {
    return { type: 'complete', label: '🫓 Served with Injera', vehicle: 'Injera' };
  }

  return null;
};

// ── Daily Modal ────────────────────────────────────────────────────────────
const DailyModal = ({ visible, onClose }) => {
  const { colors, isAmharic } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  const { showNotification } = useNotification();
  const [form, setForm] = useState({ budget: '', meals: '', sickness: [] });
  const [sicknessList, setSicknessList] = useState([
    { id: 'Fever', name: 'Fever', amharic: 'ትኩሳት' },
    { id: 'Cold', name: 'Cold / Flu', amharic: 'ጉንፋን' },
    { id: 'Stomach ache', name: 'Stomach ache', amharic: 'የሆድ ህመም' },
    { id: 'Headache', name: 'Headache', amharic: 'ራስ ምታት' },
    { id: 'Nausea', name: 'Nausea', amharic: 'ማቅለሽለሽ' },
    { id: 'Fatigue', name: 'Fatigue / Low Energy', amharic: 'ድካም' },
    { id: 'Loss of Appetite', name: 'Loss of Appetite', amharic: 'የምግብ ፍላጎት ማጣት' },
    { id: 'Muscle Soreness', name: 'Muscle Soreness', amharic: 'የጡንቻ ህመም' }
  ]);
  const [search, setSearch] = useState('');
  const slideY = useRef(new Animated.Value(600)).current;

  useEffect(() => {
    if (visible) {
      Animated.spring(slideY, { toValue: 0, tension: 80, friction: 14, useNativeDriver: true }).start();
      fetchWithFailover('/nutrition/sickness-options')
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data) && data.length > 0) setSicknessList(data);
        })
        .catch(() => {});
    } else {
      slideY.setValue(600);
    }
  }, [visible]);

  const sicknessOptions = sicknessList.filter(item => {
    const q = search.toLowerCase();
    const name = (item.name || item.id || item).toLowerCase();
    const am = (item.amharic || '').toLowerCase();
    return name.includes(q) || am.includes(q);
  });

  const toggleSickness = (val) => setForm(f => ({
    ...f, sickness: f.sickness.includes(val) ? f.sickness.filter(x => x !== val) : [...f.sickness, val]
  }));

  if (!visible) return null;

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <Pressable style={st.overlay} onPress={onClose}>
        <Animated.View style={[st.sheet, { transform: [{ translateY: slideY }], paddingBottom: 40, maxHeight: '90%' }]}>
          <Pressable>
            <View style={st.handle} />
            <Text style={st.sheetTitle}>{t('nutrition.dailySetup')}</Text>
            <ScrollView showsVerticalScrollIndicator={false}>

              <Text style={st.editLabel}>{isAmharic ? 'የዕለት የምግብ በጀት' : 'Daily Nutrition Budget'}</Text>
              <View style={{ gap: Spacing.sm, marginBottom: Spacing.lg }}>
                {[
                  {
                    id: 'low',
                    title: isAmharic ? 'ዝቅተኛ ዋጋ (Economy)' : 'Low Budget (Economy)',
                    range: '250 - 300 ETB / day',
                    sub: isAmharic ? 'ተመጣጣኝ ዋጋ ያላቸው ምግቦች፡ ሽሮ፣ ምስር፣ እንቁላል፣ ቂንጬ፣ ፉል ከዳቦ/እንጀራ ጋር' : 'Affordable staples: Shiro, Misir, Eggs, Kinche, Ful with Injera/Dabo',
                    emoji: '🪙'
                  },
                  {
                    id: 'medium',
                    title: isAmharic ? 'መካከለኛ ዋጋ (Balanced)' : 'Mid-Range (Balanced)',
                    range: '400 - 800 ETB / day',
                    sub: isAmharic ? 'የተመጣጠነ ዕለታዊ ምግብ፡ ሥጋ ወጥ፣ ዶሮ፣ ዓሳ፣ አትክልት፣ እርጎ' : 'Balanced daily meals: Mixed stews, Siga Wot, Chicken, Fish, Veggies',
                    emoji: '⚖️'
                  },
                  {
                    id: 'high',
                    title: isAmharic ? 'የቅንጦት (Luxury / Premium)' : 'Luxury / Premium',
                    range: '> 1,000 ETB / day',
                    sub: isAmharic ? 'ከፍተኛ የፕሮቲን ምንጮች፡ ጥብስ፣ ክትፎ፣ ዶሮ ወጥ፣ ልዩ ምግቦች' : 'High-protein & specialty dining: Beef Tibs, Kitfo, Doro Wat, Steak',
                    emoji: '👑'
                  }
                ].map(b => {
                  const isSelected = form.budget === b.id;
                  return (
                    <Pressable
                      key={b.id}
                      onPress={() => setForm(f => ({ ...f, budget: b.id }))}
                      style={{
                        padding: Spacing.md,
                        borderRadius: Radius.lg,
                        borderWidth: 1.5,
                        borderColor: isSelected ? colors.black : colors.border,
                        backgroundColor: isSelected ? (colors.bgSecondary || '#F3F4F6') : colors.white,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                        <Text style={{ fontSize: 24 }}>{b.emoji}</Text>
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                            <Text style={{ fontSize: Typography.sm, fontWeight: '700', color: colors.black }}>{b.title}</Text>
                            <Text style={{ fontSize: Typography.xs, fontWeight: '800', color: isSelected ? colors.primary || '#10B981' : colors.textMuted }}>{b.range}</Text>
                          </View>
                          <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>{b.sub}</Text>
                        </View>
                      </View>
                      <View style={{
                        width: 20,
                        height: 20,
                        borderRadius: 10,
                        borderWidth: isSelected ? 0 : 1.5,
                        borderColor: colors.borderStrong || '#9CA3AF',
                        backgroundColor: isSelected ? colors.black : 'transparent',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}>
                        {isSelected && <Feather name="check" size={12} color={colors.white} />}
                      </View>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={st.editLabel}>{t('nutrition.mealsOverride')}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: Spacing.md }}>
                {['2', '3', '4', '5', '6'].map(opt => (
                  <Pressable key={opt} style={[st.radio, form.meals === opt && st.radioActive, { marginRight: Spacing.sm }]} onPress={() => setForm(f => ({ ...f, meals: opt }))}>
                    <Text style={[st.radioText, form.meals === opt && st.radioTextActive]}>{opt}</Text>
                  </Pressable>
                ))}
              </ScrollView>

              <Text style={st.editLabel}>{t('nutrition.currentSickness')}</Text>
              <TextInput style={st.editInput} placeholder="Search..." value={search} onChangeText={setSearch} placeholderTextColor={colors.textMuted} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.sm, marginBottom: Spacing.xl }}>
                {sicknessOptions.map(opt => {
                  const optId = opt.id || opt.name || opt;
                  const optLabel = isAmharic && opt.amharic ? opt.amharic : (opt.name || optId);
                  const selected = form.sickness.includes(optId);
                  return (
                    <Pressable key={optId} style={[st.tag, selected && st.tagActive]} onPress={() => toggleSickness(optId)}>
                      <Text style={[st.tagText, selected && st.tagTextActive]}>{optLabel}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <HaiilButton title={t('nutrition.saveDailySetup')} onPress={async () => {
                try {
                  const AsyncStorage = require('@react-native-async-storage/async-storage').default;
                  const contact = await AsyncStorage.getItem('@haiil_user_contact');
                  if (!contact) return;
                  await fetchWithFailover(`/members/mobile-profile/${contact}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      daily_budget: form.budget,
                      meals_today_override: form.meals ? parseInt(form.meals) : undefined,
                      current_sickness: form.sickness
                    })
                  });
                  await fetchWithFailover('/nutrition/feedback', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      contact,
                      action: 'daily_sickness_update',
                      reaction: form.sickness.join(', ')
                    })
                  }).catch(() => {});
                  showNotification('Daily Setup Saved', 'Your adjustments have been recorded.', 'success');
                  onClose();
                } catch (e) {
                  console.error('Failed to save daily setup', e);
                  showNotification('Error', 'Failed to save daily setup', 'error');
                }
              }} />
            </ScrollView>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
};

// ── Weekly Modal (Weekly Reflection & Dietary Rules) ─────────────────────────
const WeeklyModal = ({ visible, onClose, onRestrictionsUpdated }) => {
  const { colors, isAmharic, userContact } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  const { showNotification } = useNotification();
  const [form, setForm] = useState({ hungry: '', portion: '', lowEnergy: '', discomfort: '' });
  const [restrictions, setRestrictions] = useState(['Halal', 'Fasting (Tsom)']);
  const [submitting, setSubmitting] = useState(false);
  const slideY = useRef(new Animated.Value(600)).current;

  useEffect(() => {
    if (visible) {
      Animated.spring(slideY, { toValue: 0, tension: 80, friction: 14, useNativeDriver: true }).start();
      (async () => {
        try {
          const contact = userContact || await AsyncStorage.getItem('@haiil_user_contact');
          if (!contact) return;
          const res = await fetchWithFailover(`/members/mobile-profile/${encodeURIComponent(contact)}`);
          if (res.ok) {
            const data = await res.json();
            const raw = data.stats?.restrictions || data.profile?.restrictions;
            if (Array.isArray(raw)) {
              setRestrictions(raw);
            }
          }
        } catch (e) {
          console.log('Error loading restrictions in weekly modal:', e);
        }
      })();
    } else {
      slideY.setValue(600);
    }
  }, [visible]);

  const toggleRestriction = (tag) => {
    setRestrictions(prev => {
      const arr = Array.isArray(prev) ? prev : [];
      return arr.includes(tag) ? arr.filter(r => r !== tag) : [...arr, tag];
    });
  };

  if (!visible) return null;

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <Pressable style={st.overlay} onPress={onClose}>
        <Animated.View style={[st.sheet, { transform: [{ translateY: slideY }], paddingBottom: 40, maxHeight: '90%' }]}>
          <Pressable>
            <View style={st.handle} />
            <Text style={st.sheetTitle}>{isAmharic ? 'ሳምንታዊ ግምገማ' : (t('nutrition.weeklyReflection') || 'Weekly Reflection')}</Text>
            <ScrollView showsVerticalScrollIndicator={false}>

              <Text style={st.editLabel}>{t('nutrition.wereYouHungry') || 'Were you often hungry?'}</Text>
              <View style={{ flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.md }}>
                {['Yes', 'No'].map(opt => (
                  <Pressable key={opt} style={[st.radio, form.hungry === opt && st.radioActive]} onPress={() => setForm(f => ({ ...f, hungry: opt }))}>
                    <Text style={[st.radioText, form.hungry === opt && st.radioTextActive]}>{opt}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={st.editLabel}>{t('nutrition.portionSizes') || 'Portion Sizes'}</Text>
              <View style={{ flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.md }}>
                {['Too Small', 'Perfect', 'Too Large'].map(opt => (
                  <Pressable key={opt} style={[st.radio, form.portion === opt && st.radioActive]} onPress={() => setForm(f => ({ ...f, portion: opt }))}>
                    <Text style={[st.radioText, form.portion === opt && st.radioTextActive]}>{opt}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={st.editLabel}>{t('nutrition.lowEnergy') || 'Any low energy periods?'}</Text>
              <View style={{ flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.md }}>
                {['Yes', 'No'].map(opt => (
                  <Pressable key={opt} style={[st.radio, form.lowEnergy === opt && st.radioActive]} onPress={() => setForm(f => ({ ...f, lowEnergy: opt }))}>
                    <Text style={[st.radioText, form.lowEnergy === opt && st.radioTextActive]}>{opt}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={st.editLabel}>{t('nutrition.discomfort') || 'Digestive discomfort?'}</Text>
              <View style={{ flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.lg }}>
                {['Yes', 'No'].map(opt => (
                  <Pressable key={opt} style={[st.radio, form.discomfort === opt && st.radioActive]} onPress={() => setForm(f => ({ ...f, discomfort: opt }))}>
                    <Text style={[st.radioText, form.discomfort === opt && st.radioTextActive]}>{opt}</Text>
                  </Pressable>
                ))}
              </View>

              {/* Dietary & Fasting Rules Section */}
              <View style={{ marginTop: Spacing.md, marginBottom: Spacing.lg }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: Spacing.sm }}>
                  <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.bgTertiary || '#f3f4f6', alignItems: 'center', justifyContent: 'center' }}>
                    <FontAwesome5 name="utensils" size={13} color={colors.black} />
                  </View>
                  <Text style={{ fontSize: Typography.base, fontWeight: Typography.bold, color: colors.black }}>
                    {isAmharic ? 'የአመጋገብ እና የጾም ደንቦች' : 'Dietary & Fasting Rules'}
                  </Text>
                </View>

                <View style={{ backgroundColor: colors.white, borderRadius: Radius.lg, borderWidth: 1, borderColor: colors.border, padding: 6 }}>
                  {[
                    {
                      id: 'Halal',
                      title: isAmharic ? 'ሀላል ምግብ (Halal)' : 'Halal Diet',
                      sub: isAmharic ? 'በእስልምና የተፈቀዱ ምግቦች ብቻ' : 'Permissible food only (No pork, 100% Halal meat)',
                      emoji: '🥩',
                    },
                    {
                      id: 'Fasting (Tsom)',
                      title: isAmharic ? 'የጾም ቀናት (ረቡዕ እና አርብ)' : 'Fasting / Tsom (Wed & Fri)',
                      sub: isAmharic ? 'በጾም ቀናት ከእንስሳት ተዋጽኦ ነፃ (100% እፅዋት)' : 'Plant-based on Wed & Fri (Zero egg, meat, or dairy)',
                      emoji: '⛪',
                    },
                    {
                      id: 'Vegan',
                      title: isAmharic ? 'ሁልጊዜ የጾም / ቪጋን' : 'Strict Vegetarian / Vegan',
                      sub: isAmharic ? 'በሁሉም ቀናት ከእንስሳት ተዋጽኦ ሙሉ በሙሉ ነፃ' : '100% plant-based on all 7 days of the week',
                      emoji: '🥗',
                    },
                  ].map((rule, idx, arr) => {
                    const isActive = (Array.isArray(restrictions) ? restrictions : []).includes(rule.id);
                    return (
                      <React.Fragment key={rule.id}>
                        <Pressable
                          onPress={() => toggleRestriction(rule.id)}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            paddingVertical: 12,
                            paddingHorizontal: 12,
                            borderRadius: Radius.md,
                            backgroundColor: isActive ? (colors.bgSecondary || '#f3f4f6') : 'transparent',
                          }}
                        >
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, paddingRight: 8 }}>
                            <Text style={{ fontSize: 22 }}>{rule.emoji}</Text>
                            <View style={{ flex: 1 }}>
                              <Text style={{ fontSize: 14, fontWeight: '700', color: colors.black }}>{rule.title}</Text>
                              <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 1 }}>{rule.sub}</Text>
                            </View>
                          </View>
                          <View
                            style={{
                              width: 22,
                              height: 22,
                              borderRadius: 11,
                              backgroundColor: isActive ? colors.black : 'transparent',
                              borderWidth: isActive ? 0 : 1.5,
                              borderColor: colors.borderStrong || '#d1d5db',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            {isActive && <Feather name="check" size={13} color={colors.white} />}
                          </View>
                        </Pressable>
                        {idx < arr.length - 1 && <View style={{ height: 1, backgroundColor: colors.border, marginHorizontal: 8 }} />}
                      </React.Fragment>
                    );
                  })}
                </View>
              </View>

              <HaiilButton
                title={submitting ? (isAmharic ? 'በማስቀመጥ ላይ...' : 'Saving...') : (t('nutrition.submitWeeklyFeedback') || 'Submit Feedback')}
                disabled={submitting}
                onPress={async () => {
                  setSubmitting(true);
                  try {
                    const contact = userContact || await AsyncStorage.getItem('@haiil_user_contact');
                    if (!contact) return;
                    await fetchWithFailover(`/members/mobile-profile/${encodeURIComponent(contact)}`, {
                      method: 'PUT',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        weekly_feedback: form,
                        restrictions: restrictions
                      })
                    });
                    showNotification('Weekly Reflection Saved', 'Dietary rules and feedback updated successfully.', 'success');
                    if (onRestrictionsUpdated) onRestrictionsUpdated(restrictions);
                    onClose();
                  } catch (e) {
                    console.error('Failed to submit weekly feedback', e);
                    showNotification('Error', 'Failed to submit weekly feedback', 'error');
                  } finally {
                    setSubmitting(false);
                  }
                }}
              />
            </ScrollView>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
};

// ── Food Detail Modal ─────────────────────────────────────────────────────
const FoodModal = ({ food, detailedFood, loadingFood, meal, visible, onClose, onLike, onDislike, onOrder, onSwap, onOpenSwapModal }) => {
  const { colors, isAmharic } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  const slideY = useRef(new Animated.Value(400)).current;

  // i18n fallback helper
  const trans = (key, defaultStr) => {
    const res = t(key);
    return res === key ? defaultStr : res;
  };

  useEffect(() => {
    if (visible) Animated.spring(slideY, { toValue: 0, tension: 80, friction: 14, useNativeDriver: true }).start();
    else slideY.setValue(400);
  }, [visible]);

  if (!food) return null;

  const displayName = isAmharic
    ? food.name
    : (food.name || '')
        .replace(/[\u1200-\u137F]+/g, '')
        .replace(/\s*-\s*-\s*/g, ' - ')
        .replace(/\s*-\s*$/, '')
        .replace(/\(\s*\)/g, '')
        .replace(/\s+/g, ' ')
        .trim();
  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <Pressable style={st.overlay} onPress={onClose}>
        <Animated.View style={[st.foodSheet, { transform: [{ translateY: slideY }], maxHeight: '90%' }]}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: Spacing.xl }}>
            <Pressable>
              <View style={st.handle} />
              <View style={st.foodVisual}>
                {food.image ? (
                  <Image source={{ uri: food.image }} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
                ) : (
                  <Text style={st.foodEmoji}>{food.emoji}</Text>
                )}
              </View>
              <View style={{ padding: Spacing.xl }}>
                <Text style={st.foodName}>{displayName}</Text>
                <Text style={st.foodPeriod}>{meal?.emoji} {meal?.period}</Text>

                {/* Macro grid */}
                <View style={st.macroGrid}>
                  {[[trans('nutrition.calories', 'Calories'), food.calories, 'kcal'],
                  [trans('nutrition.protein', 'Protein'), food.protein, 'g'],
                  [trans('nutrition.carbs', 'Carbs'), food.carbs, 'g'],
                  [trans('nutrition.fat', 'Fat'), food.fat, 'g']].map(([k, v, u]) => (
                    <View key={k} style={st.macroCard}>
                      <Text style={st.macroVal}>{v}<Text style={st.macroUnit}>{u}</Text></Text>
                      <Text style={st.macroKey}>{k}</Text>
                    </View>
                  ))}
                </View>
                <Text style={st.serving}>{trans('nutrition.servingSize', 'Serving size:')} <Text style={{ fontWeight: 'bold', color: colors.black }}>{food.servingSize}</Text></Text>

                {(() => {
                  const v = getEthiopianVehicle(food.name);
                  if (!v) return null;
                  const isStaple = v.type === 'staple';
                  return (
                    <View style={{
                      backgroundColor: isStaple ? '#ecfdf5' : '#fffbeb',
                      borderColor: isStaple ? '#10b981' : '#f59e0b',
                      borderWidth: 1,
                      borderRadius: 12,
                      paddingVertical: 10,
                      paddingHorizontal: 14,
                      marginVertical: 10,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 10
                    }}>
                      <Text style={{ fontSize: 22 }}>{isStaple ? '🫓' : (v.type === 'complete' ? '🥖' : (v.type === 'paired_both' ? '🫓🥖' : (v.vehicle === 'Injera' ? '🫓' : '🥖')))}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: isStaple ? '#065f46' : (v.type === 'complete' ? '#6d28d9' : '#92400e') }}>
                          {isStaple ? `${v.label} (Base)` : (v.type === 'complete' ? `Complete Meal: ${v.label}` : `Traditional Vehicle: ${v.label}`)}
                        </Text>
                        <Text style={{ fontSize: 11, color: isStaple ? '#047857' : (v.type === 'complete' ? '#5b21b6' : '#b45309'), marginTop: 2 }}>
                          {isStaple
                            ? 'The foundational staple bread used to scoop and enjoy stews and sides in Ethiopian meals.'
                            : (v.type === 'complete'
                              ? 'In Ethiopian culinary culture, this complete breakfast is standardly prepared and served with 2 fresh loaves of Dabo (bread).'
                              : `In Ethiopian culinary culture, this dish is traditionally scooped and eaten with ${v.vehicle}.`)}
                        </Text>
                      </View>
                    </View>
                  );
                })()}

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: Spacing.md }}>{(food.tags || []).map(t => <Tag key={t} label={t} />)}</View>

                {/* Detailed Food Loading State */}
                {loadingFood && (
                  <View style={{ paddingVertical: Spacing.xl, alignItems: 'center' }}>
                    <Text style={{ color: colors.textMuted, fontSize: Typography.sm }}>Loading recipe details...</Text>
                  </View>
                )}

                {/* Detailed Food Content */}
                {!loadingFood && detailedFood && (
                  <View style={{ marginTop: Spacing.sm }}>
                    {detailedFood.description ? (
                      <Text style={{ fontSize: Typography.sm, color: colors.textSecondary, lineHeight: 22, marginBottom: Spacing.lg }}>
                        {detailedFood.description}
                      </Text>
                    ) : null}

                    {detailedFood.is_recipe && detailedFood.recipe && (
                      <>
                        {/* Ingredients */}
                        {detailedFood.recipe.ingredients && detailedFood.recipe.ingredients.length > 0 && (
                          <View style={{ marginBottom: Spacing.lg }}>
                            <Text style={{ fontSize: Typography.md, fontWeight: '700', color: colors.black, marginBottom: Spacing.sm }}>Ingredients</Text>
                            <View style={{ backgroundColor: 'rgba(0,0,0,0.03)', borderRadius: Radius.lg, padding: Spacing.md }}>
                              {detailedFood.recipe.ingredients.map((ing, i) => (
                                <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: i < detailedFood.recipe.ingredients.length - 1 ? 1 : 0, borderBottomColor: 'rgba(0,0,0,0.05)' }}>
                                  <Text style={{ color: colors.textSecondary, fontSize: Typography.sm }}>{ing.ingredient_name}</Text>
                                  <Text style={{ color: colors.black, fontWeight: '600', fontSize: Typography.sm }}>{ing.quantity} {ing.unit}</Text>
                                </View>
                              ))}
                            </View>
                          </View>
                        )}

                        {/* Preparation Steps */}
                        {detailedFood.recipe.steps && detailedFood.recipe.steps.length > 0 && (
                          <View style={{ marginBottom: Spacing.lg }}>
                            <Text style={{ fontSize: Typography.md, fontWeight: '700', color: colors.black, marginBottom: Spacing.sm }}>How to Prepare</Text>
                            <View style={{ gap: Spacing.sm }}>
                              {detailedFood.recipe.steps.map((step, i) => (
                                <View key={i} style={{ flexDirection: 'row', gap: Spacing.sm, backgroundColor: colors.white, padding: Spacing.md, borderRadius: Radius.lg, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 }}>
                                  <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
                                    <Text style={{ color: colors.white, fontWeight: 'bold', fontSize: 12 }}>{step.step_number}</Text>
                                  </View>
                                  <View style={{ flex: 1 }}>
                                    <Text style={{ color: colors.textSecondary, fontSize: Typography.sm, lineHeight: 20 }}>{step.instruction}</Text>
                                    {step.duration_minutes > 0 && (
                                      <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '600', marginTop: 4 }}>⏱ {step.duration_minutes} min</Text>
                                    )}
                                  </View>
                                </View>
                              ))}
                            </View>
                          </View>
                        )}
                      </>
                    )}

                    {/* Pairings */}
                    {detailedFood.pairings && detailedFood.pairings.length > 0 && (
                      <View style={{ marginBottom: Spacing.lg, marginTop: Spacing.sm }}>
                        <Text style={{ fontSize: Typography.md, fontWeight: '700', color: colors.black, marginBottom: Spacing.sm }}>Pairs well with</Text>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: Spacing.sm }}>
                          {detailedFood.pairings.map((pair, i) => (
                            <View key={i} style={{ alignItems: 'center', backgroundColor: colors.white, padding: Spacing.md, borderRadius: Radius.lg, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2, width: 100 }}>
                              <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.bgSecondary, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.sm }}>
                                {pair.related_food_image ? (
                                  <Image source={{ uri: pair.related_food_image }} style={{ width: '100%', height: '100%', borderRadius: 24 }} resizeMode="cover" />
                                ) : (
                                  <Text style={{ fontSize: 24 }}>🍽️</Text>
                                )}
                              </View>
                              <Text style={{ fontSize: Typography.sm, fontWeight: '600', color: colors.black, textAlign: 'center' }} numberOfLines={2}>{pair.related_food_name}</Text>
                            </View>
                          ))}
                        </ScrollView>
                      </View>
                    )}
                  </View>
                )}

                <Divider />
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.md }}>
                  <Text style={{ fontSize: 16, fontWeight: '600', color: colors.black }}>{trans('nutrition.howDoesItLook', 'How does this look?')}</Text>
                  <View style={{ flexDirection: 'row', gap: 24 }}>
                    <Pressable onPress={() => { onLike(food.id); onClose(); }}>
                      <Text style={{ fontSize: 28, opacity: food.liked === true ? 1 : 0.3 }}>👍</Text>
                    </Pressable>
                    <Pressable onPress={() => { onDislike(food.id); onClose(); }}>
                      <Text style={{ fontSize: 28, opacity: food.liked === false ? 1 : 0.3 }}>👎</Text>
                    </Pressable>
                  </View>
                </View>

                {/* Smart Swap Trigger considering Money, Nutrition & Time */}
                {onOpenSwapModal ? (
                  <View style={{ marginTop: Spacing.sm, marginBottom: 4, gap: 8 }}>
                    <Pressable
                      onPress={() => { onOpenSwapModal(food, meal); }}
                      style={{
                        paddingVertical: 12,
                        paddingHorizontal: 14,
                        borderRadius: Radius.lg,
                        borderWidth: 1.5,
                        borderColor: '#8b5cf6',
                        backgroundColor: '#f5f3ff',
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between'
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#ede9fe', alignItems: 'center', justifyContent: 'center' }}>
                          <Text style={{ fontSize: 18 }}>🔄</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: Typography.sm, fontWeight: '800', color: '#5b21b6' }}>
                            Compare Ethiopian Alternatives
                          </Text>
                          <Text style={{ fontSize: 11, color: '#7c3aed', marginTop: 1 }}>
                            Evaluate by Money (ETB) • Nutrition • Prep Time
                          </Text>
                        </View>
                      </View>
                      <Feather name="chevron-right" size={18} color="#7c3aed" />
                    </Pressable>

                    {onSwap && (
                      <Pressable
                        onPress={() => onSwap(food, meal)}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                          paddingVertical: 9,
                          borderRadius: Radius.md,
                          backgroundColor: colors.bgSecondary
                        }}
                      >
                        <Text style={{ fontSize: 12 }}>⚡</Text>
                        <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary }}>
                          Quick Auto-Swap (Balanced)
                        </Text>
                      </Pressable>
                    )}
                  </View>
                ) : (
                  onSwap && (
                    <Pressable
                      onPress={() => onSwap(food, meal)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8,
                        paddingVertical: 12,
                        borderRadius: Radius.lg,
                        borderWidth: 1,
                        borderColor: colors.borderStrong || '#d1d5db',
                        backgroundColor: colors.bgSecondary,
                        marginTop: Spacing.sm,
                        marginBottom: 4
                      }}
                    >
                      <Text style={{ fontSize: 16 }}>🔄</Text>
                      <Text style={{ fontSize: Typography.sm, fontWeight: '700', color: colors.black }}>
                        Swap with Ethiopian Alternative
                      </Text>
                    </Pressable>
                  )
                )}

                {food.deliverable && (
                  <HaiilButton title={`${trans('nutrition.orderMeal', 'Order this Meal')}  —  ${food.price} ETB`} onPress={() => { onOrder(food); onClose(); }} style={{ marginTop: Spacing.md }} />
                )}
              </View>
            </Pressable>
          </ScrollView>
        </Animated.View>
      </Pressable>
    </Modal>
  );
};


// ── Ethiopian Smart Swap Catalog (Money • Nutrition • Time) ───────────────
const ETHIOPIAN_SMART_SWAP_CATALOG = {
  breakfast: [
    {
      id: 'bf-kinche',
      name: 'Cracked Wheat Porridge (Kinche)',
      calories: 480,
      protein: 16,
      carbs: 82,
      fat: 8,
      price: 40,
      prepTime: 5,
      cookTime: 10,
      totalTime: 15,
      emoji: '🥣',
      portionName: '2 bowls (350g)',
      vehicle: 'Complete Dish',
      nutritionTag: '🌾 Slow-release complex carbs & high fiber',
      category: 'breakfast'
    },
    {
      id: 'bf-fitfit',
      name: 'Teff Injera Fitfit',
      calories: 480,
      protein: 18,
      carbs: 75,
      fat: 12,
      price: 45,
      prepTime: 5,
      cookTime: 13,
      totalTime: 18,
      emoji: '🫓',
      portionName: '2 plates (300g)',
      vehicle: 'Complete Dish',
      nutritionTag: '🫓 Iron-dense Teff minerals & easy digestion',
      category: 'breakfast'
    },
    {
      id: 'bf-ful',
      name: 'Fava Bean Breakfast (Served with 2 Dabo)',
      calories: 480,
      protein: 20,
      carbs: 68,
      fat: 10,
      price: 50,
      prepTime: 5,
      cookTime: 15,
      totalTime: 20,
      emoji: '🧆',
      portionName: '1 bowl (with 2 Dabo)',
      vehicle: 'Served with 2 Dabo',
      nutritionTag: '💪 High plant satiety & sustained fullness',
      category: 'breakfast'
    },
    {
      id: 'bf-egg-firfir',
      name: 'Egg Firfir (Served with 2 Dabo)',
      calories: 540,
      protein: 25.5,
      carbs: 64,
      fat: 21,
      price: 55,
      prepTime: 5,
      cookTime: 12,
      totalTime: 17,
      emoji: '🍳',
      portionName: '1 plate (with 2 Dabo)',
      vehicle: 'Served with 2 Dabo',
      nutritionTag: '💪 High leucine complete animal protein',
      category: 'breakfast'
    },
    {
      id: 'bf-chechebsa',
      name: 'Chechebsa (Kita Firfir)',
      calories: 500,
      protein: 15,
      carbs: 78,
      fat: 16,
      price: 45,
      prepTime: 10,
      cookTime: 15,
      totalTime: 25,
      emoji: '🥞',
      portionName: '1 large plate',
      vehicle: 'Complete Dish',
      nutritionTag: '🥞 Warm wholesome comfort carb energy',
      category: 'breakfast'
    }
  ],

  stew: [
    {
      id: 'stew-shiro',
      name: 'Shiro Wot (Served with Injera)',
      calories: 550,
      protein: 24,
      carbs: 84,
      fat: 13,
      price: 50,
      prepTime: 10,
      cookTime: 15,
      totalTime: 25,
      emoji: '🍲',
      portionName: '1 plate (with 2 Injeras)',
      vehicle: 'Served with Injera',
      nutritionTag: '🌾 Complete chickpea + teff amino profile',
      category: 'stew'
    },
    {
      id: 'stew-misir',
      name: 'Red Lentil Stew (Served with Injera)',
      calories: 520,
      protein: 28,
      carbs: 82,
      fat: 9,
      price: 60,
      prepTime: 10,
      cookTime: 25,
      totalTime: 35,
      emoji: '🍲',
      portionName: '1 plate (with 2 Injeras)',
      vehicle: 'Served with Injera',
      nutritionTag: '💪 Rich plant protein, iron & dietary folate',
      category: 'stew'
    },
    {
      id: 'stew-kik',
      name: 'Yellow Split Pea Stew (Served with Injera)',
      calories: 530,
      protein: 27,
      carbs: 90,
      fat: 7,
      price: 55,
      prepTime: 10,
      cookTime: 30,
      totalTime: 40,
      emoji: '🍲',
      portionName: '1 plate (with 2 Injeras)',
      vehicle: 'Served with Injera',
      nutritionTag: '🌱 Gentle split pea fiber & gut microbiome balance',
      category: 'stew'
    },
    {
      id: 'stew-bakela',
      name: 'Fava Bean Stew (Served with Injera)',
      calories: 480,
      protein: 25,
      carbs: 76,
      fat: 8,
      price: 55,
      prepTime: 10,
      cookTime: 30,
      totalTime: 40,
      emoji: '🍲',
      portionName: '1 plate (with 2 Injeras)',
      vehicle: 'Served with Injera',
      nutritionTag: '💪 High mineral density & long-lasting fullness',
      category: 'stew'
    },
    {
      id: 'stew-tibs',
      name: 'Beef Tibs (Served with Injera)',
      calories: 680,
      protein: 48,
      carbs: 60,
      fat: 22,
      price: 160,
      prepTime: 10,
      cookTime: 12,
      totalTime: 22,
      emoji: '🥩',
      portionName: '1 plate (with 2 Injeras)',
      vehicle: 'Served with Injera',
      nutritionTag: '💪 Maximum animal protein, zinc & bioavailable iron',
      category: 'stew'
    }
  ],

  side: [
    {
      id: 'side-salata',
      name: 'Fresh Ethiopian Salad (Timatim Salata)',
      calories: 50,
      protein: 2.2,
      carbs: 8,
      fat: 1.5,
      price: 25,
      prepTime: 8,
      cookTime: 0,
      totalTime: 8,
      emoji: '🥗',
      portionName: '1 bowl',
      vehicle: 'Vegetable Side',
      nutritionTag: '🥗 High Vitamin C, lycopene & cellular hydration',
      category: 'side'
    },
    {
      id: 'side-gomen',
      name: 'Collard Greens Stew (Gomen Wot)',
      calories: 75,
      protein: 4,
      carbs: 10,
      fat: 2,
      price: 25,
      prepTime: 10,
      cookTime: 15,
      totalTime: 25,
      emoji: '🥬',
      portionName: '1 cup',
      vehicle: 'Vegetable Side',
      nutritionTag: '🥬 High calcium, Vitamin K & lutein',
      category: 'side'
    },
    {
      id: 'side-tikil',
      name: 'Cabbage & Carrot Stew (Tikil Gomen)',
      calories: 85,
      protein: 3,
      carbs: 12,
      fat: 3,
      price: 25,
      prepTime: 10,
      cookTime: 15,
      totalTime: 25,
      emoji: '🥬',
      portionName: '1 bowl (150g)',
      vehicle: 'Vegetable Side',
      nutritionTag: '🥕 Beta-carotene, antioxidant polyphenols & fiber',
      category: 'side'
    },
    {
      id: 'side-fosoliya',
      name: 'Green Bean Stew (Fosoliya Wot)',
      calories: 75,
      protein: 3,
      carbs: 11,
      fat: 2,
      price: 25,
      prepTime: 10,
      cookTime: 15,
      totalTime: 25,
      emoji: '🍲',
      portionName: '1 ladle',
      vehicle: 'Vegetable Side',
      nutritionTag: '🌿 Tender young legume pod micronutrients',
      category: 'side'
    }
  ]
};

const SmartSwapModal = ({ visible, food, meal, activeDate, onClose, onSelectAlternative }) => {
  const { colors, isAmharic } = useGlobalContext();
  const st = getStyles(colors);
  const slideY = useRef(new Animated.Value(500)).current;
  const [activeTab, setActiveTab] = useState('all'); // all | budget | speed | protein

  useEffect(() => {
    if (visible) {
      Animated.spring(slideY, { toValue: 0, tension: 85, friction: 14, useNativeDriver: true }).start();
    } else {
      slideY.setValue(500);
    }
  }, [visible]);

  if (!food || !meal) return null;

  let isFastingDay = false;
  if (activeDate) {
    const parts = String(activeDate).split('T')[0].split('-');
    if (parts.length === 3) {
      const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
      isFastingDay = d.getDay() === 3 || d.getDay() === 5;
    }
  } else {
    const d = new Date();
    isFastingDay = d.getDay() === 3 || d.getDay() === 5;
  }

  const isBreakfast = (meal.period || '').toLowerCase().includes('breakfast');
  const lowerName = (food.name || '').toLowerCase();
  const isSide = lowerName.includes('gomen') || lowerName.includes('salata') || lowerName.includes('tikil') || lowerName.includes('fosoliya') || (food.calories < 120 && !isBreakfast);

  const rawPool = isBreakfast 
    ? ETHIOPIAN_SMART_SWAP_CATALOG.breakfast 
    : (isSide ? ETHIOPIAN_SMART_SWAP_CATALOG.side : ETHIOPIAN_SMART_SWAP_CATALOG.stew);

  const targetCalories = food.calories && food.calories > 0 ? food.calories : 480;
  const targetPrice = food.price || (isBreakfast ? 50 : (isSide ? 25 : 60));
  const targetTime = isSide ? 15 : (isBreakfast ? 20 : 35);

  // Exclude identical dish, and exclude egg/meat on Fasting days
  let alternatives = rawPool.filter(c => !c.name.toLowerCase().includes(lowerName.split(' ')[0]));
  if (isFastingDay) {
    alternatives = alternatives.filter(c => {
      const cn = c.name.toLowerCase();
      return !cn.includes('egg') && !cn.includes('enkulal') && !cn.includes('meat') && !cn.includes('tibs') && !cn.includes('siga') && !cn.includes('doro') && !cn.includes('cheese') && !cn.includes('ayib');
    });
  }

  // Sort based on activeTab
  let sortedAlternatives = [...alternatives];
  if (activeTab === 'budget') {
    sortedAlternatives.sort((a, b) => a.price - b.price);
  } else if (activeTab === 'speed') {
    sortedAlternatives.sort((a, b) => a.totalTime - b.totalTime);
  } else if (activeTab === 'protein') {
    sortedAlternatives.sort((a, b) => {
      const aScale = targetCalories / a.calories;
      const bScale = targetCalories / b.calories;
      return (b.protein * bScale) - (a.protein * aScale);
    });
  }

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <Pressable style={st.overlay} onPress={onClose}>
        <Animated.View style={[st.foodSheet, { transform: [{ translateY: slideY }], maxHeight: '90%' }]}>
          <Pressable>
            {/* Top Handle */}
            <View style={st.handle} />

            {/* Clean Modal Header */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.lg, paddingTop: 4 }}>
              <View>
                <Text style={{ fontSize: Typography.lg, fontWeight: '800', color: colors.black }}>
                  {isAmharic ? 'ምግብ ቀይር' : 'Swap Dish'}
                </Text>
                <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 1 }}>
                  {isAmharic ? 'በገንዘብ፣ በጊዜ እና በንጥረ-ምግብ ያወዳድሩ' : 'Compare by Money, Time & Nutrition'}
                </Text>
              </View>
              <Pressable
                onPress={onClose}
                style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.bgSecondary, alignItems: 'center', justifyContent: 'center' }}
              >
                <Feather name="x" size={16} color={colors.textSecondary} />
              </Pressable>
            </View>

            {/* Compact Current Target Pill */}
            <View style={{
              marginHorizontal: Spacing.lg,
              marginTop: 10,
              marginBottom: 4,
              paddingVertical: 7,
              paddingHorizontal: 12,
              borderRadius: 10,
              backgroundColor: '#f3f4f6',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, paddingRight: 8 }}>
                <Text style={{ fontSize: 11, fontWeight: '600', color: '#6b7280' }}>
                  {isAmharic ? 'የሚቀየረው:' : 'Replacing:'}
                </Text>
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#111827' }} numberOfLines={1}>
                  {isAmharic ? food.name : (food.name || '').replace(/[\u1200-\u137F]+/g, '').replace(/\s*-\s*$/, '').trim()}
                </Text>
              </View>
              <Text style={{ fontSize: 11, fontWeight: '700', color: '#059669' }}>
                {targetCalories} kcal • {targetPrice} ETB
              </Text>
            </View>

            {/* Clean, Short Filter Pills */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingHorizontal: Spacing.lg }}
              style={{ marginVertical: 8 }}
            >
              {[
                { id: 'all', label: isAmharic ? '🌟 ሁሉም' : '🌟 All' },
                { id: 'budget', label: isAmharic ? '💰 ዝቅተኛ ዋጋ' : '💰 Lowest Price' },
                { id: 'speed', label: isAmharic ? '⚡ ፈጣን' : '⚡ Fastest' },
                { id: 'protein', label: isAmharic ? '💪 ከፍተኛ ፕሮቲን' : '💪 Most Protein' }
              ].map(tab => {
                const isActive = activeTab === tab.id;
                return (
                  <Pressable
                    key={tab.id}
                    onPress={() => setActiveTab(tab.id)}
                    style={{
                      paddingVertical: 6,
                      paddingHorizontal: 12,
                      borderRadius: Radius.full,
                      backgroundColor: isActive ? colors.black : colors.bgSecondary,
                      borderWidth: 1,
                      borderColor: isActive ? colors.black : (colors.borderStrong || '#e5e7eb')
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '700', color: isActive ? colors.white : colors.textPrimary }}>
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>

          {/* Alternative Cards List */}
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: Spacing.lg, paddingBottom: 36, paddingTop: 4 }}
          >
            {sortedAlternatives.map((cand) => {
              const scale = targetCalories / cand.calories;
              const scaledCalories = Math.round(targetCalories);
              const scaledProtein = Math.round(cand.protein * scale * 10) / 10;

              const priceDelta = cand.price - targetPrice;
              const isCheaper = priceDelta < 0;
              const isSamePrice = priceDelta === 0;
              const priceDeltaLabel = isCheaper
                ? `Save ${Math.abs(priceDelta)} ETB`
                : (isSamePrice ? 'Equal price' : `+${priceDelta} ETB`);

              const timeDelta = cand.totalTime - targetTime;
              const isFaster = timeDelta < 0;
              const isSameTime = timeDelta === 0;
              const timeDeltaLabel = isFaster
                ? `${Math.abs(timeDelta)}m faster`
                : (isSameTime ? 'Same time' : `+${timeDelta}m`);

              const vehicleClean = cand.vehicle.replace(/^(🥖|🫓|🥬|🥄)s*/, '');

              return (
                <Pressable
                  key={cand.id}
                  onPress={() => onSelectAlternative(cand, food, meal)}
                  style={({ pressed }) => ({
                    backgroundColor: colors.white,
                    borderRadius: 14,
                    borderWidth: 1.5,
                    borderColor: colors.borderStrong || '#e5e7eb',
                    padding: 12,
                    marginBottom: 10,
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 1 },
                    shadowOpacity: 0.04,
                    shadowRadius: 3,
                    elevation: 1,
                    opacity: pressed ? 0.96 : 1
                  })}
                >
                  {/* Top Row: Emoji + Title + Vehicle Pill */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, paddingRight: 6 }}>
                      <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: '#f3f4f6', alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ fontSize: 22 }}>{cand.emoji}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 14, fontWeight: '700', color: colors.black }} numberOfLines={1}>
                          {isAmharic ? cand.name : (cand.name || '').split(/\s*-\s*[\u1200-\u137F]/)[0].replace(/[\u1200-\u137F]/g, '').trim()}
                        </Text>
                        <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 1 }}>
                          {cand.portionName}
                        </Text>
                      </View>
                    </View>
                    <View style={{ backgroundColor: '#f5f3ff', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 }}>
                      <Text style={{ fontSize: 10, fontWeight: '700', color: '#7c3aed' }}>
                        {vehicleClean}
                      </Text>
                    </View>
                  </View>

                  {/* 3-Column Metrics: Money • Time • Nutrition */}
                  <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
                    {/* Money Column */}
                    <View style={{
                      flex: 1,
                      backgroundColor: isCheaper ? '#ecfdf5' : '#f9fafb',
                      borderRadius: 8,
                      paddingVertical: 6,
                      paddingHorizontal: 4,
                      alignItems: 'center',
                      borderWidth: 1,
                      borderColor: isCheaper ? '#a7f3d0' : '#f3f4f6'
                    }}>
                      <Text style={{ fontSize: 9, fontWeight: '700', color: '#6b7280', textTransform: 'uppercase' }}>
                        💰 Money
                      </Text>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: '#111827', marginTop: 1 }}>
                        {cand.price} ETB
                      </Text>
                      <Text style={{
                        fontSize: 9,
                        fontWeight: '700',
                        marginTop: 1,
                        color: isCheaper ? '#059669' : (isSamePrice ? '#6b7280' : '#d97706')
                      }}>
                        {priceDeltaLabel}
                      </Text>
                    </View>

                    {/* Time Column */}
                    <View style={{
                      flex: 1,
                      backgroundColor: isFaster ? '#eff6ff' : '#f9fafb',
                      borderRadius: 8,
                      paddingVertical: 6,
                      paddingHorizontal: 4,
                      alignItems: 'center',
                      borderWidth: 1,
                      borderColor: isFaster ? '#bfdbfe' : '#f3f4f6'
                    }}>
                      <Text style={{ fontSize: 9, fontWeight: '700', color: '#6b7280', textTransform: 'uppercase' }}>
                        ⚡ Time
                      </Text>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: '#111827', marginTop: 1 }}>
                        {cand.totalTime} min
                      </Text>
                      <Text style={{
                        fontSize: 9,
                        fontWeight: '700',
                        marginTop: 1,
                        color: isFaster ? '#2563eb' : (isSameTime ? '#6b7280' : '#b45309')
                      }}>
                        {timeDeltaLabel}
                      </Text>
                    </View>

                    {/* Nutrition Column */}
                    <View style={{
                      flex: 1,
                      backgroundColor: '#faf5ff',
                      borderRadius: 8,
                      paddingVertical: 6,
                      paddingHorizontal: 4,
                      alignItems: 'center',
                      borderWidth: 1,
                      borderColor: '#ede9fe'
                    }}>
                      <Text style={{ fontSize: 9, fontWeight: '700', color: '#6b7280', textTransform: 'uppercase' }}>
                        🎯 Energy
                      </Text>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: '#111827', marginTop: 1 }}>
                        {scaledCalories} kcal
                      </Text>
                      <Text style={{ fontSize: 9, fontWeight: '700', color: '#7c3aed', marginTop: 1 }}>
                        {Math.round(scaledProtein)}g protein
                      </Text>
                    </View>
                  </View>

                  {/* Clean Action Button */}
                  <View style={{
                    backgroundColor: colors.black,
                    paddingVertical: 9,
                    borderRadius: 8,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6
                  }}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.white }}>
                      {isAmharic ? 'ለዚህ ምግብ ቀይር' : 'Swap to this Dish'}
                    </Text>
                    <Feather name="arrow-right" size={13} color={colors.white} />
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </Animated.View>
      </Pressable>
    </Modal>
  );
};

const FoodCard = ({ food, meal, onPress, onToggleEaten }) => {
  const { colors, isAmharic } = useGlobalContext();
  const st = getStyles(colors);
  const scale = useRef(new Animated.Value(1)).current;
  const spring = (v) => Animated.spring(scale, { toValue: v, tension: 300, friction: 20, useNativeDriver: true }).start();
  const vehicle = getEthiopianVehicle(food.name);

  const displayName = isAmharic
    ? food.name
    : (food.name || '')
        .replace(/[\u1200-\u137F]+/g, '')
        .replace(/\s*-\s*-\s*/g, ' - ')
        .replace(/\s*-\s*$/, '')
        .replace(/\(\s*\)/g, '')
        .replace(/\s+/g, ' ')
        .trim();

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable style={st.foodCard} onPress={() => onPress(food, meal)}
        onPressIn={() => spring(0.98)} onPressOut={() => spring(1)}>
        <View style={st.foodCardImg}>
          {food.image ? (
            <Image source={{ uri: food.image }} style={{ width: '100%', height: '100%', borderRadius: 22 }} resizeMode="cover" />
          ) : (
            <Text style={{ fontSize: 28 }}>{food.emoji}</Text>
          )}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={st.foodCardName}>{displayName}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
            <Text style={st.foodCardCal}>{food.calories} kcal</Text>
            <Text style={{ color: colors.borderStrong, fontSize: 10 }}>•</Text>
            <Text style={st.foodMacroChip}>P {food.protein}  C {food.carbs}  F {food.fat}</Text>
          </View>
          {vehicle && (
            <View style={{ marginTop: 4, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text style={{
                fontSize: 11,
                color: vehicle.type === 'staple' ? '#059669' : (vehicle.type === 'complete' || vehicle.type === 'paired_both' ? '#7c3aed' : '#d97706'),
                fontWeight: '700'
              }}>
                {vehicle.label}
              </Text>
            </View>
          )}
        </View>
        <Pressable
          style={{ padding: 8, paddingRight: 0 }}
          onPress={() => onToggleEaten(food.id)}>
          <Feather name={food.eaten ? 'check-circle' : 'circle'} size={24} color={food.eaten ? colors.success : colors.borderStrong} />
        </Pressable>
      </Pressable>
    </Animated.View>
  );
};

// ── Hydration Tracker ─────────────────────────────────────────────────────
const HydrationTracker = () => {
  const { colors, userContact } = useGlobalContext();
  const st = getStyles(colors);

  const [glasses, setGlasses] = useState(0);
  const [target, setTarget] = useState(8);
  const [loading, setLoading] = useState(true);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [saving, setSaving] = useState(false);

  // Factors
  const [factors, setFactors] = useState({
    creatine: false,
    salt: false,
    hot: false,
    active: false
  });

  const fillAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const waveAnim1 = useRef(new Animated.Value(0)).current;
  const waveAnim2 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(Animated.timing(waveAnim1, { toValue: 1, duration: 6000, useNativeDriver: false })).start();
    Animated.loop(Animated.timing(waveAnim2, { toValue: 1, duration: 4000, useNativeDriver: false })).start();
  }, []);

  const fetchHydrationData = async () => {
    try {
      // 1. Check local storage first for offline / instant factor retention
      const localCached = await AsyncStorage.getItem('@haiil_hydration_factors');
      let localFactors = localCached ? JSON.parse(localCached) : null;

      let weight = 70;
      let hFactors = localFactors || [];
      let currentMl = 0;

      if (userContact) {
        try {
          const res = await fetchWithFailover(`/members/mobile-profile/${userContact}`);
          if (res.ok) {
            const data = await res.json();
            weight = data.stats?.weight || 70;
            if (!localFactors && data.stats?.hydrationFactors) {
              hFactors = data.stats.hydrationFactors;
            }
            currentMl = data.stats?.todayHydrationMl || 0;
          }
        } catch (netErr) { }
      }

      // Update local toggles
      const f = {
        creatine: hFactors.includes('creatine'),
        salt: hFactors.includes('salt'),
        hot: hFactors.includes('hot'),
        active: hFactors.includes('active')
      };
      setFactors(f);

      // Calculate Target ML
      let baseMl = weight * 35;
      if (f.creatine) baseMl += 750;
      if (f.salt) baseMl += 500;
      if (f.hot) baseMl += 500;
      if (f.active) baseMl += 500;

      setGlasses(Math.floor(currentMl / 250));
      setTarget(Math.ceil(baseMl / 250));
      setLoading(false);
    } catch (err) {
      console.warn('Failed to load hydration', err);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHydrationData();
  }, [userContact]);

  useEffect(() => {
    Animated.spring(fillAnim, { toValue: target > 0 ? (glasses / target) : 0, tension: 60, friction: 10, useNativeDriver: false }).start();
  }, [glasses, target]);

  const saveFactors = async () => {
    setSaving(true);
    const selected = Object.keys(factors).filter(k => factors[k]);
    try {
      // Save locally to AsyncStorage immediately - 100% reliable and zero 404
      await AsyncStorage.setItem('@haiil_hydration_factors', JSON.stringify(selected));

      if (userContact) {
        await fetchWithFailover(`/members/mobile-profile/${userContact}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ hydration_factors: selected })
        }).catch(() => { });
      }

      await fetchHydrationData(); // Recalculate target
    } catch (err) {
      console.warn(err);
    }
    setSaving(false);
    setSettingsVisible(false);
  };

  const spin1 = waveAnim1.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const spin2 = waveAnim2.interpolate({ inputRange: [0, 1], outputRange: ['360deg', '0deg'] });
  const waveTranslateY = fillAnim.interpolate({ inputRange: [0, 1], outputRange: [220, 0] });

  const add = async () => {
    if (glasses >= target) return;
    setGlasses(g => g + 1); // Optimistic UI update

    try {
      await fetchWithFailover(`/members/hydration/log/${userContact}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount_ml: 250 })
      });
    } catch (err) {
      console.warn('Failed to log hydration', err);
      setGlasses(g => g - 1); // Revert on failure
    }
  };

  const fillH = fillAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <Animated.View style={{ flex: 1, transform: [{ scale: scaleAnim }] }}>
      <Pressable
        style={{ backgroundColor: colors.white, borderRadius: Radius.xxl, padding: Spacing.lg, flex: 1, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}
        onPressIn={() => Animated.spring(scaleAnim, { toValue: 0.96, tension: 300, friction: 20, useNativeDriver: true }).start()}
        onPressOut={() => Animated.spring(scaleAnim, { toValue: 1, tension: 300, friction: 20, useNativeDriver: true }).start()}
        onPress={add}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.sm }}>
          <Text style={{ fontSize: Typography.xs, fontWeight: '800', color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 1 }}>Hydration</Text>
          <Pressable onPress={() => setSettingsVisible(true)} hitSlop={15}>
            <Feather name="settings" size={16} color={colors.textMuted} />
          </Pressable>
        </View>

        <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 200, backgroundColor: 'transparent', zIndex: -1 }}>
          <Animated.View style={{
            position: 'absolute', bottom: -120, left: -70, width: 300, height: 300,
            backgroundColor: colors.info, opacity: 0.05, borderRadius: 140,
            transform: [{ translateY: waveTranslateY }, { rotate: spin1 }]
          }} />
          <Animated.View style={{
            position: 'absolute', bottom: -120, left: -60, width: 300, height: 300,
            backgroundColor: colors.info, opacity: 0.08, borderRadius: 130,
            transform: [{ translateY: waveTranslateY }, { rotate: spin2 }]
          }} />
        </View>

        {loading ? (
          <ActivityIndicator size="small" color={colors.info} style={{ marginVertical: 20 }} />
        ) : (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', marginBottom: Spacing.sm }}>
              <Text style={{ fontSize: 36, fontWeight: '900', color: colors.black, letterSpacing: -1 }}>{glasses}</Text>
              <Text style={{ fontSize: Typography.sm, color: colors.textMuted, fontWeight: '700', marginLeft: 4 }}>/ {target}</Text>
            </View>
            <View style={{ height: 6, backgroundColor: colors.bgSecondary, borderRadius: 3, overflow: 'hidden', marginBottom: Spacing.md }}>
              <Animated.View style={{ width: fillH, height: '100%', backgroundColor: colors.info, borderRadius: 3 }} />
            </View>
            <Text style={{ fontSize: Typography.xs, color: colors.textMuted, fontWeight: '600' }}>{glasses * 250}ml consumed</Text>
            <Text style={{ fontSize: Typography.xs, color: colors.info, fontWeight: '700', marginTop: 4 }}>+ Tap to log</Text>
          </>
        )}
      </Pressable>

      <Modal transparent visible={settingsVisible} animationType="fade">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ backgroundColor: colors.bg, width: '85%', borderRadius: Radius.xl, padding: Spacing.xl, ...Shadow.lg }}>
            <Text style={{ fontSize: Typography.lg, fontWeight: 'bold', color: colors.textPrimary, marginBottom: Spacing.md }}>Hydration Factors</Text>

            {[
              { key: 'creatine', label: 'Taking Creatine', sub: '+750ml' },
              { key: 'salt', label: 'Salty Diet', sub: '+500ml' },
              { key: 'hot', label: 'Hot Climate', sub: '+500ml' },
              { key: 'active', label: 'High Activity / Sweat', sub: '+500ml' },
            ].map(f => (
              <View key={f.key} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: Spacing.sm }}>
                <View>
                  <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>{f.label}</Text>
                  <Text style={{ color: colors.info, fontSize: Typography.xs }}>{f.sub}</Text>
                </View>
                <Switch
                  value={factors[f.key]}
                  onValueChange={(val) => setFactors({ ...factors, [f.key]: val })}
                  trackColor={{ true: colors.info }}
                />
              </View>
            ))}

            <View style={{ flexDirection: 'row', gap: Spacing.md, marginTop: Spacing.xl }}>
              <HaiilButton title="Cancel" variant="outline" onPress={() => setSettingsVisible(false)} style={{ flex: 1 }} />
              <HaiilButton title="Save" loading={saving} onPress={saveFactors} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </Animated.View>
  );
};

const RecoveryWidget = () => {
  const { colors } = useGlobalContext();
  const st = getStyles(colors);
  return (
    <View style={{ backgroundColor: colors.charcoal, borderRadius: Radius.xxl, padding: Spacing.lg, flex: 1, overflow: 'hidden', justifyContent: 'space-between' }}>
      <Text style={{ fontSize: Typography.xs, fontWeight: '800', color: 'rgba(255,255,255,0.6)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: Spacing.sm }}>Recovery</Text>
      <View style={{ alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.1)', padding: 10, borderRadius: 14, marginBottom: Spacing.sm }}>
        <Feather name="moon" size={20} color={colors.white} />
      </View>
      <Text style={{ fontSize: Typography.sm, color: colors.white, fontWeight: '600', lineHeight: 20 }}>Target 8 hrs sleep for optimal synthesis.</Text>
    </View>
  );
};

// ── Delivery Modal ─────────────────────────────────────────────────────────
const DeliveryModal = ({ visible, items, periodName, onClose, onCashCheckout, onChapaCheckout }) => {
  const { colors } = useGlobalContext();
  const st = getStyles(colors);
  const [step, setStep] = useState('cart'); // cart | location | payment
  const [locType, setLocType] = useState('gym'); // gym | custom
  const [address, setAddress] = useState('');
  const [method, setMethod] = useState('chapa');
  const slideY = useRef(new Animated.Value(700)).current;

  useEffect(() => {
    if (visible) {
      setStep('cart');
      Animated.spring(slideY, { toValue: 0, tension: 80, friction: 14, useNativeDriver: true }).start();
    } else {
      slideY.setValue(700);
    }
  }, [visible]);

  const confirmOrder = () => {
    if (method === 'cash') {
      onCashCheckout(total, address, locType);
    } else if (method === 'chapa') {
      onChapaCheckout(total, address, locType);
    }
  };

  if (!items || items.length === 0) return null;

  const subtotal = items.reduce((s, f) => s + f.price, 0);
  const deliveryFee = locType === 'gym' ? 0 : 50;
  const total = subtotal + deliveryFee;

  const paymentMethods = [
    { id: 'chapa', label: 'Chapa', emoji: '💳' },
    { id: 'cash', label: 'Cash', emoji: '💵' },
  ];

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <Pressable style={st.overlay} onPress={onClose}>
        <Animated.View style={[st.deliverySheet, { transform: [{ translateY: slideY }] }]}>
          <Pressable style={{ flex: 1 }}>
            <View style={st.handle} />
            <Text style={st.deliveryTitle}>
              {step === 'cart' ? <><FontAwesome5 name="shopping-cart" size={20} /> {periodName} Order</> :
                step === 'location' ? <><FontAwesome5 name="map-marker-alt" size={20} /> Where to deliver?</> :
                  step === 'payment' ? <><FontAwesome5 name="credit-card" size={20} /> Payment</> : <><FontAwesome5 name="biking" size={20} /> Live Tracking</>}
            </Text>

            {step === 'cart' && (
              <ScrollView showsVerticalScrollIndicator={false}>
                {items.map((food, i) => (
                  <View key={`${food.id}-${i}`} style={st.deliveryItem}>
                    <View style={st.deliveryItemImg}><Text style={{ fontSize: 36 }}>{food.emoji}</Text></View>
                    <View style={{ flex: 1 }}>
                      <Text style={st.deliveryItemName}>{food.name}</Text>
                      <Text style={st.deliveryItemSub}>{food.calories} kcal</Text>
                    </View>
                    <Text style={st.deliveryItemPrice}>{food.price} ETB</Text>
                  </View>
                ))}
                <Divider />
                <View style={st.summaryRows}>
                  <View style={st.summaryRow}><Text style={st.summaryKey}>Subtotal</Text><Text style={st.summaryVal}>{subtotal} ETB</Text></View>
                </View>
                <HaiilButton title="Choose Delivery Location →" onPress={() => setStep('location')} style={{ marginTop: Spacing.lg, marginBottom: 40 }} />
              </ScrollView>
            )}

            {step === 'location' && (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={st.locTabs}>
                  <Pressable style={[st.locTab, locType === 'gym' && st.locTabActive]} onPress={() => setLocType('gym')}>
                    <Text style={[st.locTabText, locType === 'gym' && st.locTabTextActive]}><FontAwesome5 name="dumbbell" size={14} /> To Gym</Text>
                  </Pressable>
                  <Pressable style={[st.locTab, locType === 'custom' && st.locTabActive]} onPress={() => setLocType('custom')}>
                    <Text style={[st.locTabText, locType === 'custom' && st.locTabTextActive]}><FontAwesome5 name="map-marker-alt" size={14} /> Custom</Text>
                  </Pressable>
                </View>

                {locType === 'gym' ? (
                  <HaiilCard style={{ marginTop: Spacing.sm, borderColor: colors.black, borderWidth: 1 }}>
                    <Text style={{ fontWeight: 'bold' }}>Iron Wolf Fitness (Free Delivery)</Text>
                    <Text style={{ color: colors.textMuted, marginTop: 4 }}>Your meal will be waiting at the reception.</Text>
                  </HaiilCard>
                ) : (
                  <>
                    <View style={{ marginTop: Spacing.sm }}>
                      <Text style={{ fontWeight: 'bold', fontSize: Typography.md, marginBottom: 8, color: colors.textSecondary }}>Delivery Details</Text>
                      <TextInput
                        style={[st.addrInput, { textAlignVertical: 'top' }]}
                        value={address}
                        onChangeText={setAddress}
                        placeholder="e.g. Bole Sub-city, Woreda 03, House No. 123, near XYZ building..."
                        placeholderTextColor={colors.textMuted}
                        multiline
                      />
                      <Text style={{ color: colors.textMuted, fontSize: Typography.xs, marginTop: 8, fontStyle: 'italic' }}>
                        Please provide accurate details (street name, building, floor, etc.) so our driver can easily find you.
                      </Text>
                    </View>
                  </>
                )}

                <Divider />
                <View style={st.summaryRows}>
                  <View style={st.summaryRow}><Text style={st.summaryKey}>Subtotal</Text><Text style={st.summaryVal}>{subtotal} ETB</Text></View>
                  <View style={st.summaryRow}><Text style={st.summaryKey}>Delivery Fee</Text><Text style={st.summaryVal}>{deliveryFee} ETB</Text></View>
                  <View style={st.summaryRow}><Text style={st.summaryKeyBold}>Total</Text><Text style={st.summaryKeyBold}>{total} ETB</Text></View>
                </View>

                <HaiilButton
                  title="Proceed to Payment →"
                  onPress={() => {
                    if (locType === 'custom' && !address.trim()) {
                      alert('Please enter your custom delivery address to proceed.');
                      return;
                    }
                    setStep('payment');
                  }}
                  style={{ marginTop: Spacing.xl, marginBottom: 40 }}
                />
              </ScrollView>
            )}

            {step === 'payment' && (
              <ScrollView showsVerticalScrollIndicator={false}>
                <Text style={st.payAmount}>{total} ETB</Text>
                <View style={st.methodGrid}>
                  {paymentMethods.map(m => (
                    <Pressable key={m.id} style={[st.methodCard, method === m.id && st.methodActive]} onPress={() => setMethod(m.id)}>
                      <Text style={st.methodEmoji}>{m.emoji}</Text>
                      <Text style={[st.methodLabel, method === m.id && { color: colors.white }]}>{m.label}</Text>
                    </Pressable>
                  ))}
                </View>
                <HaiilButton
                  title={`Continue with ${paymentMethods.find(m => m.id === method)?.label} →`}
                  onPress={confirmOrder}
                  style={{ marginTop: Spacing.xl, marginBottom: 40 }}
                />
              </ScrollView>
            )}

          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
};

// ── NUTRITION SCREEN ──────────────────────────────────────────────────────
export const NutritionScreen = ({ navigation }) => {
  const { colors, userContact } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  const { showNotification } = useNotification();
  const [meals, setMeals] = useState([]);
  const [loadingMeals, setLoadingMeals] = useState(true);
  const [planTargets, setPlanTargets] = useState({ calories: 2500, protein: 135, carbs: 340, fat: 65 });
  const [supplements, setSupplements] = useState([]);
  const [activePeriod, setActivePeriod] = useState('Breakfast');
  const [selectedFood, setSelectedFood] = useState(null);
  const [selectedMeal, setSelectedMeal] = useState(null);
  const [foodVisible, setFoodVisible] = useState(false);
  const [detailedFood, setDetailedFood] = useState(null);
  const [loadingFood, setLoadingFood] = useState(false);

  // Smart Swap State (Money • Nutrition • Time)
  const [smartSwapVisible, setSmartSwapVisible] = useState(false);
  const [smartSwapFood, setSmartSwapFood] = useState(null);
  const [smartSwapMeal, setSmartSwapMeal] = useState(null);

  const handleOpenSmartSwap = (foodItem, mealItem) => {
    setSmartSwapFood(foodItem);
    setSmartSwapMeal(mealItem);
    setFoodVisible(false);
    setSmartSwapVisible(true);
  };

  const handleSelectSwapAlternative = (candidate, targetFood, targetMeal) => {
    if (!candidate || !targetFood || !targetMeal) return;

    // Equal-Nutrition Proportional Scaling: strictly preserve target calories
    const targetCalories = targetFood.calories && targetFood.calories > 0 ? targetFood.calories : candidate.calories;
    const scale = targetCalories / candidate.calories;

    const finalCalories = Math.round(targetCalories);
    const finalProtein = Math.round(candidate.protein * scale * 10) / 10;
    const finalCarbs = Math.round(candidate.carbs * scale * 10) / 10;
    const finalFat = Math.round(candidate.fat * scale * 10) / 10;

    const priceDiff = candidate.price - (targetFood.price || 50);
    const savingsText = priceDiff < 0 ? `Saved ${Math.abs(priceDiff)} ETB` : (priceDiff === 0 ? 'Equal Cost' : `+${priceDiff} ETB`);

    setMeals(prevMeals => prevMeals.map(m => {
      if (m.period !== targetMeal.period) return m;
      return {
        ...m,
        items: m.items.map(it => {
          if (it.id !== targetFood.id) return it;
          return {
            ...it,
            name: candidate.name,
            calories: finalCalories,
            protein: finalProtein,
            carbs: finalCarbs,
            fat: finalFat,
            servingSize: candidate.portionName || it.servingSize,
            price: candidate.price,
            emoji: candidate.emoji,
            totalTime: candidate.totalTime,
            prepTime: candidate.prepTime,
            cookTime: candidate.cookTime,
            tags: ['Alternative Ethiopian Dish', candidate.category]
          };
        })
      };
    }));

    setSmartSwapVisible(false);
    showNotification(
      'Dish Swapped!',
      `Replaced with ${candidate.name} (${finalCalories} kcal) • 💰 ${savingsText} • ⚡ ${candidate.totalTime}m prep`,
      'success'
    );

    // Persist swap to PostgreSQL database
    try {
      const selectedDayObj = selectedDate ? new Date(selectedDate) : new Date();
      fetchWithFailover('/api/algorithm/swap', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contact: userContact,
          date: selectedDayObj,
          mealPeriod: targetMeal.period,
          oldFoodId: targetFood.id,
          oldFoodName: targetFood.name,
          newFood: {
            id: candidate.id,
            name: candidate.name,
            calories: finalCalories,
            protein: finalProtein,
            carbs: finalCarbs,
            fat: finalFat,
            servingSize: candidate.portionName,
            price: candidate.price,
            vehicleType: candidate.vehicleType || 'none'
          }
        })
      }).catch(err => console.warn('Could not persist swap:', err));
    } catch (e) {}
  };

  const [deliveryItems, setDeliveryItems] = useState([]);
  const [deliveryPeriod, setDeliveryPeriod] = useState('');
  const [deliveryVisible, setDeliveryVisible] = useState(false);

  const [chapaVisible, setChapaVisible] = useState(false);
  const [pendingOrderData, setPendingOrderData] = useState(null);

  const [dailyVisible, setDailyVisible] = useState(false);
  const [weeklyVisible, setWeeklyVisible] = useState(false);

  const { startDelivery } = useDelivery();
  const opacity = useRef(new Animated.Value(0)).current;

  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [userRestrictions, setUserRestrictions] = useState(['Halal', 'Fasting (Tsom)']);

  useEffect(() => {
    (async () => {
      try {
        const contact = await AsyncStorage.getItem('@haiil_user_contact') || userContact;
        if (contact) {
          const res = await fetchWithFailover(`/members/mobile-profile/${encodeURIComponent(contact)}`);
          if (res.ok) {
            const data = await res.json();
            const raw = data.stats?.restrictions || data.profile?.restrictions;
            if (Array.isArray(raw)) {
              setUserRestrictions(raw);
            }
          }
        }
      } catch (e) {}
    })();
  }, [userContact]);

  const weekDays = useMemo(() => {
    const days = [];
    const base = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const dayNum = String(d.getDate()).padStart(2, '0');
      const dateStr = `${y}-${m}-${dayNum}`;
      const dayName = i === 0 ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'short' });
      const dayNumber = d.getDate();
      days.push({ dateStr, dayName, dayNumber });
    }
    return days;
  }, []);

  const getEthiopianPortionDisplay = (name, quantity, rawPortion) => {
    const n = (name || '').toLowerCase().trim();
    const q = Math.round((quantity || 1) * 10) / 10;

    if (rawPortion && (
      rawPortion.toLowerCase().includes('injera') ||
      rawPortion.toLowerCase().includes('dabo') ||
      rawPortion.toLowerCase().includes('spoon') ||
      rawPortion.toLowerCase().includes('ladle') ||
      rawPortion.toLowerCase().includes('bowl') ||
      rawPortion.toLowerCase().includes('plate') ||
      rawPortion.toLowerCase().includes('cup') ||
      rawPortion.toLowerCase().includes('egg')
    )) {
      return rawPortion;
    }

    if (n.includes('injera') && !n.includes('fitfit') && !n.includes('firfir')) {
      if (q === 1) return '1 Teff Injera';
      if (q === 1.5) return '1.5 Teff Injeras';
      if (q === 2) return '2 Teff Injeras';
      return `${q} Teff Injeras`;
    }
    if (n.includes('dabo') || n.includes('bread') || n.includes('ambasha')) {
      if (q <= 1) return '1 Dabo (Bread)';
      return `${Math.round(q)} Dabo (Bread)`;
    }
    const isStew = n.includes('wot') || n.includes('wat') || n.includes('shiro') || 
                   n.includes('misir') || n.includes('kik') || n.includes('gomen') || 
                   n.includes('dinich') || n.includes('kikil');
    if (isStew) {
      if (q <= 1) return '1 big spoon (ladle / ጭልፋ)';
      if (q <= 1.5) return '1.5 big spoons (ladles / ጭልፋ)';
      return '2 big spoons (ladles / ጭልፋ)';
    }
    if (n.includes('tibs') || n.includes('kitfo') || n.includes('kurt')) {
      return q <= 1 ? '1 plate (portion)' : `${q} plates`;
    }
    if (n.includes('enkulal') || n.includes('egg')) {
      if (n.includes('firfir') || n.includes('fitfit')) {
        return q <= 1 ? '2 eggs Firfir (with 2 Dabo)' : '3 eggs Firfir (with 2 Dabo)';
      }
      const eggs = Math.round(q * 2) || 2;
      return `${eggs} Boiled Eggs (እንቁላል)`;
    }
    if (n.includes('ful') || n.includes('bakela')) {
      return '1 bowl (Served with 2 Dabo)';
    }
    if (n.includes('kinche') || n.includes('genfo')) {
      return q <= 1 ? '1 bowl (with butter)' : `${q} bowls (with butter)`;
    }
    if (n.includes('chechebsa')) {
      return '1 plate (with honey & butter)';
    }
    if (n.includes('tea') || n.includes('shay') || n.includes('coffee') || n.includes('buna')) {
      return '1 cup (Sini)';
    }
    if (n.includes('milk') || n.includes('ergo')) {
      return '1 cup / glass (250ml)';
    }
    if (n.includes('kolo') || n.includes('peanut')) {
      return '1 fistful (Efeign / እፍኝ)';
    }
    return `${q} portion${q !== 1 ? 's' : ''}`;
  };

  const getRealisticPrice = (name, quantity, calories) => {
    const lower = (name || '').toLowerCase();
    const q = quantity || 1;
    if (lower.includes('injera') && !lower.includes('firfir') && !lower.includes('fitfit')) return Math.round(25 * q);
    if (lower.includes('egg firfir') || lower.includes('enkulal firfir')) return Math.round(120 * q);
    if (lower.includes('egg') || lower.includes('enkulal')) return Math.round(20 * (q * 2));
    if (lower.includes('dabo') || lower.includes('bread')) return Math.round(15 * q);
    if (lower.includes('shiro')) return Math.round(105 * q);
    if (lower.includes('misir') || lower.includes('kik')) return Math.round(115 * q);
    if (lower.includes('ful') || lower.includes('bakela')) return Math.round(110 * q);
    if (lower.includes('kinche') || lower.includes('genfo')) return Math.round(75 * q);
    if (lower.includes('chechebsa')) return Math.round(140 * q);
    if (lower.includes('siga wot') || lower.includes('key wot') || lower.includes('doro wot')) return Math.round(240 * q);
    if (lower.includes('tibs')) return Math.round(300 * q);
    if (lower.includes('kitfo') || lower.includes('kurt')) return Math.round(430 * q);
    return Math.round(Math.max(50, (calories / 250) * 45 * q));
  };

  const processPlan = useCallback(async (data, targetDate = null) => {
    if (data.success && data.plan && data.plan.items) {
      const rawItems = data.plan.items;
      const effectiveDateStr = targetDate || selectedDate || data.plan.date || todayStr;

      // Retrieve cached eaten items for this date for instant offline & reload persistence
      let eatenSet = new Set();
      try {
        const storedEaten = await AsyncStorage.getItem(`@haiil_eaten_${effectiveDateStr}`);
        if (storedEaten) {
          const parsed = JSON.parse(storedEaten);
          if (Array.isArray(parsed)) eatenSet = new Set(parsed);
        }
      } catch (e) {}

      if (data.plan.totalCalories) {
        setPlanTargets({
          calories: Math.round(data.plan.totalCalories),
          protein: Math.round(data.plan.totalProtein || 135),
          carbs: Math.round(data.plan.totalCarbs || 340),
          fat: Math.round(data.plan.totalFat || 65)
        });
      }

      const uniqueMealTypes = [...new Set(rawItems.map(item => item.mealType?.toLowerCase() || 'other'))];

      const getLabel = (type) => {
        if (type === 'snack_1') return 'Morning Snack';
        if (type === 'snack_2') return 'Evening Snack';
        if (type === 'snack') return 'Snacks';
        return type.charAt(0).toUpperCase() + type.slice(1);
      };
      const emojis = { breakfast: '🍳', lunch: '🥗', dinner: '🥩', snack: '🥜', snack_1: '🍎', snack_2: '🥛', other: '🍽️' };
      const getEmoji = (type) => emojis[type] || '🍽️';

      const transformedMeals = uniqueMealTypes.map((type, i) => {
        let periodItems = rawItems.filter(item => (item.mealType?.toLowerCase() || 'other') === type);

        // 0. ETHIOPIAN FASTING / TSOM ENFORCEMENT (WEDNESDAY & FRIDAY):
        const activeDateStr = String(selectedDate || data.plan?.date || todayStr);
        const dateParts = activeDateStr.split('T')[0].split('-');
        let isPlanFastingDay = false;
        if (dateParts.length === 3) {
          const d = new Date(parseInt(dateParts[0], 10), parseInt(dateParts[1], 10) - 1, parseInt(dateParts[2], 10));
          isPlanFastingDay = d.getDay() === 3 || d.getDay() === 5;
        }

        const activeRestrictions = data.plan?.userRestrictions || userRestrictions || ['Halal', 'Fasting (Tsom)'];
        const userWantsTsom = (activeRestrictions || []).some(r => {
          const s = String(r).toLowerCase();
          return s.includes('tsom') || s.includes('fasting');
        });
        const isUserVegan = (activeRestrictions || []).some(r => {
          const s = String(r).toLowerCase();
          return s.includes('vegan') || s.includes('plant_based');
        });
        const shouldFast = isUserVegan || (userWantsTsom && isPlanFastingDay);

        if (shouldFast) {
          periodItems = periodItems.filter(item => {
            const fn = (item.foodName || '').toLowerCase();
            return !fn.includes('egg') && !fn.includes('enkulal') && !fn.includes('meat') && !fn.includes('siga') && !fn.includes('tibs') && !fn.includes('doro') && !fn.includes('ayib') && !fn.includes('cheese');
          });

          if (type === 'breakfast' && periodItems.length === 0) {
            periodItems = [{
              foodId: 'bf-kinche',
              foodName: 'Cracked Wheat Porridge (Kinche)',
              portionName: '2 bowls (350g)',
              quantity: 1,
              calories: 480,
              protein: 16,
              carbs: 82,
              fat: 8
            }];
          }
        }

        // 1. ETHIOPIAN CULTURAL BREAKFAST RULE:
        // Enkulal Firfir and Ful are standardly prepared and served WITH 2 Dabo.
        // Discard redundant standalone White Bread (Dabo) and fitfit items.
        if (type === 'breakfast') {
          const hasEggFirfirOrFul = periodItems.some(item => {
            const fn = (item.foodName || '').toLowerCase();
            return fn.includes('enkulal') || fn.includes('egg firfir') || fn.includes('scrambled') || fn.includes('ful');
          });

          if (hasEggFirfirOrFul) {
            periodItems = periodItems.filter(item => {
              const fn = (item.foodName || '').toLowerCase();
              const isSeparateBread = fn.includes('bread') || (fn.includes('dabo') && !fn.includes('enkulal') && !fn.includes('egg') && !fn.includes('ful'));
              const isSeparateFitfit = fn.includes('fitfit') && !fn.includes('chechebsa');
              return !isSeparateBread && !isSeparateFitfit;
            });

            periodItems = periodItems.map(item => {
              const fn = (item.foodName || '').toLowerCase();
              if ((fn.includes('enkulal') || fn.includes('egg')) && (fn.includes('firfir') || fn.includes('scrambled') || !fn.includes('qiqil'))) {
                return {
                  ...item,
                  foodName: 'Egg Firfir (Served with 2 Dabo)',
                  portionName: '1 plate (with 2 Dabo)',
                  calories: Math.max(item.calories, 540),
                  protein: Math.max(item.protein, 25),
                  carbs: Math.max(item.carbs, 64),
                  fat: Math.max(item.fat, 21),
                };
              }
              if (fn.includes('ful') || fn.includes('foul')) {
                return {
                  ...item,
                  foodName: 'Fava Bean Breakfast (Served with 2 Dabo)',
                  portionName: '1 bowl (with 2 Dabo)',
                  calories: Math.max(item.calories, 480),
                  protein: Math.max(item.protein, 20),
                  carbs: Math.max(item.carbs, 68),
                  fat: Math.max(item.fat, 14),
                };
              }
              return item;
            });
          } else {
            // Standalone plain bread check: Nobody eats dry white bread alone as a meal!
            const isLonePlainBread = periodItems.length > 0 && periodItems.every(item => {
              const fn = (item.foodName || '').toLowerCase();
              return fn.includes('bread') || fn.includes('dabo') || fn.includes('ambasha');
            });

            if (isLonePlainBread) {
              if (shouldFast) {
                // On fasting days: Porridge / Kinche with butter/oil
                periodItems = [{
                  id: periodItems[0].id || 'bf_kinche',
                  foodId: periodItems[0].foodId,
                  foodName: 'Cracked Wheat Porridge (Kinche / ቂንጬ)',
                  portionName: '1 bowl (with butter/oil)',
                  calories: 520,
                  protein: 18,
                  carbs: 85,
                  fat: 10,
                  quantity: 1
                }];
              } else {
                // On regular days: Authentic Egg Firfir served with 2 Dabo
                periodItems = [{
                  id: periodItems[0].id || 'bf_egg_firfir',
                  foodId: periodItems[0].foodId,
                  foodName: 'Egg Firfir (Served with 2 Dabo)',
                  portionName: '3 eggs Firfir (with 2 Dabo)',
                  calories: 560,
                  protein: 26,
                  carbs: 65,
                  fat: 22,
                  quantity: 1
                }];
              }
            }
          }
        }


        // 2. ETHIOPIAN CULTURAL LUNCH & DINNER RULE (NO INDEPENDENT INJERA):
        // In Ethiopian dining culture, Injera is NEVER served or eaten as an independent food dish.
        // It is the foundational platter on which stews (Wot) and greens (Gomen) are served.
        // If an independent Injera item exists, absorb its calories/macros into the main stew
        // and eliminate the standalone Injera food card.
        if (type === 'lunch' || type === 'dinner') {
          const isPlainInjera = (fn) => {
            const l = (fn || '').toLowerCase().trim();
            return (l === 'injera' || l.includes('plain injera') || l.includes('injera (teff)') || l.includes('staple traditional bread')) &&
              !l.includes('fitfit') && !l.includes('firfir') && !l.includes('sauce');
          };

          const injeraIdx = periodItems.findIndex(it => isPlainInjera(it.foodName));
          if (injeraIdx !== -1) {
            const injeraItem = periodItems[injeraIdx];
            let primaryStew = periodItems.find(it => {
              const l = (it.foodName || '').toLowerCase();
              return !isPlainInjera(it.foodName) &&
                (l.includes('wot') || l.includes('wat') || l.includes('tibs') || l.includes('shiro') ||
                  l.includes('misir') || l.includes('kik') || l.includes('bakela') || l.includes('stew') ||
                  l.includes('chicken') || l.includes('meat') || l.includes('siga') || l.includes('doro'));
            }) || periodItems.find(it => !isPlainInjera(it.foodName));

            if (primaryStew) {
              primaryStew.calories = Math.round(primaryStew.calories + injeraItem.calories);
              primaryStew.protein = Math.round((primaryStew.protein + injeraItem.protein) * 10) / 10;
              primaryStew.carbs = Math.round((primaryStew.carbs + injeraItem.carbs) * 10) / 10;
              primaryStew.fat = Math.round((primaryStew.fat + injeraItem.fat) * 10) / 10;

              const cleanName = primaryStew.foodName
                .replace(/\s*\(Served with Injera\)/gi, '')
                .replace(/\s*በእንጀራ/gi, '')
                .trim();
              primaryStew.foodName = `${cleanName} (Served with Injera)`;
              primaryStew.portionName = `1 plate (with 2 Teff Injeras)`;

              // Remove the independent Injera card!
              periodItems.splice(injeraIdx, 1);
            }
          }
        }

        
        // Clean out any lingering Amharic suffixes from database strings for a smooth English UI
        periodItems = periodItems.map(item => {
          let fn = item.foodName || '';
          if (/[\u1200-\u137F]/.test(fn)) {
            fn = fn
              .replace(/[\u1200-\u137F]+/g, '')
              .replace(/\s*-\s*-\s*/g, ' - ')
              .replace(/\s*-\s*\(/g, ' (')
              .replace(/\(\s*\)/g, '')
              .replace(/\s+-\s*$/g, '')
              .replace(/\s+/g, ' ')
              .trim();
          }
          return { ...item, foodName: fn };
        });

        // 3. SMART MEAL ITEM DEDUPLICATION (ZERO DUPLICATE CARDS):
        // If any meal has duplicated food items (e.g. double Kolo or double sides),
        // merge their quantities into a single clean item so no duplicate cards appear.
        const seenFoods = new Map();
        const dedupedItems = [];

        for (const item of periodItems) {
          const lowerName = (item.foodName || '').toLowerCase().trim();
          // Key on foodId or normalized food name
          const key = item.foodId || lowerName.split(' - ')[0].trim();

          if (seenFoods.has(key)) {
            const existing = seenFoods.get(key);
            // Merge quantities & macros into the first instance
            existing.quantity = Math.round((existing.quantity + (item.quantity || 1)) * 10) / 10;
            existing.calories = Math.round(existing.calories + (item.calories || 0));
            existing.protein = Math.round((existing.protein + (item.protein || 0)) * 10) / 10;
            existing.carbs = Math.round((existing.carbs + (item.carbs || 0)) * 10) / 10;
            existing.fat = Math.round((existing.fat + (item.fat || 0)) * 10) / 10;
            existing.portionName = `${existing.quantity}x servings`;
            continue; // Suppress the duplicate card
          }

          // Clone to avoid mutating original
          const cloned = { ...item };
          seenFoods.set(key, cloned);
          dedupedItems.push(cloned);
        }
        periodItems = dedupedItems;

        return {
          id: `meal_gen_${i}`,
          period: getLabel(type),
          emoji: getEmoji(type),
          time: '12:00', // Time is cosmetic for now
          items: periodItems.map((item, idx) => {
            const cleanFn = (item.foodName || '').split('(')[0].split('-')[0].trim();
            const itemId = item.id || item.foodId || `${type}_item_${idx}`;
            const isEaten = Boolean(
              item.isEaten === true ||
              item.eaten === true ||
              (item.id && eatenSet.has(item.id)) ||
              (itemId && eatenSet.has(itemId)) ||
              (item.foodId && eatenSet.has(item.foodId)) ||
              (item.foodName && eatenSet.has(item.foodName)) ||
              (cleanFn && eatenSet.has(cleanFn)) ||
              (cleanFn && eatenSet.has(cleanFn.toLowerCase()))
            );

            return {
              id: itemId,
              foodId: item.foodId,
              name: item.foodName,
              calories: Math.round(item.calories),
              protein: Math.round(item.protein),
              carbs: Math.round(item.carbs),
              fat: Math.round(item.fat),
              servingSize: getEthiopianPortionDisplay(item.foodName, item.quantity, item.portionName),
              emoji: '🍲',
              image: item.imageUrl,
              tags: ['AI Plan'],
              liked: null,
              eaten: isEaten,
              deliverable: true,
              price: getRealisticPrice(item.foodName, item.quantity, item.calories)
            };
          })
        };
      });

      setMeals(transformedMeals);
      if (transformedMeals.length > 0) {
        setActivePeriod(transformedMeals[0].period);
      }
    } else {
      console.log('[Nutrition] No meal plan available:', data?.message || 'Unknown reason');
      setMeals([]);
    }
  }, []);

  const loadPlanForDate = useCallback(async (targetDate) => {
    setLoadingMeals(true);
    try {
      const contact = await AsyncStorage.getItem('@haiil_user_contact');
      const q = new URLSearchParams();
      if (contact) q.append('phone', contact);
      if (targetDate) q.append('date', targetDate);

      if (targetDate === todayStr) {
        const cached = await AsyncStorage.getItem('@haiil_nutrition_today');
        if (cached) {
          try {
            const parsed = JSON.parse(cached);
            const items = parsed.plan?.items || [];
            // Invalidate cache if it contains duplicate foods (e.g. double kolo) or invalid values
            const foodNames = items.map(it => (it.foodName || '').toLowerCase());
            const hasDuplicates = new Set(foodNames).size !== foodNames.length;
            const hasOldSeparateBreadWithEgg = items.some(i => (i.foodName || '').toLowerCase().includes('bread')) &&
              items.some(i => (i.foodName || '').toLowerCase().includes('firfir'));
            const dateParts = String(targetDate || todayStr).split('-');
            let isTargetFasting = false;
            if (dateParts.length === 3) {
              const d = new Date(parseInt(dateParts[0], 10), parseInt(dateParts[1], 10) - 1, parseInt(dateParts[2], 10));
              isTargetFasting = d.getDay() === 3 || d.getDay() === 5;
            }
            const hasEggOnFastingDay = isTargetFasting && items.some(i => (i.foodName || '').toLowerCase().includes('egg') || (i.foodName || '').toLowerCase().includes('enkulal'));

            const isInvalid = !parsed.plan || parsed.plan?.totalCalories > 3500 ||
              items.some(i => (i.foodName || '').toLowerCase().includes('raw')) ||
              hasDuplicates || hasOldSeparateBreadWithEgg || hasEggOnFastingDay;

            if (!isInvalid) {
              await processPlan(parsed, targetDate);
            } else {
              await AsyncStorage.removeItem('@haiil_nutrition_today');
            }
          } catch (e) { }
        }
      }

      let res = await fetchWithFailover(`/nutrition/plan?${q.toString()}`);
      let data = await res.json();

      if (data.success && !data.plan && targetDate === todayStr) {
        console.log('[Nutrition] No plan found, triggering generation...');
        try {
          const genBody = contact ? { phone: contact } : {};
          await fetchWithFailover('/nutrition/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(genBody)
          });
          res = await fetchWithFailover(`/nutrition/plan?${q.toString()}`);
          data = await res.json();
        } catch (genErr) {
          console.warn('[Nutrition] Auto-generation failed:', genErr);
        }
      }

      if (data.success && data.plan) {
        if (targetDate === todayStr) {
          await AsyncStorage.setItem('@haiil_nutrition_today', JSON.stringify(data));
        }
        await processPlan(data, targetDate);
      }
    } catch (err) {
      console.error('Failed to load AI meal plan', err);
    } finally {
      setLoadingMeals(false);
    }
  }, [todayStr, processPlan]);

  useEffect(() => {
    loadPlanForDate(selectedDate);
  }, [selectedDate, loadPlanForDate]);

  useEffect(() => {
    Animated.timing(opacity, {
      toValue: 1,
      duration: 500,
      useNativeDriver: true
    }).start();

    // Fetch supplement products from marketplace API
    fetchWithFailover('/market/products?category=Supplements&isB2BOnly=false')
      .then(res => res.json())
      .then(data => {
        const supps = data.filter(p => p.category && p.category.toLowerCase().includes('supplement'));
        setSupplements(supps.length > 0 ? supps : data);
      })
      .catch(err => console.log('Marketplace error in Nutrition:', err));
  }, []);

  const handleSwapFood = async (foodToSwap, mealObj) => {
    if (!foodToSwap || !mealObj) return;
    const lower = (foodToSwap.name || '').toLowerCase();

    const isBreakfast = (mealObj.period || '').toLowerCase().includes('breakfast');
    const isSide = lower.includes('gomen') || lower.includes('salata') || lower.includes('tikil') || lower.includes('cabbage') || (foodToSwap.calories < 120 && !isBreakfast);

    // Check if selected date is a Fasting (Tsom) day (Wednesday=3, Friday=5)
    const activeDateObj = selectedDate ? new Date(selectedDate) : new Date();
    const isFastingDay = activeDateObj.getDay() === 3 || activeDateObj.getDay() === 5;

    let pick = null;

    // 1. Fetch dynamic alternatives from PostgreSQL database
    try {
      const targetFoodId = foodToSwap.foodId || foodToSwap.id || '';
      const res = await fetchWithFailover(`/nutrition/swap-alternatives?mealPeriod=${encodeURIComponent(mealObj.period || 'lunch')}&foodId=${encodeURIComponent(targetFoodId)}&contact=${encodeURIComponent(userContact || '')}&date=${encodeURIComponent(selectedDate || '')}`);
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.alternatives) && data.alternatives.length > 0) {
          const choices = data.alternatives.filter(c => !c.name.toLowerCase().includes(lower.split(' ')[0]));
          pick = choices[Math.floor(Math.random() * choices.length)] || data.alternatives[0];
        }
      }
    } catch (e) {
      console.log('Swap alternatives query fallback:', e.message);
    }

    // 2. Calibrated fallback pool if offline
    if (!pick) {
      let breakfastAlternatives = [
        { name: 'Egg Firfir (Served with 2 Dabo)', calories: 540, protein: 25.5, carbs: 64, fat: 21, price: 55, emoji: '🍳', portionName: '1 plate (with 2 Dabo)' },
        { name: 'Fava Bean Breakfast (Served with 2 Dabo)', calories: 480, protein: 20, carbs: 68, fat: 10, price: 50, emoji: '🧆', portionName: '1 bowl (with 2 Dabo)' },
        { name: 'Teff Injera Fitfit', calories: 480, protein: 18, carbs: 75, fat: 12, price: 45, emoji: '🫓', portionName: '2 plates (300g)' },
        { name: 'Cracked Wheat Porridge (Kinche)', calories: 480, protein: 16, carbs: 82, fat: 8, price: 40, emoji: '🥣', portionName: '2 bowls (350g)' },
        { name: 'Chechebsa (Kita Firfir)', calories: 500, protein: 15, carbs: 78, fat: 16, price: 45, emoji: '🥞', portionName: '1 large plate' },
      ];

      if (isFastingDay) {
        breakfastAlternatives = breakfastAlternatives.filter(b => !b.name.toLowerCase().includes('egg'));
      }

      const stewAlternativesWithInjera = [
        { name: 'Shiro Wot (Served with Injera)', calories: 550, protein: 24, carbs: 84, fat: 13, price: 55, emoji: '🍲', portionName: '1 plate (with 2 Injeras)' },
        { name: 'Red Lentil Stew (Served with Injera)', calories: 520, protein: 28, carbs: 82, fat: 9, price: 55, emoji: '🍲', portionName: '1 plate (with 2 Injeras)' },
        { name: 'Yellow Split Pea Stew (Served with Injera)', calories: 530, protein: 27, carbs: 90, fat: 7, price: 50, emoji: '🍲', portionName: '1 plate (with 2 Injeras)' },
        { name: 'Fava Bean Stew (Served with Injera)', calories: 480, protein: 25, carbs: 76, fat: 8, price: 55, emoji: '🍲', portionName: '1 plate (with 2 Injeras)' },
      ];

      const sideAlternatives = [
        { name: 'Collard Greens Stew (Gomen Wot)', calories: 75, protein: 4, carbs: 10, fat: 2, price: 25, emoji: '🥬', portionName: '1 cup' },
        { name: 'Fresh Ethiopian Salad (Timatim Salata)', calories: 50, protein: 2, carbs: 8, fat: 1, price: 25, emoji: '🥗', portionName: '1 bowl' },
        { name: 'Cabbage & Carrot Stew (Tikil Gomen)', calories: 85, protein: 3, carbs: 12, fat: 3, price: 25, emoji: '🥬', portionName: '1 bowl' },
        { name: 'Green Bean Stew (Fosoliya Wot)', calories: 75, protein: 3, carbs: 11, fat: 2, price: 25, emoji: '🍲', portionName: '1 ladle' },
      ];

      let pool = isBreakfast
        ? breakfastAlternatives
        : (isSide ? sideAlternatives : stewAlternativesWithInjera);

      const choices = pool.filter(c => !c.name.toLowerCase().includes(lower.split(' ')[0]));
      pick = choices[Math.floor(Math.random() * choices.length)] || pool[0];
    }

    // EQUAL-NUTRITION SCALING:
    // Strictly preserve targetCalories so swapping a dish NEVER decreases the user's daily budget!
    const targetCalories = foodToSwap.calories && foodToSwap.calories > 0 ? foodToSwap.calories : pick.calories;
    const scale = targetCalories / pick.calories;

    const finalCalories = Math.round(targetCalories);
    const finalProtein = Math.round(pick.protein * scale * 10) / 10;
    const finalCarbs = Math.round(pick.carbs * scale * 10) / 10;
    const finalFat = Math.round(pick.fat * scale * 10) / 10;

    setMeals(prevMeals => prevMeals.map(m => {
      if (m.period !== mealObj.period) return m;
      return {
        ...m,
        items: m.items.map(it => {
          if (it.id !== foodToSwap.id) return it;
          return {
            ...it,
            foodId: pick.food_id || it.foodId || it.id,
            name: pick.name,
            calories: finalCalories,
            protein: finalProtein,
            carbs: finalCarbs,
            fat: finalFat,
            servingSize: pick.portionName || it.servingSize,
            price: pick.price,
            emoji: pick.emoji || '🍲',
            tags: ['Alternative Ethiopian Dish']
          };
        })
      };
    }));

    setFoodVisible(false);
    showNotification('Dish Swapped!', `Replaced with ${pick.name} (${finalCalories} kcal)`, 'success');

    // Persist quick swap to PostgreSQL database with exact date string
    try {
      const targetDateStr = selectedDate || new Date().toISOString().split('T')[0];
      fetchWithFailover('/api/algorithm/swap', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contact: userContact,
          date: targetDateStr,
          mealPeriod: mealObj.period,
          oldFoodId: foodToSwap.id,
          oldFoodName: foodToSwap.name,
          newFood: {
            foodId: pick.food_id || foodToSwap.foodId || foodToSwap.id,
            name: pick.name,
            calories: finalCalories,
            protein: finalProtein,
            carbs: finalCarbs,
            fat: finalFat,
            servingSize: pick.portionName,
            price: pick.price,
            vehicleType: pick.vehicleType || 'none'
          }
        })
      }).catch(err => console.warn('Could not persist quick swap:', err));
    } catch (e) {}
  };

  const handleFoodPress = async (food, meal) => {
    setSelectedFood(food);
    setSelectedMeal(meal);
    setDetailedFood(null);
    setLoadingFood(true);
    setFoodVisible(true);

    try {
      const fetchId = food.foodId || food.id;
      const res = await fetchWithFailover(`/nutrition/foods/${fetchId}`);
      if (res && res.ok) {
        const data = await res.json();
        if (data.success && data.food) {
          setDetailedFood(data.food);
          return;
        }
      }
    } catch (err) {
      console.log('Error fetching detailed food', err);
    } finally {
      setDetailedFood(prev => prev || {
        food_id: food.foodId || food.id,
        name: food.name,
        portion_name: food.servingSize || food.portionName,
        calories_kcal: food.calories,
        protein_g: food.protein,
        carbs_g: food.carbs,
        fat_g: food.fat,
        image_url: food.image || food.imageUrl,
        vehicle_type: food.vehicleType || 'none',
        category_name: 'Meal Item'
      });
      setLoadingFood(false);
    }
  };
  const handleLike = async id => {
    setMeals(ms => ms.map(m => ({ ...m, items: m.items.map(f => f.id === id ? { ...f, liked: true } : f) })));
    const meal = meals.find(m => m.items.some(f => f.id === id));
    if (meal) {
      const food = meal.items.find(f => f.id === id);
      try {
        const fetchId = food.foodId || food.id;
        await fetchWithFailover('/nutrition/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ foodId: fetchId, action: 'like' })
        });
      } catch (e) { }
    }
  };

  const handleDislike = async id => {
    setMeals(ms => ms.map(m => ({ ...m, items: m.items.map(f => f.id === id ? { ...f, liked: false } : f) })));
    const meal = meals.find(m => m.items.some(f => f.id === id));
    if (meal) {
      const food = meal.items.find(f => f.id === id);
      try {
        const fetchId = food.foodId || food.id;
        await fetchWithFailover('/nutrition/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ foodId: fetchId, action: 'dislike' })
        });
      } catch (e) { }
    }
  };
  const handleToggleEaten = async (id) => {
    // 0. Synchronously find the target food and its new state from current meals state
    let targetFood = null;
    let targetMealObj = null;
    let nextEatenState = false;

    for (const m of meals) {
      const found = m.items?.find(f => f.id === id || f.foodId === id || f.name === id);
      if (found) {
        targetFood = found;
        targetMealObj = m;
        nextEatenState = !found.eaten;
        break;
      }
    }

    if (!targetFood) return;

    // 1. Update React state immediately
    setMeals(prevMeals => prevMeals.map(m => {
      if (m.period !== targetMealObj.period) return m;
      return {
        ...m,
        items: m.items.map(f => {
          if (f.id === targetFood.id || (f.foodId && f.foodId === targetFood.foodId)) {
            return { ...f, eaten: nextEatenState };
          }
          return f;
        })
      };
    }));

    if (nextEatenState) {
      showNotification('Food Logged', `${targetFood.calories} kcal added.`, 'success');
    }

    const effectiveDateStr = selectedDate || todayStr;

    // 2. Persist to AsyncStorage for instant local persistence across browser refreshes
    try {
      const key = `@haiil_eaten_${effectiveDateStr}`;
      const stored = await AsyncStorage.getItem(key);
      let list = stored ? JSON.parse(stored) : [];
      const id1 = targetFood.id;
      const id2 = targetFood.foodId;
      const id3 = targetFood.name;
      const cleanName = (targetFood.name || '').split('(')[0].split('-')[0].trim();

      if (nextEatenState) {
        if (id1 && !list.includes(id1)) list.push(id1);
        if (id2 && !list.includes(id2)) list.push(id2);
        if (id3 && !list.includes(id3)) list.push(id3);
        if (cleanName && !list.includes(cleanName)) list.push(cleanName);
      } else {
        list = list.filter(x => x !== id1 && x !== id2 && x !== id3 && x !== cleanName);
      }
      await AsyncStorage.setItem(key, JSON.stringify(list));

      // Also update today's cached plan if on today's view
      if (effectiveDateStr === todayStr) {
        const cachedRaw = await AsyncStorage.getItem('@haiil_nutrition_today');
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw);
          if (parsed?.plan?.items) {
            parsed.plan.items = parsed.plan.items.map(it => {
              if (it.id === targetFood.id || it.foodId === targetFood.foodId || it.foodName === targetFood.name) {
                return { ...it, isEaten: nextEatenState, eaten: nextEatenState };
              }
              return it;
            });
            await AsyncStorage.setItem('@haiil_nutrition_today', JSON.stringify(parsed));
          }
        }
      }
    } catch (e) {
      console.warn('Could not save eaten state to storage:', e);
    }

    // 3. Persist to Backend in PostgreSQL ("MealPlanItem"."isEaten" & daily_nutrition_logs)
    try {
      const activeContact = userContact || await AsyncStorage.getItem('@haiil_user_contact') || '';
      await fetchWithFailover('/nutrition/plan/eaten', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemId: targetFood.id,
          foodId: targetFood.foodId,
          foodName: targetFood.name,
          mealType: targetMealObj.period || 'meal',
          calories: targetFood.calories,
          protein: targetFood.protein,
          carbs: targetFood.carbs,
          fat: targetFood.fat,
          eaten: nextEatenState,
          contact: activeContact,
          date: effectiveDateStr
        })
      });
    } catch (e) {
      console.warn('Could not persist eaten to backend:', e);
    }
  };

  // Single item order from Modal
  const handleOrderSingle = food => {
    setDeliveryItems([food]);
    setDeliveryPeriod(food.name);
    setDeliveryVisible(true);
  };

  // Full period meal order from Screen
  const handleOrderFullPeriod = (mealObj) => {
    setDeliveryItems(mealObj.items);
    setDeliveryPeriod(mealObj.period);
    setDeliveryVisible(true);
  };

  const allItems = meals.flatMap(m => m.items);
  const plannedTotals = allItems.reduce((a, f) => ({
    cal: a.cal + (f.calories || 0),
    p: Math.round((a.p + (f.protein || 0)) * 10) / 10,
    c: Math.round((a.c + (f.carbs || 0)) * 10) / 10,
    fat: Math.round((a.fat + (f.fat || 0)) * 10) / 10
  }), { cal: 0, p: 0, c: 0, fat: 0 });
  const totals = plannedTotals;

  const eatenItems = allItems.filter(f => f.eaten);
  const eatenTotals = eatenItems.reduce((a, f) => ({
    cal: a.cal + (f.calories || 0),
    p: Math.round((a.p + (f.protein || 0)) * 10) / 10,
    c: Math.round((a.c + (f.carbs || 0)) * 10) / 10,
    fat: Math.round((a.fat + (f.fat || 0)) * 10) / 10
  }), { cal: 0, p: 0, c: 0, fat: 0 });

  // Effective day target: user profile target or sum of planned meals for this day
  const targetCalories = planTargets.calories || plannedTotals.cal || 2000;
  const targetProtein = planTargets.protein || plannedTotals.p || 120;
  const targetCarbs = planTargets.carbs || plannedTotals.c || 250;
  const targetFat = planTargets.fat || plannedTotals.fat || 65;

  const consumedCalories = eatenTotals.cal;
  const consumedProtein = eatenTotals.p;
  const consumedCarbs = eatenTotals.c;
  const consumedFat = eatenTotals.fat;

  const isToday = selectedDate === todayStr;
  const isFuture = selectedDate > todayStr;
  const activeDayObj = weekDays.find(d => d.dateStr === selectedDate);
  const dayName = activeDayObj ? activeDayObj.dayName : 'Day';

  const progressPercent = targetCalories > 0
    ? Math.min(Math.round((consumedCalories / targetCalories) * 100), 100)
    : 0;

  const remainingCalories = Math.max(0, targetCalories - consumedCalories);

  const activeMeal = meals.find(m => m.period === activePeriod);


  const handleCashCheckout = async (total, address, locType) => {
    try {
      const contact = await AsyncStorage.getItem('@haiil_user_contact') || 'unknown';
      const payload = {
        contact,
        items: deliveryItems,
        totalAmount: total - (locType === 'gym' ? 0 : 50),
        deliveryType: locType,
        deliveryAddress: address,
        gymName: 'Iron Wolf Fitness',
        paymentMethod: 'cash'
      };
      const res = await fetchWithFailover('/nutrition/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        setDeliveryVisible(false);
        startDelivery({ items: deliveryItems, periodName: deliveryPeriod });
        showNotification('Order Confirmed', 'Pay with cash upon delivery.', 'success');
      }
    } catch (err) {
      console.error('Cash checkout error', err);
    }
  };

  const handleChapaCheckout = (total, address, locType) => {
    setPendingOrderData({ items: deliveryItems, periodName: deliveryPeriod, total, deliveryFee: locType === 'gym' ? 0 : 50, address, locType });
    setDeliveryVisible(false);
    setChapaVisible(true);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bgSecondary }}>
      <FoodModal
        food={selectedFood}
        detailedFood={detailedFood}
        loadingFood={loadingFood}
        meal={selectedMeal}
        visible={foodVisible}
        onClose={() => { setFoodVisible(false); setDetailedFood(null); }}
        onLike={handleLike}
        onDislike={handleDislike}
        onOrder={handleOrderSingle}
        onSwap={handleSwapFood}
        onOpenSwapModal={handleOpenSmartSwap}
      />
      <SmartSwapModal
        visible={smartSwapVisible}
        food={smartSwapFood}
        meal={smartSwapMeal}
        activeDate={selectedDate}
        onClose={() => setSmartSwapVisible(false)}
        onSelectAlternative={handleSelectSwapAlternative}
      />
      <DeliveryModal
        visible={deliveryVisible}
        items={deliveryItems}
        periodName={deliveryPeriod}
        onClose={() => setDeliveryVisible(false)}
        onCashCheckout={handleCashCheckout}
        onChapaCheckout={handleChapaCheckout}
      />
      <ChapaPaymentSheet
        visible={chapaVisible}
        amount={pendingOrderData?.total}
        description={`${pendingOrderData?.periodName} Order`}
        details={[
          { label: 'Items', value: pendingOrderData?.items?.length + ' items' },
          { label: 'Delivery', value: pendingOrderData?.locType === 'gym' ? 'Gym Pickup' : 'Custom Address' }
        ]}
        type="nutrition"
        onInitialize={async () => {
          const contact = await AsyncStorage.getItem('@haiil_user_contact') || 'unknown';
          const payload = {
            contact,
            items: pendingOrderData.items,
            totalAmount: pendingOrderData.total - pendingOrderData.deliveryFee,
            deliveryType: pendingOrderData.locType,
            deliveryAddress: pendingOrderData.address,
            gymName: 'Iron Wolf Fitness',
            paymentMethod: 'chapa',
          };
          const res = await fetchWithFailover('/nutrition/orders', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          if (!res.ok) throw new Error('Failed to create order');
          const data = await res.json();
          return { checkout_url: data.checkout_url, tx_ref: data.tx_ref };
        }}
        onVerified={() => {
          setChapaVisible(false);
          showNotification('Payment Successful', 'Your food is being prepared!', 'success');
          startDelivery({ items: pendingOrderData.items, periodName: pendingOrderData.periodName });
        }}
        onClose={() => setChapaVisible(false)}
      />
      <DailyModal visible={dailyVisible} onClose={() => setDailyVisible(false)} />
      <WeeklyModal
        visible={weeklyVisible}
        onClose={() => setWeeklyVisible(false)}
        onRestrictionsUpdated={(updated) => {
          if (Array.isArray(updated)) setUserRestrictions(updated);
          loadPlanForDate(selectedDate);
        }}
      />

      <Animated.ScrollView style={[st.screen, { opacity }]}
        contentContainerStyle={st.scroll} showsVerticalScrollIndicator={false}>

        <View style={st.header}>
          <View style={{ flex: 1, paddingRight: Spacing.md }}>
            <Text style={st.screenTitle} numberOfLines={1} adjustsFontSizeToFit>{t('nutrition.title')}</Text>
            <Text style={st.screenSub}>
              {isToday
                ? (consumedCalories > 0
                    ? `${consumedCalories} kcal consumed of ${targetCalories} kcal goal`
                    : `${targetCalories} kcal planned for today`)
                : isFuture
                  ? `${targetCalories} kcal planned for ${dayName}`
                  : `${consumedCalories} kcal logged for ${dayName} (${targetCalories} kcal goal)`}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
            <Pressable style={st.topActionBtn} onPress={() => setDailyVisible(true)}>
              <Feather name="sliders" size={18} color={colors.black} />
            </Pressable>
            <Pressable style={st.topActionBtn} onPress={() => setWeeklyVisible(true)}>
              <Feather name="activity" size={18} color={colors.black} />
            </Pressable>
          </View>
        </View>

        {/* ── 7-Day Week Strip ──────────────────────────────────────────────── */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingBottom: 14, paddingTop: 4 }}
          style={{ marginBottom: 10 }}
        >
          {weekDays.map(d => {
            const isSelected = selectedDate === d.dateStr;
            return (
              <Pressable
                key={d.dateStr}
                onPress={() => setSelectedDate(d.dateStr)}
                style={{
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingVertical: 10,
                  paddingHorizontal: 16,
                  borderRadius: Radius.lg,
                  backgroundColor: isSelected ? colors.black : colors.white,
                  minWidth: 62,
                  borderWidth: 1,
                  borderColor: isSelected ? colors.black : colors.border,
                  ...Shadow.sm
                }}
              >
                <Text style={{
                  fontSize: Typography.xs,
                  fontWeight: '700',
                  color: isSelected ? 'rgba(255,255,255,0.75)' : colors.textMuted,
                  marginBottom: 2
                }}>
                  {d.dayName}
                </Text>
                <Text style={{
                  fontSize: Typography.base,
                  fontWeight: '900',
                  color: isSelected ? colors.white : colors.black
                }}>
                  {d.dayNumber}
                </Text>
                {isSelected && (
                  <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: colors.white, marginTop: 4 }} />
                )}
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Daily summary - Premium Dark Card */}
        <View style={{ backgroundColor: colors.black, borderRadius: Radius.xxl, padding: Spacing.xl, marginBottom: 40, overflow: 'hidden', ...Shadow.md }}>
          {/* Decorative element */}
          <View style={{ position: 'absolute', top: -50, right: -50, width: 150, height: 150, borderRadius: 75, backgroundColor: 'rgba(255,255,255,0.03)' }} />

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: Spacing.lg }}>
            <View>
              <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: Typography.xs, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 2, marginBottom: 4 }}>
                Daily Energy{isFuture ? ` • ${dayName}` : ''}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                <Text style={{ fontSize: 52, fontWeight: '900', color: colors.white, letterSpacing: -2 }}>
                  {consumedCalories}
                </Text>
                <Text style={{ fontSize: Typography.md, color: 'rgba(255,255,255,0.6)', marginLeft: 4, fontWeight: '700' }}>
                  / {targetCalories} kcal
                </Text>
              </View>
              <Text style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', marginTop: 2, fontWeight: '600' }}>
                {consumedCalories > 0
                  ? (remainingCalories === 0
                      ? `${consumedCalories} kcal consumed • Daily goal reached! 🎉`
                      : `${consumedCalories} kcal consumed • ${remainingCalories} kcal remaining`)
                  : (isFuture
                      ? `Planned for ${dayName}: ${targetCalories} kcal • 0 kcal logged so far`
                      : (isToday
                          ? `0 kcal consumed so far • ${targetCalories} kcal remaining`
                          : `0 kcal logged for ${dayName} • ${targetCalories} kcal planned`))}
              </Text>
            </View>
            <View style={{ backgroundColor: 'rgba(255,255,255,0.1)', width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize: 20 }}>⚡</Text>
            </View>
          </View>

          {/* Progress Bar for Calories */}
          <View style={{ height: 8, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 4, marginBottom: Spacing.xl, overflow: 'hidden' }}>
            <Animated.View style={{ width: `${progressPercent}%`, height: '100%', backgroundColor: colors.white, borderRadius: 4 }} />
          </View>

          {/* Macros Grid */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.sm }}>
            {[
              ['Protein', consumedProtein, 'g', targetProtein],
              ['Carbs', consumedCarbs, 'g', targetCarbs],
              ['Fat', consumedFat, 'g', targetFat]
            ].map(([k, v, u, target]) => {
              const macroPercent = target > 0 ? Math.min(Math.round((v / target) * 100), 100) : 0;
              return (
                <View key={k} style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.06)', padding: Spacing.md, borderRadius: Radius.lg }}>
                  <Text style={{ fontSize: Typography.xs, color: 'rgba(255,255,255,0.5)', fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>{k}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', marginBottom: 6 }}>
                    <Text style={{ fontSize: 22, fontWeight: '900', color: colors.white, letterSpacing: -1 }}>{v}</Text>
                    <Text style={{ fontSize: Typography.xs, color: 'rgba(255,255,255,0.5)', fontWeight: '700', marginLeft: 2 }}>{u}</Text>
                  </View>
                  {/* Mini macro bar */}
                  <View style={{ height: 4, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 2, overflow: 'hidden' }}>
                    <Animated.View style={{ width: `${macroPercent}%`, height: '100%', backgroundColor: colors.white, borderRadius: 2 }} />
                  </View>
                  <Text style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', marginTop: 4, fontWeight: '600' }}>Goal: {target}{u}</Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* Period tabs */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.tabs} contentContainerStyle={{ paddingRight: Spacing.lg }}>
          {meals.map(m => {
            let iconName = 'sun';
            if (m.period === 'Breakfast') iconName = 'sunrise';
            else if (m.period === 'Dinner') iconName = 'moon';
            else if (m.period === 'Snack' || m.period === 'Snacks') iconName = 'coffee';

            return (
              <Pressable key={m.period} style={[st.tab, activePeriod === m.period && st.tabActive]}
                onPress={() => setActivePeriod(m.period)}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Feather name={iconName} size={16} color={activePeriod === m.period ? colors.black : colors.textMuted} />
                  <Text style={[st.tabText, activePeriod === m.period && st.tabTextActive]}>{m.period}</Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Food list */}
        {(activeMeal?.items || []).map(food => (
          <FoodCard key={food.id} food={food} meal={activeMeal} onPress={handleFoodPress} onToggleEaten={handleToggleEaten} />
        ))}

        {/* Full Meal Order Action */}
        {activeMeal?.items.length > 0 && (
          <View style={{ marginTop: Spacing.xl, marginBottom: Spacing.xxl }}>
            <HaiilButton
              title={`Order ${activeMeal.period} Meal • ${activeMeal.items.reduce((s, f) => s + f.price, 0)} ETB`}
              onPress={() => handleOrderFullPeriod(activeMeal)}
              icon={<Feather name="shopping-bag" size={18} color={colors.white} />}
            />
            {allItems.length > 0 && (
              <Pressable
                onPress={() => {
                  setDeliveryItems(allItems);
                  setDeliveryPeriod('Full Day');
                  setDeliveryVisible(true);
                }}
                style={{ alignSelf: 'center', marginTop: Spacing.md, padding: Spacing.sm }}
              >
                <Text style={{ fontSize: Typography.sm, color: colors.textSecondary, fontWeight: '600' }}>
                  Or order all day for {allItems.reduce((s, f) => s + f.price, 0)} ETB
                </Text>
              </Pressable>
            )}
          </View>
        )}

        {/* Wellness Dashboard Bento Grid */}
        <View style={{ flexDirection: 'row', gap: Spacing.md, marginTop: Spacing.md }}>
          <HydrationTracker />
          <RecoveryWidget />
        </View>

        {/* Marketplace Strip */}
        <View style={{ marginTop: Spacing.xl }}>
          <SectionHeader
            title="Haiil Store"
            action="See All"
            onAction={() => {
              Linking.openURL('https://haiil.pro.et/marketplace').catch(err => console.error("Couldn't open marketplace", err));
            }}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: Spacing.lg }}>
            {(supplements || []).length > 0 ? (supplements || []).map(item => {
              const imgUrl = (item.imageUrls && item.imageUrls.length > 0) ? item.imageUrls[0] : (item.image || item.imageUrl);
              return (
                <Pressable key={item.id} style={[st.marketCard, { padding: 0, overflow: 'hidden', width: 170, backgroundColor: colors.white }]} onPress={() => {
                  Linking.openURL('https://haiil.pro.et/marketplace').catch(err => console.error("Couldn't load page", err));
                }}>
                  {/* Top Image Section */}
                  <View style={{ width: '100%', height: 160, backgroundColor: '#F8F9FA', alignItems: 'center', justifyContent: 'center' }}>
                    {imgUrl ? (
                      <Image source={{ uri: imgUrl }} resizeMode="contain" style={{ width: '85%', height: '85%' }} />
                    ) : (
                      <Text style={{ fontSize: 40 }}>{item.emoji || '💊'}</Text>
                    )}
                    {/* Favorite Button */}
                    <View style={{ position: 'absolute', top: 10, right: 10, backgroundColor: 'white', borderRadius: 20, padding: 6, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 2 }}>
                      <Feather name="heart" size={16} color={colors.textSecondary} />
                    </View>
                  </View>

                  {/* Content Section */}
                  <View style={{ padding: Spacing.md }}>
                    <Text style={{ fontSize: Typography.xs, color: colors.textMuted, textTransform: 'uppercase', fontWeight: Typography.bold, letterSpacing: 0.5, marginBottom: 4 }}>
                      {item.category || 'Supplements'}
                    </Text>
                    <Text style={{ fontSize: Typography.sm, fontWeight: Typography.bold, color: colors.black, marginBottom: 6, lineHeight: 18 }} numberOfLines={2}>
                      {item.name || item.title}
                    </Text>

                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.md }}>
                      <Text style={{ fontSize: Typography.xs, color: '#FFB703', fontWeight: Typography.bold }}>★ {item.rating || '4.8'}</Text>
                      <Text style={{ fontSize: Typography.xs, color: colors.textMuted }}> · {item.sold || item.soldCount || 120} sold</Text>
                    </View>

                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                        <Text style={{ fontSize: Typography.base, fontWeight: Typography.black_w, color: colors.black }}>{item.price ? item.price.toLocaleString() : '0'}</Text>
                        <Text style={{ fontSize: Typography.xs, color: colors.textMuted, marginLeft: 2, fontWeight: Typography.semiBold }}>ETB</Text>
                      </View>
                      <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.black, alignItems: 'center', justifyContent: 'center' }}>
                        <Feather name="shopping-cart" size={14} color={colors.white} />
                      </View>
                    </View>
                  </View>
                </Pressable>
              );
            }) : (
              <Text style={{ color: colors.textMuted, fontSize: Typography.sm, marginTop: Spacing.sm }}>Loading supplements...</Text>
            )}
          </ScrollView>
        </View>

        <View style={{ height: 48 }} />
      </Animated.ScrollView>
    </SafeAreaView>
  );
};

const getStyles = (colors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgSecondary },
  scroll: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, paddingBottom: 140 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.sm },
  screenTitle: { fontSize: Typography.xxxl, fontWeight: Typography.bold, color: colors.black, letterSpacing: -1, marginBottom: 4 },
  screenSub: { fontSize: Typography.sm, color: colors.textMuted, marginBottom: Spacing.md },

  summaryHeading: { fontSize: Typography.xs, fontWeight: Typography.semiBold, color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: Spacing.md },
  totalsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  totalVal: { fontSize: Typography.lg, fontWeight: Typography.bold, color: colors.black },
  totalKey: { fontSize: Typography.xs, color: colors.textMuted, marginTop: 2 },

  tabs: { marginBottom: Spacing.lg },
  tab: { paddingBottom: Spacing.sm, marginRight: Spacing.xl, borderBottomWidth: 3, borderBottomColor: 'transparent' },
  tabActive: { borderBottomColor: colors.black },
  tabText: { fontSize: Typography.base, fontWeight: Typography.bold, color: colors.textMuted },
  tabTextActive: { color: colors.black },

  foodCard: { flexDirection: 'row', paddingVertical: Spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, alignItems: 'center' },
  foodCardImg: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', marginRight: Spacing.md },
  foodCardName: { fontSize: Typography.base, fontWeight: Typography.bold, color: colors.black, marginBottom: 2 },
  foodCardCal: { fontSize: Typography.sm, fontWeight: Typography.bold, color: colors.black },
  foodCardMacros: { flexDirection: 'row', gap: 6 },
  foodMacroChip: { fontSize: Typography.xs, color: colors.textSecondary, fontWeight: '600' },

  // Modal
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  foodSheet: { backgroundColor: colors.white, borderTopLeftRadius: Radius.xxl, borderTopRightRadius: Radius.xxl, maxHeight: '90%', ...Shadow.xl },
  handle: { width: 40, height: 4, backgroundColor: colors.border, borderRadius: Radius.full, alignSelf: 'center', marginTop: Spacing.md, marginBottom: Spacing.sm },
  foodVisual: { height: 220, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.md },
  foodEmoji: { fontSize: 88 },
  foodName: { fontSize: Typography.xxl, fontWeight: Typography.bold, color: colors.black, letterSpacing: -0.5, marginBottom: 4 },
  foodPeriod: { fontSize: Typography.sm, color: colors.textMuted, marginBottom: Spacing.lg },
  macroGrid: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.sm },
  macroCard: { flex: 1, alignItems: 'center', backgroundColor: colors.bgSecondary, borderRadius: Radius.lg, padding: Spacing.sm },
  macroVal: { fontSize: Typography.lg, fontWeight: Typography.bold, color: colors.black },
  macroUnit: { fontSize: Typography.xs, color: colors.textMuted },
  macroKey: { fontSize: Typography.xs, color: colors.textMuted, marginTop: 2 },
  serving: { fontSize: Typography.xs, color: colors.textMuted, marginBottom: Spacing.sm },
  fbTitle: { fontSize: Typography.base, fontWeight: Typography.semiBold, color: colors.black, marginBottom: Spacing.md },
  fbRow: { flexDirection: 'row', gap: Spacing.md },
  fbBtn: { flex: 1, padding: Spacing.md, borderRadius: Radius.lg, alignItems: 'center', backgroundColor: colors.bgSecondary, borderWidth: 1.5, borderColor: colors.border },
  fbLiked: { borderColor: colors.success, backgroundColor: colors.success + '12' },
  fbDisliked: { borderColor: colors.danger, backgroundColor: colors.danger + '12' },
  fbIcon: { fontSize: 28, marginBottom: 4 },
  fbLabel: { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: colors.textSecondary },

  // Hydration
  hydrationRow: { flexDirection: 'row', alignItems: 'center' },
  glassWrap: { alignItems: 'center', gap: 6 },
  glassTrack: { width: 44, height: 110, backgroundColor: colors.bgTertiary, borderRadius: Radius.full, overflow: 'hidden', justifyContent: 'flex-end' },
  glassFill: { backgroundColor: colors.info, borderRadius: Radius.full },
  hydrationCount: { fontSize: Typography.hero, fontWeight: Typography.black_w, color: colors.black, letterSpacing: -3, lineHeight: 60 },
  hydrationUnit: { fontSize: Typography.sm, color: colors.textMuted },
  hydrationTip: { fontSize: Typography.xs, color: colors.textMuted, marginTop: 4 },
  hydrationMl: { fontSize: Typography.xs, color: colors.textTertiary, marginTop: 2 },

  // Delivery Rewrite
  deliverySheet: { backgroundColor: colors.white, borderTopLeftRadius: Radius.xxl, borderTopRightRadius: Radius.xxl, padding: Spacing.xl, height: '80%', ...Shadow.xl },
  deliveryTitle: { fontSize: Typography.xxl, fontWeight: Typography.bold, color: colors.black, letterSpacing: -0.5, marginBottom: Spacing.lg },
  deliveryItem: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginBottom: Spacing.md },
  deliveryItemImg: { width: 64, height: 64, borderRadius: Radius.lg, backgroundColor: colors.bgSecondary, alignItems: 'center', justifyContent: 'center' },
  deliveryItemName: { fontSize: Typography.base, fontWeight: Typography.semiBold, color: colors.black },
  deliveryItemSub: { fontSize: Typography.sm, color: colors.textMuted, marginTop: 2 },
  deliveryItemPrice: { fontSize: Typography.xl, fontWeight: Typography.bold, color: colors.black },
  summaryRows: { gap: 8, marginTop: Spacing.md },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between' },
  summaryKey: { fontSize: Typography.base, color: colors.textTertiary },
  summaryVal: { fontSize: Typography.base, color: colors.black },
  summaryKeyBold: { fontWeight: Typography.bold, fontSize: Typography.md, color: colors.black },
  addrInput: { backgroundColor: colors.bgSecondary, borderRadius: Radius.lg, padding: Spacing.lg, fontSize: Typography.base, color: colors.black, borderWidth: 1, borderColor: colors.border, minHeight: 88, marginTop: Spacing.md },
  mapSelector: { backgroundColor: '#E8F0FE', borderRadius: Radius.xl, padding: Spacing.lg, alignItems: 'center', marginTop: Spacing.md, borderWidth: 1, borderColor: '#AECBFA' },
  locTabs: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.md },
  locTab: { flex: 1, padding: Spacing.md, borderRadius: Radius.lg, backgroundColor: colors.white, alignItems: 'center', borderWidth: 1.5, borderColor: colors.border },
  locTabActive: { backgroundColor: colors.black },
  locTabText: { fontSize: Typography.sm, fontWeight: Typography.bold, color: colors.textSecondary },
  locTabTextActive: { color: colors.white },
  methodGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.lg },
  methodCard: { width: '47%', padding: Spacing.md, backgroundColor: colors.white, borderRadius: Radius.xl, alignItems: 'center', borderWidth: 1.5, borderColor: colors.border },
  methodActive: { backgroundColor: colors.black },
  methodEmoji: { fontSize: 28, marginBottom: 6 },
  methodLabel: { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: colors.textSecondary },
  payAmount: { fontSize: Typography.hero, fontWeight: Typography.black_w, color: colors.black, letterSpacing: -3, textAlign: 'center' },
  gatewayHeader: { alignItems: 'center', marginBottom: Spacing.xl, marginTop: Spacing.md },
  gatewayTitle: { fontSize: Typography.xl, fontWeight: Typography.bold, color: colors.black, marginBottom: 4 },
  gatewaySub: { fontSize: Typography.sm, color: colors.textMuted },
  inputLabel: { fontSize: Typography.sm, fontWeight: Typography.bold, color: colors.textSecondary, marginBottom: Spacing.sm },
  payInput: { backgroundColor: colors.bgSecondary, borderRadius: Radius.lg, padding: Spacing.lg, fontSize: Typography.lg, color: colors.black, borderWidth: 1, borderColor: colors.border },
  mapPlaceholder: { height: 160, backgroundColor: colors.bgSecondary, borderRadius: Radius.xl, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.xl, borderWidth: 1, borderColor: colors.border },
  trackingWrap: { alignItems: 'center', paddingTop: Spacing.md },
  trackingStatus: { fontSize: Typography.xxl, fontWeight: Typography.bold, color: colors.black },
  trackingSub: { fontSize: Typography.sm, color: colors.textMuted, textAlign: 'center', marginTop: 6, marginBottom: Spacing.xl },
  trackingStep: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, width: '100%', marginBottom: Spacing.md },
  trackingDot: { width: 14, height: 14, borderRadius: 7, backgroundColor: colors.border },
  trackingDotFilled: { backgroundColor: colors.black },
  trackingStepText: { fontSize: Typography.base, color: colors.textMuted },

  // Rest rec
  restRecTitle: { fontSize: Typography.base, fontWeight: Typography.bold, color: colors.black, marginBottom: Spacing.sm },
  restRecText: { fontSize: Typography.sm, color: colors.textTertiary, lineHeight: 20 },
  topActionBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, ...Shadow.sm },
  sheet: { backgroundColor: colors.white, borderTopLeftRadius: Radius.xxl, borderTopRightRadius: Radius.xxl, padding: Spacing.xl, minHeight: '50%', ...Shadow.xl },
  sheetTitle: { fontSize: Typography.xxl, fontWeight: Typography.bold, color: colors.black, letterSpacing: -0.5, marginBottom: Spacing.lg },
  editLabel: { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: colors.textSecondary, marginBottom: 6 },
  editInput: { backgroundColor: colors.bgSecondary, borderRadius: Radius.lg, padding: Spacing.md, fontSize: Typography.base, color: colors.black, borderWidth: 1.5, borderColor: colors.border },
  radio: { flex: 1, padding: Spacing.sm, borderRadius: Radius.lg, backgroundColor: colors.white, alignItems: 'center', borderWidth: 1.5, borderColor: colors.border },
  radioActive: { backgroundColor: colors.black },
  radioText: { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: colors.textSecondary },
  radioTextActive: { color: colors.white },
  tag: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs, borderRadius: Radius.full, backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.border },
  tagActive: { backgroundColor: colors.black },
  tagText: { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: colors.textSecondary },
  tagTextActive: { color: colors.white },

  marketCard: { width: 144, backgroundColor: colors.white, borderRadius: Radius.xl, padding: Spacing.md, marginRight: Spacing.sm, borderWidth: 1, borderColor: colors.border, ...Shadow.sm },
  marketEmoji: { fontSize: 32, marginBottom: 8 },
  marketName: { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: colors.black, marginBottom: 2 },
  marketCat: { fontSize: Typography.xs, color: colors.textMuted, marginBottom: 8 },
  marketPrice: { fontSize: Typography.base, fontWeight: Typography.bold, color: colors.black, marginBottom: 8 },
  marketAdd: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.black, alignItems: 'center', justifyContent: 'center' },
  marketAddText: { color: colors.white, fontSize: 22, lineHeight: 28 }
});
