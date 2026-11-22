import { fetchWithFailover } from '../utils/apiFailover';
import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable,
  Animated, Modal, Dimensions, Linking, Image, RefreshControl
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Typography, Radius, Shadow, Spacing } from '../theme';
import { HaiilButton, HaiilCard, SectionHeader, Tag } from '../components/UIComponents';
import { EMPTY_USER } from '../data/mockData';
import { Ionicons, Feather } from '@expo/vector-icons';
import { useGlobalContext } from '../context/GlobalContext';
import { useTranslation } from 'react-i18next';
import QRCode from 'react-native-qrcode-svg';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width } = Dimensions.get('window');

// ── QR Modal (Gym Entry Key) ─────────────────────────────────────────────
const QRModal = ({ visible, onClose, user }) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  const scale = useRef(new Animated.Value(0.85)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  const [qrToken, setQrToken] = useState(null);
  const [loadingQr, setLoadingQr] = useState(false);
  const [qrError, setQrError] = useState(null);

  useEffect(() => {
    const fetchQR = async () => {
      try {
        setLoadingQr(true);
        setQrError(null);

        const cached = await AsyncStorage.getItem('@haiil_qr_pass');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed.expiresAt > Date.now()) {
            setQrToken(parsed.token);
            setLoadingQr(false);
            return;
          }
        }

        const contact = await AsyncStorage.getItem('@haiil_user_contact');
        if (!contact) {
          setQrError("Please login to access your pass.");
          return;
        }

        const res = await fetchWithFailover(`/members/qr-pass/${encodeURIComponent(contact)}`);
        if (!res.ok) {
          const errData = await res.json().catch(() => null);
          setQrError(errData?.message || "Membership not found.");
          return;
        }
        const data = await res.json();

        if (data.success && data.token) {
          setQrToken(data.token);
          setQrError(null);
          await AsyncStorage.setItem('@haiil_qr_pass', JSON.stringify({
            token: data.token,
            expiresAt: data.expiresAt
          }));
        } else {
          setQrError("Could not generate pass.");
        }
      } catch (err) {
        console.error("Failed to load QR pass", err);
        setQrError("Network error. Please check your connection.");
      } finally {
        setLoadingQr(false);
      }
    };

    if (visible) {
      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration: 280, useNativeDriver: true }),
        Animated.spring(scale, { toValue: 1, tension: 120, friction: 14, useNativeDriver: true }),
      ]).start();
      fetchQR();
    } else { scale.setValue(0.85); opacity.setValue(0); }
  }, [visible]);

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <Pressable style={st.overlay} onPress={onClose}>
        <Animated.View style={[st.qrSheet, { opacity, transform: [{ scale }] }]}>
          <Pressable style={{ width: '100%', alignItems: 'center' }}>
            <View style={st.handle} />
            <Text style={st.qrTitle}>{t('home.gymPass')}</Text>
            <Text style={st.qrGym}>{t('home.membershipId')}</Text>
            <View style={st.qrBox}>
              {qrToken ? (
                <QRCode value={qrToken} size={200} color={colors.black} backgroundColor="#FFFFFF" />
              ) : (
                <View style={{ width: 200, height: 200, justifyContent: 'center', alignItems: 'center' }}>
                  <Text style={{ color: '#aaa', fontSize: 12 }}>{loadingQr ? "Generating Pass..." : "No Pass"}</Text>
                </View>
              )}
            </View>

            <View style={st.qrMemberRow}>
              <View style={st.qrMemberCol}>
                <Text style={st.qrMemberLabel}>{t('home.member')}</Text>
                <Text style={st.qrMemberName}>{user.name}</Text>
              </View>
              <View style={[st.qrMemberCol, { alignItems: 'flex-end' }]}>
                <Text style={st.qrMemberLabel}>{t('home.tier')}</Text>
                <Text style={st.qrMemberName}>{user.gym?.membershipType}</Text>
              </View>
            </View>

            <View style={st.qrStatusWrap}>
              <View style={st.qrStatusDot} />
              <Text style={st.qrStatusText}>{t('home.activeEntryPass')}</Text>
            </View>

            <Text style={st.qrNote}>{t('home.holdNearScanner')}</Text>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
};

// ── Gym Radar Widget ─────────────────────────────────────────────────────
const GymRadar = ({ user }) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);

  const cap = user.gym?.capacity || 0;
  const maxCap = user.gym?.maxCapacity || 100;
  const pct = maxCap > 0 ? Math.round((cap / maxCap) * 100) : 0;

  const status = pct < 30
    ? { label: t('home.quiet'), color: colors.success }
    : pct < 65
      ? { label: t('home.moderate'), color: colors.warning }
      : { label: t('home.busy'), color: colors.danger };


  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1.5, duration: 900, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true }),
    ])).start();
  }, []);

  return (
    <HaiilCard style={st.radarCard}>
      <View style={st.radarTop}>
        <View>
          <Text style={st.radarGym}>{user.gym?.name || t('home.myGym')}</Text>
          <Text style={st.radarSub}>{t('home.liveGymRadar')}</Text>
        </View>
        <View style={st.radarStatusWrap}>
          <Animated.View style={[st.radarRipple, { backgroundColor: status.color + '30', transform: [{ scale: pulse }] }]} />
          <View style={[st.radarDot, { backgroundColor: status.color }]} />
          <Text style={[st.radarStatusLabel, { color: status.color }]}>{status.label}</Text>
        </View>
      </View>
      <View style={st.radarBar}>
        <View style={[st.radarFill, { width: `${pct}%`, backgroundColor: status.color }]} />
      </View>
      <View style={st.radarMeta}>
        <Text style={st.radarMetaLeft}>{cap} / {maxCap} {t('home.members')}</Text>
        <Text style={st.radarMetaRight}>{pct}% {t('home.full')}</Text>
      </View>
    </HaiilCard>
  );
};

// ── Streak Card ──────────────────────────────────────────────────────────
const StreakCard = ({ user }) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  const flame = useRef(new Animated.Value(1)).current;
  const [rewardData, setRewardData] = useState(null);

  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(flame, { toValue: 1.12, duration: 600, useNativeDriver: true }),
      Animated.timing(flame, { toValue: 0.9, duration: 600, useNativeDriver: true }),
    ])).start();

    const fetchRewardData = async () => {
      // user.id comes from mobile-profile API (mapped from user_id)
      const userId = user?.id;
      if (!userId || userId === 'u_001') return; // skip mock user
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
    fetchRewardData();
  }, [user?.id]);

  const streak = rewardData ? rewardData.currentStreak : (user.stats?.streak || 0);
  const daysLeft = rewardData?.nextRule?.daysLeft ?? (30 - (streak % 30));
  const progressPct = rewardData?.nextRule ? (streak / rewardData.nextRule.targetDays) * 100 : (streak % 30) / 30 * 100;
  const rewardName = rewardData?.nextRule?.reward || 'Free Whey Protein';
  const gymContext = rewardData?.nextRule?.gymName ? ` at ${rewardData.nextRule.gymName}` : '';

  return (
    <View style={st.streakCard}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginBottom: Spacing.md }}>
        <Animated.Text style={[st.streakFlame, { transform: [{ scale: flame }] }]}>🔥</Animated.Text>
        <View style={{ flex: 1 }}>
          <Text style={st.streakCount}>{streak} {t('home.dayStreak')}</Text>
          <Text style={st.streakSub}>{t('home.keepItUp')}</Text>
        </View>
      </View>

      <View style={{ backgroundColor: daysLeft === 0 ? 'rgba(16, 185, 129, 0.15)' : 'rgba(255,255,255,0.06)', padding: Spacing.md, borderRadius: Radius.lg, borderWidth: daysLeft === 0 ? 1 : 0, borderColor: 'rgba(16, 185, 129, 0.3)' }}>
        {rewardData?.nextRule ? (
          daysLeft === 0 ? (
            <View>
              <Text style={{ color: colors.white, fontSize: Typography.sm, marginBottom: 8, fontWeight: Typography.semiBold }}>
                🎉 <Text style={{ color: '#10B981', fontWeight: Typography.black }}>{t('home.congrats')}</Text> {t('home.sentReward')} <Text style={{ color: '#FFB703', fontWeight: Typography.bold }}>{rewardName}</Text> {t('home.toYourGym')}
              </Text>
              <View style={{ width: '100%', height: 6, backgroundColor: 'rgba(16, 185, 129, 0.2)', borderRadius: Radius.full }}>
                <View style={{ width: '100%', height: '100%', backgroundColor: '#10B981', borderRadius: Radius.full }} />
              </View>
            </View>
          ) : (
            <View>
              <Text style={{ color: colors.white, fontSize: Typography.sm, marginBottom: 8, fontWeight: Typography.semiBold }}>
                {daysLeft} {t('home.daysLeftUnlock')} <Text style={{ color: '#FFB703', fontWeight: Typography.bold }}>{rewardName}</Text>{gymContext}!
              </Text>
              <View style={{ width: '100%', height: 6, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: Radius.full }}>
                <View style={{ width: `${Math.min(progressPct, 100)}%`, height: '100%', backgroundColor: '#FFB703', borderRadius: Radius.full }} />
              </View>
            </View>
          )
        ) : (
          <View>
            <Text style={{ color: colors.white, fontSize: Typography.sm, marginBottom: 8, fontWeight: Typography.semiBold }}>
              {t('home.keepStreak')}
            </Text>
            <View style={{ width: '100%', height: 6, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: Radius.full }}>
              <View style={{ width: `${Math.min(progressPct, 100)}%`, height: '100%', backgroundColor: '#FFB703', borderRadius: Radius.full }} />
            </View>
          </View>
        )}
      </View>
    </View>
  );
};

const ActivityRings = ({ user }) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);

  const [calories, setCalories] = useState(user?.stats?.todayCaloriesBurned || 0);
  const [waterTarget, setWaterTarget] = useState(8);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const AsyncStorage = require('@react-native-async-storage/async-storage').default;
        const contact = await AsyncStorage.getItem('@haiil_user_contact');
        if (!contact) return;

        // Fetch Nutrition Plan for Calories to match Nutrition page
        const url = `${process.env.EXPO_PUBLIC_API_URL}/nutrition/plan?phone=${encodeURIComponent(contact)}`;
        const resPlan = await fetch(url);
        const dataPlan = await resPlan.json();
        if (dataPlan.success && dataPlan.plan && dataPlan.plan.items) {
          const totalCal = dataPlan.plan.items.reduce((sum, item) => sum + (item.calories || 0), 0);
          setCalories(Math.round(totalCal));
        }

        // Calculate Target Hydration matching Nutrition page
        const weight = user?.stats?.weight || 70;
        const hFactors = user?.stats?.hydrationFactors || [];
        let baseMl = weight * 35;
        if (hFactors.includes('creatine')) baseMl += 750;
        if (hFactors.includes('salt')) baseMl += 500;
        if (hFactors.includes('hot')) baseMl += 500;
        if (hFactors.includes('active')) baseMl += 500;
        setWaterTarget(Math.ceil(baseMl / 250));

      } catch(e) { 
        console.warn('Failed to sync activity rings with nutrition data', e);
      }
    };
    fetchData();
  }, [user]);

  // Extract stats from user or fallback to defaults
  const caloriesMax = 3800;

  const workoutDone = user?.stats?.todayWorkoutDone || 0;
  const workoutMax = 1;

  const waterMl = user?.stats?.todayHydrationMl || 0;
  const waterCups = Math.floor(waterMl / 250);

  const stats = [
    { label: t('home.calories') || 'CALORIES', val: calories, max: caloriesMax, color: '#FF5E5E', icon: 'flame' },
    { label: t('home.workout') || 'WORKOUT', val: workoutDone, max: workoutMax, color: '#10B981', icon: 'checkmark-circle' },
    { label: t('home.water') || 'WATER', val: waterCups, max: waterTarget, color: '#3B82F6', icon: 'water' },
  ];

  return (
    <View style={st.activityRow}>
      {stats.map((s, idx) => {
        const pct = Math.min(s.val / s.max, 1) * 100;

        // Animated value for progress bar
        const animWidth = useRef(new Animated.Value(0)).current;
        useEffect(() => {
          Animated.timing(animWidth, {
            toValue: pct,
            duration: 1000,
            delay: idx * 150,
            useNativeDriver: false // width cannot use native driver
          }).start();
        }, [pct]);

        return (
          <View key={s.label} style={[st.activityTile, { backgroundColor: colors.bgSecondary, borderWidth: 1, borderColor: colors.border, elevation: 2, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } }]}>
            <View style={[st.activityIconCircle, { backgroundColor: s.color + '18' }]}>
              <Ionicons name={s.icon} size={18} color={s.color} />
            </View>
            <Text style={[st.activityVal, { color: s.color }]}>{s.val}<Text style={st.activityMax}>/{s.max}</Text></Text>
            <View style={st.activityBarBg}>
              <Animated.View style={[st.activityBarFill, { width: animWidth.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }), backgroundColor: s.color }]} />
            </View>
            <Text style={st.activityLabel}>{s.label}</Text>
          </View>
        );
      })}
    </View>
  );
};

// ── Today Workout Card ───────────────────────────────────────────────────
const TodayWorkout = ({ onStart, user }) => {
  const { colors } = useGlobalContext();
  const st = getStyles(colors);

  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const todayName = dayNames[new Date().getDay()];
  const rawExercises = user?.schedule?.customSplit?.[todayName];
  const todaysExercises = Array.isArray(rawExercises) ? rawExercises : (rawExercises ? [rawExercises] : ['Rest']);

  const { t } = useTranslation();
  return (
    <HaiilCard onPress={onStart} style={st.todayCard}>
      <Text style={st.todayTitle}>{todayName}'s Plan</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: Spacing.md }}>
        {(todaysExercises || []).map(m => <Tag key={m} label={m} />)}
      </View>
      <View style={st.startRow}><Text style={st.startText}>{t('home.startWorkout')}</Text></View>
    </HaiilCard>
  );
};

// ── Next Meal Card ───────────────────────────────────────────────────────
const NextMealCard = ({ onPress, meal }) => {
  const { colors } = useGlobalContext();
  const st = getStyles(colors);
  if (!meal) return (
    <HaiilCard onPress={onPress}>
      <Text style={[st.mealName, { color: colors.textMuted }]}>No nutrition plan available</Text>
    </HaiilCard>
  );

  const food = meal.items[0];
  const macros = [
    { label: 'Calories', val: food.calories, unit: 'kcal', color: '#FF5E5E' },
    { label: 'Protein', val: food.protein, unit: 'g', color: '#10B981' },
    { label: 'Carbs', val: food.carbs, unit: 'g', color: '#3B82F6' },
    { label: 'Fat', val: food.fat, unit: 'g', color: '#F59E0B' },
  ];
  return (
    <HaiilCard onPress={onPress}>
      <View style={st.mealHeader}>
        <Text style={st.mealEmoji}>{food.emoji}</Text>
        <View style={st.mealTimePill}>
          <Ionicons name="time-outline" size={12} color={colors.textMuted} />
          <Text style={st.mealTimeText}>{meal.time}</Text>
        </View>
      </View>
      <Text style={st.mealPeriod}>{meal.period}</Text>
      <Text style={st.mealName}>{food.name}</Text>
      <View style={st.macroRow}>
        {macros.map(m => (
          <View key={m.label} style={[st.macroChip, { backgroundColor: m.color + '0C' }]}>
            <Text style={[st.macroChipVal, { color: m.color }]}>{m.val}<Text style={st.macroChipUnit}>{m.unit}</Text></Text>
            <Text style={st.macroChipLabel}>{m.label}</Text>
          </View>
        ))}
      </View>
    </HaiilCard>
  );
};

// ── Marketplace Widget ───────────────────────────────────────────────────
const MarketplaceWidget = () => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  const [products, setProducts] = useState([]);

  useEffect(() => {
    fetchWithFailover('/market/products?isB2BOnly=false')
      .then(res => res.json())
      .then(data => setProducts(data.slice(0, 6)))
      .catch(err => console.log('Marketplace error:', err));
  }, []);

  const openMarketplace = (productId) => {
    const baseUrl = process.env.EXPO_PUBLIC_MARKETPLACE_URL || 'http://localhost:3004';
    const url = productId
      ? `${baseUrl}/shop/product/${productId}`
      : `${baseUrl}/shop`;
    Linking.openURL(url).catch(err => console.error("Couldn't load page", err));
  };

  return (
    <View style={{ marginBottom: Spacing.sm }}>
      <HaiilCard>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <View>
            <Text style={{ fontSize: Typography.lg, fontWeight: Typography.bold, color: colors.black }}>{t('home.haiilStore')}</Text>
            <Text style={{ fontSize: Typography.xs, color: colors.textMuted }}>{t('home.premiumSupplements')}</Text>
          </View>
          <Pressable onPress={() => openMarketplace()} style={{ backgroundColor: colors.bgSecondary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.full }}>
            <Text style={{ fontSize: Typography.xs, fontWeight: Typography.bold, color: colors.primary }}>{t('home.shopAll')}</Text>
          </Pressable>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
          {(products || []).length > 0 ? (products || []).map(item => {
            const imgUrl = (item.imageUrls && item.imageUrls.length > 0) ? item.imageUrls[0] : (item.image || item.imageUrl);
            return (
              <Pressable key={item.id} style={{ width: 170, backgroundColor: colors.white, borderRadius: Radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, ...Shadow.sm }} onPress={() => openMarketplace(item.id)}>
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
            )
          }) : (
            <Text style={{ fontSize: Typography.sm, color: colors.textMuted }}>{t('home.loadingProducts')}</Text>
          )}
        </ScrollView>
      </HaiilCard>
    </View>
  );
};

// ── HOME SCREEN ──────────────────────────────────────────────────────────
export const HomeScreen = ({ navigation, onLogout }) => {
  const { colors, userContact } = useGlobalContext();
  const st = getStyles(colors);
  const { t } = useTranslation();
  const [qrVisible, setQrVisible] = useState(false);
  const [user, setUser] = useState(EMPTY_USER);
  const [nextMeal, setNextMeal] = useState(null);
  const [programs, setPrograms] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const onStartWorkout = () => navigation.navigate('Workout');
  const onViewNutrition = () => navigation.navigate('Nutrition');

  const opacity = useRef(new Animated.Value(0)).current;
  const slideY = useRef(new Animated.Value(24)).current;

  const fetchUserAndMeal = async () => {
    try {
      let currentContact = userContact;
      if (!currentContact) {
        currentContact = await import('@react-native-async-storage/async-storage').then(m => m.default.getItem('@haiil_user_contact'));
      }
      if (!currentContact) return;

      const resUser = await fetchWithFailover(`/members/mobile-profile/${encodeURIComponent(currentContact)}`);
      let gymId = 'g_001';
      if (resUser.ok) {
        const u = await resUser.json();
        setUser(u);
        gymId = u?.gym?.id || 'g_001';
      }

      // Fetch upcoming programs if user is attached to a real gym
      if (gymId && gymId !== 'g_001') {
        try {
          const resPrograms = await fetchWithFailover(`/group-programs/gym/${gymId}/programs`);
          if (resPrograms.ok) {
            const data = await resPrograms.json();
            setPrograms(data.filter(p => p.status === 'active'));
          }
        } catch (err) {
          console.log('Failed to fetch programs on home', err);
        }
      }

      const resMeal = await fetchWithFailover(`/nutrition/plan?phone=${encodeURIComponent(currentContact)}`);
      if (resMeal.ok) {
        const mealData = await resMeal.json();
        if (mealData && mealData.success && mealData.plan && mealData.plan.items && mealData.plan.items.length > 0) {
          const firstItem = mealData.plan.items[0];
          setNextMeal({
            time: 'Upcoming',
            period: firstItem.mealType || 'Next Meal',
            items: [
              {
                name: firstItem.foodName || 'Meal',
                emoji: '🍽️',
                calories: firstItem.calories || 0,
                protein: firstItem.protein || 0,
                carbs: firstItem.carbs || 0,
                fat: firstItem.fat || 0,
                image: firstItem.imageUrl
              }
            ]
          });
        } else setNextMeal(null);
      }
    } catch (err) {
      console.log('Failed to fetch data on home', err);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchUserAndMeal();
    setRefreshing(false);
  };

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.spring(slideY, { toValue: 0, tension: 80, friction: 14, useNativeDriver: true }),
    ]).start();

    fetchUserAndMeal();
  }, [userContact]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? t('home.morning') : hour < 17 ? t('home.afternoon') : t('home.evening');

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bgSecondary }}>
      <>
        <QRModal visible={qrVisible} onClose={() => setQrVisible(false)} user={user} />
        <Animated.ScrollView
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
          style={{ flex: 1, backgroundColor: colors.bgSecondary }}
          contentContainerStyle={st.scroll}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <Animated.View style={[st.header, { opacity, transform: [{ translateY: slideY }] }]}>
            <View>
              <Text style={st.greeting}>{greeting},</Text>
              <Text style={st.userName}>{user.name}</Text>
            </View>
            <Pressable style={st.qrBtn} onPress={() => setQrVisible(true)}>
              <Ionicons name="qr-code-outline" size={18} color={colors.white} />
              <Text style={st.qrBtnLabel}>{t('home.pass')}</Text>
            </Pressable>
          </Animated.View>

          <StreakCard user={user} />

          <SectionHeader title="Programs at Your Gym" action={t('common.seeAll')} onAction={() => navigation.navigate('GroupPrograms')} />
          {(programs || []).length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: Spacing.md, paddingBottom: Spacing.lg }}>
              {(programs || []).slice(0, 3).map(prog => {
                const schedule = typeof prog.schedule === 'string' ? JSON.parse(prog.schedule) : prog.schedule;
                return (
                  <Pressable 
                    key={prog.id} 
                    style={{ width: 260, backgroundColor: colors.white, borderRadius: Radius.xl, overflow: 'hidden', ...Shadow.sm }}
                    onPress={() => navigation.navigate('GroupPrograms')}
                  >
                    {prog.imageUrl ? (
                      <Image source={{ uri: prog.imageUrl }} style={{ width: '100%', height: 110, resizeMode: 'cover' }} />
                    ) : (
                      <View style={{ width: '100%', height: 110, backgroundColor: 'rgba(99, 102, 241, 0.1)', alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name="fitness" size={40} color={colors.primary} />
                      </View>
                    )}
                    <View style={{ padding: Spacing.md }}>
                      <Text style={{ fontSize: 16, fontWeight: Typography.bold, color: colors.black, marginBottom: 4 }} numberOfLines={1}>{prog.name}</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Ionicons name="time-outline" size={14} color={colors.textMuted} />
                        <Text style={{ fontSize: 12, color: colors.textMuted }}>{schedule?.days?.[0] || 'Any day'} • {schedule?.startTime || ''}</Text>
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : (
            <HaiilCard onPress={() => navigation.navigate('GroupPrograms')} style={{ marginBottom: Spacing.lg }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View>
                  <Text style={{ fontSize: 18, fontWeight: Typography.bold, color: colors.black, marginBottom: 4 }}>Group Classes</Text>
                  <Text style={{ fontSize: 13, color: colors.textMuted }}>Book classes & see your schedule</Text>
                </View>
                <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(99, 102, 241, 0.1)', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="people-outline" size={20} color={colors.primary} />
                </View>
              </View>
            </HaiilCard>
          )}

          <SectionHeader title={t('home.todaysPlan')} action={t('common.seeAll')} onAction={onStartWorkout} />
          <TodayWorkout onStart={onStartWorkout} user={user} />
          <SectionHeader title={t('home.activity')} subtitle={t('home.today')} />
          <ActivityRings user={user} />
          <SectionHeader title={t('home.gymRadar')} subtitle={t('home.live')} />
          <GymRadar user={user} />
          <SectionHeader title={t('home.nextMeal')} action={t('home.allMeals')} onAction={onViewNutrition} />
          <NextMealCard onPress={onViewNutrition} meal={nextMeal} />
          <SectionHeader title={t('home.marketplace')} subtitle={t('home.featured')} />
          <MarketplaceWidget />
          <View style={{ height: Spacing.xl * 2 }} />
        </Animated.ScrollView>
      </>
    </SafeAreaView>
  );
};

const getStyles = (colors) => StyleSheet.create({
  scroll: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, paddingBottom: 140 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.lg },
  greeting: { fontSize: 16, color: colors.textMuted, fontWeight: Typography.semiBold, letterSpacing: 0.5, marginBottom: 2 },
  userName: { fontSize: 26, fontWeight: Typography.black_w, color: colors.black, letterSpacing: -0.5 },
  qrBtn: { flexDirection: 'row', gap: 6, paddingHorizontal: 16, height: 40, borderRadius: Radius.full, backgroundColor: colors.black, alignItems: 'center', justifyContent: 'center', ...Shadow.md },
  qrBtnLabel: { fontSize: 12, color: colors.white, fontWeight: Typography.bold, letterSpacing: 1 },

  // QR Modal
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  qrSheet: { backgroundColor: '#111', borderTopLeftRadius: 32, borderTopRightRadius: 32, alignItems: 'center', paddingBottom: 60, paddingTop: 10, width: '100%', ...Shadow.xl },
  handle: { width: 48, height: 5, backgroundColor: '#333', borderRadius: Radius.full, marginBottom: Spacing.xl },
  qrTitle: { fontSize: 26, fontWeight: Typography.black_w, color: colors.white, letterSpacing: 1, marginBottom: 2 },
  qrGym: { fontSize: Typography.sm, color: '#888', textTransform: 'uppercase', letterSpacing: 2, marginBottom: 32 },

  qrBox: { padding: 40, borderRadius: 24, backgroundColor: colors.white, marginBottom: 40, ...Shadow.lg, alignItems: 'center', justifyContent: 'center' },
  qrCenterLogo: { position: 'absolute', backgroundColor: colors.white, paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.full, borderWidth: 3, borderColor: colors.black, maxWidth: 140 },
  qrCenterText: { fontSize: 10, fontWeight: '900', color: colors.black, letterSpacing: 1, textTransform: 'uppercase' },

  qrMemberRow: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', paddingHorizontal: 32, marginBottom: 32 },
  qrMemberCol: { alignItems: 'flex-start' },
  qrMemberLabel: { fontSize: 10, color: '#666', textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 6 },
  qrMemberName: { fontSize: 18, fontWeight: Typography.bold, color: colors.white },

  qrStatusWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.1)', paddingHorizontal: 20, paddingVertical: 10, borderRadius: Radius.full, marginBottom: 24 },
  qrStatusDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.success, marginRight: 10 },
  qrStatusText: { fontSize: Typography.sm, fontWeight: Typography.bold, color: colors.white },

  qrNote: { fontSize: Typography.xs, color: '#555', textAlign: 'center', textTransform: 'uppercase', letterSpacing: 1 },

  // Radar
  radarCard: { marginBottom: Spacing.sm },
  radarTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: Spacing.md },
  radarGym: { fontSize: Typography.md, fontWeight: Typography.bold, color: colors.black },
  radarSub: { fontSize: Typography.xs, color: colors.textMuted, marginTop: 2 },
  radarStatusWrap: { flexDirection: 'row', alignItems: 'center', gap: 6, position: 'relative' },
  radarRipple: { position: 'absolute', width: 18, height: 18, borderRadius: 9, left: -4, top: -4 },
  radarDot: { width: 10, height: 10, borderRadius: 5 },
  radarStatusLabel: { fontSize: Typography.sm, fontWeight: Typography.bold },
  radarBar: { height: 8, backgroundColor: colors.bgTertiary, borderRadius: Radius.full, overflow: 'hidden', marginBottom: 8 },
  radarFill: { height: '100%', borderRadius: Radius.full },
  radarMeta: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: Spacing.md },
  radarMetaLeft: { fontSize: Typography.xs, color: colors.textMuted },
  radarMetaRight: { fontSize: Typography.xs, fontWeight: Typography.bold, color: colors.textSecondary },
  zoneRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8 },
  zoneName: { fontSize: Typography.xs, color: colors.textTertiary, width: 92 },
  zoneBar: { flex: 1, height: 4, backgroundColor: colors.bgTertiary, borderRadius: Radius.full, overflow: 'hidden' },
  zoneFill: { height: '100%', backgroundColor: colors.charcoal, borderRadius: Radius.full },
  zonePct: { fontSize: Typography.xs, color: colors.textMuted, width: 30, textAlign: 'right' },

  // Streak
  streakCard: { backgroundColor: colors.charcoal, borderRadius: Radius.xl, padding: Spacing.lg, marginBottom: Spacing.sm, ...Shadow.md },
  streakFlame: { fontSize: 44 },
  streakCount: { fontSize: Typography.xl, fontWeight: Typography.bold, color: colors.white, letterSpacing: -0.5 },
  streakSub: { fontSize: Typography.sm, color: 'rgba(255,255,255,0.55)', marginTop: 2 },

  // Activity
  activityRow: { flexDirection: 'row', gap: 10, marginBottom: Spacing.sm },
  activityTile: { flex: 1, borderRadius: Radius.xl, padding: 14, alignItems: 'center' },
  activityIconCircle: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  activityVal: { fontSize: 22, fontWeight: Typography.black_w, letterSpacing: -0.5, marginBottom: 8 },
  activityMax: { fontSize: 13, fontWeight: Typography.semiBold, color: colors.textMuted },
  activityBarBg: { width: '100%', height: 6, backgroundColor: 'rgba(0,0,0,0.06)', borderRadius: Radius.full, overflow: 'hidden', marginBottom: 8 },
  activityBarFill: { height: '100%', borderRadius: Radius.full },
  activityLabel: { fontSize: 11, fontWeight: Typography.bold, color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5 },

  // Today Workout
  todayCard: {},
  aiBadge: { alignSelf: 'flex-start', backgroundColor: colors.black, paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.full, marginBottom: Spacing.sm },
  aiBadgeText: { fontSize: Typography.xs, fontWeight: Typography.bold, color: colors.white, letterSpacing: 0.5 },
  todayTitle: { fontSize: Typography.xxl, fontWeight: Typography.bold, color: colors.black, letterSpacing: -0.5, marginBottom: Spacing.sm },
  todayMeta: { flexDirection: 'row', gap: Spacing.md, marginBottom: Spacing.sm },
  todayMetaItem: { fontSize: Typography.sm, color: colors.textTertiary },
  startRow: { backgroundColor: colors.black, borderRadius: Radius.lg, padding: Spacing.md, alignItems: 'center' },
  startText: { color: colors.white, fontSize: Typography.base, fontWeight: Typography.semiBold },

  // Meal
  mealHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  mealEmoji: { fontSize: 36 },
  mealTimePill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.bgSecondary, paddingHorizontal: 10, paddingVertical: 5, borderRadius: Radius.full },
  mealTimeText: { fontSize: 11, fontWeight: Typography.bold, color: colors.textMuted },
  mealPeriod: { fontSize: 11, fontWeight: Typography.bold, color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 },
  mealName: { fontSize: Typography.xl, fontWeight: Typography.bold, color: colors.black, letterSpacing: -0.3, marginBottom: Spacing.md },
  macroRow: { flexDirection: 'row', gap: 8 },
  macroChip: { flex: 1, paddingVertical: 10, paddingHorizontal: 8, borderRadius: Radius.lg, alignItems: 'center' },
  macroChipVal: { fontSize: 16, fontWeight: Typography.black_w, letterSpacing: -0.3 },
  macroChipUnit: { fontSize: 11, fontWeight: Typography.semiBold },
  macroChipLabel: { fontSize: 9, fontWeight: Typography.bold, color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 2 },
});
