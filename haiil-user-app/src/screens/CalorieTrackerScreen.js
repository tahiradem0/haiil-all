import React, { useRef, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Animated } from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { Colors, Typography, Radius, Shadow, Spacing } from '../theme';
import { HaiilCard, SectionHeader, Divider } from '../components/UIComponents';
import { useTranslation } from 'react-i18next';

export const CalorieTrackerScreen = ({ navigation }) => {
  const { t } = useTranslation();
  const slideIn = useRef(new Animated.Value(50)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.spring(slideIn, { toValue: 0, tension: 50, friction: 12, useNativeDriver: true })
    ]).start();
  }, []);

  const totalCal = 2200;
  const consumedCal = 1450;
  const remainingCal = totalCal - consumedCal;

  const macros = [
    { name: t('calorieTracker.protein'), consumed: 110, goal: 160, color: '#FF5E5E', unit: t('common.gram') },
    { name: t('calorieTracker.carbs'),   consumed: 140, goal: 200, color: '#3A86FF', unit: t('common.gram') },
    { name: t('calorieTracker.fat'),     consumed: 45,  goal: 70,  color: '#FFB703', unit: t('common.gram') },
  ];

  const loggedFoods = [
    { id: 1, name: t('calorieTracker.grilledChickenBowl'), cal: 520, time: '12:30 PM', emoji: '🥗' },
    { id: 2, name: t('calorieTracker.greekYogurt'), cal: 180, time: '09:15 AM', emoji: '🥣' },
    { id: 3, name: t('calorieTracker.oatmealBerries'), cal: 340, time: '07:00 AM', emoji: '🍓' },
  ];

  return (
    <View style={st.screen}>
      <View style={st.header}>
        <Pressable style={st.backBtn} onPress={() => navigation.goBack()}>
          <FontAwesome5 name="arrow-left" size={20} color={Colors.black} />
        </Pressable>
        <Text style={st.headerTitle}>{t('calorieTracker.title')}</Text>
        <View style={{ width: 40 }} />
      </View>

      <Animated.ScrollView 
        showsVerticalScrollIndicator={false}
        style={{ flex: 1, opacity, transform: [{ translateY: slideIn }] }}
        contentContainerStyle={st.scroll}
      >
        <HaiilCard style={st.heroCard}>
          <Text style={st.heroDate}>{t('calorieTracker.today')}, {t('calorieTracker.sampleDate')}</Text>
          <View style={st.calRow}>
            <View style={st.calBlock}>
              <Text style={st.calLabel}>{t('calorieTracker.consumed')}</Text>
              <Text style={st.calValue}>{consumedCal}</Text>
            </View>
            <View style={st.calCircle}>
              <Text style={st.calRemaining}>{remainingCal}</Text>
              <Text style={st.calLabel}>{t('calorieTracker.left')}</Text>
            </View>
            <View style={st.calBlock}>
              <Text style={st.calLabel}>{t('calorieTracker.goal')}</Text>
              <Text style={st.calValue}>{totalCal}</Text>
            </View>
          </View>
        </HaiilCard>

        <View style={st.macrosGrid}>
          {macros.map((m, i) => {
            const pct = Math.min(m.consumed / m.goal, 1) * 100;
            return (
              <HaiilCard key={i} style={st.macroCard}>
                <Text style={st.macroName}>{m.name}</Text>
                <View style={st.macroBarBg}>
                  <View style={[st.macroBarFill, { backgroundColor: m.color, width: `${pct}%` }]} />
                </View>
                <Text style={st.macroText}>{m.consumed} / {m.goal}{m.unit}</Text>
              </HaiilCard>
            );
          })}
        </View>

        <View style={st.actionRow}>
          <Pressable style={st.actionBtn} onPress={() => navigation.navigate('Scanner')}>
            <FontAwesome5 name="camera" size={24} color={Colors.black} style={{ marginBottom: 8 }} />
            <Text style={st.actionText}>{t('calorieTracker.scanMeal')}</Text>
          </Pressable>
        </View>

        <SectionHeader title={t('calorieTracker.loggedToday')} />
        <View style={st.logList}>
          {loggedFoods.map(item => (
            <View key={item.id} style={st.logItem}>
              <View style={st.logEmoji}><Text style={{fontSize: 24}}>{item.emoji}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={st.logName}>{item.name}</Text>
                <Text style={st.logTime}>{item.time}</Text>
              </View>
              <Text style={st.logCal}>{item.cal} {t('common.kcal')}</Text>
            </View>
          ))}
        </View>

      </Animated.ScrollView>
    </View>
  );
};

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bgSecondary },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: Spacing.lg, paddingHorizontal: Spacing.lg, paddingBottom: Spacing.md, backgroundColor: Colors.bgSecondary, zIndex: 10 },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.white, alignItems: 'center', justifyContent: 'center', ...Shadow.sm },
  headerTitle: { fontSize: Typography.lg, fontWeight: Typography.bold, color: Colors.black },
  scroll: { padding: Spacing.lg, paddingBottom: 100 },
  
  heroCard: { backgroundColor: Colors.black, paddingVertical: Spacing.xl, alignItems: 'center' },
  heroDate: { color: Colors.textMuted, fontSize: Typography.sm, fontWeight: Typography.bold, textTransform: 'uppercase', letterSpacing: 1, marginBottom: Spacing.lg },
  calRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', width: '100%', gap: Spacing.lg },
  calBlock: { alignItems: 'center', flex: 1 },
  calLabel: { color: Colors.textMuted, fontSize: Typography.xs, marginTop: 4 },
  calValue: { color: Colors.white, fontSize: Typography.xl, fontWeight: Typography.bold },
  calCircle: { width: 140, height: 140, borderRadius: 70, borderWidth: 8, borderColor: Colors.bgTertiary, alignItems: 'center', justifyContent: 'center' },
  calRemaining: { color: Colors.white, fontSize: 36, fontWeight: Typography.black_w, letterSpacing: -1 },

  macrosGrid: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.md, marginBottom: Spacing.xl },
  macroCard: { flex: 1, padding: Spacing.md, alignItems: 'center' },
  macroName: { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: Colors.black, marginBottom: Spacing.sm },
  macroBarBg: { width: '100%', height: 6, backgroundColor: Colors.bgTertiary, borderRadius: Radius.full, marginBottom: Spacing.sm, overflow: 'hidden' },
  macroBarFill: { height: '100%', borderRadius: Radius.full },
  macroText: { fontSize: Typography.xs, color: Colors.textMuted },

  actionRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.xl },
  actionBtn: { flex: 1, backgroundColor: Colors.white, padding: Spacing.md, borderRadius: Radius.lg, alignItems: 'center', ...Shadow.sm },
  actionEmoji: { fontSize: 28, marginBottom: 8 },
  actionText: { fontSize: Typography.xs, fontWeight: Typography.semiBold, color: Colors.black },

  logList: { gap: Spacing.sm, marginTop: Spacing.sm },
  logItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.white, padding: Spacing.md, borderRadius: Radius.lg },
  logEmoji: { width: 48, height: 48, borderRadius: Radius.full, backgroundColor: Colors.bgSecondary, alignItems: 'center', justifyContent: 'center', marginRight: Spacing.md },
  logName: { fontSize: Typography.base, fontWeight: Typography.semiBold, color: Colors.black },
  logTime: { fontSize: Typography.xs, color: Colors.textMuted, marginTop: 2 },
  logCal: { fontSize: Typography.base, fontWeight: Typography.bold, color: Colors.black },
});
