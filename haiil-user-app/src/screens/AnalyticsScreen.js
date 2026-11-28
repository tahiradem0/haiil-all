import React, { useRef, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Animated, Pressable, Dimensions, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, FontAwesome5 } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Typography, Radius, Shadow, Spacing } from '../theme';
import { useGlobalContext } from '../context/GlobalContext';
import { useTranslation } from 'react-i18next';

const { width } = Dimensions.get('window');

// ─── Custom Pure Native Bar Chart Component ─────────
const NativeBarChart = ({ data, colors: chartColors, height = 100 }) => {
  const { colors } = useGlobalContext();
  const st = getStyles(colors);
  const max = Math.max(...data);
  return (
    <View style={{ height, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: Spacing.md }}>
      {data.map((val, i) => {
        const h = (val / max) * 100 + '%';
        return (
          <View key={i} style={{ width: 8, height: '100%', justifyContent: 'flex-end', alignItems: 'center' }}>
            <View style={{ width: '100%', height: h, borderRadius: 4, overflow: 'hidden' }}>
              <LinearGradient colors={chartColors} style={StyleSheet.absoluteFillObject} />
            </View>
          </View>
        );
      })}
    </View>
  );
};

// ─── Custom Pure Native Sharp Line Chart ────────────
const NativeLineChart = ({ data, color, height = 180 }) => {
  const { colors } = useGlobalContext();
  const { t: tr } = useTranslation();
  const st = getStyles(colors);
  const chartWidth = width - Spacing.xl * 4; // approx card width minus padding
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min === 0 ? 1 : max - min;
  
  // Plot data points
  const points = data.map((val, i) => ({
    x: (i / (data.length - 1)) * chartWidth,
    y: height - ((val - min) / range) * (height * 0.6) - height * 0.2 // 20% padding
  }));

  // Create area gradient slices
  const slicesCount = 50;
  const sliceWidth = chartWidth / slicesCount;
  const slices = Array.from({ length: slicesCount }).map((_, i) => {
    const cx = i * sliceWidth + sliceWidth / 2;
    let y = points[0].y;
    for (let j = 0; j < points.length - 1; j++) {
      if (cx >= points[j].x && cx <= points[j + 1].x) {
        const t = (cx - points[j].x) / (points[j + 1].x - points[j].x);
        y = points[j].y + t * (points[j + 1].y - points[j].y);
        break;
      }
    }
    return { left: i * sliceWidth, top: y };
  });

  return (
    <View style={{ height, marginTop: Spacing.md, position: 'relative', paddingBottom: 40 }}>
      {/* Area Gradient Slices */}
      <View style={{ ...StyleSheet.absoluteFillObject, bottom: 40, overflow: 'hidden' }}>
        {slices.map((s, i) => (
          <View key={i} style={{ position: 'absolute', left: s.left, top: s.top, width: Math.ceil(sliceWidth), bottom: 0 }}>
            <LinearGradient colors={[`${color}30`, `${color}00`]} style={{ flex: 1 }} />
          </View>
        ))}
      </View>
      
      {/* Dashed Average Line */}
      <View style={{ position: 'absolute', top: height * 0.55, left: 0, right: 0, borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed' }} />
      <Text style={{ position: 'absolute', top: height * 0.55 - 14, left: 0, fontSize: 10, color: colors.textMuted, backgroundColor: colors.white, paddingHorizontal: 4 }}>{tr('common.avg')} {((max+min)/2).toFixed(1)}</Text>

      {/* Connecting Sharp Lines */}
      {points.map((p, i) => {
        if (i === 0) return null;
        const p1 = points[i - 1];
        const p2 = p;
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const len = Math.sqrt(dx * dx + dy * dy);
        const angle = Math.atan2(dy, dx);
        const left = (p1.x + p2.x) / 2 - len / 2;
        const top = (p1.y + p2.y) / 2 - 1.5;
        return (
          <View key={i} style={{
            position: 'absolute', left, top, width: len, height: 3, backgroundColor: color,
            transform: [{ rotate: angle + 'rad' }]
          }} />
        );
      })}

      {/* Latest Value Tooltip */}
      <View style={{ position: 'absolute', left: points[points.length-2].x - 4, top: points[points.length-2].y - 4, width: 8, height: 8, borderRadius: 4, backgroundColor: color, borderWidth: 2, borderColor: colors.white }} />
      <View style={{ position: 'absolute', left: points[points.length-2].x - 30, top: points[points.length-2].y - 35, backgroundColor: colors.white, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, ...Shadow.sm }}>
        <Text style={{ fontSize: 11, fontWeight: Typography.bold, color: colors.black }}>{data[data.length-2].toFixed(1)}{tr('common.kg')}</Text>
      </View>

      {/* X-Axis Labels */}
      <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between' }}>
        {['jan', 'feb', 'mar', 'apr', 'may', 'jun'].map((mk) => (
          <View key={mk} style={mk === 'may' ? { backgroundColor: '#E0F2FE', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12 } : { paddingHorizontal: 12, paddingVertical: 4 }}>
            <Text style={{ fontSize: 11, color: mk === 'may' ? '#0284C7' : colors.textMuted, fontWeight: Typography.semiBold }}>{tr(`analytics.${mk}`)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
};

// ─── Beautiful Analytics Card ───────────────────────
const AnalyticsCard = ({ title, primaryStat, secondaryStat, trend, trendUp, chartData, colors: chartColors, rows, isLineChart = false, lineColor = '#3B82F6' }) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  const [period, setPeriod] = useState('Monthly');

  return (
    <View style={st.card}>
      <Text style={st.cardTitle}>{title}</Text>
      
      {/* Chart Area */}
      {isLineChart ? (
        <NativeLineChart data={chartData} color={lineColor} />
      ) : (
        <NativeBarChart data={chartData} colors={chartColors} height={90} />
      )}
      
      <View style={st.divider} />

      {/* Tabs & Stats */}
      <View style={st.statsHeader}>
        <View style={{ flex: 1 }}>
          <Pressable onPress={() => setPeriod('Monthly')} style={st.tabWrap}>
            <View style={[st.tabDot, period === 'Monthly' && { backgroundColor: '#10B981' }]} />
            <Text style={[st.tabLabel, period === 'Monthly' && st.tabLabelActive]}>{t('analytics.monthly')}</Text>
          </Pressable>
          <Text style={st.primaryStatText}>{primaryStat}</Text>
          <Text style={[st.trendText, { color: trendUp ? '#10B981' : '#FF4D4D' }]}>
            {trendUp ? '↑' : '↓'} {trend} <Text style={st.subTrend}>{t('analytics.vsLast')}</Text>
          </Text>
        </View>

        <View style={{ flex: 1 }}>
          <Pressable onPress={() => setPeriod('Yearly')} style={st.tabWrap}>
            <View style={[st.tabDot, period === 'Yearly' && { backgroundColor: '#F59E0B' }]} />
            <Text style={[st.tabLabel, period === 'Yearly' && st.tabLabelActive]}>{t('analytics.yearly')}</Text>
          </Pressable>
          <Text style={st.primaryStatText}>{secondaryStat}</Text>
          <Text style={[st.trendText, { color: '#10B981' }]}>
            ↑ 12.4% <Text style={st.subTrend}>{t('analytics.avgDiff')}</Text>
          </Text>
        </View>
      </View>

      {/* Detail Rows */}
      <View style={{ marginTop: Spacing.md }}>
        {rows.map((r, i) => (
          <View key={i} style={st.detailRow}>
            <Text style={st.detailKey}>{r.label}</Text>
            <Text style={st.detailVal}>{r.val}</Text>
          </View>
        ))}
      </View>
    </View>
  );
};

export const AnalyticsScreen = ({ navigation }) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  const slideY = useRef(new Animated.Value(30)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const insets = useSafeAreaInsets();

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.spring(slideY, { toValue: 0, tension: 80, friction: 14, useNativeDriver: true })
    ]).start();
  }, []);

  return (
    <View style={[st.safeArea, { paddingTop: insets.top }]}>
      <View style={st.header}>
        <Pressable onPress={() => navigation.goBack()} style={st.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.black} />
        </Pressable>
        <Text style={st.headerTitle}>{t('analytics.title')}</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView contentContainerStyle={st.scroll} showsVerticalScrollIndicator={false}>
        <Animated.View style={{ opacity, transform: [{ translateY: slideY }] }}>
          
          <AnalyticsCard 
            title={t('analytics.weightStats')}
            primaryStat={`78.4 ${t('common.kg')}`}
            secondaryStat={`76.2 ${t('common.kg')}`}
            trend="1.2%"
            trendUp={true}
            colors={['#8B5CF6', '#3B82F6']}
            isLineChart={true}
            lineColor="#3B82F6"
            chartData={[75, 75.8, 76, 75.2, 74.5, 75.8, 76.2, 77.1, 78, 77.4, 78.4, 78.4]}
            rows={[
              { label: t('analytics.startWeight'), val: `75.0 ${t('common.kg')}` },
              { label: t('analytics.currentTarget'), val: `80.0 ${t('common.kg')}` },
              { label: t('analytics.muscleMassEst'), val: `38.2 ${t('common.kg')}` }
            ]}
          />

          <AnalyticsCard 
            title={t('analytics.bodyFatChart')}
            primaryStat="14.2 %"
            secondaryStat="16.5 %"
            trend="2.3%"
            trendUp={false}
            colors={['#10B981', '#34D399']}
            chartData={[18, 17.5, 17, 16.2, 15.8, 15.0, 14.8, 14.5, 14.2, 14.2, 14.2, 14.2]}
            rows={[
              { label: t('analytics.fatMass'), val: `11.1 ${t('common.kg')}` },
              { label: t('analytics.visceralFat'), val: '6' },
              { label: t('analytics.boneMass'), val: `3.1 ${t('common.kg')}` }
            ]}
          />

          <AnalyticsCard 
            title={t('analytics.nutritionHydration')}
            primaryStat={`3,200 ${t('common.kcal')}`}
            secondaryStat={`2,800 ${t('common.kcal')}`}
            trend="14.2%"
            trendUp={true}
            colors={['#F59E0B', '#EF4444']}
            chartData={[2500, 2600, 2800, 3100, 2900, 3200, 3200, 3150, 3200, 3100, 3200, 3200]}
            rows={[
              { label: t('analytics.avgProtein'), val: `185${t('common.gram')}` },
              { label: t('analytics.hydration'), val: t('analytics.hydrationSample') },
              { label: t('analytics.caloricSurplus'), val: `+400 ${t('common.kcal')}` }
            ]}
          />

          <AnalyticsCard 
            title={t('analytics.strengthProgression')}
            primaryStat={`12,400 ${t('common.kg')}`}
            secondaryStat={`9,800 ${t('common.kg')}`}
            trend="26.5%"
            trendUp={true}
            colors={['#EC4899', '#8B5CF6']}
            chartData={[5000, 6000, 6200, 7500, 8000, 9000, 10500, 11000, 11500, 12000, 12400, 12400]}
            rows={[
              { label: t('analytics.maxSquat'), val: `140 ${t('common.kg')}` },
              { label: t('analytics.maxDeadlift'), val: `180 ${t('common.kg')}` },
              { label: t('analytics.maxBench'), val: `105 ${t('common.kg')}` }
            ]}
          />

        </Animated.View>
      </ScrollView>
    </View>
  );
};

const getStyles = (colors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bgSecondary },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  backBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', shadowColor: colors.black, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  headerTitle: { fontSize: Typography.lg, fontWeight: Typography.bold, color: colors.black },
  scroll: { padding: Spacing.lg, paddingBottom: 100 },
  
  card: { backgroundColor: colors.white, borderRadius: Radius.xl, padding: Spacing.xl, marginBottom: Spacing.xl, shadowColor: colors.black, shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.05, shadowRadius: 20, elevation: 5 },
  cardTitle: { fontSize: Typography.lg, fontWeight: Typography.black_w, color: colors.black, letterSpacing: -0.5 },
  
  divider: { height: 1, backgroundColor: colors.bgSecondary, marginVertical: Spacing.lg },

  statsHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  tabWrap: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  tabDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.border, marginRight: 6 },
  tabLabel: { fontSize: Typography.sm, color: colors.textMuted, fontWeight: Typography.bold },
  tabLabelActive: { color: colors.black },
  primaryStatText: { fontSize: 26, fontWeight: Typography.black_w, color: colors.black, letterSpacing: -0.5 },
  trendText: { fontSize: Typography.xs, fontWeight: Typography.bold, marginTop: 4 },
  subTrend: { color: colors.textMuted, fontWeight: Typography.medium },

  detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: Spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.bgSecondary },
  detailKey: { fontSize: Typography.sm, color: colors.textTertiary, fontWeight: Typography.semiBold },
  detailVal: { fontSize: Typography.sm, color: colors.black, fontWeight: Typography.bold, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' }
});
