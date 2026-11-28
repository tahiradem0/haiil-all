import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, Animated, Dimensions } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { FontAwesome5 } from '@expo/vector-icons';
import { Typography, Radius, Shadow, Spacing } from '../theme';
import { useGlobalContext } from '../context/GlobalContext';
import { HaiilButton } from '../components/UIComponents';
import { useTranslation } from 'react-i18next';

const { width, height } = Dimensions.get('window');

export const ScannerScreen = ({ navigation }) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  const [permission, requestPermission] = useCameraPermissions();
  const [scanning, setScanning] = useState(true);
  const scanLineAnim = useRef(new Animated.Value(0)).current;
  const sheetAnim = useRef(new Animated.Value(400)).current;

  // Scanning animation loop
  useEffect(() => {
    if (scanning) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(scanLineAnim, { toValue: 280, duration: 1500, useNativeDriver: true }),
          Animated.timing(scanLineAnim, { toValue: 0, duration: 1500, useNativeDriver: true }),
        ])
      ).start();

      // Simulate detection after 3 seconds
      const timer = setTimeout(() => {
        setScanning(false);
      }, 3000);
      return () => clearTimeout(timer);
    } else {
      // Show result sheet
      Animated.spring(sheetAnim, { toValue: 0, tension: 50, friction: 12, useNativeDriver: true }).start();
    }
  }, [scanning]);

  const handleLogFood = () => {
    // Return to Nutrition screen after logging
    navigation.goBack();
  };

  return (
    <View style={st.screen}>
      {/* Use CameraView if permission is granted, otherwise fallback to the animated mock camera */}
      {permission && permission.granted ? (
        <CameraView style={StyleSheet.absoluteFillObject} facing="back">
          <View style={st.cameraOverlay}>
            <ScannerOverlay scanning={scanning} scanLineAnim={scanLineAnim} navigation={navigation} />
          </View>
        </CameraView>
      ) : (
        <View style={st.cameraPlaceholder}>
          <ScannerOverlay scanning={scanning} scanLineAnim={scanLineAnim} navigation={navigation} />
          <Text style={st.httpWarning}>
            {t('scanner.mockNote')}
          </Text>
        </View>
      )}

      {/* Result Bottom Sheet */}
      {!scanning && (
        <Animated.View style={[st.resultSheet, { transform: [{ translateY: sheetAnim }] }]}>
          <View style={st.handle} />
          
          <View style={st.resultHeader}>
            <Text style={st.foodEmoji}>🥑</Text>
            <View style={{ flex: 1 }}>
              <Text style={st.foodName}>{t('scanner.sampleDish')}</Text>
              <Text style={st.foodMatch}>98% {t('calorieTracker.matchConfidence')}</Text>
            </View>
          </View>

          <View style={st.macroRow}>
            <View style={st.macroBox}>
              <Text style={st.macroVal}>320</Text>
              <Text style={st.macroLabel}>{t('scanner.kcalUpper')}</Text>
            </View>
            <View style={st.macroDiv} />
            <View style={st.macroBox}>
              <Text style={st.macroVal}>18{t('common.gram')}</Text>
              <Text style={st.macroLabel}>{t('scanner.proteinUpper')}</Text>
            </View>
            <View style={st.macroDiv} />
            <View style={st.macroBox}>
              <Text style={st.macroVal}>24{t('common.gram')}</Text>
              <Text style={st.macroLabel}>{t('scanner.carbsUpper')}</Text>
            </View>
            <View style={st.macroDiv} />
            <View style={st.macroBox}>
              <Text style={st.macroVal}>14{t('common.gram')}</Text>
              <Text style={st.macroLabel}>{t('scanner.fatUpper')}</Text>
            </View>
          </View>

          <HaiilButton title={t('calorieTracker.logToNutrition')} onPress={handleLogFood} style={{ marginTop: Spacing.xl }} />
          <HaiilButton title={t('calorieTracker.rescan')} onPress={() => setScanning(true)} variant="secondary" style={{ marginTop: Spacing.md }} />
        </Animated.View>
      )}
    </View>
  );
};

// Reusable overlay for both real and mock camera
const ScannerOverlay = ({ scanning, scanLineAnim, navigation }) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  return (
  <>
    <View style={st.topBar}>
      <Pressable onPress={() => navigation.goBack()} style={st.closeBtn}>
        <FontAwesome5 name="times" size={20} color={colors.white} />
      </Pressable>
      <Text style={st.topBarTitle}>{t('calorieTracker.aiScanner') || 'AI Food Scanner'}</Text>
      <View style={{ width: 40 }} />
    </View>

    <View style={st.scannerBox}>
      <View style={[st.corner, st.tl]} />
      <View style={[st.corner, st.tr]} />
      <View style={[st.corner, st.bl]} />
      <View style={[st.corner, st.br]} />
      
      {scanning && (
        <Animated.View style={[st.scanLine, { transform: [{ translateY: scanLineAnim }] }]} />
      )}

      <Text style={st.scanText}>
        {scanning ? (t('calorieTracker.analyzingFood') || 'Analyzing food...') : (t('calorieTracker.scanComplete') || 'Scan Complete!')}
      </Text>
    </View>
  </>
);
};

const getStyles = (colors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  cameraOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', alignItems: 'center' },
  cameraPlaceholder: { flex: 1, backgroundColor: '#1A1A1A', alignItems: 'center' },
  httpWarning: { position: 'absolute', bottom: 120, color: colors.textMuted, fontSize: Typography.xs, textAlign: 'center', width: '100%', paddingHorizontal: Spacing.xl },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', padding: Spacing.xl, paddingTop: 60, zIndex: 10 },
  closeBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  topBarTitle: { color: colors.white, fontSize: Typography.base, fontWeight: Typography.semiBold },
  
  scannerBox: { width: 280, height: 280, marginTop: height * 0.15, position: 'relative', alignItems: 'center', justifyContent: 'center' },
  corner: { position: 'absolute', width: 40, height: 40, borderColor: colors.white, borderWidth: 4 },
  tl: { top: 0, left: 0, borderRightWidth: 0, borderBottomWidth: 0, borderTopLeftRadius: 16 },
  tr: { top: 0, right: 0, borderLeftWidth: 0, borderBottomWidth: 0, borderTopRightRadius: 16 },
  bl: { bottom: 0, left: 0, borderRightWidth: 0, borderTopWidth: 0, borderBottomLeftRadius: 16 },
  br: { bottom: 0, right: 0, borderLeftWidth: 0, borderTopWidth: 0, borderBottomRightRadius: 16 },
  
  scanLine: { position: 'absolute', top: 0, left: 10, width: 260, height: 3, backgroundColor: '#00FF66', shadowColor: '#00FF66', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 1, shadowRadius: 10, elevation: 5 },
  scanText: { color: colors.white, fontSize: Typography.sm, position: 'absolute', bottom: -40, opacity: 0.8 },

  resultSheet: { position: 'absolute', bottom: 0, width: '100%', backgroundColor: colors.white, borderTopLeftRadius: Radius.xxl, borderTopRightRadius: Radius.xxl, padding: Spacing.xl, paddingBottom: 60, ...Shadow.xl },
  handle: { width: 40, height: 4, backgroundColor: colors.border, borderRadius: Radius.full, alignSelf: 'center', marginBottom: Spacing.xl },
  
  resultHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginBottom: Spacing.xl },
  foodEmoji: { fontSize: 48, backgroundColor: colors.bgSecondary, padding: 12, borderRadius: Radius.xl },
  foodName: { fontSize: Typography.xl, fontWeight: Typography.bold, color: colors.black, marginBottom: 4 },
  foodMatch: { fontSize: Typography.sm, color: '#00C853', fontWeight: Typography.semiBold },

  macroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.bgSecondary, borderRadius: Radius.xl, padding: Spacing.lg },
  macroBox: { alignItems: 'center' },
  macroVal: { fontSize: Typography.lg, fontWeight: Typography.bold, color: colors.black },
  macroLabel: { fontSize: 10, color: colors.textMuted, marginTop: 4, fontWeight: Typography.bold, letterSpacing: 0.5 },
  macroDiv: { width: 1, height: 30, backgroundColor: colors.border },
});
