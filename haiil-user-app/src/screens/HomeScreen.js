import { fetchWithFailover } from '../utils/apiFailover';
import { isNetworkError } from '../utils/offlineSync';
import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, Platform, Easing,
  Animated, Modal, Dimensions, Linking, Image, RefreshControl, AppState
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Typography, Radius, Shadow, Spacing } from '../theme';
import { HaiilButton, HaiilCard, SectionHeader, Tag } from '../components/UIComponents';
import { EMPTY_USER } from '../data/emptyUser';
import { Ionicons, Feather } from '@expo/vector-icons';
import { useIsFocused } from '@react-navigation/native';
import { useGlobalContext } from '../context/GlobalContext';
import { useNotification } from '../components/NotificationProvider';
import { useSwipeToDismiss, SheetDragHandle } from '../components/SwipeToDismiss';
import { useTranslation } from 'react-i18next';
import QRCode from 'react-native-qrcode-svg';
import AsyncStorage from '@react-native-async-storage/async-storage';

const NUTRITION_ABSTRACT_BG = require('../../assets/meal-card-bg-v2.jpg');

const { width } = Dimensions.get('window');

// ── Cool Weekly Weight Check-In Popup (Minimal 60fps Scroll Drum) ──────────
const WEIGHT_MIN = 35;
const WEIGHT_MAX = 180;
const WEIGHT_STEP = 0.5;
const WEIGHT_OPTIONS = Array.from(
  { length: Math.round((WEIGHT_MAX - WEIGHT_MIN) / WEIGHT_STEP) + 1 },
  (_, i) => Number((WEIGHT_MIN + i * WEIGHT_STEP).toFixed(1))
);
const WHEEL_ITEM_H = 40;
const WHEEL_VISIBLE_ROWS = 5;
const WHEEL_HEIGHT = WHEEL_ITEM_H * WHEEL_VISIBLE_ROWS;
const WHEEL_PAD_Y = WHEEL_ITEM_H * 2;
const USE_NATIVE_DRIVER = Platform.OS !== 'web';

const weightToIndex = (w) => {
  const num = parseFloat(w);
  const clamped = Number.isFinite(num) ? Math.max(WEIGHT_MIN, Math.min(WEIGHT_MAX, num)) : 70;
  return Math.max(0, Math.min(WEIGHT_OPTIONS.length - 1, Math.round((clamped - WEIGHT_MIN) / WEIGHT_STEP)));
};

const formatWeightLabel = (w) => (Number.isInteger(w) ? `${w}.0` : w.toFixed(1));

const WeightWheelRow = React.memo(({ w, idx, tier, colors, onSelect }) => {
  const scale = tier === 0 ? 1.1 : tier === 1 ? 0.88 : 0.72;
  const opacity = tier === 0 ? 1 : tier === 1 ? 0.44 : 0.16;

  return (
    <Pressable
      onPress={() => onSelect(idx)}
      style={{
        height: WHEEL_ITEM_H,
        alignItems: 'center',
        justifyContent: 'center',
        paddingRight: 20,
        ...(Platform.OS === 'web' ? { userSelect: 'none' } : {}),
      }}
    >
      <Text
        style={{
          fontSize: 22,
          fontWeight: tier === 0 ? '800' : '600',
          color: tier === 0 ? colors.black : colors.textSecondary,
          opacity,
          transform: [{ scale }],
          fontVariant: ['tabular-nums'],
          ...(Platform.OS === 'web'
            ? { transition: 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1), opacity 160ms ease' }
            : {}),
        }}
      >
        {formatWeightLabel(w)}
      </Text>
    </Pressable>
  );
});

const WeeklyWeightModal = ({ visible, currentWeight, goal, onClose, onSaved }) => {
  const { colors, userContact } = useGlobalContext();
  const { showNotification, showOfflineAlert } = useNotification();
  const { t } = useTranslation();
  const baseWeight = parseFloat(currentWeight) || 70;

  const [rendered, setRendered] = useState(visible);
  const [selectedIdx, setSelectedIdx] = useState(() => weightToIndex(baseWeight));
  const [saving, setSaving] = useState(false);

  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const sheetProgress = useRef(new Animated.Value(0)).current;
  const wheelRef = useRef(null);
  const snapTimerRef = useRef(null);
  const isClosingRef = useRef(false);
  const didInitWheelRef = useRef(false);
  const lastScrollYRef = useRef(weightToIndex(baseWeight) * WHEEL_ITEM_H);
  const dragRef = useRef({ active: false, startY: 0, startScrollY: 0, moved: false });

  const scrollToIndex = (idx, animated = true) => {
    const safeIdx = Math.max(0, Math.min(WEIGHT_OPTIONS.length - 1, idx));
    setSelectedIdx(safeIdx);
    lastScrollYRef.current = safeIdx * WHEEL_ITEM_H;
    if (wheelRef.current) {
      wheelRef.current.scrollTo({ y: safeIdx * WHEEL_ITEM_H, animated });
    }
  };

  useEffect(() => {
    if (visible) {
      isClosingRef.current = false;
      didInitWheelRef.current = false;
      const startIdx = weightToIndex(baseWeight);
      lastScrollYRef.current = startIdx * WHEEL_ITEM_H;
      setSelectedIdx(startIdx);
      backdropOpacity.setValue(0);
      sheetProgress.setValue(0);
      setRendered(true);

      let raf1 = 0;
      let raf2 = 0;
      raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          Animated.parallel([
            Animated.timing(backdropOpacity, {
              toValue: 1,
              duration: 300,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: USE_NATIVE_DRIVER,
            }),
            Animated.timing(sheetProgress, {
              toValue: 1,
              duration: 420,
              easing: Easing.bezier(0.16, 1, 0.36, 1),
              useNativeDriver: USE_NATIVE_DRIVER,
            }),
          ]).start();
        });
      });

      const alignTimer = setTimeout(() => {
        if (!didInitWheelRef.current && wheelRef.current) {
          didInitWheelRef.current = true;
          wheelRef.current.scrollTo({ y: startIdx * WHEEL_ITEM_H, animated: false });
        }
      }, 30);

      return () => {
        if (raf1) cancelAnimationFrame(raf1);
        if (raf2) cancelAnimationFrame(raf2);
        clearTimeout(alignTimer);
      };
    } else if (rendered && !isClosingRef.current) {
      animateOut();
    }
  }, [visible, baseWeight]);

  useEffect(() => {
    return () => {
      if (snapTimerRef.current) clearTimeout(snapTimerRef.current);
    };
  }, []);

  const animateOut = (afterClose) => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 220,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(sheetProgress, {
        toValue: 0,
        duration: 240,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start(() => {
      setRendered(false);
      isClosingRef.current = false;
      if (afterClose) afterClose();
    });
  };

  const selectedWeight = WEIGHT_OPTIONS[selectedIdx] ?? baseWeight;
  const delta = Number((selectedWeight - baseWeight).toFixed(1));

  const handleWheelScroll = (e) => {
    const y = Math.max(0, e?.nativeEvent?.contentOffset?.y || 0);
    lastScrollYRef.current = y;
    const nearestIdx = Math.max(0, Math.min(WEIGHT_OPTIONS.length - 1, Math.round(y / WHEEL_ITEM_H)));
    if (nearestIdx !== selectedIdx) setSelectedIdx(nearestIdx);

    if (Platform.OS === 'web' && !dragRef.current.active) {
      if (snapTimerRef.current) clearTimeout(snapTimerRef.current);
      if (Math.abs(y - nearestIdx * WHEEL_ITEM_H) > 0.5) {
        snapTimerRef.current = setTimeout(() => {
          if (!dragRef.current.active && wheelRef.current) {
            wheelRef.current.scrollTo({ y: nearestIdx * WHEEL_ITEM_H, animated: true });
          }
        }, 110);
      }
    }
  };

  const handleWebMouseDown = (e) => {
    if (Platform.OS !== 'web' || e.button !== 0) return;
    if (snapTimerRef.current) clearTimeout(snapTimerRef.current);
    dragRef.current = {
      active: true,
      startY: e.clientY,
      startScrollY: lastScrollYRef.current,
      moved: false,
    };

    const maxScroll = (WEIGHT_OPTIONS.length - 1) * WHEEL_ITEM_H;
    const onMove = (ev) => {
      if (!dragRef.current.active) return;
      const dy = ev.clientY - dragRef.current.startY;
      if (Math.abs(dy) > 4) dragRef.current.moved = true;
      const targetY = Math.max(0, Math.min(maxScroll, dragRef.current.startScrollY - dy));
      lastScrollYRef.current = targetY;
      if (wheelRef.current) {
        wheelRef.current.scrollTo({ y: targetY, animated: false });
      }
      const nearestIdx = Math.max(0, Math.min(WEIGHT_OPTIONS.length - 1, Math.round(targetY / WHEEL_ITEM_H)));
      setSelectedIdx(nearestIdx);
    };

    const onUp = () => {
      dragRef.current.active = false;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      const nearestIdx = Math.max(0, Math.min(WEIGHT_OPTIONS.length - 1, Math.round(lastScrollYRef.current / WHEEL_ITEM_H)));
      scrollToIndex(nearestIdx, true);
      setTimeout(() => { dragRef.current.moved = false; }, 50);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleRowSelect = (idx) => {
    if (dragRef.current.moved) return;
    scrollToIndex(idx, true);
  };

  const handleLater = async () => {
    try {
      await AsyncStorage.setItem('@haiil_last_weight_checkin', String(Date.now()));
    } catch (e) { }
    animateOut(() => onClose && onClose());
  };

  const handleSave = async () => {
    if (!Number.isFinite(selectedWeight) || selectedWeight < WEIGHT_MIN || selectedWeight > WEIGHT_MAX) {
      showNotification(t('home.invalidWeight'), t('home.invalidWeightMsg', { min: WEIGHT_MIN, max: WEIGHT_MAX }), 'error');
      return;
    }
    setSaving(true);
    try {
      const contact = userContact || await AsyncStorage.getItem('@haiil_user_contact');
      if (contact) {
        await fetchWithFailover(`/members/biometrics/${encodeURIComponent(contact)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ weight: selectedWeight })
        });
        await AsyncStorage.removeItem('@haiil_workout_today');
        await AsyncStorage.removeItem('@haiil_nutrition_today');
        await AsyncStorage.setItem('@haiil_last_weight_checkin', String(Date.now()));
      }
      showNotification(t('home.weeklyWeightLogged'), t('home.weeklyWeightMsg', { weight: selectedWeight }), 'success');
      if (onSaved) onSaved(selectedWeight);
      animateOut(() => onClose && onClose());
    } catch (e) {
      if (isNetworkError(e)) {
        showOfflineAlert({
          title: t('common.connectionRequired'),
          message: t('home.weightSaveOfflineMsg'),
          actionLabel: t('common.retry'),
          onRetry: handleSave,
        });
      } else {
        showNotification(t('common.error'), t('home.couldNotSaveWeight'), 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  const drag = useSwipeToDismiss(handleLater, rendered);

  if (!rendered) return null;

  const sheetTranslateY = sheetProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [110, 0],
  });
  const sheetOpacity = sheetProgress.interpolate({
    inputRange: [0, 0.35, 1],
    outputRange: [0, 0.95, 1],
  });
  const sheetScale = sheetProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.97, 1],
  });

  return (
    <Modal visible={rendered} transparent animationType="none" onRequestClose={handleLater}>
      <View style={{ flex: 1, justifyContent: 'flex-end', width: '100%', height: '100%' }}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: 'rgba(12, 14, 18, 0.44)',
              opacity: backdropOpacity,
              ...(Platform.OS === 'web' ? { backdropFilter: 'blur(4px)', WebkitBackdropFilter: 'blur(4px)' } : {}),
            },
          ]}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={handleLater} />
        </Animated.View>

        <Animated.View
          style={{
            opacity: sheetOpacity,
            transform: [{ translateY: sheetTranslateY }, { scale: sheetScale }, { translateY: drag.dragY }],
            backgroundColor: colors.white,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            paddingHorizontal: Spacing.xl,
            paddingTop: 0,
            paddingBottom: Platform.OS === 'ios' ? 34 : Spacing.lg,
            width: '100%',
            maxWidth: 460,
            alignSelf: 'center',
            zIndex: 2,
            ...Shadow.xl,
          }}
        >
          <View
            {...drag.headerPanHandlers}
            style={Platform.OS === 'web' ? { touchAction: 'pan-x', userSelect: 'none' } : undefined}
          >
            <SheetDragHandle panHandlers={drag.handlePanHandlers} barColor={colors.border} barWidth={38} />
            <Text style={{ fontSize: 10, fontWeight: '700', color: colors.textMuted, textAlign: 'center', letterSpacing: 1.4, marginBottom: 4 }}>
              {t('home.weeklyCheckIn')}
            </Text>
            <Text style={{ fontSize: 22, fontWeight: '800', color: colors.black, textAlign: 'center', letterSpacing: -0.5 }}>
              {t('home.updateYourWeight')}
            </Text>
            <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center', marginTop: 4, marginBottom: 12 }}>
              {t('home.lastRecorded')} {formatWeightLabel(baseWeight)} {t('home.scrollUpDown')}
            </Text>
          </View>

          {/* Minimal Edge-Less Vertical Scroll Drum */}
          <View
            {...(Platform.OS === 'web' ? { onMouseDown: handleWebMouseDown } : {})}
            style={{
              width: 196,
              height: WHEEL_HEIGHT,
              alignSelf: 'center',
              position: 'relative',
              marginBottom: 10,
              ...(Platform.OS === 'web'
                ? {
                  cursor: 'grab',
                  maskImage: 'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,1) 28%, rgba(0,0,0,1) 72%, transparent 100%)',
                  WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,1) 28%, rgba(0,0,0,1) 72%, transparent 100%)',
                }
                : {}),
            }}
          >
            {/* Soft Matte Selection Slot (no harsh border) */}
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                top: WHEEL_PAD_Y - 2,
                left: 14,
                right: 14,
                height: WHEEL_ITEM_H + 4,
                borderRadius: 14,
                backgroundColor: colors.bgSecondary,
                zIndex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'flex-end',
                paddingRight: 18,
              }}
            >
              <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textMuted }}>{t('common.kg')}</Text>
            </View>

            <ScrollView
              ref={wheelRef}
              showsVerticalScrollIndicator={false}
              snapToInterval={WHEEL_ITEM_H}
              decelerationRate="fast"
              nestedScrollEnabled
              scrollEventThrottle={16}
              onScroll={handleWheelScroll}
              onMomentumScrollEnd={handleWheelScroll}
              onContentSizeChange={() => {
                if (!didInitWheelRef.current && wheelRef.current) {
                  didInitWheelRef.current = true;
                  wheelRef.current.scrollTo({ y: weightToIndex(baseWeight) * WHEEL_ITEM_H, animated: false });
                }
              }}
              style={{ zIndex: 2, ...(Platform.OS === 'web' ? { scrollbarWidth: 'none', msOverflowStyle: 'none' } : {}) }}
              contentContainerStyle={{ paddingVertical: WHEEL_PAD_Y }}
            >
              {WEIGHT_OPTIONS.map((w, idx) => {
                const dist = Math.abs(idx - selectedIdx);
                const tier = dist === 0 ? 0 : dist === 1 ? 1 : 2;
                return (
                  <WeightWheelRow
                    key={w}
                    w={w}
                    idx={idx}
                    tier={tier}
                    colors={colors}
                    onSelect={handleRowSelect}
                  />
                );
              })}
            </ScrollView>
          </View>

          <View style={{ alignItems: 'center', minHeight: 24, justifyContent: 'center', marginBottom: 14 }}>
            {delta !== 0 ? (
              <View style={{ paddingHorizontal: 10, paddingVertical: 3, borderRadius: Radius.full, backgroundColor: delta > 0 ? '#eef2ff' : '#ecfdf5' }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: delta > 0 ? '#4f46e5' : '#059669' }}>
                  {delta > 0 ? `+${delta}` : delta} {t('common.kg')} {t('home.vsLastWeek')} ({goal === 'muscle_gain' ? t('home.massTracking') : t('home.weightTracking')})
                </Text>
              </View>
            ) : (
              <Text style={{ fontSize: 11, fontWeight: '500', color: colors.textMuted }}>
                {t('home.noChangeLastWeek')}
              </Text>
            )}
          </View>

          <HaiilButton title={saving ? t('home.savingWeight') : t('home.saveNewWeight')} disabled={saving} onPress={handleSave} />
          <Pressable onPress={handleLater} style={{ alignItems: 'center', paddingTop: 12, paddingBottom: 4 }}>
            <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textMuted }}>{t('common.maybeLater')}</Text>
          </Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
};

// ── QR Modal (Gym Entry Key) ─────────────────────────────────────────────
const QRModal = ({ visible, onClose, user }) => {
  const { colors, userContact } = useGlobalContext();
  const { showOfflineAlert } = useNotification();
  const { t } = useTranslation();
  const st = getStyles(colors);
  const scale = useRef(new Animated.Value(0.85)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  const [qrToken, setQrToken] = useState(null);
  const [qrMeta, setQrMeta] = useState(null);
  const [loadingQr, setLoadingQr] = useState(false);
  const [qrError, setQrError] = useState(null);

  const fetchQR = async () => {
    let hasCachedTodayPass = false;
    try {
      setLoadingQr(true);
      setQrError(null);

      const contact = userContact || user?.phone || user?.email || await AsyncStorage.getItem('@haiil_user_contact');
      const todayKey = getLocalDateKey();
      const cacheKey = `@haiil_qr_pass_${contact || 'default'}`;

      const [cachedScoped, cachedLegacy] = await Promise.all([
        AsyncStorage.getItem(cacheKey),
        AsyncStorage.getItem('@haiil_qr_pass'),
      ]);

      const rawCached = cachedScoped || cachedLegacy;
      if (rawCached) {
        try {
          const parsed = JSON.parse(rawCached);
          const isLegacyMock = parsed?.token === 'HA-PASS-2026-HAMZA';
          const isValidToday = Boolean(parsed?.token) && !isLegacyMock && parsed?.dateKey === todayKey && (!parsed?.expiresAt || parsed.expiresAt > Date.now());
          if (isValidToday) {
            hasCachedTodayPass = true;
            setQrToken(parsed.token);
            setQrMeta(parsed);
            setLoadingQr(false);
          }
        } catch (e) { }
      }

      if (!contact) {
        if (!hasCachedTodayPass) setQrError(t('home.qrLoginRequired'));
        return;
      }

      const res = await fetchWithFailover(`/members/qr-pass/${encodeURIComponent(contact)}`);
      if (!res.ok) {
        if (!hasCachedTodayPass) {
          const errData = await res.json().catch(() => null);
          setQrError(errData?.message || errData?.error || t('home.qrNotFound'));
        }
        return;
      }
      const data = await res.json();

      if (data.success && data.token) {
        const nextMeta = {
          token: data.token,
          expiresAt: data.expiresAt || (Date.now() + 24 * 60 * 60 * 1000),
          dateKey: data.dateKey || todayKey,
          gymName: data.gymName,
          memberName: data.memberName,
          membershipType: data.membershipType,
          membershipActive: data.membershipActive,
          statusReason: data.statusReason,
        };
        setQrToken(data.token);
        setQrMeta(nextMeta);
        setQrError(null);
        await AsyncStorage.setItem(cacheKey, JSON.stringify(nextMeta)).catch(() => { });
        await AsyncStorage.setItem('@haiil_qr_pass', JSON.stringify(nextMeta)).catch(() => { });
      } else if (!hasCachedTodayPass) {
        setQrError(data?.error || t('home.qrGenFailed'));
      }
    } catch (err) {
      if (!hasCachedTodayPass) {
        if (isNetworkError(err)) {
          setQrError(t('home.offlinePass'));
          showOfflineAlert({
            title: t('common.connectionRequired'),
            message: t('home.qrOfflineMsg'),
            actionLabel: t('common.retry'),
            onRetry: fetchQR,
          });
        } else {
          setQrError(t('home.noPass'));
        }
      }
    } finally {
      setLoadingQr(false);
    }
  };

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration: 280, useNativeDriver: true }),
        Animated.spring(scale, { toValue: 1, tension: 120, friction: 14, useNativeDriver: true }),
      ]).start();
      fetchQR();
    } else { scale.setValue(0.85); opacity.setValue(0); }
  }, [visible]);

  const passIsActive = qrMeta ? qrMeta.membershipActive !== false : true;
  const drag = useSwipeToDismiss(onClose, visible);

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <View style={st.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <Animated.View style={[st.qrSheet, { paddingTop: 0, opacity, transform: [{ scale }, { translateY: drag.dragY }] }]}>
          <View
            {...drag.headerPanHandlers}
            style={[{ width: '100%', alignItems: 'center' }, Platform.OS === 'web' ? { touchAction: 'pan-x', userSelect: 'none' } : null]}
          >
            <SheetDragHandle panHandlers={drag.handlePanHandlers} barColor="#3B4048" barWidth={48} barHeight={5} style={{ paddingTop: 12, paddingBottom: 18 }} />
            <Text style={st.qrTitle}>{t('home.gymPass')}</Text>
            <Text style={st.qrGym}>{qrMeta?.gymName || user.gym?.name || t('home.membershipId')}</Text>
          </View>
          <View style={{ width: '100%', alignItems: 'center' }}>
            <View style={st.qrBox}>
              {qrToken ? (
                <QRCode value={qrToken} size={200} color="#111318" backgroundColor="#FFFFFF" />
              ) : (
                <View style={{ width: 200, height: 200, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16 }}>
                  <Text style={{ color: '#64748B', fontSize: 12, fontWeight: '600', textAlign: 'center' }}>
                    {loadingQr ? t('home.generatingPass') : (qrError || t('home.noPass'))}
                  </Text>
                </View>
              )}
            </View>

            <View style={st.qrMemberRow}>
              <View style={st.qrMemberCol}>
                <Text style={st.qrMemberLabel}>{t('home.member')}</Text>
                <Text style={st.qrMemberName}>{qrMeta?.memberName || user.name}</Text>
              </View>
              <View style={[st.qrMemberCol, { alignItems: 'flex-end' }]}>
                <Text style={st.qrMemberLabel}>{t('home.tier')}</Text>
                <Text style={st.qrMemberName}>{qrMeta?.membershipType || user.gym?.membershipType}</Text>
              </View>
            </View>

            <View style={st.qrStatusWrap}>
              <View style={[st.qrStatusDot, { backgroundColor: passIsActive ? '#10B981' : '#F59E0B' }]} />
              <Text style={st.qrStatusText}>
                {passIsActive ? t('home.activeEntryPass') : t('home.renewalRecommended')}
              </Text>
            </View>

            <Text style={st.qrNote}>{t('home.holdNearScanner')}</Text>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

// ── Minimal Helper ──────────────────────────────────────────────────────────
const stripAmharicSuffix = (name) => {
  let fn = String(name || '');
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
  return fn;
};

// ── Minimal White Gym Capacity Readout ────────────────────────────────────
const GymCapacityStat = ({ user }) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const cap = Number(user?.gym?.capacity || 0);
  const maxCap = Number(user?.gym?.maxCapacity || 84);

  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: colors.border,
        paddingHorizontal: 16,
        paddingVertical: 13,
        marginBottom: Spacing.sm,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1, paddingRight: 12 }}>
        <View style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: '#10B981' }} />
        <Text style={{ fontSize: 14, fontWeight: '700', color: colors.black, letterSpacing: -0.2 }} numberOfLines={1}>
          {user?.gym?.name || t('home.myGym') || 'Iron fit gym'}
        </Text>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
        <Text style={{ fontSize: 16, fontWeight: '900', color: colors.black, fontVariant: ['tabular-nums'], letterSpacing: -0.3 }}>
          {cap}
        </Text>
        <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textMuted, fontVariant: ['tabular-nums'] }}>
          / {maxCap} {t('home.inGym')}
        </Text>
      </View>
    </View>
  );
};

// ── Streak Card (Obsidian Minimal) ────────────────────────────────────────
const StreakCard = ({ user }) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const [rewardData, setRewardData] = useState(null);

  useEffect(() => {
    const fetchRewardData = async () => {
      const userId = user?.id;
      if (!userId || userId === 'u_001') return;
      const cacheKey = `@haiil_next_reward_${userId}`;
      try {
        const cached = await AsyncStorage.getItem(cacheKey);
        if (cached) {
          setRewardData(JSON.parse(cached));
        }
      } catch (e) { }
      try {
        const res = await fetchWithFailover(`/admin/gamification/next-reward/${userId}`);
        if (res.ok) {
          const data = await res.json();
          setRewardData(data);
          await AsyncStorage.setItem(cacheKey, JSON.stringify(data)).catch(() => { });
        }
      } catch (err) {
        console.log('Reward data falling back to offline cache');
      }
    };
    fetchRewardData();
  }, [user?.id, user?.stats?.streak, user?.stats?.todayWorkoutDone]);

  const streak = rewardData ? rewardData.currentStreak : (user.stats?.streak || 0);
  const daysLeft = rewardData?.nextRule?.daysLeft ?? Math.max(0, 30 - (streak % 30));
  const targetDays = rewardData?.nextRule?.targetDays || 30;
  const progressPct = targetDays > 0 ? Math.min(100, (streak / targetDays) * 100) : 0;
  const rewardName = rewardData?.nextRule?.reward || 'Free Whey Protein';
  const isActive = streak > 0;

  return (
    <View
      style={{
        backgroundColor: '#111318',
        borderRadius: 24,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.08)',
        padding: 18,
        marginBottom: Spacing.sm,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 14,
              backgroundColor: isActive ? 'rgba(245,158,11,0.14)' : 'rgba(255,255,255,0.06)',
              borderWidth: 1,
              borderColor: isActive ? 'rgba(245,158,11,0.28)' : 'rgba(255,255,255,0.08)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="flame" size={21} color={isActive ? '#F59E0B' : 'rgba(255,255,255,0.38)'} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 20, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.5, fontVariant: ['tabular-nums'] }}>
              {streak} {t('home.dayStreak')}
            </Text>
            <Text style={{ fontSize: 12, fontWeight: '500', color: 'rgba(255,255,255,0.52)', marginTop: 1 }} numberOfLines={1}>
              {isActive ? t('home.keepItUp') : t('home.igniteStreak')}
            </Text>
          </View>
        </View>

        <View
          style={{
            backgroundColor: daysLeft === 0 ? 'rgba(16,185,129,0.16)' : 'rgba(255,255,255,0.07)',
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderRadius: Radius.full,
          }}
        >
          <Text style={{ fontSize: 11, fontWeight: '800', color: daysLeft === 0 ? '#34D399' : '#FBBF24', fontVariant: ['tabular-nums'] }}>
            {daysLeft === 0 ? t('home.unlocked') : t('home.dLeft', { count: daysLeft })}
          </Text>
        </View>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 7 }}>
        <Text style={{ fontSize: 11, fontWeight: '600', color: 'rgba(255,255,255,0.48)' }} numberOfLines={1}>
          {daysLeft === 0 ? `${rewardName} ${t('home.unlocked')}` : `${t('home.nextReward')} · ${rewardName}`}
        </Text>
        <Text style={{ fontSize: 11, fontWeight: '700', color: 'rgba(255,255,255,0.45)', fontVariant: ['tabular-nums'] }}>
          {streak}/{targetDays}d
        </Text>
      </View>

      <View style={{ width: '100%', height: 4, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: Radius.full, overflow: 'hidden' }}>
        <View
          style={{
            width: `${Math.max(progressPct, isActive ? 4 : 0)}%`,
            height: '100%',
            backgroundColor: daysLeft === 0 ? '#10B981' : '#F59E0B',
            borderRadius: Radius.full,
          }}
        />
      </View>
    </View>
  );
};

const getLocalDateKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// ── Today Workout Card ───────────────────────────────────────────────────
const TodayWorkout = ({ onStart, user, todayWorkout }) => {
  const { t } = useTranslation();

  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const todayName = dayNames[new Date().getDay()];
  const todayLocalizedName = t(`common.days.${todayName}`, { defaultValue: todayName });
  const rawSplit = user?.schedule?.customSplit?.[todayName];
  const fallbackTags = Array.isArray(rawSplit) ? rawSplit : (rawSplit ? [rawSplit] : ['Full Body']);
  const displayTags = (todayWorkout?.muscleGroups && todayWorkout.muscleGroups.length > 0)
    ? todayWorkout.muscleGroups
    : fallbackTags;
  const isCompleted = Boolean(todayWorkout?.completedToday || user?.stats?.todayWorkoutDone === 1);
  const titleText = todayWorkout?.name || `${todayLocalizedName}`;
  const durationMin = todayWorkout?.todaySummary?.totalMinutes || todayWorkout?.duration;
  const moveCount = todayWorkout?.todaySummary?.exercisesLogged || todayWorkout?.exercises?.length || 0;
  const caloriesKcal = todayWorkout?.todaySummary?.totalCalories || todayWorkout?.calories;
  const focusSummary = (displayTags || []).slice(0, 4).map(m => t(`workout.muscles.${m}`, { defaultValue: m })).join(' · ');
  const targetMode = isCompleted ? 'history' : 'overview';
  const startLabel = String(t('home.startWorkout') || 'Start Workout').replace(/\s*[→➜➔]+\s*$/, '').trim();

  return (
    <Pressable
      onPress={() => onStart(targetMode)}
      style={({ pressed }) => ({
        borderRadius: 24,
        marginBottom: Spacing.sm,
        overflow: 'hidden',
        opacity: pressed ? 0.94 : 1,
        transform: [{ scale: pressed ? 0.99 : 1 }],
        ...(Platform.OS === 'web'
          ? {
              transition: 'all 140ms ease',
              cursor: 'pointer',
              boxShadow: isCompleted
                ? '0 10px 26px -6px rgba(5, 150, 105, 0.35)'
                : '0 10px 28px -6px rgba(29, 78, 216, 0.38)',
            }
          : {
              shadowColor: isCompleted ? '#059669' : '#1D4ED8',
              shadowOffset: { width: 0, height: 8 },
              shadowOpacity: 0.25,
              shadowRadius: 16,
              elevation: 5,
            }),
      })}
    >
      <LinearGradient
        colors={isCompleted ? ['#064E3B', '#059669', '#10B981'] : ['#0F2557', '#1D4ED8', '#3B82F6']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          padding: 20,
          borderRadius: 24,
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.18)',
          overflow: 'hidden',
        }}
      >
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: -42,
            right: -36,
            width: 148,
            height: 148,
            borderRadius: 74,
            backgroundColor: isCompleted ? 'rgba(167, 243, 208, 0.14)' : 'rgba(125, 211, 252, 0.16)',
          }}
        />
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            bottom: -55,
            left: -30,
            width: 130,
            height: 130,
            borderRadius: 65,
            backgroundColor: 'rgba(255, 255, 255, 0.06)',
          }}
        />

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <View
              style={{
                width: 7,
                height: 7,
                borderRadius: 3.5,
                backgroundColor: isCompleted ? '#A7F3D0' : '#7DD3FC',
              }}
            />
            <Text
              style={{
                fontSize: 10,
                fontWeight: '800',
                letterSpacing: 1.4,
                color: 'rgba(255,255,255,0.85)',
                textTransform: 'uppercase',
              }}
            >
              {isCompleted ? t('home.completedToday') : t('home.todaysSession')}
            </Text>
          </View>

          {(durationMin || moveCount > 0) && (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: 'rgba(255,255,255,0.16)',
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.2)',
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: Radius.full,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '700', color: '#FFFFFF', fontVariant: ['tabular-nums'] }}>
                {[
                  durationMin ? `${durationMin}${t('common.minShort')}` : null,
                  moveCount > 0 ? `${moveCount} ${isCompleted ? t('home.logged') : t('home.moves')}` : null,
                  caloriesKcal ? `${caloriesKcal} ${t('common.kcal')}` : null,
                ].filter(Boolean).join(' · ')}
              </Text>
            </View>
          )}
        </View>

        <Text
          style={{
            fontSize: 22,
            fontWeight: '800',
            color: '#FFFFFF',
            letterSpacing: -0.6,
            lineHeight: 27,
          }}
          numberOfLines={2}
        >
          {titleText}
        </Text>

        {focusSummary ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, marginBottom: 18 }}>
            <Feather name="crosshair" size={12} color="rgba(255,255,255,0.72)" />
            <Text style={{ fontSize: 12, fontWeight: '600', color: 'rgba(255,255,255,0.82)', letterSpacing: 0.2 }} numberOfLines={1}>
              {focusSummary}
            </Text>
          </View>
        ) : (
          <View style={{ height: 18 }} />
        )}

        <Pressable
          onPress={(e) => {
            e?.stopPropagation?.();
            onStart(targetMode);
          }}
          style={({ pressed }) => ({
            backgroundColor: '#FFFFFF',
            borderRadius: Radius.full,
            height: 46,
            paddingLeft: 18,
            paddingRight: 7,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            opacity: pressed ? 0.92 : 1,
            ...(Platform.OS === 'web' ? { cursor: 'pointer' } : {}),
          })}
        >
          <Text style={{ fontSize: 13, fontWeight: '800', color: isCompleted ? '#065F46' : '#0F2557', letterSpacing: -0.2 }}>
            {isCompleted ? t('home.reviewHistory') : startLabel}
          </Text>
          <View
            style={{
              width: 32,
              height: 32,
              borderRadius: 16,
              backgroundColor: isCompleted ? '#059669' : '#1D4ED8',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Feather name={isCompleted ? 'check' : 'arrow-right'} size={15} color="#FFFFFF" />
          </View>
        </Pressable>
      </LinearGradient>
    </Pressable>
  );
};

// ── Next Meal Card (Bright Culinary Image + Cool Elevation Shadow) ────────
const NextMealCard = ({ onPress, meal }) => {
  const { t, i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const cardShadowStyle = {
    borderRadius: 22,
    marginBottom: Spacing.sm,
    backgroundColor: '#FAF7F2',
    ...(Platform.OS === 'web'
      ? {
          transition: 'all 140ms ease',
          cursor: 'pointer',
          boxShadow: '0 14px 34px -8px rgba(15, 23, 42, 0.16), 0 4px 12px -2px rgba(30, 58, 138, 0.08)',
        }
      : {
          shadowColor: '#0F172A',
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: 0.14,
          shadowRadius: 22,
          elevation: 7,
        }),
  };

  if (!meal || !meal.items?.[0]) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => ({
          ...cardShadowStyle,
          opacity: pressed ? 0.94 : 1,
          transform: [{ scale: pressed ? 0.99 : 1 }],
        })}
      >
        <View
          style={{
            borderRadius: 22,
            overflow: 'hidden',
            position: 'relative',
            backgroundColor: '#FAF7F2',
            borderWidth: 1,
            borderColor: 'rgba(15, 23, 42, 0.08)',
          }}
        >
          <Image
            source={NUTRITION_ABSTRACT_BG}
            resizeMode="cover"
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              width: '100%',
              height: '100%',
            }}
          />
          <LinearGradient
            colors={['rgba(255, 253, 249, 0.84)', 'rgba(255, 253, 249, 0.42)', 'rgba(255, 253, 249, 0.0)']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={{ padding: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', position: 'relative', zIndex: 1 }}
          >
            <View style={{ flex: 1, paddingRight: 80 }}>
              <Text style={{ fontSize: 10, fontWeight: '800', color: '#B45309', textTransform: 'uppercase', letterSpacing: 1.3, marginBottom: 4 }}>
                {t('home.freshMenu')}
              </Text>
              <Text style={{ fontSize: 18, fontWeight: '800', color: '#0F172A', letterSpacing: -0.3 }}>
                {t('home.openTodaysTable')}
              </Text>
              <Text style={{ fontSize: 12, fontWeight: '500', color: '#475569', marginTop: 3 }}>
                {t('home.tapExploreMeals')}
              </Text>
            </View>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                backgroundColor: 'rgba(255, 255, 255, 0.9)',
                borderWidth: 1,
                borderColor: 'rgba(15, 23, 42, 0.08)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Feather name="chevron-right" size={18} color="#0F172A" />
            </View>
          </LinearGradient>
        </View>
      </Pressable>
    );
  }

  const food = meal.items[0];
  const cleanTitle = isAmharic ? (food.name || t('home.todaysMealsTitle')) : stripAmharicSuffix(food.name || t('home.todaysMealsTitle'));
  const gUnit = t('common.gram');
  const macros = [
    { label: t('home.calShort'), val: Math.round(food.calories || 0), unit: '' },
    { label: t('home.proShort'), val: Math.round(food.protein || 0), unit: gUnit },
    { label: t('home.carbsShort'), val: Math.round(food.carbs || 0), unit: gUnit },
    { label: t('home.fatShort'), val: Math.round(food.fat || 0), unit: gUnit },
  ];

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        ...cardShadowStyle,
        opacity: pressed ? 0.95 : 1,
        transform: [{ scale: pressed ? 0.99 : 1 }],
      })}
    >
      <View
        style={{
          borderRadius: 22,
          overflow: 'hidden',
          position: 'relative',
          backgroundColor: '#FAF7F2',
          borderWidth: 1,
          borderColor: 'rgba(15, 23, 42, 0.08)',
        }}
      >
        <Image
          source={NUTRITION_ABSTRACT_BG}
          resizeMode="cover"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            width: '100%',
            height: '100%',
          }}
        />
        <LinearGradient
          colors={['rgba(255, 253, 249, 0.84)', 'rgba(255, 253, 249, 0.42)', 'rgba(255, 253, 249, 0.0)']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={{ padding: 18, position: 'relative', zIndex: 1 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 10,
                  backgroundColor: 'rgba(255,255,255,0.90)',
                  borderWidth: 1,
                  borderColor: 'rgba(15, 23, 42, 0.08)',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                }}
              >
                {food.image ? (
                  <Image source={{ uri: food.image }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                ) : (
                  <Ionicons name="restaurant-outline" size={15} color="#0F172A" />
                )}
              </View>
              <Text style={{ fontSize: 10, fontWeight: '800', color: '#B45309', textTransform: 'uppercase', letterSpacing: 1.3 }}>
                {meal.allLogged
                  ? t('home.allEatenToday')
                  : t(`nutrition.periods.${meal.period}`, { defaultValue: meal.period || t('home.todaysMealsTitle') })}
              </Text>
            </View>

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                backgroundColor: 'rgba(255, 255, 255, 0.90)',
                borderWidth: 1,
                borderColor: 'rgba(15, 23, 42, 0.08)',
                borderRadius: Radius.full,
                paddingHorizontal: 10,
                paddingVertical: 4,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: '800', color: '#0F172A', fontVariant: ['tabular-nums'] }}>
                {Math.round(food.calories || 0)} {t('common.kcal')}
              </Text>
              <Feather name="chevron-right" size={14} color="#0F172A" />
            </View>
          </View>

          <Text
            style={{
              fontSize: 20,
              fontWeight: '800',
              color: '#0F172A',
              letterSpacing: -0.45,
              lineHeight: 25,
              marginBottom: 14,
              paddingRight: 72,
            }}
            numberOfLines={2}
          >
            {cleanTitle}
          </Text>

          <View
            style={{
              flexDirection: 'row',
              backgroundColor: 'rgba(255, 255, 255, 0.88)',
              borderWidth: 1,
              borderColor: 'rgba(15, 23, 42, 0.08)',
              borderRadius: 14,
              paddingVertical: 10,
              ...(Platform.OS === 'web' ? { backdropFilter: 'blur(10px)' } : {}),
            }}
          >
            {macros.map((m, idx) => (
              <View
                key={m.label}
                style={{
                  flex: 1,
                  alignItems: 'center',
                  borderRightWidth: idx < macros.length - 1 ? 1 : 0,
                  borderRightColor: 'rgba(15, 23, 42, 0.08)',
                }}
              >
                <Text style={{ fontSize: 15, fontWeight: '900', color: '#0F172A', fontVariant: ['tabular-nums'], letterSpacing: -0.3 }}>
                  {m.val}
                  <Text style={{ fontSize: 11, fontWeight: '600', color: '#64748B' }}>{m.unit}</Text>
                </Text>
                <Text style={{ fontSize: 9, fontWeight: '700', color: '#64748B', textTransform: 'uppercase', letterSpacing: 0.7, marginTop: 2 }}>
                  {m.label}
                </Text>
              </View>
            ))}
          </View>
        </LinearGradient>
      </View>
    </Pressable>
  );
};

// ── Marketplace Widget (Hides cleanly until products are available) ────────
const MarketplaceWidget = () => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const [products, setProducts] = useState([]);

  useEffect(() => {
    fetchWithFailover('/market/products?isB2BOnly=false')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setProducts(data.slice(0, 6));
      })
      .catch(err => console.log('Marketplace error:', err));
  }, []);

  if (!products || products.length === 0) return null;

  const openMarketplace = () => {
    Linking.openURL('https://haiil.pro.et/marketplace').catch(err => console.error("Couldn't load page", err));
  };

  return (
    <View style={{ marginBottom: Spacing.sm }}>
      <SectionHeader
        title={t('home.haiilStore') || t('home.marketplace') || 'Haiil Store'}
        action={t('home.shopAll') || 'Shop All'}
        onAction={openMarketplace}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingVertical: 2 }}>
        {products.map(item => {
          const imgUrl = (item.imageUrls && item.imageUrls.length > 0) ? item.imageUrls[0] : (item.image || item.imageUrl);
          return (
            <Pressable
              key={item.id}
              onPress={openMarketplace}
              style={({ pressed }) => ({
                width: 156,
                backgroundColor: colors.white,
                borderRadius: 20,
                overflow: 'hidden',
                borderWidth: 1,
                borderColor: colors.border,
                opacity: pressed ? 0.92 : 1,
              })}
            >
              <View style={{ width: '100%', height: 118, backgroundColor: colors.bgSecondary, alignItems: 'center', justifyContent: 'center' }}>
                {imgUrl ? (
                  <Image source={{ uri: imgUrl }} resizeMode="contain" style={{ width: '80%', height: '80%' }} />
                ) : (
                  <Ionicons name="bag-outline" size={28} color={colors.textMuted} />
                )}
              </View>

              <View style={{ padding: 12 }}>
                <Text style={{ fontSize: 10, color: colors.textMuted, textTransform: 'uppercase', fontWeight: '700', letterSpacing: 0.6, marginBottom: 3 }} numberOfLines={1}>
                  {item.category || t('nutrition.supplementsDefault')}
                </Text>
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.black, marginBottom: 10, lineHeight: 17 }} numberOfLines={2}>
                  {item.name || item.title}
                </Text>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 14, fontWeight: '900', color: colors.black, fontVariant: ['tabular-nums'] }}>
                    {item.price ? item.price.toLocaleString() : '0'}{' '}
                    <Text style={{ fontSize: 10, color: colors.textMuted, fontWeight: '700' }}>{t('common.etb')}</Text>
                  </Text>
                  <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#111318', alignItems: 'center', justifyContent: 'center' }}>
                    <Feather name="arrow-up-right" size={13} color="#FFFFFF" />
                  </View>
                </View>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
};

// ── HOME SCREEN ──────────────────────────────────────────────────────────
export const HomeScreen = ({ navigation, onLogout }) => {
  const { colors, userContact } = useGlobalContext();
  const st = getStyles(colors);
  const { t } = useTranslation();
  const [qrVisible, setQrVisible] = useState(false);
  const [weightModalVisible, setWeightModalVisible] = useState(false);
  const [user, setUser] = useState(EMPTY_USER);
  const [todayWorkout, setTodayWorkout] = useState(null);
  const [todayPlan, setTodayPlan] = useState(null);
  const [nextMeal, setNextMeal] = useState(null);
  const [programs, setPrograms] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const isFocused = useIsFocused();

  const onStartWorkout = (targetMode) => {
    const mode = typeof targetMode === 'string' && targetMode ? targetMode : 'overview';
    navigation.navigate('Workout', { targetMode: mode, _ts: Date.now() });
  };
  const onViewNutrition = () => navigation.navigate('Nutrition');

  const opacity = useRef(new Animated.Value(0)).current;
  const slideY = useRef(new Animated.Value(24)).current;

  const fetchUserAndMeal = async () => {
    try {
      let currentContact = userContact;
      if (!currentContact) {
        currentContact = await AsyncStorage.getItem('@haiil_user_contact');
      }
      if (!currentContact) return;

      const cacheKey = `@haiil_home_cache_${currentContact}`;
      const todayDateKey = getLocalDateKey();
      let latestUser = null;
      let latestWorkout = null;
      let latestPlan = null;
      let latestMeal = null;
      let latestPrograms = null;

      try {
        const cachedRaw = await AsyncStorage.getItem(cacheKey);
        if (cachedRaw) {
          const c = JSON.parse(cachedRaw);
          if (c.user) { setUser(c.user); latestUser = c.user; }
          if (c.dateKey === todayDateKey) {
            if (c.todayWorkout) { setTodayWorkout(c.todayWorkout); latestWorkout = c.todayWorkout; }
            if (c.todayPlan) { setTodayPlan(c.todayPlan); latestPlan = c.todayPlan; }
            if (c.nextMeal) { setNextMeal(c.nextMeal); latestMeal = c.nextMeal; }
          }
          if (Array.isArray(c.programs)) { setPrograms(c.programs); latestPrograms = c.programs; }
        }
      } catch (e) { }

      const [resUser, resWorkout] = await Promise.all([
        fetchWithFailover(`/members/mobile-profile/${encodeURIComponent(currentContact)}`),
        fetchWithFailover(`/workout-ai/today?contact=${encodeURIComponent(currentContact)}`).catch(() => null),
      ]);
      if (resWorkout && resWorkout.ok) {
        try {
          const wJson = await resWorkout.json();
          if (wJson && Array.isArray(wJson.exercises)) {
            setTodayWorkout(wJson);
            latestWorkout = wJson;
          }
        } catch (e) { }
      }
      let gymId = 'g_001';
      if (resUser.ok) {
        const u = await resUser.json();
        setUser(u);
        latestUser = u;
        gymId = u?.gym?.id || 'g_001';

        // Weekly Weight Check-in Prompt (checks every 7 days)
        try {
          const lastCheck = await AsyncStorage.getItem('@haiil_last_weight_checkin');
          const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
          if (!lastCheck || (Date.now() - parseInt(lastCheck, 10)) >= sevenDaysMs) {
            setWeightModalVisible(true);
          }
        } catch (e) { }
      }

      // Fetch upcoming programs if user is attached to a real gym
      if (gymId && gymId !== 'g_001') {
        try {
          const resPrograms = await fetchWithFailover(`/group-programs/gym/${gymId}/programs`);
          if (resPrograms.ok) {
            const data = await resPrograms.json();
            const activeProgs = data.filter(p => p.status === 'active');
            setPrograms(activeProgs);
            latestPrograms = activeProgs;
          }
        } catch (err) {
          console.log('Failed to fetch programs on home', err);
        }
      }

      const resMeal = await fetchWithFailover(`/nutrition/plan?phone=${encodeURIComponent(currentContact)}&date=${encodeURIComponent(todayDateKey)}`);
      if (resMeal.ok) {
        const mealData = await resMeal.json();
        if (mealData && mealData.success && mealData.plan && Array.isArray(mealData.plan.items) && mealData.plan.items.length > 0) {
          setTodayPlan(mealData.plan);
          latestPlan = mealData.plan;
          const MEAL_ORDER = ['breakfast', 'snack_1', 'morning_snack', 'suhoor', 'lunch', 'snack', 'snack_2', 'afternoon_snack', 'iftar', 'dinner', 'snack_3', 'late_snack'];
          const rankType = (tp) => {
            const idx = MEAL_ORDER.indexOf(String(tp || '').toLowerCase());
            return idx === -1 ? 99 : idx;
          };
          const sortedItems = mealData.plan.items.slice().sort((a, b) => rankType(a.mealType) - rankType(b.mealType));
          const uneaten = sortedItems.filter(i => !i.isEaten && !i.eaten);
          const pick = uneaten[0] || sortedItems[0];
          const computedNextMeal = {
            allLogged: uneaten.length === 0,
            period: pick.mealType || 'Next Meal',
            items: [
              {
                name: pick.foodName || 'Meal',
                calories: pick.calories || 0,
                protein: pick.protein || 0,
                carbs: pick.carbs || 0,
                fat: pick.fat || 0,
                image: pick.imageUrl
              }
            ]
          };
          setNextMeal(computedNextMeal);
          latestMeal = computedNextMeal;
        } else {
          setTodayPlan(null);
          setNextMeal(null);
          latestPlan = null;
          latestMeal = null;
        }
      }

      await AsyncStorage.setItem(cacheKey, JSON.stringify({
        dateKey: todayDateKey,
        user: latestUser,
        todayWorkout: latestWorkout,
        todayPlan: latestPlan,
        nextMeal: latestMeal,
        programs: latestPrograms,
        cachedAt: Date.now(),
      })).catch(() => { });
    } catch (err) {
      console.log('Home using offline cache:', err?.message || err);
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
  }, []);

  const lastDateRef = useRef(getLocalDateKey());

  useEffect(() => {
    if (isFocused) {
      lastDateRef.current = getLocalDateKey();
      fetchUserAndMeal();
    }
  }, [userContact, isFocused]);

  useEffect(() => {
    const checkDayRollover = () => {
      const todayKey = getLocalDateKey();
      if (todayKey !== lastDateRef.current) {
        lastDateRef.current = todayKey;
        fetchUserAndMeal();
      }
    };

    const timer = setInterval(checkDayRollover, 60000);
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const onVis = () => {
        if (document.visibilityState === 'visible') {
          lastDateRef.current = getLocalDateKey();
          fetchUserAndMeal();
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
        lastDateRef.current = getLocalDateKey();
        fetchUserAndMeal();
      }
    });
    return () => {
      clearInterval(timer);
      sub?.remove?.();
    };
  }, [userContact]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? t('home.morning') : hour < 17 ? t('home.afternoon') : t('home.evening');

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bgSecondary }}>
      <>
        <QRModal visible={qrVisible} onClose={() => setQrVisible(false)} user={user} />
        <WeeklyWeightModal
          visible={weightModalVisible}
          currentWeight={user?.stats?.weight || 70}
          goal={user?.stats?.goal}
          onClose={() => setWeightModalVisible(false)}
          onSaved={(newW) => setUser(prev => ({ ...prev, stats: { ...(prev.stats || {}), weight: newW } }))}
        />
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

          <GymCapacityStat user={user} />

          <SectionHeader title={t('home.todaysPlan')} action={t('common.seeAll')} onAction={onStartWorkout} />
          <TodayWorkout onStart={onStartWorkout} user={user} todayWorkout={todayWorkout} />

          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: Spacing.md, marginBottom: Spacing.sm }}>
            <Text
              style={{
                fontSize: 22,
                fontWeight: '600',
                fontStyle: 'italic',
                fontFamily: Platform.select({
                  ios: 'Georgia-Italic',
                  android: 'serif',
                  web: "'Georgia', 'Times New Roman', serif",
                }),
                color: colors.black,
                letterSpacing: -0.2,
              }}
            >
              {t('home.todaysMealsTitle')}
            </Text>
            <Pressable onPress={onViewNutrition} hitSlop={8}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textMuted }}>
                {t('home.allMeals')} →
              </Text>
            </Pressable>
          </View>
          <NextMealCard onPress={onViewNutrition} meal={nextMeal} />

          {(programs || []).length > 0 && (
            <>
              <SectionHeader title={t('home.programsAtYourGym')} action={t('common.seeAll')} onAction={() => navigation.navigate('GroupPrograms')} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: Spacing.md, paddingBottom: Spacing.sm }}>
                {programs.slice(0, 3).map(prog => {
                  const schedule = typeof prog.schedule === 'string' ? JSON.parse(prog.schedule) : prog.schedule;
                  const firstDay = schedule?.days?.[0];
                  return (
                    <Pressable
                      key={prog.id}
                      style={{ width: 248, backgroundColor: colors.white, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}
                      onPress={() => navigation.navigate('ProgramDetail', { programId: prog.id })}
                    >
                      {prog.imageUrl ? (
                        <Image source={{ uri: prog.imageUrl }} style={{ width: '100%', height: 100, resizeMode: 'cover' }} />
                      ) : (
                        <View style={{ width: '100%', height: 100, backgroundColor: colors.bgSecondary, alignItems: 'center', justifyContent: 'center' }}>
                          <Ionicons name="fitness-outline" size={32} color={colors.black} />
                        </View>
                      )}
                      <View style={{ padding: 14 }}>
                        <Text style={{ fontSize: 15, fontWeight: '800', color: colors.black, marginBottom: 4 }} numberOfLines={1}>{prog.name}</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                          <Ionicons name="time-outline" size={13} color={colors.textMuted} />
                          <Text style={{ fontSize: 12, color: colors.textMuted }}>{firstDay ? t(`common.days.${firstDay}`, { defaultValue: firstDay }) : t('programs.flexibleDays')} · {schedule?.startTime || ''}</Text>
                        </View>
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </>
          )}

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
  qrBtn: { flexDirection: 'row', gap: 6, paddingHorizontal: 16, height: 40, borderRadius: Radius.full, backgroundColor: '#111318', alignItems: 'center', justifyContent: 'center' },
  qrBtnLabel: { fontSize: 12, color: colors.white, fontWeight: Typography.bold, letterSpacing: 1 },

  // QR Modal
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  qrSheet: { backgroundColor: '#111', borderTopLeftRadius: 32, borderTopRightRadius: 32, alignItems: 'center', paddingBottom: 60, paddingTop: 10, width: '100%', ...Shadow.xl },
  handle: { width: 48, height: 5, backgroundColor: '#333', borderRadius: Radius.full, marginBottom: Spacing.xl },
  qrTitle: { fontSize: 26, fontWeight: Typography.black_w, color: colors.white, letterSpacing: 1, marginBottom: 2 },
  qrGym: { fontSize: Typography.sm, color: '#888', textTransform: 'uppercase', letterSpacing: 2, marginBottom: 32 },

  qrBox: { padding: 40, borderRadius: 24, backgroundColor: colors.white, marginBottom: 40, alignItems: 'center', justifyContent: 'center' },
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
  streakCard: { backgroundColor: '#111318', borderRadius: 22, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', padding: Spacing.lg, marginBottom: Spacing.sm },
  streakFlame: { fontSize: 44 },
  streakCount: { fontSize: Typography.xl, fontWeight: Typography.bold, color: colors.white, letterSpacing: -0.5 },
  streakSub: { fontSize: Typography.sm, color: 'rgba(255,255,255,0.55)', marginTop: 2 },

  // Activity
  activityRow: { flexDirection: 'row', gap: 10, marginBottom: Spacing.sm },
  activityTile: { flex: 1, borderRadius: 20, padding: 14, alignItems: 'center' },
  activityIconCircle: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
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
