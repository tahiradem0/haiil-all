import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable,
  Animated, Modal, Dimensions, Linking, Image
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Typography, Radius, Shadow, Spacing } from '../theme';
import { HaiilButton, HaiilCard, SectionHeader, Tag } from '../components/UIComponents';
import { MOCK_USER, MOCK_GYM_RADAR, MOCK_WORKOUTS, MOCK_MEALS } from '../data/mockData';
import { Ionicons } from '@expo/vector-icons';
import { useGlobalContext } from '../context/GlobalContext';
import { useTranslation } from '../i18n';

const { width } = Dimensions.get('window');

// ── QR Modal (Gym Entry Key) ─────────────────────────────────────────────
const QRModal = ({ visible, onClose, user }) => {
  const { colors } = useGlobalContext();
  const st = getStyles(colors);
  const scale = useRef(new Animated.Value(0.85)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration: 280, useNativeDriver: true }),
        Animated.spring(scale, { toValue: 1, tension: 120, friction: 14, useNativeDriver: true }),
      ]).start();
    } else { scale.setValue(0.85); opacity.setValue(0); }
  }, [visible]);

  // Deterministic mock QR pattern
  const QRGrid = () => {
    const pattern = [];
    const seed = [
      [1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 0, 1, 0, 0, 1, 1, 1, 1, 1, 1, 1],
      [1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1],
      [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 0, 0, 1, 0, 1, 1, 1, 0, 1],
      [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1],
      [1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1],
      [1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1],
      [1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1],
      [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0],
      [1, 0, 1, 1, 0, 1, 1, 1, 0, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 1, 0],
      [0, 1, 0, 1, 1, 0, 0, 0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1],
      [1, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 1],
      [0, 0, 1, 0, 0, 1, 0, 0, 1, 1, 1, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0],
      [1, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 1, 0, 1, 1, 0, 0, 1, 0, 0, 1],
      [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 0],
      [1, 1, 1, 1, 1, 1, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1],
      [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      [1, 0, 1, 1, 1, 0, 1, 0, 0, 1, 1, 1, 0, 0, 1, 0, 1, 1, 0, 0, 1],
      [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 1, 0, 1],
      [1, 0, 1, 1, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 1, 1, 0, 1, 1, 0],
      [1, 0, 0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1],
      [1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 1, 1, 0, 0, 1, 0, 1, 0, 1, 0, 1],
    ];
    return (
      <View style={{ gap: 2.5 }}>
        {seed.map((row, r) => (
          <View key={r} style={{ flexDirection: 'row', gap: 2.5 }}>
            {row.map((cell, c) => (
              <View key={c} style={{ width: 11, height: 11, backgroundColor: cell ? colors.black : 'transparent', borderRadius: 6 }} />
            ))}
          </View>
        ))}
      </View>
    );
  };

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <Pressable style={st.overlay} onPress={onClose}>
        <Animated.View style={[st.qrSheet, { opacity, transform: [{ scale }] }]}>
          <Pressable style={{ width: '100%', alignItems: 'center' }}>
            <View style={st.handle} />
            <Text style={st.qrTitle}>GYM PASS</Text>
            <Text style={st.qrGym}>MEMBERSHIP ID</Text>
            <View style={st.qrBox}>
              <QRGrid />
              <View style={st.qrCenterLogo}>
                <Text style={st.qrCenterText} numberOfLines={1}>{user.gym?.name || 'GYM'}</Text>
              </View>
            </View>
            
            <View style={st.qrMemberRow}>
              <View style={st.qrMemberCol}>
                <Text style={st.qrMemberLabel}>Member</Text>
                <Text style={st.qrMemberName}>{user.name}</Text>
              </View>
              <View style={[st.qrMemberCol, { alignItems: 'flex-end' }]}>
                <Text style={st.qrMemberLabel}>Tier</Text>
                <Text style={st.qrMemberName}>{user.gym?.membershipType}</Text>
              </View>
            </View>
            
            <View style={st.qrStatusWrap}>
              <View style={st.qrStatusDot} />
              <Text style={st.qrStatusText}>Active Entry Pass</Text>
            </View>
            
            <Text style={st.qrNote}>Hold near scanner to unlock</Text>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
};

// ── Gym Radar Widget ─────────────────────────────────────────────────────
const GymRadar = ({ user }) => {
  const { colors } = useGlobalContext();
  const st = getStyles(colors);
  
  const cap = user.gym?.capacity || 0;
  const maxCap = user.gym?.maxCapacity || 100;
  const pct = maxCap > 0 ? Math.round((cap / maxCap) * 100) : 0;
  
  const status = pct < 30
    ? { label: 'Quiet', color: colors.success }
    : pct < 65
      ? { label: 'Moderate', color: colors.warning }
      : { label: 'Busy', color: colors.danger };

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
          <Text style={st.radarGym}>{user.gym?.name || MOCK_GYM_RADAR.name}</Text>
          <Text style={st.radarSub}>Live Gym Radar</Text>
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
        <Text style={st.radarMetaLeft}>{cap} / {maxCap} members</Text>
        <Text style={st.radarMetaRight}>{pct}% full</Text>
      </View>
    </HaiilCard>
  );
};

// ── Streak Card ──────────────────────────────────────────────────────────
const StreakCard = ({ user }) => {
  const { colors } = useGlobalContext();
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
        const res = await fetch(`http://localhost:4000/admin/gamification/next-reward/${userId}`);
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
          <Text style={st.streakCount}>{streak} Day Streak</Text>
          <Text style={st.streakSub}>Keep it up — you're on fire!</Text>
        </View>
      </View>
      
      <View style={{ backgroundColor: daysLeft === 0 ? 'rgba(16, 185, 129, 0.15)' : 'rgba(255,255,255,0.06)', padding: Spacing.md, borderRadius: Radius.lg, borderWidth: daysLeft === 0 ? 1 : 0, borderColor: 'rgba(16, 185, 129, 0.3)' }}>
        {rewardData?.nextRule ? (
          daysLeft === 0 ? (
            <View>
              <Text style={{ color: colors.white, fontSize: Typography.sm, marginBottom: 8, fontWeight: Typography.semiBold }}>
                🎉 <Text style={{ color: '#10B981', fontWeight: Typography.black }}>Congra!</Text> We send you <Text style={{ color: '#FFB703', fontWeight: Typography.bold }}>{rewardName}</Text> into your gym!
              </Text>
              <View style={{ width: '100%', height: 6, backgroundColor: 'rgba(16, 185, 129, 0.2)', borderRadius: Radius.full }}>
                <View style={{ width: '100%', height: '100%', backgroundColor: '#10B981', borderRadius: Radius.full }} />
              </View>
            </View>
          ) : (
            <View>
              <Text style={{ color: colors.white, fontSize: Typography.sm, marginBottom: 8, fontWeight: Typography.semiBold }}>
                {daysLeft} days left to unlock <Text style={{ color: '#FFB703', fontWeight: Typography.bold }}>{rewardName}</Text>{gymContext}!
              </Text>
              <View style={{ width: '100%', height: 6, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: Radius.full }}>
                <View style={{ width: `${Math.min(progressPct, 100)}%`, height: '100%', backgroundColor: '#FFB703', borderRadius: Radius.full }} />
              </View>
            </View>
          )
        ) : (
          <View>
            <Text style={{ color: colors.white, fontSize: Typography.sm, marginBottom: 8, fontWeight: Typography.semiBold }}>
              Keep your streak going to unlock special rewards!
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

// ── Activity Stats ───────────────────────────────────────────────────────
const ActivityRings = () => {
  const { colors } = useGlobalContext();
  const st = getStyles(colors);
  const stats = [
    { label: 'Calories', val: 420, max: 600, color: '#FF5E5E', icon: 'flame' },
    { label: 'Workout', val: 1, max: 1, color: '#10B981', icon: 'checkmark-circle' },
    { label: 'Water', val: 5, max: 8, color: '#3B82F6', icon: 'water' },
  ];
  return (
    <View style={st.activityRow}>
      {stats.map(s => {
        const pct = Math.min(s.val / s.max, 1) * 100;
        return (
          <View key={s.label} style={[st.activityTile, { backgroundColor: s.color + '08' }]}>
            <View style={[st.activityIconCircle, { backgroundColor: s.color + '18' }]}>
              <Ionicons name={s.icon} size={18} color={s.color} />
            </View>
            <Text style={[st.activityVal, { color: s.color }]}>{s.val}<Text style={st.activityMax}>/{s.max}</Text></Text>
            <View style={st.activityBarBg}>
              <View style={[st.activityBarFill, { width: `${pct}%`, backgroundColor: s.color }]} />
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
  const todaysExercises = user.schedule?.customSplit?.[todayName] || ['Rest'];
  
  return (
    <HaiilCard onPress={onStart} style={st.todayCard}>
      <Text style={st.todayTitle}>{todayName}'s Plan</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: Spacing.md }}>
        {todaysExercises.map(m => <Tag key={m} label={m} />)}
      </View>
      <View style={st.startRow}><Text style={st.startText}>Start Workout  →</Text></View>
    </HaiilCard>
  );
};

// ── Next Meal Card ───────────────────────────────────────────────────────
const NextMealCard = ({ onPress }) => {
  const { colors } = useGlobalContext();
  const st = getStyles(colors);
  const meal = MOCK_MEALS[0];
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
  const st = getStyles(colors);
  const [products, setProducts] = useState([]);

  useEffect(() => {
    fetch('http://localhost:4000/market/products?isB2BOnly=false')
      .then(res => res.json())
      .then(data => setProducts(data.slice(0, 3)))
      .catch(err => console.log('Marketplace error:', err));
  }, []);

  const openMarketplace = (productId) => {
    // Redirect to the web storefront. Adjust URL path if needed.
    const url = productId ? `http://localhost:3004/shop` : `http://localhost:3004/shop`;
    Linking.openURL(url).catch(err => console.error("Couldn't load page", err));
  };

  return (
    <View style={{ marginBottom: Spacing.sm }}>
      <HaiilCard>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <View>
            <Text style={{ fontSize: Typography.lg, fontWeight: Typography.bold, color: colors.black }}>Haiil Store</Text>
            <Text style={{ fontSize: Typography.xs, color: colors.textMuted }}>Premium supplements & gear</Text>
          </View>
          <Pressable onPress={() => openMarketplace()} style={{ backgroundColor: colors.bgSecondary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.full }}>
            <Text style={{ fontSize: Typography.xs, fontWeight: Typography.bold, color: colors.primary }}>Shop All</Text>
          </Pressable>
        </View>
        
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
          {products.length > 0 ? products.map(p => (
            <Pressable key={p.id} onPress={() => openMarketplace(p.id)} style={{ width: 140, backgroundColor: colors.bgSecondary, borderRadius: Radius.lg, overflow: 'hidden' }}>
              {p.imageUrls && p.imageUrls.length > 0 ? (
                <Image source={{ uri: p.imageUrls[0] }} style={{ width: '100%', height: 100, resizeMode: 'cover' }} />
              ) : (
                <View style={{ width: '100%', height: 100, backgroundColor: colors.bgTertiary, justifyContent: 'center', alignItems: 'center' }}>
                  <Ionicons name="cart-outline" size={24} color={colors.textMuted} />
                </View>
              )}
              <View style={{ padding: 10 }}>
                <Text style={{ fontSize: Typography.xs, fontWeight: Typography.semiBold, color: colors.black }} numberOfLines={1}>{p.title}</Text>
                <Text style={{ fontSize: Typography.sm, fontWeight: Typography.bold, color: colors.primary, marginTop: 4 }}>${p.price}</Text>
              </View>
            </Pressable>
          )) : (
            <Text style={{ fontSize: Typography.sm, color: colors.textMuted }}>Loading products...</Text>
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
  const [user, setUser] = useState(MOCK_USER);
  
  const onStartWorkout = () => navigation.navigate('Workout');
  const onViewNutrition = () => navigation.navigate('Nutrition');

  const opacity = useRef(new Animated.Value(0)).current;
  const slideY = useRef(new Animated.Value(24)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.spring(slideY, { toValue: 0, tension: 80, friction: 14, useNativeDriver: true }),
    ]).start();
    
    const fetchUser = async () => {
      try {
        let currentContact = userContact;
        if (!currentContact) {
          currentContact = await import('@react-native-async-storage/async-storage').then(m => m.default.getItem('@haiil_user_contact'));
        }
        if (!currentContact) return;
        const res = await fetch(`http://localhost:4000/members/mobile-profile/${encodeURIComponent(currentContact)}`);
        if (res.ok) {
          const data = await res.json();
          setUser(data);
        }
      } catch (err) {
        console.log('Failed to fetch user data on home', err);
      }
    };
    fetchUser();
  }, [userContact]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bgSecondary }}>
      <QRModal visible={qrVisible} onClose={() => setQrVisible(false)} user={user} />
      <Animated.ScrollView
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
            <Text style={st.qrBtnLabel}>PASS</Text>
          </Pressable>
        </Animated.View>

        <StreakCard user={user} />
        <SectionHeader title="Today's Plan" action="See All" onAction={onStartWorkout} />
        <TodayWorkout onStart={onStartWorkout} user={user} />
        <SectionHeader title="Activity" subtitle="Today" />
        <ActivityRings />
        <SectionHeader title="Haiil Marketplace" subtitle="Featured" />
        <MarketplaceWidget />
        <SectionHeader title="Gym Radar" subtitle="Live" />
        <GymRadar user={user} />
        <SectionHeader title="Next Meal" action="All Meals" onAction={onViewNutrition} />
        <NextMealCard onPress={onViewNutrition} />
      </Animated.ScrollView>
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
  
  qrBox: { padding: 24, borderRadius: 24, backgroundColor: colors.white, marginBottom: 40, ...Shadow.lg, alignItems: 'center', justifyContent: 'center' },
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
