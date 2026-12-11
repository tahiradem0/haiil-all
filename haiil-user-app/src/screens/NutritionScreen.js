import { fetchWithFailover } from '../utils/apiFailover';
import { isNetworkError, enqueueOfflineMutation } from '../utils/offlineSync';
import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable,
  Animated, Modal, TextInput, Platform, Image, Linking, Switch, ActivityIndicator, AppState
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import { Typography, Radius, Shadow, Spacing } from '../theme';
import { useGlobalContext } from '../context/GlobalContext';
import { HaiilButton, HaiilCard, SectionHeader, Tag, Divider } from '../components/UIComponents';
import { FontAwesome5, Feather, Ionicons } from '@expo/vector-icons';
import { useNotification } from '../components/NotificationProvider';
import { useSwipeToDismiss, SheetDragHandle } from '../components/SwipeToDismiss';
import { useDelivery } from '../components/DeliveryProvider';
import { ChapaPaymentSheet } from '../components/ChapaPaymentSheet';
import { chapaService } from '../services/chapaService';
import { useTranslation } from 'react-i18next';

// ── Ethiopian Cultural Pairing Helper ──────────────────────────────────────
const getEthiopianVehicle = (food, t = (k) => k) => {
  if (!food) return null;
  const vType = (typeof food === 'object' && (food.vehicleType || food.vehicle_type))
    ? (food.vehicleType || food.vehicle_type).toLowerCase()
    : null;
  const v = (type) => t(`nutrition.${type}`);
  if (vType === 'injera') return { type: 'complete', label: v('servedWithInjera'), vehicle: v('teffInjera') };
  if (vType === 'dabo_2' || vType === 'dabo') return { type: 'complete', label: v('servedWith2Dabo'), vehicle: v('daboBread') };
  if (vType === 'side') return { type: 'side', label: v('vegSide'), vehicle: v('teffInjera') };
  if (vType === 'staple') return { type: 'staple', label: v('teffInjera'), vehicle: v('teffInjera') };

  const foodName = typeof food === 'string' ? food : (food.name || '');
  const n = foodName.toLowerCase().trim();

  // 1. Complete dishes served with Injera (Injera already combined as standard vehicle)
  if (n.includes('with injera') || n.includes('በእንጀራ') || n.includes('ከእንጀራ')) {
    return { type: 'complete', label: v('servedWithInjera'), vehicle: v('teffInjera') };
  }

  // 2. Complete dishes standardly served with 2 Dabo
  if (n.includes('with 2 dabo') || n.includes('በዳቦ') || n.includes('ከ2 ዳቦ') || (n.includes('enkulal') && n.includes('firfir')) || (n.includes('egg') && n.includes('firfir'))) {
    return { type: 'complete', label: v('servedWith2Dabo'), vehicle: v('daboBread') };
  }
  if (n.includes('ful') && (n.includes('breakfast') || n.includes('dabo') || n.includes('ፉል'))) {
    return { type: 'complete', label: v('servedWith2DaboEmoji'), vehicle: v('daboBread') };
  }

  // 3. Side vegetable dishes (Gomen, Salata, Tikil Gomen, Fosoliya)
  if (n.includes('gomen') || n.includes('salata') || n.includes('tikil') || n.includes('fosoliya')) {
    return { type: 'side', label: v('vegSide'), vehicle: v('teffInjera') };
  }

  // 4. If it's the staple bread/vehicle itself
  if ((n === 'injera' || n.includes('plain injera') || n.includes('injera (teff)')) && !n.includes('fitfit') && !n.includes('firfir') && !n.includes('sauce')) {
    return { type: 'staple', label: v('teffInjera'), vehicle: v('teffInjera') };
  }
  if (n.includes('dabo') || (n.includes('bread') && !n.includes('pudding'))) {
    return { type: 'staple', label: v('daboBread'), vehicle: v('daboBread') };
  }

  // 5. Traditional stews and meats: served standardly with Injera
  const isStewOrMeat = n.includes('wot') || n.includes('wat') || n.includes('tibs') ||
    n.includes('shiro') || n.includes('misir') || n.includes('kik') || n.includes('bakela') ||
    n.includes('siga') || n.includes('doro') || n.includes('asa') || n.includes('dinich') ||
    n.includes('kitfo') || n.includes('dulet') || n.includes('ayib');
  if (isStewOrMeat) {
    return { type: 'complete', label: v('servedWithInjeraEmoji'), vehicle: v('teffInjera') };
  }

  return null;
};

// ── Traditional Ethiopian Treatments & Remedies Identifier ─────────────────
const isTraditionalTreatment = (foodOrName) => {
  if (!foodOrName) return false;
  const name = typeof foodOrName === 'string' ? foodOrName : (foodOrName.name || foodOrName.foodName || '');
  const id = typeof foodOrName === 'object' ? String(foodOrName.foodId || foodOrName.id || '') : '';
  const lower = name.toLowerCase();

  if (id.startsWith('remedy-') || id.includes('remedy')) return true;
  if (foodOrName.isRemedy || foodOrName.isTreatment) return true;

  const treatmentKeywords = [
    'soother', 'immunity soup', 'digestive comfort', 'recovery porridge',
    'healing remedy', 'stomach soother', 'ginger & pure honey', 'garlic shiro broth',
    'flaxseed drink', 'telba muk', 'tikur azmud', 'black cumin infusion',
    'bula recovery', 'lemon-honey water', 'የተልባ ሙቅ', 'የዝንጅብልና ማር',
    'የነጭ ሽንኩርት ሽሮ', 'የጥቁር አዝሙድ', 'የቡላ ሙቅ', 'የሎሚ ውሀ'
  ];

  return treatmentKeywords.some(kw => lower.includes(kw));
};

const getRemedyBenefit = (food, isAmharic) => {
  const name = typeof food === 'string' ? food : (food?.name || food?.foodName || '');
  const lower = name.toLowerCase();

  if (lower.includes('stomach') || lower.includes('flaxseed') || lower.includes('telba') || lower.includes('ተልባ')) {
    return isAmharic
      ? 'የጨጓራና አንጀት ግድግዳን የሚጠብቅ ተፈጥሯዊ ሽፋን (Gastro-Protective)'
      : 'Gastro-Protective: Coats & calms sensitive stomach lining';
  }
  if (lower.includes('cold') || lower.includes('flu') || lower.includes('ginger') || lower.includes('ዝንጅብል')) {
    return isAmharic
      ? 'ጉሮሮን የሚያክም፣ የአፍንጫና ሳምባ መተንፈሻን የሚያጸዳ'
      : 'Antimicrobial: Clears sinuses & soothes throat passages';
  }
  if (lower.includes('garlic') || lower.includes('shiro broth') || lower.includes('ሽንኩርት')) {
    return isAmharic
      ? 'የበሽታ መከላከያ አቅምን የሚያጎለብት የነጭ ሽንኩርት መረቅ'
      : 'Potent Allicin: Decongestant broth & immune support';
  }
  if (lower.includes('cumin') || lower.includes('azmud') || lower.includes('አዝሙድ')) {
    return isAmharic
      ? 'ለሆድ ቁርጠትና ማቅለሽለሽ ፈውስ የሚሰጥ'
      : 'Carminative: Relieves cramping, gas & nausea';
  }
  if (lower.includes('fever') || lower.includes('electrolyte') || lower.includes('lemon') || lower.includes('ሎሚ')) {
    return isAmharic
      ? 'ፈጣን የሰውነት ፈሳሽና ኤሌክትሮላይት ማስተካከያ'
      : 'Hydration: Rapid electrolyte & cellular rehydration';
  }
  if (lower.includes('bula') || lower.includes('fatigue') || lower.includes('ቡላ')) {
    return isAmharic
      ? 'ቀላልና ፈጣን የሰውነት ጉልበት ማገገሚያ'
      : 'Vitality: Rapid strength recovery without digestive strain';
  }
  return isAmharic
    ? 'ባህላዊ የተፈጥሮ የፈውስ መጠጥ'
    : 'Traditional Therapeutic Remedy • Drink Warm';
};

// ── Daily Modal ────────────────────────────────────────────────────────────
const DailyModal = ({ visible, onClose, onSaved }) => {
  const { colors, isAmharic, userContact } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  const { showNotification, showOfflineAlert } = useNotification();
  const [form, setForm] = useState({
    budget: 'medium',
    meals: '3',
    fasting: 'weekly',
    sickness: [],
    spiceLevel: 'any',
    mealStyle: 'balanced',
    favoriteCategories: [],
  });
  const [submitting, setSubmitting] = useState(false);
  const [sicknessList, setSicknessList] = useState([
    { id: 'Cold', name: 'Cold / Flu', amharic: 'ጉንፋን' },
    { id: 'Fever', name: 'Fever', amharic: 'ትኩሳት' },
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
      (async () => {
        try {
          const contact = userContact || await AsyncStorage.getItem('@haiil_user_contact');
          if (contact) {
            const res = await fetchWithFailover(`/members/mobile-profile/${encodeURIComponent(contact)}`);
            if (res.ok) {
              const data = await res.json();
              const stats = data.stats || {};
              const nut = data.nutrition || {};
              const prefs = nut.foodPreferences || {};
              const restr = nut.restrictions || stats.restrictions || [];
              let fastMode = 'weekly';
              if (restr.some(r => String(r).toLowerCase().includes('series') || String(r).toLowerCase().includes('hudadi') || String(r).toLowerCase().includes('55'))) {
                fastMode = 'series';
              } else if (restr.some(r => String(r).toLowerCase().includes('ramadan'))) {
                fastMode = 'ramadan';
              } else if (restr.some(r => String(r).toLowerCase().includes('none') || String(r).toLowerCase().includes('no_fasting') || String(r).toLowerCase().includes('fasika'))) {
                fastMode = 'none';
              }

              setForm({
                budget: nut.dailyBudget || stats.dailyBudget || 'medium',
                meals: (nut.mealsTodayOverride || stats.mealsTodayOverride) ? String(nut.mealsTodayOverride || stats.mealsTodayOverride) : '3',
                fasting: fastMode,
                sickness: Array.isArray(nut.currentSickness) ? nut.currentSickness : (Array.isArray(stats.currentSickness) ? stats.currentSickness : []),
                spiceLevel: prefs.spiceLevel || 'any',
                mealStyle: prefs.mealStyle || 'balanced',
                favoriteCategories: Array.isArray(prefs.favoriteCategories) ? prefs.favoriteCategories : [],
              });
            }
          }
        } catch (e) { }
      })();

      fetchWithFailover('/nutrition/sickness-options')
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data) && data.length > 0) setSicknessList(data);
        })
        .catch(() => { });
    } else {
      slideY.setValue(600);
    }
  }, [visible, userContact]);

  const sicknessOptions = sicknessList.filter(item => {
    const q = search.toLowerCase();
    const name = (item.name || item.id || item).toLowerCase();
    const am = (item.amharic || '').toLowerCase();
    return name.includes(q) || am.includes(q);
  });

  const toggleSickness = (val) => setForm(f => ({
    ...f, sickness: f.sickness.includes(val) ? f.sickness.filter(x => x !== val) : [...f.sickness, val]
  }));

  // Traditional Ethiopian Healing Remedies Preview
  const activeRemedies = useMemo(() => {
    const list = [];
    const sLower = form.sickness.map(s => String(s).toLowerCase());
    if (sLower.some(s => s.includes('cold') || s.includes('flu'))) {
      list.push({ title: isAmharic ? 'የዝንጅብልና ማር ሻይ ከሎሚ ጋር' : 'Hot Ginger-Honey-Lemon Tea', desc: isAmharic ? 'ጉሮሮን የሚያክም፣ የአፍንጫና ሳምባ መተንፈሻን የሚያጸዳ' : 'Antimicrobial: Soothes throat & clears bronchial airways' });
      list.push({ title: isAmharic ? 'የነጭ ሽንኩርት ሽሮ መረቅ' : 'Garlic Shiro Broth (Immunity Soup)', desc: isAmharic ? 'የበሽታ መከላከያ አቅምን የሚያጎለብት' : 'Potent allicin: Clears sinuses & provides warmth' });
    }
    if (sLower.some(s => s.includes('stomach') || s.includes('nausea') || s.includes('ache'))) {
      list.push({ title: isAmharic ? 'የተልባ ሙቅ / ውሀ' : 'Warm Flaxseed Drink (Telba Muk)', desc: isAmharic ? 'የጨጓራና አንጀት ግድግዳን የሚጠብቅ' : 'Gastro-protective: Natural mucilage coats & calms stomach' });
      list.push({ title: isAmharic ? 'የጥቁር አዝሙድ ሻይ' : 'Black Cumin Infusion (Tikur Azmud)', desc: isAmharic ? 'ለሆድ ቁርጠትና ማቅለሽለሽ' : 'Carminative: Relieves cramping & nausea' });
    }
    if (sLower.some(s => s.includes('fever'))) {
      list.push({ title: isAmharic ? 'የሎሚ ውሀ ከማር ጋር' : 'Electrolyte Lemon-Honey Water', desc: isAmharic ? 'ፈጣን የሰውነት ፈሳሽ ማስተካከያ' : 'Rapid cellular rehydration during fever' });
    }
    if (sLower.some(s => s.includes('fatigue'))) {
      list.push({ title: isAmharic ? 'የቡላ ገንፎ/ሙቅ ከማር ጋር' : 'Bula Recovery Porridge (የቡላ ሙቅ)', desc: isAmharic ? 'ቀላልና ፈጣን የሰውነት ጉልበት ማገገሚያ' : 'Ethiopian superfood: Rapid energy without digestive fatigue' });
    }
    if (sLower.some(s => s.includes('appetite'))) {
      list.push({ title: isAmharic ? 'የምግብ ፍላጎት ማስተካከያ ገብቷል' : 'Appetite Adaptation Active', desc: isAmharic ? 'ከባድ ምግቦች በ20% ቀንሰው ገንቢ ፈሳሾች ተተክተዋል' : 'Meal bulk reduced by 20%, replaced with gentle nourishing broths' });
    }
    return list;
  }, [form.sickness, isAmharic]);

  const dailyDrag = useSwipeToDismiss(onClose, visible);

  if (!visible) return null;

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <View style={[st.overlay, { width: '100%', height: '100%' }]}>
        {/* Backdrop Pressable: clicking outside the sheet dismisses */}
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <Animated.View style={[st.sheet, {
          transform: [{ translateY: slideY }, { translateY: dailyDrag.dragY }],
          height: '88%',
          maxHeight: '88%',
          paddingTop: 0,
          paddingBottom: 0,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          zIndex: 2
        }]}>
          {/* ── Fixed Sheet Header (Hold & Drag Down to Close) ── */}
          <View
            {...dailyDrag.headerPanHandlers}
            style={Platform.OS === 'web' ? { touchAction: 'pan-x', userSelect: 'none' } : undefined}
          >
            <SheetDragHandle panHandlers={dailyDrag.handlePanHandlers} barColor={colors.border} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.md }}>
              <Text style={st.sheetTitle}>{t('nutrition.dailySetup')}</Text>
              <Pressable
                onPress={onClose}
                hitSlop={12}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: colors.bgSecondary || '#f3f4f6',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <Feather name="x" size={18} color={colors.textSecondary} />
              </Pressable>
            </View>
          </View>

          {/* ── Scrollable Body ── */}
          <ScrollView
            style={{ flex: 1, minHeight: 0 }}
            contentContainerStyle={{ paddingBottom: Spacing.xl }}
            showsVerticalScrollIndicator={true}
            nestedScrollEnabled={true}
            keyboardShouldPersistTaps="handled"
          >

            {/* 1. Daily Nutrition Budget */}
            <Text style={st.editLabel}>{isAmharic ? 'የዕለት የምግብ በጀት' : 'Daily Nutrition Budget'}</Text>
            <View style={{ gap: Spacing.sm, marginBottom: Spacing.lg }}>
              {[
                {
                  id: 'low',
                  title: isAmharic ? 'ዝቅተኛ ዋጋ (Economy)' : 'Low Budget (Economy)',
                  range: isAmharic ? '250 - 300 ብር / ቀን' : '250 - 300 ETB / day',
                  sub: isAmharic ? 'ተመጣጣኝ ዋጋ ያላቸው ምግቦች፡ ሽሮ፣ ምስር፣ እንቁላል፣ ቂንጬ፣ ፉል ከዳቦ/እንጀራ ጋር' : 'Affordable staples: Shiro, Misir, Eggs, Kinche, Ful with Injera/Dabo',
                  emoji: '🪙'
                },
                {
                  id: 'medium',
                  title: isAmharic ? 'መካከለኛ ዋጋ (Balanced)' : 'Mid-Range (Balanced)',
                  range: isAmharic ? '400 - 800 ብር / ቀን' : '400 - 800 ETB / day',
                  sub: isAmharic ? 'የተመጣጠነ ዕለታዊ ምግብ፡ ሥጋ ወጥ፣ ዶሮ፣ ዓሳ፣ አትክልት፣ እርጎ' : 'Balanced daily meals: Mixed stews, Siga Wot, Chicken, Fish, Veggies',
                  emoji: '⚖️'
                },
                {
                  id: 'high',
                  title: isAmharic ? 'የቅንጦት (Luxury / Premium)' : 'Luxury / Premium',
                  range: isAmharic ? '> 1,000 ብር / ቀን' : '> 1,000 ETB / day',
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

            {/* 2. Ethiopian Fasting Mode & Seasons */}
            <Text style={st.editLabel}>{isAmharic ? 'የጾም ሁኔታ (Ethiopian Fasting Mode)' : 'Ethiopian Fasting Mode & Season'}</Text>
            <View style={{ gap: Spacing.sm, marginBottom: Spacing.lg }}>
              {[
                {
                  id: 'weekly',
                  title: isAmharic ? 'ረቡዕና ዓርብ ጾም (Weekly Fasting)' : 'Weekly Fasting (Wed & Fri)',
                  sub: isAmharic ? 'ረቡዕ እና ዓርብ 100% የጾም ምግብ (ሽሮ፣ ምስር፣ አትክልት)፤ ሌሎች ቀናት መደበኛ' : 'Wed & Fri strictly vegan; other days regular animal proteins allowed',
                  badge: isAmharic ? '🕊️ ሳምንታዊ' : '🕊️ Weekly'
                },
                {
                  id: 'series',
                  title: isAmharic ? 'ተከታታይ ጾም (Hudadi / 55-Day Lent / Filseta)' : 'Series Fasting (Hudadi / 55-Day Lent)',
                  sub: isAmharic ? 'ለ55 ቀናት ወይም ለፍልሰታ ሙሉ ሳምንት 100% የጾም ምግብ (ስጋና ወተት አይካተትም)' : 'Full consecutive series fasting: 100% vegan daily, no animal products',
                  badge: isAmharic ? '✝️ 55 ቀናት' : '✝️ 55 Days'
                },
                {
                  id: 'ramadan',
                  title: isAmharic ? 'ረመዳን ጾም (Ramadan Fasting - 2 Meals)' : 'Ramadan Fasting (Suhoor & Iftar)',
                  sub: isAmharic ? '2 ዕለታዊ ምግቦች፡ ሱሁር (ከንጋት በፊት) እና ኢፍጣር (ከፀሐይ መጥለቅ በኋላ በተምርና ሾርባ)' : '2 daily meals: Pre-dawn Suhoor & Sunset Iftar with dates and soup',
                  badge: isAmharic ? '🌙 ረመዳን' : '🌙 Ramadan'
                },
                {
                  id: 'none',
                  title: isAmharic ? 'ዘመነ ፍስክ (No Fasting)' : 'No Fasting Season (Fasika / Off-Season)',
                  sub: isAmharic ? 'ምንም ጾም የለም፡ በሁሉም ቀናት ስጋ፣ እንቁላል፣ ወተትና አሳ ይፈቀዳል' : 'Zero fasting days: Full protein, eggs, dairy and meat accessible all week',
                  badge: isAmharic ? '🥩 መደበኛ' : '🥩 Regular'
                }
              ].map(fm => {
                const isSelected = form.fasting === fm.id;
                return (
                  <Pressable
                    key={fm.id}
                    onPress={() => setForm(f => ({
                      ...f,
                      fasting: fm.id,
                      meals: fm.id === 'ramadan' ? '2' : f.meals
                    }))}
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
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Text style={{ fontSize: Typography.sm, fontWeight: '700', color: colors.black }}>{fm.title}</Text>
                        <Text style={{ fontSize: 10, fontWeight: '800', color: isSelected ? colors.primary || '#10B981' : colors.textMuted }}>{fm.badge}</Text>
                      </View>
                      <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>{fm.sub}</Text>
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

            {/* 3. Meals Today Override (1, 2, 3, 4, 5, 6 Meals) */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Text style={st.editLabel}>{t('nutrition.mealsOverride')}</Text>
              <Text style={{ fontSize: 11, color: colors.textMuted, fontWeight: '600' }}>
                {form.meals === '1' ? t('nutrition.omad') :
                  form.meals === '2' ? (form.fasting === 'ramadan' ? t('nutrition.suhoorIftar') : t('nutrition.lunchDinner')) :
                    form.meals === '3' ? t('nutrition.breakfastLunchDinner') :
                      form.meals === '4' ? t('nutrition.threeMealsOneSnack') :
                        form.meals === '5' ? t('nutrition.threeMealsTwoSnacks') : t('nutrition.sixMealsAthlete')}
              </Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: Spacing.md }}>
              {['1', '2', '3', '4', '5', '6'].map(opt => (
                <Pressable key={opt} style={[st.radio, form.meals === opt && st.radioActive, { marginRight: Spacing.sm }]} onPress={() => setForm(f => ({ ...f, meals: opt }))}>
                  <Text style={[st.radioText, form.meals === opt && st.radioTextActive]}>
                    {opt} {opt === '1' ? t('nutrition.mealSingular') : t('nutrition.mealPlural')}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            {/* 4. Food Preferences: Spice, Meal Style & Favorite Ethiopian Categories */}
            <Text style={st.editLabel}>{t('nutrition.spicePreference')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: Spacing.md }}>
              {[
                { id: 'any', label: t('nutrition.spiceAny') },
                { id: 'mild', label: t('nutrition.spiceMild') },
                { id: 'medium', label: t('nutrition.spiceMedium') },
                { id: 'spicy', label: t('nutrition.spiceSpicy') },
              ].map(sp => (
                <Pressable
                  key={sp.id}
                  style={[st.radio, form.spiceLevel === sp.id && st.radioActive, { marginRight: Spacing.sm }]}
                  onPress={() => setForm(f => ({ ...f, spiceLevel: sp.id }))}
                >
                  <Text style={[st.radioText, form.spiceLevel === sp.id && st.radioTextActive]}>{sp.label}</Text>
                </Pressable>
              ))}
            </ScrollView>

            <Text style={st.editLabel}>{t('nutrition.mealStyleLabel')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: Spacing.md }}>
              {[
                { id: 'balanced', label: t('nutrition.styleBalanced') },
                { id: 'traditional', label: t('nutrition.styleTraditional') },
                { id: 'modern', label: t('nutrition.styleModern') },
              ].map(ms => (
                <Pressable
                  key={ms.id}
                  style={[st.radio, form.mealStyle === ms.id && st.radioActive, { marginRight: Spacing.sm }]}
                  onPress={() => setForm(f => ({ ...f, mealStyle: ms.id }))}
                >
                  <Text style={[st.radioText, form.mealStyle === ms.id && st.radioTextActive]}>{ms.label}</Text>
                </Pressable>
              ))}
            </ScrollView>

            <Text style={st.editLabel}>{t('nutrition.favoriteFoodsLabel')}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.lg }}>
              {[
                { id: 'stews', label: t('nutrition.catStews') },
                { id: 'tibs_grill', label: t('nutrition.catTibsGrill') },
                { id: 'breakfast_porridge', label: t('nutrition.catPorridge') },
                { id: 'legumes_fasting', label: t('nutrition.catFasting') },
                { id: 'dairy_eggs', label: t('nutrition.catDairyEggs') },
                { id: 'fish', label: t('nutrition.catFish') },
                { id: 'greens_salads', label: t('nutrition.catGreens') },
                { id: 'fruits_smoothies', label: t('nutrition.catFruits') },
                { id: 'grains_kolo', label: t('nutrition.catGrains') },
              ].map(cat => {
                const selected = (form.favoriteCategories || []).includes(cat.id);
                return (
                  <Pressable
                    key={cat.id}
                    style={[st.tag, selected && st.tagActive]}
                    onPress={() => setForm(f => {
                      const prev = Array.isArray(f.favoriteCategories) ? f.favoriteCategories : [];
                      return {
                        ...f,
                        favoriteCategories: prev.includes(cat.id)
                          ? prev.filter(x => x !== cat.id)
                          : [...prev, cat.id],
                      };
                    })}
                  >
                    <Text style={[st.tagText, selected && st.tagTextActive]}>{cat.label}</Text>
                  </Pressable>
                );
              })}
            </View>

            {/* 5. Current Sickness & Traditional Remedies */}
            <Text style={st.editLabel}>{t('nutrition.currentSickness')}</Text>
            <TextInput style={st.editInput} placeholder={t('nutrition.searchSicknessPlaceholder')} value={search} onChangeText={setSearch} placeholderTextColor={colors.textMuted} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.sm, marginBottom: Spacing.md }}>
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

            {/* Traditional Ethiopian Healing Remedies Live Preview Card */}
            {activeRemedies.length > 0 && (
              <View style={{
                backgroundColor: '#ECFDF5',
                borderColor: '#10B981',
                borderWidth: 1.5,
                borderRadius: Radius.lg,
                padding: Spacing.md,
                marginBottom: Spacing.lg
              }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                  <Text style={{ fontSize: 18 }}>🍵</Text>
                  <Text style={{ fontSize: Typography.xs, fontWeight: '800', color: '#065F46', textTransform: 'uppercase', letterSpacing: 1 }}>
                    {isAmharic ? 'የባህላዊ የቤት ውስጥ ህክምናና ምግብ ምክረ-ሐሳብ' : 'Ethiopian Healing Remedies Active'}
                  </Text>
                </View>
                {activeRemedies.map((rem, ri) => (
                  <View key={ri} style={{ marginBottom: 6 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#047857' }}>• {rem.title}</Text>
                    <Text style={{ fontSize: 11, color: '#065F46', marginLeft: 12 }}>{rem.desc}</Text>
                  </View>
                ))}
                <Text style={{ fontSize: 10, color: '#047857', marginTop: 4, fontStyle: 'italic' }}>
                  * {isAmharic ? 'ዕለታዊ የምግብ ዝግጅቱ እነዚህን ባህላዊ ፈዋሽ ምግቦች በራስ-ሰር ያካትታል።' : 'Saving will automatically integrate these natural remedies into your daily schedule.'}
                </Text>
              </View>
            )}

          </ScrollView>

          {/* ── Fixed Sticky Footer (Always Visible Save Action) ── */}
          <View style={{
            paddingTop: Spacing.md,
            paddingBottom: 24,
            borderTopWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.white
          }}>
            <HaiilButton
              title={submitting ? (isAmharic ? 'እየተስተካከለ ነው...' : 'Regenerating Meal Plan...') : t('nutrition.saveDailySetup')}
              disabled={submitting}
              onPress={async () => {
                setSubmitting(true);
                try {
                  const contact = userContact || await AsyncStorage.getItem('@haiil_user_contact');
                  if (!contact) return;

                  // Compute updated restrictions based on selected fasting mode
                  let updatedRestrictions = ['Halal'];
                  if (form.fasting === 'series') {
                    updatedRestrictions.push('series_fasting', 'Fasting (Tsom)');
                  } else if (form.fasting === 'ramadan') {
                    updatedRestrictions.push('ramadan');
                  } else if (form.fasting === 'none') {
                    updatedRestrictions.push('no_fasting');
                  } else {
                    updatedRestrictions.push('Fasting (Tsom)'); // weekly
                  }

                  // 1. Persist updated setup & food preferences to profile in PostgreSQL
                  await fetchWithFailover(`/members/mobile-profile/${encodeURIComponent(contact)}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      daily_budget: form.budget,
                      meals_today_override: form.meals ? parseInt(form.meals) : 3,
                      current_sickness: form.sickness,
                      restrictions: updatedRestrictions,
                      food_preferences: {
                        spiceLevel: form.spiceLevel || 'any',
                        mealStyle: form.mealStyle || 'balanced',
                        favoriteCategories: Array.isArray(form.favoriteCategories) ? form.favoriteCategories : [],
                      },
                    })
                  });

                  // 2. Immediately trigger the Nutrition Engine to regenerate the plan!
                  await fetchWithFailover('/nutrition/generate', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ contact, days: 7 })
                  }).catch(e => console.warn('Regeneration trigger note:', e.message));

                  // 3. Invalidate today's caches so fresh nutrition & adapted workout load immediately
                  await AsyncStorage.removeItem('@haiil_nutrition_today');
                  await AsyncStorage.removeItem('@haiil_workout_today');
                  await AsyncStorage.removeItem('@haiil_workout_today');

                  showNotification(
                    t('nutrition.dailySetupSaved'),
                    t('nutrition.dailySetupSavedMsg'),
                    'success'
                  );

                  if (onSaved) onSaved();
                  onClose();
                } catch (e) {
                  if (isNetworkError(e)) {
                    showOfflineAlert({
                      title: t('common.connectionRequired'),
                      message: t('nutrition.dailySetupOfflineMsg'),
                      actionLabel: t('common.tryAgain'),
                    });
                  } else {
                    console.error('Failed to save daily setup', e);
                    showNotification(t('common.error'), t('nutrition.dailySetupError'), 'error');
                  }
                } finally {
                  setSubmitting(false);
                }
              }}
            />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

// ── Weekly Modal (Weekly Reflection & Dietary Rules) ─────────────────────────
const WeeklyModal = ({ visible, onClose, onRestrictionsUpdated }) => {
  const { colors, isAmharic, userContact } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  const { showNotification, showOfflineAlert } = useNotification();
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

  const weeklyDrag = useSwipeToDismiss(onClose, visible);

  if (!visible) return null;

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <View style={[st.overlay, { width: '100%', height: '100%' }]}>
        {/* Backdrop Pressable: clicking outside the sheet dismisses */}
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <Animated.View style={[st.sheet, {
          transform: [{ translateY: slideY }, { translateY: weeklyDrag.dragY }],
          height: '88%',
          maxHeight: '88%',
          paddingTop: 0,
          paddingBottom: 0,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          zIndex: 2
        }]}>
          {/* ── Fixed Sheet Header ── */}
          <View
            {...weeklyDrag.headerPanHandlers}
            style={Platform.OS === 'web' ? { touchAction: 'pan-x', userSelect: 'none' } : undefined}
          >
            <SheetDragHandle panHandlers={weeklyDrag.handlePanHandlers} barColor={colors.border} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.md }}>
              <Text style={[st.sheetTitle, { marginBottom: 0 }]}>
                {isAmharic ? 'ሳምንታዊ ግምገማ' : (t('nutrition.weeklyReflection') || 'Weekly Reflection')}
              </Text>
              <Pressable
                onPress={onClose}
                hitSlop={12}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: colors.bgSecondary || '#f3f4f6',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <Feather name="x" size={18} color={colors.textSecondary} />
              </Pressable>
            </View>
          </View>

          {/* ── Scrollable Body ── */}
          <ScrollView
            style={{ flex: 1, minHeight: 0 }}
            contentContainerStyle={{ paddingBottom: Spacing.xl }}
            showsVerticalScrollIndicator={true}
            nestedScrollEnabled={true}
            keyboardShouldPersistTaps="handled"
          >

            <Text style={st.editLabel}>{t('nutrition.wereYouHungry')}</Text>
            <View style={{ flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.md }}>
              {['Yes', 'No'].map(opt => (
                <Pressable key={opt} style={[st.radio, form.hungry === opt && st.radioActive]} onPress={() => setForm(f => ({ ...f, hungry: opt }))}>
                  <Text style={[st.radioText, form.hungry === opt && st.radioTextActive]}>{t(`nutrition.feedbackQ.yesNo.${opt}`, { defaultValue: opt })}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={st.editLabel}>{t('nutrition.portionSizes')}</Text>
            <View style={{ flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.md }}>
              {['Too Small', 'Perfect', 'Too Large'].map(opt => (
                <Pressable key={opt} style={[st.radio, form.portion === opt && st.radioActive]} onPress={() => setForm(f => ({ ...f, portion: opt }))}>
                  <Text style={[st.radioText, form.portion === opt && st.radioTextActive]}>{t(`nutrition.feedbackQ.portions.${opt}`, { defaultValue: opt })}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={st.editLabel}>{t('nutrition.lowEnergy')}</Text>
            <View style={{ flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.md }}>
              {['Yes', 'No'].map(opt => (
                <Pressable key={opt} style={[st.radio, form.lowEnergy === opt && st.radioActive]} onPress={() => setForm(f => ({ ...f, lowEnergy: opt }))}>
                  <Text style={[st.radioText, form.lowEnergy === opt && st.radioTextActive]}>{t(`nutrition.feedbackQ.yesNo.${opt}`, { defaultValue: opt })}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={st.editLabel}>{t('nutrition.discomfort')}</Text>
            <View style={{ flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.lg }}>
              {['Yes', 'No'].map(opt => (
                <Pressable key={opt} style={[st.radio, form.discomfort === opt && st.radioActive]} onPress={() => setForm(f => ({ ...f, discomfort: opt }))}>
                  <Text style={[st.radioText, form.discomfort === opt && st.radioTextActive]}>{t(`nutrition.feedbackQ.yesNo.${opt}`, { defaultValue: opt })}</Text>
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
          </ScrollView>

          {/* ── Fixed Bottom Footer Action (Always Visible & Never Cut Off) ── */}
          <View style={{
            paddingTop: Spacing.sm,
            paddingBottom: Platform.OS === 'ios' ? 28 : Spacing.md,
            borderTopWidth: 1,
            borderTopColor: colors.border,
            backgroundColor: colors.white
          }}>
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

                  // Automatically regenerate the weekly plan according to updated restrictions
                  await fetchWithFailover('/nutrition/generate', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ contact, days: 7 })
                  }).catch(() => { });

                  await AsyncStorage.removeItem('@haiil_nutrition_today');
                  await AsyncStorage.removeItem('@haiil_workout_today');

                  showNotification(t('nutrition.weeklyReflectionSaved'), t('nutrition.weeklyReflectionSavedMsg'), 'success');
                  if (onRestrictionsUpdated) onRestrictionsUpdated(restrictions);
                  onClose();
                } catch (e) {
                  if (isNetworkError(e)) {
                    showOfflineAlert({
                      title: t('common.connectionRequired'),
                      message: t('nutrition.weeklyReflectionOfflineMsg'),
                      actionLabel: t('common.tryAgain'),
                    });
                  } else {
                    console.error('Failed to submit weekly feedback', e);
                    showNotification(t('common.error'), t('nutrition.weeklyReflectionError'), 'error');
                  }
                } finally {
                  setSubmitting(false);
                }
              }}
            />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

// ── Food Detail Modal ─────────────────────────────────────────────────────
const FoodModal = ({ food, detailedFood, loadingFood, meal, visible, onClose, onLike, onDislike, onOrder, onSwap, onOpenSwapModal, foodDeliveryEnabled = false }) => {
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

  const foodDrag = useSwipeToDismiss(onClose, visible);

  if (!food) return null;

  const cleanEnglishName = (raw) => (raw || '')
    .replace(/[\u1200-\u137F]+/g, '')
    .replace(/\s*-\s*-\s*/g, ' - ')
    .replace(/\s*-\s*$/g, '')
    .replace(/\(\s*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const displayName = isAmharic
    ? (food.nameAm || food.name)
    : cleanEnglishName(food.name);
  const displayServing = isAmharic
    ? (food.servingSizeAm || food.servingSize)
    : food.servingSize;
  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <View style={[st.overlay, { width: '100%', height: '100%' }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <Animated.View style={[st.foodSheet, { transform: [{ translateY: slideY }, { translateY: foodDrag.dragY }], paddingTop: 0, maxHeight: '90%', overflow: 'hidden', zIndex: 2 }]}>
          <SheetDragHandle panHandlers={foodDrag.handlePanHandlers} barColor={colors.border} />
          <ScrollView showsVerticalScrollIndicator={true} contentContainerStyle={{ paddingBottom: Spacing.xl }}>
            <View>
              <View
                {...foodDrag.headerPanHandlers}
                style={[st.foodVisual, Platform.OS === 'web' ? { touchAction: 'pan-x', userSelect: 'none' } : null]}
              >
                {food.image ? (
                  <Image source={{ uri: food.image }} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
                ) : (
                  <Text style={st.foodEmoji}>{food.emoji}</Text>
                )}
              </View>
              <View style={{ padding: Spacing.xl }}>
                <Text style={st.foodName}>{displayName}</Text>
                <Text style={st.foodPeriod}>{meal?.emoji} {meal?.period ? t(`nutrition.periods.${meal.period}`, { defaultValue: meal.period }) : ''}</Text>

                {/* Macro grid */}
                <View style={st.macroGrid}>
                  {[[t('home.calories'), food.calories, t('common.kcal')],
                  [t('nutrition.protein'), food.protein, t('common.gram')],
                  [t('nutrition.carbs'), food.carbs, t('common.gram')],
                  [t('nutrition.fat'), food.fat, t('common.gram')]].map(([k, v, u]) => (
                    <View key={k} style={st.macroCard}>
                      <Text style={st.macroVal}>{v}<Text style={st.macroUnit}>{u}</Text></Text>
                      <Text style={st.macroKey}>{k}</Text>
                    </View>
                  ))}
                </View>
                <Text style={st.serving}>{trans('nutrition.servingSize', isAmharic ? 'የምግብ መጠን:' : 'Serving size:')} <Text style={{ fontWeight: 'bold', color: colors.black }}>{displayServing}</Text></Text>

                {isTraditionalTreatment(food) ? (
                  <View style={{
                    backgroundColor: '#ecfdf5',
                    borderColor: '#10b981',
                    borderWidth: 1.5,
                    borderRadius: 14,
                    paddingVertical: 12,
                    paddingHorizontal: 14,
                    marginVertical: 10,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12
                  }}>
                    <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#d1fae5', alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ fontSize: 24 }}>🌿</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: '#065f46' }}>
                        {isAmharic ? 'የተፈጥሮ ፈውስ • ባህላዊ ህክምና' : 'Traditional Ethiopian Treatment'}
                      </Text>
                      <Text style={{ fontSize: 11, color: '#047857', marginTop: 2, lineHeight: 16 }}>
                        {getRemedyBenefit(food, isAmharic)}
                      </Text>
                    </View>
                  </View>
                ) : (() => {
                  const v = getEthiopianVehicle(food, t);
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
                      <Text style={{ fontSize: 22 }}>{isStaple ? '🫓' : (v.type === 'complete' ? '🥖' : (v.type === 'paired_both' ? '🫓🥖' : '🫓'))}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: isStaple ? '#065f46' : (v.type === 'complete' ? '#6d28d9' : '#92400e') }}>
                          {isStaple ? t('nutrition.baseLabel', { label: v.label }) : (v.type === 'complete' ? t('nutrition.completeMealPrefix', { label: v.label }) : t('nutrition.tradVehiclePrefix', { label: v.label }))}
                        </Text>
                        <Text style={{ fontSize: 11, color: isStaple ? '#047857' : (v.type === 'complete' ? '#5b21b6' : '#b45309'), marginTop: 2 }}>
                          {isStaple
                            ? t('nutrition.stapleDesc')
                            : (v.type === 'complete'
                              ? t('nutrition.completeBreakfastDesc')
                              : t('nutrition.tradVehicleDesc', { vehicle: v.vehicle }))}
                        </Text>
                      </View>
                    </View>
                  );
                })()}

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: Spacing.md }}>{(food.tags || []).map(t => <Tag key={t} label={t} />)}</View>

                {/* Detailed Food Loading State */}
                {loadingFood && (
                  <View style={{ paddingVertical: Spacing.xl, alignItems: 'center' }}>
                    <Text style={{ color: colors.textMuted, fontSize: Typography.sm }}>{t('nutrition.loadingRecipe')}</Text>
                  </View>
                )}

                {/* Detailed Food Content */}
                {!loadingFood && detailedFood && (
                  <View style={{ marginTop: Spacing.sm }}>
                    {(isAmharic ? (detailedFood.description_am || detailedFood.description) : detailedFood.description) ? (
                      <Text style={{ fontSize: Typography.sm, color: colors.textSecondary, lineHeight: 22, marginBottom: Spacing.lg }}>
                        {isAmharic ? (detailedFood.description_am || detailedFood.description) : detailedFood.description}
                      </Text>
                    ) : null}

                    {detailedFood.is_recipe && (!detailedFood.recipe || !detailedFood.recipe.steps || detailedFood.recipe.steps.length === 0) && (
                      <Text style={{ fontSize: Typography.sm, color: colors.textMuted, fontStyle: 'italic', marginBottom: Spacing.lg }}>
                        {t('nutrition.preparationUnavailable')}
                      </Text>
                    )}

                    {detailedFood.is_recipe && detailedFood.recipe && (
                      <>
                        {/* Ingredients */}
                        {detailedFood.recipe.ingredients && detailedFood.recipe.ingredients.length > 0 && (
                          <View style={{ marginBottom: Spacing.lg }}>
                            <Text style={{ fontSize: Typography.md, fontWeight: '700', color: colors.black, marginBottom: Spacing.sm }}>{t('nutrition.ingredients')}</Text>
                            <View style={{ backgroundColor: 'rgba(0,0,0,0.03)', borderRadius: Radius.lg, padding: Spacing.md }}>
                              {detailedFood.recipe.ingredients.map((ing, i) => (
                                <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: i < detailedFood.recipe.ingredients.length - 1 ? 1 : 0, borderBottomColor: 'rgba(0,0,0,0.05)' }}>
                                  <Text style={{ color: colors.textSecondary, fontSize: Typography.sm }}>
                                    {isAmharic ? (ing.ingredient_name_am || ing.ingredient_name) : ing.ingredient_name}
                                  </Text>
                                  <Text style={{ color: colors.black, fontWeight: '600', fontSize: Typography.sm }}>{ing.quantity} {ing.unit}</Text>
                                </View>
                              ))}
                            </View>
                          </View>
                        )}

                        {/* Preparation Steps */}
                        {detailedFood.recipe.steps && detailedFood.recipe.steps.length > 0 && (
                          <View style={{ marginBottom: Spacing.lg }}>
                            <Text style={{ fontSize: Typography.md, fontWeight: '700', color: colors.black, marginBottom: Spacing.sm }}>{t('nutrition.howToPrepare')}</Text>
                            <View style={{ gap: Spacing.sm }}>
                              {detailedFood.recipe.steps.map((step, i) => (
                                <View key={i} style={{ flexDirection: 'row', gap: Spacing.sm, backgroundColor: colors.white, padding: Spacing.md, borderRadius: Radius.lg, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 }}>
                                  <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
                                    <Text style={{ color: colors.white, fontWeight: 'bold', fontSize: 12 }}>{step.step_number}</Text>
                                  </View>
                                  <View style={{ flex: 1 }}>
                                    <Text style={{ color: colors.textSecondary, fontSize: Typography.sm, lineHeight: 20 }}>{step.instruction}</Text>
                                    {step.duration_minutes > 0 && (
                                      <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '600', marginTop: 4 }}>⏱ {step.duration_minutes} {t('common.min')}</Text>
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
                        <Text style={{ fontSize: Typography.md, fontWeight: '700', color: colors.black, marginBottom: Spacing.sm }}>{t('nutrition.pairsWellWith')}</Text>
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
                              <Text style={{ fontSize: Typography.sm, fontWeight: '600', color: colors.black, textAlign: 'center' }} numberOfLines={2}>
                                {isAmharic ? (pair.related_food_name_am || pair.related_food_name) : pair.related_food_name}
                              </Text>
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

                {/* Smart Swap Trigger / Fixed Treatment Notice */}
                {isTraditionalTreatment(food) ? (
                  <View style={{
                    marginTop: Spacing.sm,
                    marginBottom: 4,
                    padding: 14,
                    borderRadius: Radius.lg,
                    backgroundColor: '#f0fdf4',
                    borderWidth: 1.5,
                    borderColor: '#86efac'
                  }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <Feather name="shield" size={16} color="#059669" />
                      <Text style={{ fontSize: 13, fontWeight: '800', color: '#065f46' }}>
                        {isAmharic ? 'ይህ ባህላዊ ፈውስ አይቀየርም (Fixed Remedy)' : 'Fixed Therapeutic Treatment'}
                      </Text>
                    </View>
                    <Text style={{ fontSize: 12, color: '#047857', lineHeight: 17 }}>
                      {isAmharic
                        ? 'ይህ የተፈጥሮ ባህላዊ መጠጥ ለህመም ማገገሚያ እቅድዎ የተመደበ በመሆኑ በሌላ ምግብ አይቀየርም።'
                        : 'This therapeutic natural drink is tailored specifically for your active recovery and cannot be swapped with other foods.'}
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, backgroundColor: '#ffffff', padding: 8, borderRadius: Radius.md, borderWidth: 1, borderColor: '#a7f3d0' }}>
                      <Text style={{ fontSize: 13 }}>🍵</Text>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: '#065f46' }}>
                        {isAmharic ? 'ምክር፡ ከምግብ 20-30 ደቂቃ በፊት ለብ አድርገው ይጠጡ' : 'Tip: Sip warm 20–30 mins before your meal'}
                      </Text>
                    </View>
                  </View>
                ) : (
                  onOpenSwapModal ? (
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
                              {t('nutrition.compareAlternatives')}
                            </Text>
                            <Text style={{ fontSize: 11, color: '#7c3aed', marginTop: 1 }}>
                              {t('nutrition.evaluateByMetrics')}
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
                            {t('nutrition.quickAutoSwap')}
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
                          {t('nutrition.swapEthiopianAlt')}
                        </Text>
                      </Pressable>
                    )
                  )
                )}

                {food.deliverable && foodDeliveryEnabled ? (
                  <HaiilButton title={`${t('nutrition.orderMeal')}  —  ${food.price} ${t('common.etb')}`} onPress={() => { onOrder(food); onClose(); }} style={{ marginTop: Spacing.md }} />
                ) : (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: Radius.lg, backgroundColor: colors.bgSecondary, borderWidth: 1, borderColor: colors.border, marginTop: Spacing.md }}>
                    <Feather name="home" size={16} color={colors.textSecondary} />
                    <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary, flex: 1 }}>
                      {t('nutrition.cookYourselfTitle')}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </ScrollView>
        </Animated.View>
      </View>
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
  const { colors, isAmharic, userContact } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  const slideY = useRef(new Animated.Value(500)).current;
  const [activeTab, setActiveTab] = useState('all'); // all | budget | speed | protein
  const [liveAlternatives, setLiveAlternatives] = useState([]);
  const [loadingAlts, setLoadingAlts] = useState(false);

  useEffect(() => {
    if (visible) {
      Animated.spring(slideY, { toValue: 0, tension: 85, friction: 14, useNativeDriver: true }).start();
      if (food && meal) {
        setLoadingAlts(true);
        const q = new URLSearchParams({
          mealPeriod: String(meal.period || 'lunch'),
          foodId: String(food.foodId || food.id || ''),
          contact: String(userContact || ''),
          date: String(activeDate || ''),
        });
        fetchWithFailover(`/nutrition/swap-alternatives?${q.toString()}`)
          .then(r => (r.ok ? r.json() : null))
          .then(data => {
            if (Array.isArray(data?.alternatives) && data.alternatives.length > 0) {
              setLiveAlternatives(data.alternatives.map(alt => ({
                id: alt.food_id,
                foodId: alt.food_id,
                name: alt.name,
                nameAm: alt.nameAm || alt.name,
                calories: Math.max(80, Number(alt.calories) || 320),
                protein: Number(alt.protein) || 12,
                carbs: Number(alt.carbs) || 40,
                fat: Number(alt.fat) || 8,
                price: Number(alt.price) || 65,
                totalTime: 25,
                prepTime: 10,
                cookTime: 15,
                emoji: alt.emoji || '🍲',
                portionName: alt.portionName || '1 plate',
                portionNameAm: alt.portionNameAm || alt.portionName || '1 ሳህን',
                vehicle: alt.vehicleType === 'injera' ? t('nutrition.servedWithInjera') : t('nutrition.altTag'),
                vehicleType: alt.vehicleType || 'none',
                image: alt.imageUrl,
                category: meal.period,
              })));
            } else {
              setLiveAlternatives([]);
            }
          })
          .catch(() => setLiveAlternatives([]))
          .finally(() => setLoadingAlts(false));
      }
    } else {
      slideY.setValue(500);
    }
  }, [visible, food?.id, meal?.period, activeDate, userContact]);

  const swapDrag = useSwipeToDismiss(onClose, visible);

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

  const isBreakfast = (meal.period || '').toLowerCase().includes('breakfast') || String(meal.period || '').includes('ቁርስ');
  const lowerName = (food.name || '').toLowerCase();
  const isSide = lowerName.includes('gomen') || lowerName.includes('salata') || lowerName.includes('tikil') || lowerName.includes('fosoliya') || (food.calories < 120 && !isBreakfast);

  const fallbackPool = isBreakfast
    ? ETHIOPIAN_SMART_SWAP_CATALOG.breakfast
    : (isSide ? ETHIOPIAN_SMART_SWAP_CATALOG.side : ETHIOPIAN_SMART_SWAP_CATALOG.stew);
  const rawPool = liveAlternatives.length > 0 ? liveAlternatives : fallbackPool;

  const targetCalories = food.calories && food.calories > 0 ? food.calories : 480;
  const targetPrice = food.price || (isBreakfast ? 50 : (isSide ? 25 : 60));
  const targetTime = isSide ? 15 : (isBreakfast ? 20 : 35);

  // Exclude identical dish, and exclude egg/meat on Fasting days when falling back to static catalog
  let alternatives = rawPool.filter(c => c.id !== food.foodId && !String(c.name || '').toLowerCase().includes(lowerName.split(' ')[0]));
  if (alternatives.length === 0) alternatives = rawPool;
  if (isFastingDay && liveAlternatives.length === 0) {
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
      <View style={[st.overlay, { width: '100%', height: '100%' }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <Animated.View style={[st.foodSheet, { transform: [{ translateY: slideY }, { translateY: swapDrag.dragY }], paddingTop: 0, maxHeight: '90%', zIndex: 2 }]}>
          <View>
            <View
              {...swapDrag.headerPanHandlers}
              style={Platform.OS === 'web' ? { touchAction: 'pan-x', userSelect: 'none' } : undefined}
            >
              {/* Top Handle */}
              <SheetDragHandle panHandlers={swapDrag.handlePanHandlers} barColor={colors.border} />

              {/* Clean Modal Header */}
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.lg, paddingTop: 4 }}>
                <View>
                  <Text style={{ fontSize: Typography.lg, fontWeight: '800', color: colors.black }}>
                    {t('nutrition.swapDishTitle')}
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 1 }}>
                    {t('nutrition.swapDishSub')}
                  </Text>
                </View>
                <Pressable
                  onPress={onClose}
                  style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.bgSecondary, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Feather name="x" size={16} color={colors.textSecondary} />
                </Pressable>
              </View>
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
                  {t('nutrition.replacingLabel')}
                </Text>
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#111827' }} numberOfLines={1}>
                  {isAmharic ? (food.nameAm || food.name) : (food.name || '').replace(/[\u1200-\u137F]+/g, '').replace(/\s*-\s*$/, '').trim()}
                </Text>
              </View>
              <Text style={{ fontSize: 11, fontWeight: '700', color: '#059669' }}>
                {targetCalories} {t('common.kcal')} • {targetPrice} {t('common.etb')}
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
                { id: 'all', label: t('nutrition.allFilter') },
                { id: 'budget', label: t('nutrition.lowestPriceFilter') },
                { id: 'speed', label: t('nutrition.fastestFilter') },
                { id: 'protein', label: t('nutrition.mostProteinFilter') }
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
          </View>

          {/* Alternative Cards List */}
          <ScrollView
            showsVerticalScrollIndicator={true}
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
                ? t('nutrition.saveAmtEtb', { amt: Math.abs(priceDelta) })
                : (isSamePrice ? t('nutrition.equalPrice') : `+${priceDelta} ${t('common.etb')}`);

              const timeDelta = cand.totalTime - targetTime;
              const isFaster = timeDelta < 0;
              const isSameTime = timeDelta === 0;
              const timeDeltaLabel = isFaster
                ? t('nutrition.minFaster', { min: Math.abs(timeDelta) })
                : (isSameTime ? t('nutrition.sameTime') : `+${timeDelta}${t('nutrition.minShort')}`);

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
                          {isAmharic ? (cand.nameAm || cand.name) : (cand.name || '').split(/\s*-\s*[\u1200-\u137F]/)[0].replace(/[\u1200-\u137F]/g, '').trim()}
                        </Text>
                        <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 1 }}>
                          {isAmharic ? (cand.portionNameAm || cand.portionName) : cand.portionName}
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
                        {t('nutrition.moneyCol')}
                      </Text>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: '#111827', marginTop: 1 }}>
                        {cand.price} {t('common.etb')}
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
                        {t('nutrition.timeCol')}
                      </Text>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: '#111827', marginTop: 1 }}>
                        {cand.totalTime} {t('common.min')}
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
                        {t('nutrition.energyCol')}
                      </Text>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: '#111827', marginTop: 1 }}>
                        {scaledCalories} {t('common.kcal')}
                      </Text>
                      <Text style={{ fontSize: 9, fontWeight: '700', color: '#7c3aed', marginTop: 1 }}>
                        {Math.round(scaledProtein)}{t('nutrition.proteinUnitG')}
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
                      {t('nutrition.swapToThisDish')}
                    </Text>
                    <Feather name="arrow-right" size={13} color={colors.white} />
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
};

const FoodCard = ({ food, meal, onPress, onToggleEaten }) => {
  const { colors, isAmharic } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  const scale = useRef(new Animated.Value(1)).current;
  const spring = (v) => Animated.spring(scale, { toValue: v, tension: 300, friction: 20, useNativeDriver: true }).start();
  const vehicle = getEthiopianVehicle(food, t);
  const isTreatment = isTraditionalTreatment(food);

  const cleanEnglishName = (raw) => (raw || '')
    .replace(/[\u1200-\u137F]+/g, '')
    .replace(/\s*-\s*-\s*/g, ' - ')
    .replace(/\s*-\s*$/g, '')
    .replace(/\(\s*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const displayName = isAmharic
    ? (food.nameAm || food.name)
    : cleanEnglishName(food.name);
  const displayServing = isAmharic
    ? (food.servingSizeAm || food.servingSize)
    : food.servingSize;

  // Dedicated Treatment / Remedy Card UI on the Meal List
  if (isTreatment) {
    const remedyBenefit = getRemedyBenefit(food, isAmharic);
    return (
      <Animated.View style={{ transform: [{ scale }], marginBottom: Spacing.sm }}>
        <Pressable
          style={{
            backgroundColor: '#f0fdf4',
            borderRadius: Radius.xl,
            borderWidth: 1.5,
            borderColor: '#10b981',
            padding: Spacing.md,
            shadowColor: '#10b981',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.1,
            shadowRadius: 8,
            elevation: 2
          }}
          onPress={() => onPress(food, meal)}
          onPressIn={() => spring(0.98)}
          onPressOut={() => spring(1)}
        >
          {/* Top badge row */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <View style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              backgroundColor: '#dcfce7',
              paddingHorizontal: 10,
              paddingVertical: 3,
              borderRadius: Radius.full
            }}>
              <Text style={{ fontSize: 12 }}>🌿</Text>
              <Text style={{ fontSize: 10, fontWeight: '800', color: '#047857', letterSpacing: 0.3 }}>
                {isAmharic ? 'የተፈጥሮ ፈውስ • ባህላዊ ህክምና' : 'TRADITIONAL TREATMENT'}
              </Text>
            </View>
            <View style={{
              backgroundColor: '#e0f2fe',
              paddingHorizontal: 8,
              paddingVertical: 2,
              borderRadius: Radius.full
            }}>
              <Text style={{ fontSize: 10, fontWeight: '700', color: '#0369a1' }}>
                {isAmharic ? 'ሙቅ ሆኖ የሚወሰድ' : 'Drink Warm'}
              </Text>
            </View>
          </View>

          {/* Main content row */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.md }}>
            <View style={{
              width: 50,
              height: 50,
              borderRadius: 25,
              backgroundColor: '#dcfce7',
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1.5,
              borderColor: '#86efac'
            }}>
              <Text style={{ fontSize: 26 }}>🍵</Text>
            </View>

            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: Typography.md, fontWeight: '800', color: '#064e3b' }} numberOfLines={1}>
                {displayName}
              </Text>
              <Text style={{ fontSize: 11, color: '#047857', fontWeight: '500', marginTop: 2, lineHeight: 15 }} numberOfLines={2}>
                {remedyBenefit}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: '#059669' }}>
                  {food.calories} {t('common.kcal')}
                </Text>
                <Text style={{ color: '#a7f3d0', fontSize: 10 }}>•</Text>
                <Text style={{ fontSize: 11, fontWeight: '600', color: '#047857' }}>
                  {displayServing || t('nutrition.portionDefault')}
                </Text>
                <Text style={{ color: '#a7f3d0', fontSize: 10 }}>•</Text>
                <Text style={{ fontSize: 11, fontWeight: '700', color: '#065f46' }}>
                  {food.price} {t('common.etb')}
                </Text>
              </View>
            </View>

            <Pressable
              style={{ padding: 6 }}
              onPress={() => onToggleEaten(food.id)}
            >
              <Feather
                name={food.eaten ? 'check-circle' : 'circle'}
                size={26}
                color={food.eaten ? '#059669' : '#9ca3af'}
              />
            </Pressable>
          </View>
        </Pressable>
      </Animated.View>
    );
  }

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
            <Text style={st.foodCardCal}>{food.calories} {t('common.kcal')}</Text>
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
const HydrationTracker = ({ dayKey }) => {
  const { colors, userContact } = useGlobalContext();
  const { t } = useTranslation();
  const isFocused = useIsFocused();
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
      // 1. Check local storage first for offline / instant retention
      const activeContact = userContact || await AsyncStorage.getItem('@haiil_user_contact') || 'default';
      const hydCacheKey = `@haiil_hydration_ml_${activeContact}_${dayKey || 'today'}`;
      const [localCached, localMlRaw] = await Promise.all([
        AsyncStorage.getItem('@haiil_hydration_factors'),
        AsyncStorage.getItem(hydCacheKey),
      ]);
      let localFactors = localCached ? JSON.parse(localCached) : null;
      const localMl = parseInt(localMlRaw || '0', 10) || 0;

      let weight = 70;
      let hFactors = localFactors || [];
      let currentMl = localMl;

      if (activeContact && activeContact !== 'default') {
        try {
          const res = await fetchWithFailover(`/members/mobile-profile/${encodeURIComponent(activeContact)}`);
          if (res.ok) {
            const data = await res.json();
            weight = data.stats?.weight || 70;
            if (!localFactors && data.stats?.hydrationFactors) {
              hFactors = data.stats.hydrationFactors;
            }
            const serverMl = data.stats?.todayHydrationMl || 0;
            currentMl = Math.max(serverMl, localMl);
            await AsyncStorage.setItem(hydCacheKey, String(currentMl)).catch(() => { });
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
    if (isFocused) {
      fetchHydrationData();
    }
  }, [userContact, dayKey, isFocused]);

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
    const nextGlasses = glasses + 1;
    setGlasses(nextGlasses); // Optimistic UI update
    const activeContact = userContact || await AsyncStorage.getItem('@haiil_user_contact') || 'default';
    const hydCacheKey = `@haiil_hydration_ml_${activeContact}_${dayKey || 'today'}`;
    await AsyncStorage.setItem(hydCacheKey, String(nextGlasses * 250)).catch(() => { });

    try {
      const res = await fetchWithFailover(`/members/hydration/log/${encodeURIComponent(activeContact)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount_ml: 250 })
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
    } catch (err) {
      if (isNetworkError(err)) {
        await enqueueOfflineMutation({
          type: 'hydration_log',
          payload: { contact: activeContact, amount_ml: 250 },
        });
      } else {
        console.warn('Failed to log hydration', err);
        setGlasses(g => Math.max(0, g - 1)); // Revert on server error
        await AsyncStorage.setItem(hydCacheKey, String(Math.max(0, nextGlasses - 1) * 250)).catch(() => { });
      }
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
          <Text style={{ fontSize: Typography.xs, fontWeight: '800', color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 1 }}>{t('nutrition.hydration')}</Text>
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
            <Text style={{ fontSize: Typography.xs, color: colors.textMuted, fontWeight: '600' }}>{glasses * 250} {t('nutrition.mlConsumed')}</Text>
            <Text style={{ fontSize: Typography.xs, color: colors.info, fontWeight: '700', marginTop: 4 }}>{t('nutrition.tapToLog')}</Text>
          </>
        )}
      </Pressable>

      <Modal transparent visible={settingsVisible} animationType="fade">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ backgroundColor: colors.bg, width: '85%', borderRadius: Radius.xl, padding: Spacing.xl, ...Shadow.lg }}>
            <Text style={{ fontSize: Typography.lg, fontWeight: 'bold', color: colors.textPrimary, marginBottom: Spacing.md }}>{t('nutrition.hydrationFactors')}</Text>

            {[
              { key: 'creatine', label: t('nutrition.creatine'), sub: '+750ml' },
              { key: 'salt', label: t('nutrition.salty'), sub: '+500ml' },
              { key: 'hot', label: t('nutrition.hotClimate'), sub: '+500ml' },
              { key: 'active', label: t('nutrition.highActivity'), sub: '+500ml' },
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
              <HaiilButton title={t('common.cancel')} variant="outline" onPress={() => setSettingsVisible(false)} style={{ flex: 1 }} />
              <HaiilButton title={t('common.save')} loading={saving} onPress={saveFactors} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </Animated.View>
  );
};

const RecoveryWidget = () => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  return (
    <View style={{ backgroundColor: colors.charcoal, borderRadius: Radius.xxl, padding: Spacing.lg, flex: 1, overflow: 'hidden', justifyContent: 'space-between' }}>
      <Text style={{ fontSize: Typography.xs, fontWeight: '800', color: 'rgba(255,255,255,0.6)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: Spacing.sm }}>{t('nutrition.recovery')}</Text>
      <View style={{ alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.1)', padding: 10, borderRadius: 14, marginBottom: Spacing.sm }}>
        <Feather name="moon" size={20} color={colors.white} />
      </View>
      <Text style={{ fontSize: Typography.sm, color: colors.white, fontWeight: '600', lineHeight: 20 }}>{t('nutrition.targetSleep')}</Text>
    </View>
  );
};

// ── Delivery Modal ─────────────────────────────────────────────────────────
const DeliveryModal = ({ visible, items, periodName, ratePerMeter = 0.05, gymName, onClose, onCashCheckout, onChapaCheckout }) => {
  const { colors, isAmharic } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  const [step, setStep] = useState('cart'); // cart | location | payment
  const [locType, setLocType] = useState('gym'); // gym | custom
  const [address, setAddress] = useState('');
  const [distanceMeters, setDistanceMeters] = useState('1000');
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

  const deliveryDrag = useSwipeToDismiss(onClose, visible);

  if (!items || items.length === 0) return null;

  const subtotal = items.reduce((s, f) => s + Number(f.price || 0), 0);
  const parsedDist = locType === 'gym' ? 0 : Math.max(0, Number(distanceMeters) || 0);
  const deliveryFee = locType === 'gym' ? 0 : Math.round(parsedDist * Number(ratePerMeter || 0) * 100) / 100;
  const total = Math.round((subtotal + deliveryFee) * 100) / 100;

  const confirmOrder = () => {
    if (method === 'cash') {
      onCashCheckout(total, address, locType, parsedDist, deliveryFee);
    } else if (method === 'chapa') {
      onChapaCheckout(total, address, locType, parsedDist, deliveryFee);
    }
  };

  const paymentMethods = [
    { id: 'chapa', label: t('nutrition.chapaPayMethod'), emoji: '💳' },
    { id: 'cash', label: t('nutrition.cashPayMethod'), emoji: '💵' },
  ];

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <View style={[st.overlay, { width: '100%', height: '100%' }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <Animated.View style={[st.deliverySheet, { paddingTop: 0, transform: [{ translateY: slideY }, { translateY: deliveryDrag.dragY }], zIndex: 2 }]}>
          <View style={{ flex: 1 }}>
            <View
              {...deliveryDrag.headerPanHandlers}
              style={Platform.OS === 'web' ? { touchAction: 'pan-x', userSelect: 'none' } : undefined}
            >
              <SheetDragHandle panHandlers={deliveryDrag.handlePanHandlers} barColor={colors.border} />
              <Text style={st.deliveryTitle}>
                {step === 'cart' ? <><FontAwesome5 name="shopping-cart" size={20} /> {t(`nutrition.periods.${periodName}`, { defaultValue: periodName })} {t('nutrition.orderSuffix')}</> :
                  step === 'location' ? <><FontAwesome5 name="map-marker-alt" size={20} /> {t('nutrition.deliverWhereStep')}</> :
                    step === 'payment' ? <><FontAwesome5 name="credit-card" size={20} /> {t('nutrition.paymentStep')}</> : <><FontAwesome5 name="biking" size={20} /> {t('nutrition.liveTrackingStep')}</>}
              </Text>
            </View>

            {step === 'cart' && (
              <ScrollView showsVerticalScrollIndicator={false}>
                {items.map((food, i) => (
                  <View key={`${food.id}-${i}`} style={st.deliveryItem}>
                    <View style={st.deliveryItemImg}><Text style={{ fontSize: 36 }}>{food.emoji}</Text></View>
                    <View style={{ flex: 1 }}>
                      <Text style={st.deliveryItemName}>{isAmharic ? (food.nameAm || food.name) : food.name}</Text>
                      <Text style={st.deliveryItemSub}>{food.calories} {t('common.kcal')}</Text>
                    </View>
                    <Text style={st.deliveryItemPrice}>{food.price} {t('common.etb')}</Text>
                  </View>
                ))}
                <Divider />
                <View style={st.summaryRows}>
                  <View style={st.summaryRow}><Text style={st.summaryKey}>{t('nutrition.subtotal')}</Text><Text style={st.summaryVal}>{subtotal} {t('common.etb')}</Text></View>
                </View>
                <HaiilButton title={t('nutrition.chooseDeliveryLocation')} onPress={() => setStep('location')} style={{ marginTop: Spacing.lg, marginBottom: 40 }} />
              </ScrollView>
            )}

            {step === 'location' && (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={st.locTabs}>
                  <Pressable style={[st.locTab, locType === 'gym' && st.locTabActive]} onPress={() => setLocType('gym')}>
                    <Text style={[st.locTabText, locType === 'gym' && st.locTabTextActive]}><FontAwesome5 name="dumbbell" size={14} /> {t('nutrition.toGym')}</Text>
                  </Pressable>
                  <Pressable style={[st.locTab, locType === 'custom' && st.locTabActive]} onPress={() => setLocType('custom')}>
                    <Text style={[st.locTabText, locType === 'custom' && st.locTabTextActive]}><FontAwesome5 name="map-marker-alt" size={14} /> {t('nutrition.customLocation')}</Text>
                  </Pressable>
                </View>

                {locType === 'gym' ? (
                  <HaiilCard style={{ marginTop: Spacing.sm, borderColor: colors.black, borderWidth: 1 }}>
                    <Text style={{ fontWeight: 'bold' }}>
                      {gymName ? `${gymName} (${t('delivery.freeLabel')})` : t('nutrition.gymFreeDelivery')}
                    </Text>
                    <Text style={{ color: colors.textMuted, marginTop: 4 }}>{t('nutrition.gymReceptionNote')}</Text>
                  </HaiilCard>
                ) : (
                  <>
                    <View style={{ marginTop: Spacing.sm }}>
                      <Text style={{ fontWeight: 'bold', fontSize: Typography.md, marginBottom: 8, color: colors.textSecondary }}>{t('nutrition.deliveryDetails')}</Text>
                      <TextInput
                        style={[st.addrInput, { textAlignVertical: 'top' }]}
                        value={address}
                        onChangeText={setAddress}
                        placeholder={t('nutrition.addressPlaceholder')}
                        placeholderTextColor={colors.textMuted}
                        multiline
                      />
                      <Text style={{ color: colors.textMuted, fontSize: Typography.xs, marginTop: 8, fontStyle: 'italic' }}>
                        {t('nutrition.deliveryHint')}
                      </Text>

                      <View style={{ marginTop: Spacing.md }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <Text style={{ fontWeight: 'bold', fontSize: Typography.sm, color: colors.textSecondary }}>
                            {t('nutrition.distanceMetersLabel')}
                          </Text>
                          <Text style={{ fontSize: Typography.xs, color: colors.textMuted }}>
                            {t('nutrition.ratePerMeterNote', { rate: ratePerMeter })}
                          </Text>
                        </View>
                        <TextInput
                          style={[st.addrInput, { minHeight: 44, paddingVertical: 10 }]}
                          value={distanceMeters}
                          onChangeText={(txt) => setDistanceMeters(txt.replace(/[^\d.]/g, ''))}
                          keyboardType="numeric"
                          placeholder={t('nutrition.distanceMetersPlaceholder')}
                          placeholderTextColor={colors.textMuted}
                        />
                        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                          {['500', '1000', '2000', '3000'].map((mVal) => {
                            const activeChip = String(distanceMeters) === mVal;
                            return (
                              <Pressable
                                key={mVal}
                                onPress={() => setDistanceMeters(mVal)}
                                style={{
                                  paddingHorizontal: 12,
                                  paddingVertical: 6,
                                  borderRadius: 999,
                                  backgroundColor: activeChip ? colors.black : colors.bgSecondary,
                                  borderWidth: 1,
                                  borderColor: activeChip ? colors.black : colors.border,
                                }}
                              >
                                <Text style={{ fontSize: 12, fontWeight: '700', color: activeChip ? colors.white : colors.textPrimary }}>
                                  {t('delivery.distanceLabel', { meters: mVal })}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                    </View>
                  </>
                )}

                <Divider />
                <View style={st.summaryRows}>
                  <View style={st.summaryRow}><Text style={st.summaryKey}>{t('nutrition.subtotal')}</Text><Text style={st.summaryVal}>{subtotal} {t('common.etb')}</Text></View>
                  <View style={st.summaryRow}>
                    <Text style={st.summaryKey}>
                      {t('nutrition.deliveryFee')}
                      {locType === 'custom' && parsedDist > 0 ? ` (${t('delivery.distanceLabel', { meters: parsedDist })})` : ''}
                    </Text>
                    <Text style={st.summaryVal}>{deliveryFee} {t('common.etb')}</Text>
                  </View>
                  <View style={st.summaryRow}><Text style={st.summaryKeyBold}>{t('nutrition.total')}</Text><Text style={st.summaryKeyBold}>{total} {t('common.etb')}</Text></View>
                </View>

                <HaiilButton
                  title={t('nutrition.proceedPayment')}
                  onPress={() => {
                    if (locType === 'custom' && !address.trim()) {
                      alert(t('nutrition.enterAddressAlert'));
                      return;
                    }
                    if (locType === 'custom' && parsedDist <= 0) {
                      alert(t('nutrition.enterDistanceAlert'));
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
                <Text style={st.payAmount}>{total} {t('common.etb')}</Text>
                <View style={st.methodGrid}>
                  {paymentMethods.map(m => (
                    <Pressable key={m.id} style={[st.methodCard, method === m.id && st.methodActive]} onPress={() => setMethod(m.id)}>
                      <Text style={st.methodEmoji}>{m.emoji}</Text>
                      <Text style={[st.methodLabel, method === m.id && { color: colors.white }]}>{m.label}</Text>
                    </Pressable>
                  ))}
                </View>
                <HaiilButton
                  title={t('nutrition.continueWith', { method: paymentMethods.find(m => m.id === method)?.label })}
                  onPress={confirmOrder}
                  style={{ marginTop: Spacing.xl, marginBottom: 40 }}
                />
              </ScrollView>
            )}

          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

// ── NUTRITION SCREEN ──────────────────────────────────────────────────────
export const NutritionScreen = ({ navigation }) => {
  const { colors, isAmharic, userContact } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  const { showNotification, showOfflineAlert } = useNotification();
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
    if (isTraditionalTreatment(foodItem)) {
      showNotification(
        t('nutrition.remedyCannotSwapTitle'),
        t('nutrition.remedyCannotSwapMsg'),
        'info'
      );
      return;
    }
    setSmartSwapFood(foodItem);
    setSmartSwapMeal(mealItem);
    setFoodVisible(false);
    setSmartSwapVisible(true);
  };

  const handleSelectSwapAlternative = async (candidate, targetFood, targetMeal) => {
    if (!candidate || !targetFood || !targetMeal) return;

    // Equal-Nutrition Proportional Scaling: strictly preserve target calories
    const targetCalories = targetFood.calories && targetFood.calories > 0 ? targetFood.calories : candidate.calories;
    const scale = targetCalories / candidate.calories;

    const finalCalories = Math.round(targetCalories);
    const finalProtein = Math.round(candidate.protein * scale * 10) / 10;
    const finalCarbs = Math.round(candidate.carbs * scale * 10) / 10;
    const finalFat = Math.round(candidate.fat * scale * 10) / 10;

    const priceDiff = candidate.price - (targetFood.price || 50);
    const savingsText = priceDiff < 0
      ? t('nutrition.savedEtb', { amt: Math.abs(priceDiff) })
      : (priceDiff === 0 ? t('nutrition.equalCost') : `+${priceDiff} ${t('common.etb')}`);

    setMeals(prevMeals => prevMeals.map(m => {
      if (m.period !== targetMeal.period) return m;
      return {
        ...m,
        items: m.items.map(it => {
          if (it.id !== targetFood.id) return it;
          return {
            ...it,
            foodId: candidate.foodId || candidate.id || it.foodId,
            name: candidate.name,
            nameAm: candidate.nameAm || candidate.name,
            calories: finalCalories,
            protein: finalProtein,
            carbs: finalCarbs,
            fat: finalFat,
            servingSize: candidate.portionName || it.servingSize,
            servingSizeAm: candidate.portionNameAm || candidate.portionName || it.servingSizeAm,
            vehicleType: candidate.vehicleType || it.vehicleType,
            price: candidate.price,
            emoji: candidate.emoji,
            totalTime: candidate.totalTime,
            prepTime: candidate.prepTime,
            cookTime: candidate.cookTime,
            tags: [t('nutrition.altTag'), candidate.category]
          };
        })
      };
    }));

    const swappedDisplayName = isAmharic ? (candidate.nameAm || candidate.name) : candidate.name;
    setSmartSwapVisible(false);
    showNotification(
      t('nutrition.dishSwapped'),
      t('nutrition.swappedDetail', { name: swappedDisplayName, cal: finalCalories, savings: savingsText, time: candidate.totalTime || 25 }),
      'success'
    );

    // Persist swap to PostgreSQL database
    const selectedDayObj = selectedDate ? new Date(selectedDate) : new Date();
    const swapPayload = {
      contact: userContact || '',
      date: selectedDayObj,
      mealPeriod: targetMeal.period,
      oldFoodId: targetFood.id,
      oldFoodName: targetFood.name,
      newFood: {
        id: candidate.foodId || candidate.id,
        foodId: candidate.foodId || candidate.id,
        name: candidate.name,
        nameAm: candidate.nameAm || candidate.name,
        calories: finalCalories,
        protein: finalProtein,
        carbs: finalCarbs,
        fat: finalFat,
        servingSize: candidate.portionName,
        servingSizeAm: candidate.portionNameAm || candidate.portionName,
        price: candidate.price,
        vehicleType: candidate.vehicleType || 'none'
      }
    };
    try {
      const res = await fetchWithFailover('/api/algorithm/swap', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(swapPayload)
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch (err) {
      if (isNetworkError(err)) {
        await enqueueOfflineMutation({ type: 'nutrition_swap', payload: swapPayload });
      } else {
        console.warn('Could not persist swap:', err);
      }
    }
  };

  const [deliveryItems, setDeliveryItems] = useState([]);
  const [deliveryPeriod, setDeliveryPeriod] = useState('');
  const [deliveryVisible, setDeliveryVisible] = useState(false);

  const [chapaVisible, setChapaVisible] = useState(false);
  const [pendingOrderData, setPendingOrderData] = useState(null);
  const [foodDeliveryEnabled, setFoodDeliveryEnabled] = useState(false);
  const [deliveryRatePerMeter, setDeliveryRatePerMeter] = useState(0.05);
  const [userGymName, setUserGymName] = useState('');

  const [dailyVisible, setDailyVisible] = useState(false);
  const [weeklyVisible, setWeeklyVisible] = useState(false);

  const { startDelivery } = useDelivery();
  const opacity = useRef(new Animated.Value(0)).current;

  const isNutritionFocused = useIsFocused();
  const getLocalDateStr = useCallback(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);
  const [todayStr, setTodayStr] = useState(() => getLocalDateStr());
  const [selectedDate, setSelectedDate] = useState(() => getLocalDateStr());
  const [userRestrictions, setUserRestrictions] = useState(['Halal', 'Fasting (Tsom)']);

  const refreshRestrictions = useCallback(async () => {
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
          const rawGym = data?.gym?.name || data?.profile?.gymName;
          if (rawGym) setUserGymName(rawGym);
        }
      }
    } catch (e) { }
  }, [userContact]);

  useEffect(() => {
    refreshRestrictions();
  }, [refreshRestrictions]);

  const checkDeliveryAvailability = useCallback(async () => {
    try {
      const res = await fetchWithFailover('/nutrition/orders/availability');
      if (res.ok) {
        const data = await res.json();
        setFoodDeliveryEnabled(Boolean(data?.enabled));
        if (data?.ratePerMeter !== undefined) {
          setDeliveryRatePerMeter(Number(data.ratePerMeter));
        }
      }
    } catch { }
  }, []);

  useEffect(() => {
    if (isNutritionFocused) {
      checkDeliveryAvailability();
    }
  }, [isNutritionFocused, checkDeliveryAvailability]);

  const checkDayRollover = useCallback(() => {
    const current = getLocalDateStr();
    if (current !== todayStr) {
      const prevToday = todayStr;
      AsyncStorage.removeItem('@haiil_nutrition_today').catch(() => { });
      setMeals([]);
      setTodayStr(current);
      setSelectedDate(prev => (prev === prevToday ? current : prev));
      refreshRestrictions();
      return true;
    }
    return false;
  }, [getLocalDateStr, todayStr, refreshRestrictions]);

  const weekDays = useMemo(() => {
    const days = [];
    const parts = String(todayStr).split('-');
    const base = parts.length === 3
      ? new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10))
      : new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const dayNum = String(d.getDate()).padStart(2, '0');
      const dateStr = `${y}-${m}-${dayNum}`;
      const dayKey = i === 0 ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'short' });
      const dayNumber = d.getDate();
      days.push({ dateStr, dayName: dayKey, dayNumber });
    }
    return days;
  }, [todayStr]);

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

    // Traditional Ethiopian Healing Remedies & Warm Drinks (Flat affordable rate)
    if (isTraditionalTreatment(name) || lower.includes('remedy') || lower.includes('tea') || lower.includes('shay') || lower.includes('broth') || lower.includes('muk') || lower.includes('soother') || lower.includes('ሙቅ') || lower.includes('infusion')) return Math.round(20 * q);

    // 1. SPECIFIC DISHES FIRST (Before generic vehicles like Injera or Dabo)
    if (lower.includes('kitfo') || lower.includes('kurt')) return Math.round(430 * q);
    if (lower.includes('doro wot') || lower.includes('doro wat')) return Math.round(350 * q);
    if (lower.includes('tibs')) return Math.round(300 * q);
    if (lower.includes('siga wot') || lower.includes('key wot') || lower.includes('alicha wot')) return Math.round(250 * q);
    if (lower.includes('egg firfir') || lower.includes('enkulal firfir')) return Math.round(95 * q);
    if (lower.includes('chechebsa')) return Math.round(110 * q);
    if (lower.includes('firfir') || lower.includes('fitfit')) return Math.round(75 * q);
    if (lower.includes('ful') || lower.includes('bakela')) return Math.round(85 * q);
    if (lower.includes('shiro')) return Math.round(85 * q);
    if (lower.includes('misir') || lower.includes('kik')) return Math.round(75 * q);
    if (lower.includes('kinche') || lower.includes('genfo')) return Math.round(70 * q);
    if (lower.includes('gomen') || lower.includes('tikil') || lower.includes('fosoliya') || lower.includes('dinich')) return Math.round(70 * q);
    if (lower.includes('egg') || lower.includes('enkulal')) return Math.round(20 * (q * 2));
    if (lower.includes('fish') || lower.includes('asa')) return Math.round(200 * q);
    if (lower.includes('kolo') || lower.includes('nifro')) return Math.round(25 * q);
    if (lower.includes('banana') || lower.includes('orange') || lower.includes('apple') || lower.includes('pom') || lower.includes('birtukan') || lower.includes('muz')) return Math.round(25 * q);
    if (lower.includes('ergo') || lower.includes('yogurt') || lower.includes('beso') || lower.includes('telba')) return Math.round(25 * q);

    // 2. GENERIC VEHICLES (Only if standalone, not part of a dish)
    if (lower.includes('injera')) return Math.round(25 * q);
    if (lower.includes('dabo') || lower.includes('bread') || lower.includes('ambasha')) return Math.round(15 * q);

    // 3. Fallback realistic proportional calculation
    return Math.round(Math.max(45, (calories / 250) * 40 * q));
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
      } catch (e) { }

      if (data.plan.totalCalories) {
        setPlanTargets({
          calories: Math.round(data.plan.totalCalories),
          protein: Math.round(data.plan.totalProtein || 135),
          carbs: Math.round(data.plan.totalCarbs || 340),
          fat: Math.round(data.plan.totalFat || 65)
        });
      }

      const uniqueMealTypes = [...new Set(rawItems.map(item => item.mealType?.toLowerCase() || 'other'))];
      const MEAL_ORDER = ['breakfast', 'snack_1', 'morning_snack', 'suhoor', 'lunch', 'snack', 'snack_2', 'afternoon_snack', 'iftar', 'dinner', 'snack_3', 'late_snack', 'remedy', 'other'];
      uniqueMealTypes.sort((a, b) => {
        const ia = MEAL_ORDER.indexOf(a);
        const ib = MEAL_ORDER.indexOf(b);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      });

      const getLabel = (type) => {
        if (type === 'snack_1') return isAmharic ? 'የረፋድ መክሰስ' : 'Morning Snack';
        if (type === 'snack_2') return isAmharic ? 'የከሰዓት መክሰስ' : 'Evening Snack';
        if (type === 'snack') return isAmharic ? 'መክሰስ' : 'Snacks';
        if (type === 'breakfast') return isAmharic ? 'ቁርስ' : 'Breakfast';
        if (type === 'lunch') return isAmharic ? 'ምሳ' : 'Lunch';
        if (type === 'dinner') return isAmharic ? 'እራት' : 'Dinner';
        if (type === 'suhoor') return isAmharic ? 'ሱሁር' : 'Suhoor';
        if (type === 'iftar') return isAmharic ? 'ኢፍጣር' : 'Iftar';
        return type.charAt(0).toUpperCase() + type.slice(1);
      };
      const emojis = { breakfast: '🍳', lunch: '🥗', dinner: '🥩', snack: '🥜', snack_1: '🍎', snack_2: '🥛', suhoor: '🌙', iftar: '🍲', other: '🍽️' };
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
            // Standalone plain bread check: In Ethiopia, nobody eats dry white bread alone as a meal!
            const mainFoodItems = periodItems.filter(item => {
              const fn = (item.foodName || '').toLowerCase();
              return !fn.includes('tea') && !fn.includes('shay') && !fn.includes('coffee') && !fn.includes('buna') && !fn.includes('remedy') && !fn.includes('broth');
            });
            const hasOnlyBreadAsMain = mainFoodItems.length > 0 && mainFoodItems.every(item => {
              const fn = (item.foodName || '').toLowerCase();
              return fn.includes('bread') || fn.includes('dabo') || fn.includes('ambasha');
            });

            if (hasOnlyBreadAsMain) {
              const otherItems = periodItems.filter(item => {
                const fn = (item.foodName || '').toLowerCase();
                return !fn.includes('bread') && !fn.includes('dabo') && !fn.includes('ambasha');
              });

              if (shouldFast) {
                // On fasting days: Porridge / Kinche with butter/oil
                periodItems = [
                  {
                    id: periodItems[0]?.id || 'bf_kinche',
                    foodId: periodItems[0]?.foodId,
                    foodName: 'Cracked Wheat Porridge (Kinche / ቂንጬ)',
                    portionName: '1 bowl (with butter/oil)',
                    calories: 520,
                    protein: 18,
                    carbs: 85,
                    fat: 10,
                    quantity: 1
                  },
                  ...otherItems
                ];
              } else {
                // On regular days: Authentic Egg Firfir served with 2 Dabo
                periodItems = [
                  {
                    id: periodItems[0]?.id || 'bf_egg_firfir',
                    foodId: periodItems[0]?.foodId,
                    foodName: 'Egg Firfir (Served with 2 Dabo)',
                    portionName: '3 eggs Firfir (with 2 Dabo)',
                    calories: 560,
                    protein: 26,
                    carbs: 65,
                    fat: 22,
                    quantity: 1
                  },
                  ...otherItems
                ];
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

              const cleanName = String(primaryStew.foodName || '')
                .replace(/[\u1200-\u137F]+/g, '')
                .replace(/\s*\(Served with Injera\)/gi, '')
                .replace(/\s*በእንጀራ/gi, '')
                .replace(/\s*-\s*$/g, '')
                .trim();
              const cleanAm = String(primaryStew.foodNameAm || primaryStew.foodName || '')
                .replace(/\s*\(ከእንጀራ ጋር[^)]*\)/gi, '')
                .replace(/\s*በእንጀራ/gi, '')
                .trim();
              primaryStew.foodName = cleanName.toLowerCase().includes('injera') ? cleanName : `${cleanName} (Served with Injera)`;
              primaryStew.foodNameAm = cleanAm.includes('እንጀራ') ? cleanAm : `${cleanAm} (ከእንጀራ ጋር)`;
              primaryStew.portionName = `1 plate (with 2 Teff Injeras)`;
              primaryStew.portionNameAm = `1 ሳህን (ከ2 የጤፍ እንጀራ ጋር)`;
              primaryStew.vehicleType = 'injera';

              // Remove the independent Injera card!
              periodItems.splice(injeraIdx, 1);
            }
          }
        }


        // Strip stray Amharic characters from English `foodName` while keeping `foodNameAm` intact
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
          return { ...item, foodName: fn || item.foodName };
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

            const isTreatmentItem = isTraditionalTreatment(item.foodName) || (item.foodId && String(item.foodId).includes('remedy'));

            const portionDisplayEn = getEthiopianPortionDisplay(item.foodName, item.quantity, item.portionName);
            const portionDisplayAm = item.portionNameAm || portionDisplayEn;
            const resolvedPrice = Number(item.priceEtb) > 0
              ? Math.round(Number(item.priceEtb))
              : getRealisticPrice(item.foodName, item.quantity, item.calories);

            return {
              id: itemId,
              foodId: item.foodId,
              name: item.foodName,
              nameAm: item.foodNameAm || item.foodName,
              calories: Math.round(item.calories),
              protein: Math.round(item.protein),
              carbs: Math.round(item.carbs),
              fat: Math.round(item.fat),
              servingSize: portionDisplayEn,
              servingSizeAm: portionDisplayAm,
              vehicleType: item.vehicleType || 'none',
              emoji: isTreatmentItem ? '🍵' : '🍲',
              image: item.imageUrl,
              tags: isTreatmentItem ? ['Traditional Remedy', 'Prescribed Treatment'] : ['AI Plan'],
              isRemedy: isTreatmentItem,
              liked: item.liked === true ? true : item.liked === false ? false : null,
              eaten: isEaten,
              deliverable: true,
              price: resolvedPrice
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
  }, [isAmharic]);

  const loadPlanForDate = useCallback(async (targetDate) => {
    setLoadingMeals(true);
    let hasLocalFallback = false;
    try {
      const contact = await AsyncStorage.getItem('@haiil_user_contact');
      const effectiveDate = targetDate || todayStr;
      const dateCacheKey = `@haiil_nutrition_plan_${contact || 'default'}_${effectiveDate}`;
      const q = new URLSearchParams();
      if (contact) q.append('phone', contact);
      if (targetDate) q.append('date', targetDate);

      let usedValidTodayCache = false;
      if (effectiveDate === todayStr) {
        const cached = await AsyncStorage.getItem('@haiil_nutrition_today');
        if (cached) {
          try {
            const parsed = JSON.parse(cached);
            const cachedDate = parsed?.plan?.date ? String(parsed.plan.date).split('T')[0] : '';
            const items = parsed.plan?.items || [];
            // Invalidate cache if it's from a previous day or contains duplicate/invalid values
            const foodNames = items.map(it => (it.foodName || '').toLowerCase());
            const hasDuplicates = new Set(foodNames).size !== foodNames.length;
            const hasOldSeparateBreadWithEgg = items.some(i => (i.foodName || '').toLowerCase().includes('bread')) &&
              items.some(i => (i.foodName || '').toLowerCase().includes('firfir'));
            const dateParts = String(effectiveDate).split('-');
            let isTargetFasting = false;
            if (dateParts.length === 3) {
              const d = new Date(parseInt(dateParts[0], 10), parseInt(dateParts[1], 10) - 1, parseInt(dateParts[2], 10));
              isTargetFasting = d.getDay() === 3 || d.getDay() === 5;
            }
            const hasEggOnFastingDay = isTargetFasting && items.some(i => (i.foodName || '').toLowerCase().includes('egg') || (i.foodName || '').toLowerCase().includes('enkulal'));

            const needsBilingualUpgrade = items.some(i => !i.foodNameAm || /updated/i.test(i.foodName || ''));
            const isInvalid = !parsed.plan || cachedDate !== todayStr || parsed.plan?.totalCalories > 3500 ||
              items.some(i => (i.foodName || '').toLowerCase().includes('raw')) ||
              hasDuplicates || hasOldSeparateBreadWithEgg || hasEggOnFastingDay || needsBilingualUpgrade;

            if (!isInvalid) {
              usedValidTodayCache = true;
              hasLocalFallback = true;
              await processPlan(parsed, targetDate);
            } else {
              await AsyncStorage.removeItem('@haiil_nutrition_today');
            }
          } catch (e) { }
        }
      } else {
        const cachedDay = await AsyncStorage.getItem(dateCacheKey);
        if (cachedDay) {
          try {
            const parsedDay = JSON.parse(cachedDay);
            const dayItems = parsedDay?.plan?.items || [];
            const dayNeedsUpgrade = dayItems.some(i => !i.foodNameAm || /updated/i.test(i.foodName || ''));
            if (dayItems.length > 0 && !dayNeedsUpgrade) {
              usedValidTodayCache = true;
              hasLocalFallback = true;
              await processPlan(parsedDay, targetDate);
            }
          } catch (e) { }
        }
      }

      if (!usedValidTodayCache) {
        setMeals([]);
      }

      let res = await fetchWithFailover(`/nutrition/plan?${q.toString()}`);
      let data = await res.json();

      if (data.success && !data.plan && effectiveDate >= todayStr) {
        console.log('[Nutrition] No plan found, triggering generation...');
        try {
          const genBody = contact ? { contact, phone: contact } : {};
          await fetchWithFailover('/nutrition/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(genBody)
          });
          res = await fetchWithFailover(`/nutrition/plan?${q.toString()}`);
          data = await res.json();
        } catch (genErr) {
          if (isNetworkError(genErr) && !hasLocalFallback) {
            showOfflineAlert({
              title: t('common.connectionRequired'),
              message: t('nutrition.generateOfflineMsg'),
              actionLabel: t('common.retry'),
              onRetry: () => loadPlanForDate(targetDate),
            });
          } else {
            console.warn('[Nutrition] Auto-generation failed:', genErr);
          }
        }
      }

      if (data.success && data.plan) {
        try {
          const qRaw = await AsyncStorage.getItem('@haiil_offline_sync_queue');
          const pending = qRaw ? JSON.parse(qRaw) : [];
          if (Array.isArray(pending) && Array.isArray(data.plan.items)) {
            const eatenPending = pending.filter(q => q?.type === 'nutrition_eaten' && q?.payload?.date === effectiveDate);
            if (eatenPending.length > 0) {
              data.plan.items = data.plan.items.map(it => {
                const match = eatenPending.find(ep =>
                  (ep.payload?.itemId && (ep.payload.itemId === it.id || ep.payload.itemId === it.foodId)) ||
                  (ep.payload?.foodId && (ep.payload.foodId === it.foodId || ep.payload.foodId === it.id)) ||
                  (ep.payload?.foodName && ep.payload.foodName === it.foodName)
                );
                return match ? { ...it, isEaten: Boolean(match.payload.eaten), eaten: Boolean(match.payload.eaten) } : it;
              });
            }
          }
          // Apply the local eaten state over the server copy, so a toggle that
          // never reached the server is not lost when the plan reloads.
          const localStateRaw = await AsyncStorage.getItem(`@haiil_eaten_state_${effectiveDate}`);
          const localState = localStateRaw ? JSON.parse(localStateRaw) : null;
          if (localState && Array.isArray(data.plan.items)) {
            data.plan.items = data.plan.items.map(it => {
              const keys = [it.id, it.foodId, it.foodName].filter(Boolean).map(String);
              const hit = keys.find(k => Object.prototype.hasOwnProperty.call(localState, k));
              if (!hit) return it;
              const value = Boolean(localState[hit]);
              return { ...it, isEaten: value, eaten: value };
            });
          }
        } catch { }
        await AsyncStorage.setItem(dateCacheKey, JSON.stringify(data)).catch(() => { });
        if (effectiveDate === todayStr) {
          await AsyncStorage.setItem('@haiil_nutrition_today', JSON.stringify(data)).catch(() => { });
        }
        await processPlan(data, targetDate);
      }
    } catch (err) {
      if (isNetworkError(err) && !hasLocalFallback) {
        showOfflineAlert({
          title: t('common.connectionRequired'),
          message: t('nutrition.downloadOfflineMsg'),
          actionLabel: t('common.retry'),
          onRetry: () => loadPlanForDate(targetDate),
        });
      } else {
        console.error('Failed to load AI meal plan', err);
      }
    } finally {
      setLoadingMeals(false);
    }
  }, [todayStr, processPlan]);

  useEffect(() => {
    loadPlanForDate(selectedDate);
  }, [selectedDate, loadPlanForDate]);

  useEffect(() => {
    if (isNutritionFocused) {
      if (!checkDayRollover()) {
        refreshRestrictions();
        loadPlanForDate(selectedDate);
      }
      (async () => {
        try {
          const pending = await chapaService.getPendingPayment();
          if (pending?.type === 'nutrition' && pending.txRef) {
            const res = await chapaService.verifyPayment(pending.txRef, 'nutrition', pending.id).catch(() => null);
            if (res?.status === 'success' || res?.orderId) {
              await chapaService.clearPendingPayment();
              showNotification(t('nutrition.orderPaymentSuccess'), t('nutrition.preparingFoodMsg'), 'success');
              startDelivery(res?.order || undefined);
            }
          }
        } catch { }
      })();
    }
  }, [isNutritionFocused]);

  useEffect(() => {
    const timer = setInterval(() => {
      checkDayRollover();
    }, 60000);

    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const onVis = () => {
        if (document.visibilityState === 'visible') {
          checkDayRollover();
        }
      };
      document.addEventListener('visibilitychange', onVis);
      return () => {
        clearInterval(timer);
        document.removeEventListener('visibilitychange', onVis);
      };
    }

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        checkDayRollover();
      }
    });
    return () => {
      clearInterval(timer);
      sub?.remove?.();
    };
  }, [checkDayRollover]);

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
    if (isTraditionalTreatment(foodToSwap)) return; // Traditional treatments/remedies cannot be swapped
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
            tags: [t('nutrition.altTag')]
          };
        })
      };
    }));

    setFoodVisible(false);
    showNotification(t('nutrition.dishSwapped'), t('nutrition.swappedQuickDetail', { name: pick.name, cal: finalCalories }), 'success');

    // Persist quick swap to PostgreSQL database with exact date string
    const targetDateStr = selectedDate || new Date().toISOString().split('T')[0];
    const quickSwapPayload = {
      contact: userContact || '',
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
    };
    try {
      const res = await fetchWithFailover('/api/algorithm/swap', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(quickSwapPayload)
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch (err) {
      if (isNetworkError(err)) {
        await enqueueOfflineMutation({ type: 'nutrition_swap', payload: quickSwapPayload });
      } else {
        console.warn('Could not persist quick swap:', err);
      }
    }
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
          setDetailedFood({ ...data.food, image_url: data.food.image_url || food.image || food.imageUrl || null });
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
  const submitFeedbackChoice = async (id, targetAction) => {
    let targetFood = null;
    for (const m of meals) {
      const f = m.items.find(it => it.id === id || it.foodId === id);
      if (f) { targetFood = f; break; }
    }
    if (!targetFood) return;

    const currentLiked = targetFood.liked;
    const nextAction =
      (targetAction === 'like' && currentLiked === true) ||
      (targetAction === 'dislike' && currentLiked === false)
        ? 'neutral'
        : targetAction;
    const nextLikedVal = nextAction === 'like' ? true : nextAction === 'dislike' ? false : null;

    setMeals(ms => ms.map(m => ({
      ...m,
      items: m.items.map(f => (f.id === id || (f.foodId && f.foodId === targetFood.foodId)) ? { ...f, liked: nextLikedVal } : f),
    })));
    setSelectedFood(prev => (prev && (prev.id === id || prev.foodId === targetFood.foodId) ? { ...prev, liked: nextLikedVal } : prev));

    try {
      const fetchId = targetFood.foodId || targetFood.id;
      const contact = userContact || await AsyncStorage.getItem('@haiil_user_contact');
      const res = await fetchWithFailover('/nutrition/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ foodId: fetchId, contact, phone: contact, action: nextAction })
      });
      if (res.ok && nextAction !== 'neutral') {
        await AsyncStorage.removeItem('@haiil_nutrition_today').catch(() => {});
        showNotification(
          isAmharic ? (targetFood.nameAm || targetFood.name) : targetFood.name,
          nextAction === 'like' ? t('nutrition.likedSaved') : t('nutrition.dislikedSaved'),
          nextAction === 'like' ? 'success' : 'info'
        );
      }
    } catch (e) { }
  };

  const handleLike = (id) => submitFeedbackChoice(id, 'like');
  const handleDislike = (id) => submitFeedbackChoice(id, 'dislike');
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
      showNotification(t('nutrition.foodLogged'), t('nutrition.kcalAdded', { calories: targetFood.calories }), 'success');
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

      const stateKey = `@haiil_eaten_state_${effectiveDateStr}`;
      const stateRaw = await AsyncStorage.getItem(stateKey);
      const stateMap = stateRaw ? JSON.parse(stateRaw) : {};
      for (const k of [id1, id2, id3, cleanName]) {
        if (k) stateMap[k] = nextEatenState;
      }
      await AsyncStorage.setItem(stateKey, JSON.stringify(stateMap));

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
    const activeContact = userContact || await AsyncStorage.getItem('@haiil_user_contact') || '';
    const eatenPayload = {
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
    };
    try {
      const dateCacheKey = `@haiil_nutrition_plan_${activeContact || 'default'}_${effectiveDateStr}`;
      for (const ck of [dateCacheKey, ...(effectiveDateStr === todayStr ? ['@haiil_nutrition_today'] : [])]) {
        const rawPlan = await AsyncStorage.getItem(ck);
        if (rawPlan) {
          const p = JSON.parse(rawPlan);
          if (p?.plan?.items) {
            p.plan.items = p.plan.items.map(it => (it.id === targetFood.id || it.foodName === targetFood.name)
              ? { ...it, isEaten: nextEatenState, eaten: nextEatenState }
              : it);
            await AsyncStorage.setItem(ck, JSON.stringify(p));
          }
        }
      }
    } catch (cErr) { }
    try {
      const res = await fetchWithFailover('/nutrition/plan/eaten', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(eatenPayload)
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const result = await res.json().catch(() => null);
      // The server matched no meal row. Keep the change in the queue and try again.
      if (result && result.success === false) {
        await enqueueOfflineMutation({ type: 'nutrition_eaten', payload: eatenPayload });
      }
    } catch (e) {
      if (isNetworkError(e)) {
        await enqueueOfflineMutation({ type: 'nutrition_eaten', payload: eatenPayload });
      } else {
        console.warn('Could not persist eaten to backend:', e);
      }
    }
  };

  // Single item order from Modal
  const handleOrderSingle = food => {
    if (!foodDeliveryEnabled) {
      showNotification(t('nutrition.cookYourselfTitle'), t('nutrition.cookYourselfSub'), 'info');
      return;
    }
    setDeliveryItems([food]);
    setDeliveryPeriod(isAmharic ? (food.nameAm || food.name) : food.name);
    setDeliveryVisible(true);
  };

  // Full period meal order from Screen
  const handleOrderFullPeriod = (mealObj) => {
    if (!foodDeliveryEnabled) {
      showNotification(t('nutrition.cookYourselfTitle'), t('nutrition.cookYourselfSub'), 'info');
      return;
    }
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
  const rawDayName = activeDayObj ? activeDayObj.dayName : 'Today';
  const dayName = rawDayName === 'Today' ? t('home.today') : t(`common.daysShort.${rawDayName}`, { defaultValue: rawDayName });

  const progressPercent = targetCalories > 0
    ? Math.min(Math.round((consumedCalories / targetCalories) * 100), 100)
    : 0;

  const remainingCalories = Math.max(0, targetCalories - consumedCalories);

  const activeMeal = meals.find(m => m.period === activePeriod);


  const handleCashCheckout = async (total, address, locType, distanceMeters = 0, calcDeliveryFee = 0) => {
    try {
      const contact = await AsyncStorage.getItem('@haiil_user_contact') || userContact || 'unknown';
      const payload = {
        contact,
        items: deliveryItems,
        totalAmount: Math.max(0, total - (calcDeliveryFee ?? 0)),
        deliveryType: locType,
        distanceMeters: locType === 'gym' ? 0 : distanceMeters,
        deliveryAddress: address,
        gymName: userGymName || 'Haiil Partner Gym',
        paymentMethod: 'cash'
      };
      const res = await fetchWithFailover('/nutrition/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const data = await res.json().catch(() => null);
        setDeliveryVisible(false);
        startDelivery(data?.order || data);
        showNotification(t('nutrition.orderConfirmTitle'), t('nutrition.orderConfirmCashMsg'), 'success');
      }
    } catch (err) {
      if (isNetworkError(err)) {
        showOfflineAlert({
          title: t('common.connectionRequired'),
          message: t('nutrition.orderOfflineMsg'),
          actionLabel: t('common.retry'),
          onRetry: () => handleCashCheckout(total, address, locType, distanceMeters, calcDeliveryFee),
        });
      } else {
        console.error('Cash checkout error', err);
      }
    }
  };

  const handleChapaCheckout = (total, address, locType, distanceMeters = 0, calcDeliveryFee = 0) => {
    setPendingOrderData({
      items: deliveryItems,
      periodName: deliveryPeriod,
      total,
      deliveryFee: calcDeliveryFee ?? 0,
      distanceMeters: locType === 'gym' ? 0 : distanceMeters,
      address,
      locType,
      gymName: userGymName || 'Haiil Partner Gym',
    });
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
        foodDeliveryEnabled={foodDeliveryEnabled}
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
        ratePerMeter={deliveryRatePerMeter}
        gymName={userGymName}
        onClose={() => setDeliveryVisible(false)}
        onCashCheckout={handleCashCheckout}
        onChapaCheckout={handleChapaCheckout}
      />
      <ChapaPaymentSheet
        visible={chapaVisible}
        amount={pendingOrderData?.total}
        description={`${t(`nutrition.periods.${pendingOrderData?.periodName}`, { defaultValue: pendingOrderData?.periodName })} ${t('nutrition.orderSuffix')}`}
        details={[
          { label: t('nutrition.itemsLabel'), value: t('common.itemsCount', { count: pendingOrderData?.items?.length || 0 }) },
          { label: t('nutrition.deliveryLabel'), value: pendingOrderData?.locType === 'gym' ? t('nutrition.gymPickup') : t('nutrition.customAddress') }
        ]}
        type="nutrition"
        onInitialize={async () => {
          const contact = await AsyncStorage.getItem('@haiil_user_contact') || userContact || 'unknown';
          const defaultReturnUrl = (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin)
            ? window.location.origin
            : 'haiiluserapp://';
          const payload = {
            contact,
            items: pendingOrderData.items,
            totalAmount: pendingOrderData.total - pendingOrderData.deliveryFee,
            deliveryType: pendingOrderData.locType,
            distanceMeters: pendingOrderData.distanceMeters || 0,
            deliveryAddress: pendingOrderData.address,
            gymName: pendingOrderData.gymName || userGymName || 'Haiil Partner Gym',
            paymentMethod: 'chapa',
            returnUrl: defaultReturnUrl,
          };
          const res = await fetchWithFailover('/nutrition/orders', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.message || errData.error || 'Failed to create order');
          }
          const data = await res.json();
          return {
            checkout_url: data.checkout_url,
            tx_ref: data.tx_ref,
            item_id: data.order?.id || data.orderId,
            error: data.error,
          };
        }}
        onVerified={(res) => {
          setChapaVisible(false);
          showNotification(t('nutrition.orderPaymentSuccess'), t('nutrition.preparingFoodMsg'), 'success');
          startDelivery(res?.order || undefined);
        }}
        onClose={() => setChapaVisible(false)}
      />
      <DailyModal
        visible={dailyVisible}
        onClose={() => setDailyVisible(false)}
        onSaved={() => {
          loadPlanForDate(selectedDate);
        }}
      />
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
                  ? t('nutrition.consumedGoalSub', { consumed: consumedCalories, target: targetCalories })
                  : t('nutrition.plannedTodaySub', { target: targetCalories }))
                : isFuture
                  ? t('nutrition.plannedFutureSub', { target: targetCalories, day: dayName })
                  : t('nutrition.loggedPastSub', { consumed: consumedCalories, day: dayName, target: targetCalories })}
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
            const localizedDayLabel = d.dayName === 'Today' ? t('home.today') : t(`common.daysShort.${d.dayName}`, { defaultValue: d.dayName });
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
                  {localizedDayLabel}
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
                {t('nutrition.dailyEnergy')}{isFuture ? ` • ${dayName}` : ''}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                <Text style={{ fontSize: 52, fontWeight: '900', color: colors.white, letterSpacing: -2 }}>
                  {consumedCalories}
                </Text>
                <Text style={{ fontSize: Typography.md, color: 'rgba(255,255,255,0.6)', marginLeft: 4, fontWeight: '700' }}>
                  / {targetCalories} {t('common.kcal')}
                </Text>
              </View>
              <Text style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', marginTop: 2, fontWeight: '600' }}>
                {consumedCalories > 0
                  ? (remainingCalories === 0
                    ? t('nutrition.goalReachCheers', { consumed: consumedCalories })
                    : t('nutrition.kcalConsumedRemaining', { consumed: consumedCalories, remaining: remainingCalories }))
                  : (isFuture
                    ? t('nutrition.plannedForDay0', { day: dayName, target: targetCalories })
                    : (isToday
                      ? t('nutrition.consumedSoFar0', { target: targetCalories })
                      : t('nutrition.loggedForDay0', { day: dayName, target: targetCalories })))}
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
              [t('nutrition.protein'), consumedProtein, t('common.gram'), targetProtein],
              [t('nutrition.carbs'), consumedCarbs, t('common.gram'), targetCarbs],
              [t('nutrition.fat'), consumedFat, t('common.gram'), targetFat]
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
                  <Text style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', marginTop: 4, fontWeight: '600' }}>{t('nutrition.goalColon')} {target}{u}</Text>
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
                  <Text style={[st.tabText, activePeriod === m.period && st.tabTextActive]}>{t(`nutrition.periods.${m.period}`, { defaultValue: m.period })}</Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Food list */}
        {(activeMeal?.items || []).map(food => (
          <FoodCard key={food.id} food={food} meal={activeMeal} onPress={handleFoodPress} onToggleEaten={handleToggleEaten} />
        ))}

        {/* Full Meal Order Action or Self-Prepare Home Kitchen Card */}
        {activeMeal?.items.length > 0 && (
          <View style={{ marginTop: Spacing.xl, marginBottom: Spacing.xxl }}>
            {foodDeliveryEnabled ? (
              <>
                <HaiilButton
                  title={t('nutrition.orderPeriodMeal', { period: t(`nutrition.periods.${activeMeal.period}`, { defaultValue: activeMeal.period }), price: activeMeal.items.reduce((s, f) => s + f.price, 0) })}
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
                      {t('nutrition.orderAllDayFor', { price: allItems.reduce((s, f) => s + f.price, 0) })}
                    </Text>
                  </Pressable>
                )}
              </>
            ) : (
              <Pressable
                onPress={() => activeMeal.items[0] && handleFoodPress(activeMeal.items[0], activeMeal)}
                style={({ pressed }) => ({
                  backgroundColor: colors.bg,
                  borderRadius: Radius.xl,
                  borderWidth: 1,
                  borderColor: colors.border,
                  padding: Spacing.lg,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 14,
                  opacity: pressed ? 0.9 : 1,
                  ...Shadow.sm,
                })}
              >
                <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#FEF3C7', alignItems: 'center', justifyContent: 'center' }}>
                  <Feather name="home" size={20} color="#D97706" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: Typography.sm, fontWeight: Typography.bold, color: colors.black, marginBottom: 3 }}>
                    {t('nutrition.cookYourselfTitle')}
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.textSecondary, lineHeight: 17 }}>
                    {t('nutrition.cookYourselfSub')}
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#D97706', marginTop: 6 }}>
                    {t('nutrition.viewRecipeCook')} →
                  </Text>
                </View>
              </Pressable>
            )}
          </View>
        )}

        {/* Wellness Dashboard Bento Grid */}
        <View style={{ flexDirection: 'row', gap: Spacing.md, marginTop: Spacing.md }}>
          <HydrationTracker dayKey={todayStr} />
          <RecoveryWidget />
        </View>

        {/* Marketplace Strip */}
        <View style={{ marginTop: Spacing.xl }}>
          <SectionHeader
            title={t('nutrition.haiilStore')}
            action={t('common.seeAll')}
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
                    <View style={{ position: 'absolute', top: 10, right: 10, backgroundColor: 'white', borderRadius: 12, padding: 6, borderWidth: 1, borderColor: colors.border }}>
                      <Feather name="heart" size={16} color={colors.textSecondary} />
                    </View>
                  </View>

                  {/* Content Section */}
                  <View style={{ padding: Spacing.md }}>
                    <Text style={{ fontSize: Typography.xs, color: colors.textMuted, textTransform: 'uppercase', fontWeight: Typography.bold, letterSpacing: 0.5, marginBottom: 4 }}>
                      {item.category || t('nutrition.supplementsDefault')}
                    </Text>
                    <Text style={{ fontSize: Typography.sm, fontWeight: Typography.bold, color: colors.black, marginBottom: 6, lineHeight: 18 }} numberOfLines={2}>
                      {item.name || item.title}
                    </Text>

                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.md }}>
                      <Text style={{ fontSize: Typography.xs, color: '#FFB703', fontWeight: Typography.bold }}>★ {item.rating || '4.8'}</Text>
                      <Text style={{ fontSize: Typography.xs, color: colors.textMuted }}> · {item.sold || item.soldCount || 120} {t('nutrition.sold')}</Text>
                    </View>

                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                        <Text style={{ fontSize: Typography.base, fontWeight: Typography.black_w, color: colors.black }}>{item.price ? item.price.toLocaleString() : '0'}</Text>
                        <Text style={{ fontSize: Typography.xs, color: colors.textMuted, marginLeft: 2, fontWeight: Typography.semiBold }}>{t('common.etb')}</Text>
                      </View>
                      <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.black, alignItems: 'center', justifyContent: 'center' }}>
                        <Feather name="shopping-cart" size={14} color={colors.white} />
                      </View>
                    </View>
                  </View>
                </Pressable>
              );
            }) : (
              <Text style={{ color: colors.textMuted, fontSize: Typography.sm, marginTop: Spacing.sm }}>{t('nutrition.loadingSupplements')}</Text>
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
  foodCardImg: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.bgSecondary, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', marginRight: Spacing.md },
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
  macroCard: { flex: 1, alignItems: 'center', backgroundColor: colors.bgSecondary, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: Spacing.sm },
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
  topActionBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
  sheet: { backgroundColor: colors.white, borderTopLeftRadius: Radius.xxl, borderTopRightRadius: Radius.xxl, padding: Spacing.xl, minHeight: '50%' },
  sheetTitle: { fontSize: Typography.xxl, fontWeight: Typography.bold, color: colors.black, letterSpacing: -0.5, marginBottom: Spacing.lg },
  editLabel: { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: colors.textSecondary, marginBottom: 6 },
  editInput: { backgroundColor: colors.bgSecondary, borderRadius: Radius.lg, padding: Spacing.md, fontSize: Typography.base, color: colors.black, borderWidth: 1, borderColor: colors.border },
  radio: { flex: 1, padding: Spacing.sm, borderRadius: Radius.lg, backgroundColor: colors.white, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  radioActive: { backgroundColor: '#111318', borderColor: '#111318' },
  radioText: { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: colors.textSecondary },
  radioTextActive: { color: colors.white },
  tag: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs, borderRadius: Radius.full, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  tagActive: { backgroundColor: '#111318', borderColor: '#111318' },
  tagText: { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: colors.textSecondary },
  tagTextActive: { color: colors.white },

  marketCard: { width: 144, backgroundColor: colors.white, borderRadius: 22, padding: Spacing.md, marginRight: Spacing.sm, borderWidth: 1, borderColor: colors.border },
  marketEmoji: { fontSize: 32, marginBottom: 8 },
  marketName: { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: colors.black, marginBottom: 2 },
  marketCat: { fontSize: Typography.xs, color: colors.textMuted, marginBottom: 8 },
  marketPrice: { fontSize: Typography.base, fontWeight: Typography.bold, color: colors.black, marginBottom: 8 },
  marketAdd: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.black, alignItems: 'center', justifyContent: 'center' },
  marketAddText: { color: colors.white, fontSize: 22, lineHeight: 28 }
});
