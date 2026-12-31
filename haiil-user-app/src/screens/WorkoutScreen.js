import { fetchWithFailover } from '../utils/apiFailover';
import {
  prefetchExerciseGifs,
  resolveExerciseGifId,
  getExerciseGifSourceSync,
  resolveExerciseGifSource,
} from '../utils/exerciseGifCache';
import { resolveExerciseGifUrl } from '../config/exerciseGifMap';
import { isNetworkError, enqueueOfflineMutation } from '../utils/offlineSync';
import { parseLoad, adjustLoad } from '../utils/exerciseLoad';
import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Animated, Modal, Platform, ActivityIndicator, PanResponder, Easing, AppState } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Typography, Radius, Shadow, Spacing } from '../theme';
import { useGlobalContext } from '../context/GlobalContext';
import { HaiilButton, HaiilCard, SectionHeader, Tag } from '../components/UIComponents';
import { useNotification } from '../components/NotificationProvider';
import { useSwipeToDismiss, SheetDragHandle } from '../components/SwipeToDismiss';
import { MuscleMap } from '../components/MuscleMap';
import { Feather, FontAwesome5, Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useIsFocused } from '@react-navigation/native';

// ── Adaptive Rest Timer (Obsidian Studio Recovery) ───────────────────────
const RestTimer = ({ baseSeconds, intensity, onComplete }) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const useNative = Platform.OS !== 'web';
  const { showNotification } = useNotification();
  const adapted = intensity === 'hard' ? baseSeconds + 30 : intensity === 'easy' ? Math.max(30, baseSeconds - 15) : baseSeconds;
  const [remaining, setRemaining] = useState(adapted);
  const progress = useRef(new Animated.Value(1)).current;
  const bounce = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(progress, { toValue: 0, duration: adapted * 1000, useNativeDriver: false }).start();

    const interval = setInterval(() => {
      setRemaining(r => {
        if (r <= 1) {
          clearInterval(interval);
          showNotification(t('workout.restComplete'), t('workout.backToWorkout'));
          Animated.sequence([
            Animated.spring(bounce, { toValue: 1.12, tension: 200, friction: 6, useNativeDriver: useNative }),
            Animated.spring(bounce, { toValue: 1, tension: 200, friction: 6, useNativeDriver: useNative }),
          ]).start(() => setTimeout(onComplete, 350));
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const barW = progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  const adaptMeta = intensity === 'hard'
    ? { label: t('workout.recoveryBoost'), color: '#FBBF24', bg: 'rgba(245, 158, 11, 0.16)' }
    : intensity === 'easy'
      ? { label: t('workout.fastTurnaround'), color: '#34D399', bg: 'rgba(16, 185, 129, 0.16)' }
      : { label: t('workout.optimalRest'), color: '#94A3B8', bg: 'rgba(255,255,255,0.1)' };

  return (
    <View style={{ flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center', paddingVertical: Spacing.xl }}>
      <View
        style={{
          width: '100%',
          backgroundColor: '#111318',
          borderRadius: 28,
          padding: 28,
          alignItems: 'center',
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.08)',
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: adaptMeta.bg, paddingHorizontal: 12, paddingVertical: 5, borderRadius: Radius.full, marginBottom: 14 }}>
          <Feather name="clock" size={11} color={adaptMeta.color} />
          <Text style={{ fontSize: 10, fontWeight: '800', color: adaptMeta.color, letterSpacing: 1, textTransform: 'uppercase' }}>
            {adaptMeta.label}
          </Text>
        </View>

        <Text style={{ fontSize: 12, fontWeight: '700', color: 'rgba(255,255,255,0.55)', letterSpacing: 1.5, textTransform: 'uppercase' }}>
          {t('workout.restTime')}
        </Text>

        <Animated.Text style={{ fontSize: 84, fontWeight: '900', color: '#FFFFFF', letterSpacing: -4, lineHeight: 92, fontVariant: ['tabular-nums'], marginVertical: 8, transform: [{ scale: bounce }] }}>
          {String(remaining).padStart(2, '0')}
        </Animated.Text>

        <Text style={{ fontSize: 11, fontWeight: '700', color: 'rgba(255,255,255,0.45)', letterSpacing: 1.4, textTransform: 'uppercase', marginBottom: 22 }}>
          {t('workout.seconds')}
        </Text>

        <View style={{ width: '100%', height: 6, backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: Radius.full, overflow: 'hidden' }}>
          <Animated.View style={{ height: '100%', backgroundColor: '#10B981', borderRadius: Radius.full, width: barW }} />
        </View>
      </View>

      <Pressable
        onPress={onComplete}
        style={({ pressed }) => ({
          marginTop: 20,
          paddingHorizontal: 26,
          height: 48,
          borderRadius: Radius.full,
          backgroundColor: colors.white,
          borderWidth: 1,
          borderColor: colors.border,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          opacity: pressed ? 0.85 : 1,
        })}
      >
        <Text style={{ fontSize: 13, fontWeight: '800', color: colors.black }}>{t('workout.skipRest')}</Text>
        <Feather name="skip-forward" size={14} color={colors.black} />
      </Pressable>
    </View>
  );
};

// ── Exercise GIF Placeholder (branded, no emoji fallback) ─────────────────
const ExerciseGifPlaceholder = ({ style, loading = false, compact = false, borderRadius = 12 }) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const pulse = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    if (!loading) return undefined;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.75, duration: 850, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.35, duration: 850, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [loading]);

  if (loading) {
    return (
      <View
        style={[
          {
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.bgSecondary,
            borderRadius,
            overflow: 'hidden',
          },
          style,
        ]}
      >
        <Animated.View
          pointerEvents="none"
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.borderStrong, opacity: pulse }}
        />
        {!compact ? <ActivityIndicator size="small" color={colors.textMuted} /> : null}
      </View>
    );
  }

  return (
    <View
      style={[
        {
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.bgSecondary,
          borderRadius,
          borderWidth: 1,
          borderColor: colors.border,
          paddingHorizontal: compact ? 4 : 12,
        },
        style,
      ]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: compact ? 3 : 6 }}>
        <FontAwesome5 name="dumbbell" size={compact ? 11 : 17} color={colors.textMuted} />
        {!compact ? (
          <Text style={{ fontSize: 10, fontWeight: '800', letterSpacing: 2.4, color: colors.textMuted }}>
            HAIIL
          </Text>
        ) : null}
      </View>
      {!compact ? (
        <Text style={{ fontSize: 10, fontWeight: '600', color: colors.textMuted, marginTop: 6, textAlign: 'center' }}>
          {t('workout.gifUnavailable', { defaultValue: 'Animation unavailable' })}
        </Text>
      ) : null}
    </View>
  );
};

// ── useExerciseGif Hook ──────────────────────────────────────────────────
// Bundled GIFs resolve synchronously from the generated manifest (no network
// request, no per-card URL parsing); remote-only GIFs fall back to the
// persistent, hash-verified cache. Video media is intentionally ignored.
const useExerciseGif = (exercise) => {
  const sync = getExerciseGifSourceSync(exercise);
  const [asyncUri, setAsyncUri] = useState(null);
  const [gifFailed, setGifFailed] = useState(false);
  const [loading, setLoading] = useState(sync.kind === 'pending');

  const syncId = sync.id || '';
  const syncUri = sync.uri || '';
  const syncKind = sync.kind;
  const exerciseKey = `${exercise?.name || exercise?.exerciseName || ''}|${exercise?.gifUrl || exercise?.gif_url || exercise?.mediaUrl || exercise?.media_url || ''}|${exercise?.mediaType || ''}`;

  useEffect(() => {
    let mounted = true;

    if (syncUri) {
      setAsyncUri(null);
      setGifFailed(false);
      setLoading(false);
      return () => { mounted = false; };
    }
    if (syncKind === 'none') {
      setAsyncUri(null);
      setGifFailed(true);
      setLoading(false);
      return () => { mounted = false; };
    }

    setGifFailed(false);
    setLoading(true);
    setAsyncUri(null);

    resolveExerciseGifSource(exercise)
      .then((src) => {
        if (!mounted) return;
        if (src?.uri) {
          setAsyncUri(src.uri);
          setLoading(false);
        } else {
          setGifFailed(true);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!mounted) return;
        setGifFailed(true);
        setLoading(false);
      });

    return () => { mounted = false; };
  }, [syncId, syncUri, syncKind, exerciseKey]);

  const uri = syncUri || asyncUri;
  return {
    id: sync.id,
    uri,
    isCustom: Boolean(sync.isCustom),
    loading: loading && !uri,
    gifFailed,
    setLoading,
    setGifFailed,
  };
};

// ── Exercise Thumbnail ──────────────────────────────────────────────────
const ExerciseThumbnail = ({ exercise, size = 56 }) => {
  const { colors } = useGlobalContext();
  const { uri, loading, gifFailed, setLoading, setGifFailed } = useExerciseGif(exercise);
  const showImage = Boolean(uri) && !gifFailed;

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: 12,
        backgroundColor: colors.bgSecondary,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: colors.border,
        shadowColor: colors.black,
        shadowOpacity: 0.05,
        shadowRadius: 5,
        elevation: 2,
      }}
    >
      {showImage ? (
        <>
          {loading ? (
            <ActivityIndicator size="small" color={colors.textMuted} style={{ position: 'absolute', zIndex: 1 }} />
          ) : null}
          <ExpoImage
            source={{ uri }}
            style={{ width: '100%', height: '100%' }}
            contentFit="contain"
            cachePolicy="memory-disk"
            autoplay
            onLoad={() => setLoading(false)}
            onError={() => { setGifFailed(true); setLoading(false); }}
          />
        </>
      ) : loading ? (
        <ExerciseGifPlaceholder loading compact borderRadius={0} style={{ width: '100%', height: '100%' }} />
      ) : (
        <ExerciseGifPlaceholder compact borderRadius={0} style={{ width: '100%', height: '100%' }} />
      )}
    </View>
  );
};

// ── Exercise Media Large (Full-Frame Studio GIF Showcase) ──────────────────
const ExerciseMediaLarge = ({ exercise }) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const { uri, loading, gifFailed, isCustom, setLoading, setGifFailed } = useExerciseGif(exercise);
  const showImage = Boolean(uri) && !gifFailed;

  return (
    <View
      style={{
        width: '100%',
        height: 244,
        borderRadius: 22,
        backgroundColor: isCustom ? '#0D1017' : '#FFFFFF',
        borderWidth: 1,
        borderColor: isCustom ? 'rgba(255,255,255,0.12)' : colors.border,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
      }}
    >
      {/* Top-Left Studio Live Badge */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 12,
          left: 12,
          zIndex: 3,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          backgroundColor: '#111318',
          paddingHorizontal: 10,
          paddingVertical: 5,
          borderRadius: Radius.full,
        }}
      >
        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#10B981' }} />
        <Text style={{ fontSize: 9, fontWeight: '800', color: '#FFFFFF', letterSpacing: 1, textTransform: 'uppercase' }}>
          {t('workout.formGuide')}
        </Text>
      </View>

      {/* Bottom-Right Muscle Capsule */}
      {!!exercise.muscleGroup && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            bottom: 12,
            right: 12,
            zIndex: 3,
            backgroundColor: isCustom ? 'rgba(255,255,255,0.16)' : colors.bgSecondary,
            borderWidth: 1,
            borderColor: isCustom ? 'rgba(255,255,255,0.2)' : colors.border,
            paddingHorizontal: 10,
            paddingVertical: 4,
            borderRadius: Radius.full,
          }}
        >
          <Text style={{ fontSize: 10, fontWeight: '700', color: isCustom ? '#FFFFFF' : colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.6 }}>
            {t(`workout.muscles.${exercise.muscleGroup}`, { defaultValue: exercise.muscleGroup })}
          </Text>
        </View>
      )}

      {showImage ? (
        <>
          {loading ? (
            <ActivityIndicator size="large" color={isCustom ? '#FFFFFF' : colors.black} style={{ position: 'absolute', zIndex: 2 }} />
          ) : null}
          <ExpoImage
            source={{ uri }}
            style={{ width: '94%', height: '94%' }}
            contentFit="contain"
            cachePolicy="memory-disk"
            autoplay
            onLoad={() => setLoading(false)}
            onError={() => { setGifFailed(true); setLoading(false); }}
          />
        </>
      ) : loading ? (
        <ExerciseGifPlaceholder loading borderRadius={18} style={{ width: '100%', height: '100%' }} />
      ) : (
        <ExerciseGifPlaceholder borderRadius={18} style={{ width: '100%', height: '100%' }} />
      )}
    </View>
  );
};

// ── Exercise GIF Visual ─────────────────────────────────────────────────
const ExerciseVisual = ({ exercise, active }) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const { uri, loading, gifFailed, setLoading, setGifFailed } = useExerciseGif(exercise);
  const showImage = Boolean(uri) && !gifFailed;

  const studioStageStyle = {
    width: '100%',
    height: 214,
    borderRadius: 22,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginBottom: Spacing.md,
  };

  const renderMusclePill = () => (
    <View style={{
      position: 'absolute',
      bottom: 10,
      right: 10,
      backgroundColor: colors.bgSecondary,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: Radius.full,
    }}>
      <Text style={{
        fontSize: 10,
        fontWeight: '700',
        letterSpacing: 0.7,
        textTransform: 'uppercase',
        color: '#111318',
      }}>
        {exercise.muscleGroup}
      </Text>
    </View>
  );

  if (showImage) {
    return (
      <View style={studioStageStyle}>
        {loading ? (
          <View style={st.gifLoading}>
            <ActivityIndicator size="small" color={colors.textMuted} />
          </View>
        ) : null}
        <ExpoImage
          source={{ uri }}
          style={{ width: '92%', height: '92%' }}
          contentFit="contain"
          cachePolicy="memory-disk"
          autoplay
          onLoad={() => setLoading(false)}
          onError={() => {
            setGifFailed(true);
            setLoading(false);
          }}
        />
        {!loading ? (
          <>
            <View style={{
              position: 'absolute',
              top: 10,
              left: 10,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              backgroundColor: '#111318',
              paddingHorizontal: 9,
              paddingVertical: 4,
              borderRadius: Radius.full,
            }}>
              <View style={{
                width: 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: active ? '#10B981' : '#FBBF24',
              }} />
              <Text style={{
                fontSize: 9,
                fontWeight: '800',
                letterSpacing: 0.9,
                color: colors.white,
              }}>
                {active ? t('workout.liveForm') : t('workout.ready')}
              </Text>
            </View>
            {renderMusclePill()}
          </>
        ) : null}
      </View>
    );
  }

  return (
    <View style={studioStageStyle}>
      <ExerciseGifPlaceholder
        loading={loading}
        borderRadius={20}
        style={{ width: '100%', height: '100%' }}
      />
      {!loading ? renderMusclePill() : null}
    </View>
  );
};

// ── Exercise Player ──────────────────────────────────────────────────────
const ExercisePlayer = ({ exercise, setNum, totalSets, onNextSet, onSetCompleted, onNextExercise, onAlternative, onAdjustWeight, onRequestTerminate, isLast }) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  const [phase, setPhase] = useState('countdown'); // countdown | active | resting | done
  const [countdown, setCountdown] = useState(5);
  const [countdownPaused, setCountdownPaused] = useState(false);
  const [intensity, setIntensity] = useState('normal');
  const [elapsed, setElapsed] = useState(0);
  const [showAlts, setShowAlts] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  useEffect(() => {
    let int;
    if (phase === 'countdown' && !countdownPaused) {
      if (countdown > 0) {
        int = setTimeout(() => setCountdown(c => c - 1), 1000);
      } else {
        startSet();
      }
    }
    return () => clearTimeout(int);
  }, [phase, countdown, countdownPaused]);

  const startSet = () => {
    setPhase('active');
    timerRef.current = setInterval(() => setElapsed(e => e + 1), 1000);
  };

  const finishSet = () => {
    clearInterval(timerRef.current);
    const expected = 40;
    setIntensity(elapsed < expected * 0.7 ? 'easy' : elapsed > expected * 1.5 ? 'hard' : 'normal');
    onSetCompleted?.(setNum, elapsed);
    setElapsed(0);
    setPhase('resting');
  };

  const afterRest = () => {
    if (setNum < totalSets) {
      onNextSet();
      setCountdown(5);
      setCountdownPaused(false);
      setPhase('countdown');
    }
    else { setPhase('done'); }
  };

  if (phase === 'resting') {
    return (
      <View style={st.playerContainer}>
        <RestTimer baseSeconds={exercise.restSeconds} intensity={intensity} onComplete={afterRest} />
      </View>
    );
  }

  if (phase === 'done') {
    return (
      <View style={[st.playerContainer, { justifyContent: 'center', alignItems: 'center', paddingBottom: 120 }]}>
        <View style={{
          width: 80,
          height: 80,
          borderRadius: 40,
          backgroundColor: '#111318',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: Spacing.md,
          borderWidth: 3,
          borderColor: '#10B981',
        }}>
          <Feather name="check" size={34} color="#10B981" />
        </View>
        <Text style={{
          fontSize: 10,
          fontWeight: '800',
          letterSpacing: 1.6,
          textTransform: 'uppercase',
          color: '#10B981',
          marginBottom: 6,
        }}>
          {t('workout.exerciseComplete')}
        </Text>
        <Text style={[st.doneTitle, { textAlign: 'center' }]}>{exercise.name}</Text>
        <Text style={[st.doneSub, { textAlign: 'center' }]}>{t('workout.allSetsComplete', { count: totalSets })}</Text>
        <HaiilButton
          title={isLast ? t('workout.finishWorkout') : t('workout.nextExercise')}
          onPress={onNextExercise}
          style={{ marginTop: Spacing.xxl, width: '100%' }}
        />
      </View>
    );
  }

  const hasKgWeight = /kg|bodyweight/i.test(String(exercise.weight || '')) && onAdjustWeight;
  const elapsedMins = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const elapsedSecs = String(elapsed % 60).padStart(2, '0');

  return (
    <ScrollView
      style={{ flex: 1, width: '100%' }}
      contentContainerStyle={[st.playerContainer, { flexGrow: 0, paddingTop: 10, paddingBottom: 118 }]}
      showsVerticalScrollIndicator={false}
    >
      {/* Segmented Set Header */}
      <View style={{
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 10,
      }}>
        <Text style={{
          fontSize: 11,
          fontWeight: '800',
          letterSpacing: 1.4,
          textTransform: 'uppercase',
          color: colors.textMuted,
        }}>
          {t('workout.set')} {setNum} / {totalSets}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          {Array.from({ length: totalSets }).map((_, i) => {
            const isCompleted = i + 1 < setNum;
            const isCurrent = i + 1 === setNum;
            return (
              <View
                key={i}
                style={{
                  width: isCurrent ? 28 : 16,
                  height: 5,
                  borderRadius: 3,
                  backgroundColor: isCompleted ? '#10B981' : isCurrent ? '#111318' : colors.border,
                }}
              />
            );
          })}
        </View>
      </View>

      {/* Studio Visual Frame */}
      <ExerciseVisual exercise={exercise} active={phase === 'active'} />

      {/* Title & Subtitle */}
      <Text style={{
        fontSize: 21,
        fontWeight: '800',
        color: '#111318',
        letterSpacing: -0.5,
        textAlign: 'center',
      }}>
        {exercise.name}
      </Text>
      <Text style={{
        fontSize: 12,
        fontWeight: '600',
        color: colors.textMuted,
        marginTop: 2,
        marginBottom: 12,
        textAlign: 'center',
      }}>
        {(() => {
          const mg = t(`workout.muscles.${exercise.muscleGroup}`, { defaultValue: exercise.muscleGroup });
          return exercise.equipment ? `${mg} · ${exercise.equipment}` : mg;
        })()}
      </Text>

      {/* 3-Cell Hairline Telemetry Card + Dedicated Load Adjuster */}
      {(() => {
        const rawWeight = String(exercise.weight || '');
        const splitMatch = rawWeight.match(/^(\d+(?:\.\d+)?\s*kg)\s*\(([^)]+)\)$/i);
        const weightPrimary = splitMatch ? splitMatch[1] : rawWeight;
        const weightCaption = splitMatch
          ? `${t('workout.weight')} · ${splitMatch[2]}`
          : t('workout.weight');
        const stepPills = [
          { delta: -2.5, label: t('workout.stepKg'), icon: 'minus', dark: false },
          { delta: 2.5, label: t('workout.stepKg'), icon: 'plus', dark: true },
        ];
        return (
          <View style={{
            width: '100%',
            backgroundColor: colors.white,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 18,
            overflow: 'hidden',
            marginBottom: 12,
          }}>
            <View style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingVertical: 12,
              paddingHorizontal: 8,
            }}>
              <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: 4 }}>
                <Text style={{
                  fontSize: 16,
                  fontWeight: '800',
                  color: '#111318',
                  fontVariant: ['tabular-nums'],
                }} numberOfLines={1} adjustsFontSizeToFit>
                  {exercise.reps}
                </Text>
                <Text style={{
                  fontSize: 10,
                  fontWeight: '700',
                  color: colors.textMuted,
                  textTransform: 'uppercase',
                  letterSpacing: 0.9,
                  marginTop: 3,
                }} numberOfLines={1}>
                  {t('workout.reps')}
                </Text>
              </View>

              <View style={{ width: 1, height: 30, backgroundColor: colors.border }} />

              <View style={{ flex: 1.25, alignItems: 'center', paddingHorizontal: 6 }}>
                <Text style={{
                  fontSize: 16,
                  fontWeight: '800',
                  color: '#111318',
                  fontVariant: ['tabular-nums'],
                }} numberOfLines={1} adjustsFontSizeToFit>
                  {weightPrimary}
                </Text>
                <Text style={{
                  fontSize: 10,
                  fontWeight: '700',
                  color: colors.textMuted,
                  textTransform: 'uppercase',
                  letterSpacing: 0.7,
                  marginTop: 3,
                  textAlign: 'center',
                }} numberOfLines={1} adjustsFontSizeToFit>
                  {weightCaption}
                </Text>
              </View>

              <View style={{ width: 1, height: 30, backgroundColor: colors.border }} />

              <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: 4 }}>
                <Text style={{
                  fontSize: 16,
                  fontWeight: '800',
                  color: '#111318',
                  fontVariant: ['tabular-nums'],
                }} numberOfLines={1} adjustsFontSizeToFit>
                  {`${exercise.restSeconds}s`}
                </Text>
                <Text style={{
                  fontSize: 10,
                  fontWeight: '700',
                  color: colors.textMuted,
                  textTransform: 'uppercase',
                  letterSpacing: 0.9,
                  marginTop: 3,
                }} numberOfLines={1}>
                  {t('workout.rest')}
                </Text>
              </View>
            </View>

            {hasKgWeight && (
              <View style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: colors.bgSecondary,
                borderTopWidth: 1,
                borderTopColor: colors.border,
                paddingHorizontal: 14,
                paddingVertical: 8,
              }}>
                <Text style={{
                  fontSize: 10,
                  fontWeight: '800',
                  letterSpacing: 1,
                  textTransform: 'uppercase',
                  color: colors.textMuted,
                }}>
                  {t('workout.adjustLoad')}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  {stepPills.map((pill) => (
                    <Pressable
                      key={pill.icon}
                      onPress={() => onAdjustWeight(pill.delta)}
                      style={({ pressed }) => ({
                        height: 28,
                        paddingHorizontal: 10,
                        borderRadius: Radius.full,
                        backgroundColor: pill.dark ? '#111318' : colors.white,
                        borderWidth: pill.dark ? 0 : 1,
                        borderColor: colors.border,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 4,
                        transform: [{ scale: pressed ? 0.94 : 1 }],
                      })}
                    >
                      <Feather name={pill.icon} size={11} color={pill.dark ? colors.white : '#111318'} />
                      <Text style={{
                        fontSize: 11,
                        fontWeight: '700',
                        color: pill.dark ? colors.white : '#111318',
                        fontVariant: ['tabular-nums'],
                      }}>
                        {pill.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
          </View>
        );
      })()}

      {/* Obsidian Focus Timer & Form Cue Deck */}
      <View style={{
        width: '100%',
        backgroundColor: '#111318',
        borderRadius: 20,
        paddingHorizontal: 16,
        paddingVertical: 13,
        marginBottom: 14,
      }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
              <View style={{
                width: 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: phase === 'countdown' ? '#FBBF24' : '#10B981',
              }} />
              <Text style={{
                fontSize: 10,
                fontWeight: '800',
                letterSpacing: 1.5,
                textTransform: 'uppercase',
                color: phase === 'countdown' ? '#FBBF24' : '#10B981',
              }}>
                {phase === 'countdown' ? t('workout.getReady') : t('workout.setInProgress')}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              {phase === 'countdown'
                ? [5, 4, 3, 2, 1].map((step) => (
                  <View
                    key={step}
                    style={{
                      flex: 1,
                      height: 4,
                      borderRadius: 2,
                      backgroundColor: countdown <= step ? '#FBBF24' : 'rgba(255,255,255,0.14)',
                    }}
                  />
                ))
                : (
                  <View style={{
                    width: '100%',
                    height: 4,
                    borderRadius: 2,
                    backgroundColor: 'rgba(16,185,129,0.28)',
                    overflow: 'hidden',
                  }}>
                    <View style={{
                      width: `${Math.min(100, Math.max(15, (elapsed % 60) * (100 / 60)))}%`,
                      height: '100%',
                      borderRadius: 2,
                      backgroundColor: '#10B981',
                    }} />
                  </View>
                )}
            </View>
          </View>

          <View style={{ alignItems: 'flex-end' }}>
            {phase === 'countdown' ? (
              <Text style={{
                fontSize: 34,
                fontWeight: '900',
                color: '#FBBF24',
                letterSpacing: -1,
                lineHeight: 38,
                fontVariant: ['tabular-nums'],
              }}>
                {String(countdown).padStart(2, '0')}
              </Text>
            ) : (
              <Text style={{
                fontSize: 28,
                fontWeight: '900',
                color: colors.white,
                letterSpacing: -0.5,
                lineHeight: 34,
                fontVariant: ['tabular-nums'],
              }}>
                {elapsedMins}:{elapsedSecs}
              </Text>
            )}
          </View>
        </View>

        {Boolean(exercise.description) && (
          <>
            <View style={{ height: 1, backgroundColor: 'rgba(255,255,255,0.10)', marginVertical: 10 }} />
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
              <Feather name="info" size={13} color="rgba(255,255,255,0.48)" style={{ marginTop: 2 }} />
              <Text style={{
                flex: 1,
                fontSize: 12,
                lineHeight: 17,
                color: 'rgba(255,255,255,0.78)',
                fontWeight: '500',
              }} numberOfLines={3}>
                {exercise.description}
              </Text>
            </View>
          </>
        )}
      </View>

      {/* Alternatives Drawer */}
      {showAlts && (exercise.alternatives || []).length > 0 && (
        <View style={{
          width: '100%',
          backgroundColor: colors.white,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: 18,
          padding: 14,
          marginBottom: 14,
        }}>
          <Text style={[st.altTitle, { marginBottom: 8 }]}>{t('workout.alternatives')}</Text>
          {(exercise.alternatives || []).map((a, idx, arr) => (
            <Pressable
              key={a.id}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingVertical: 8,
                borderBottomWidth: idx < arr.length - 1 ? 1 : 0,
                borderBottomColor: colors.border,
              }}
              onPress={() => { setShowAlts(false); onAlternative(a); }}
            >
              <ExerciseThumbnail exercise={a} size={46} />
              <View style={{ flex: 1, paddingHorizontal: 12 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: '#111318' }}>{a.name}</Text>
                <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>{a.equipment}</Text>
              </View>
              <View style={{
                backgroundColor: '#111318',
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: Radius.full,
              }}>
                <Text style={{ fontSize: 10, fontWeight: '800', color: colors.white, textTransform: 'uppercase', letterSpacing: 0.6 }}>
                  {t('workout.switch')}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      )}

      {/* Flat Executive Controls Dock */}
      <View style={{
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginTop: 2,
      }}>
        <AltExerciseButton onPress={() => setShowAlts(!showAlts)} />

        <View style={{ flex: 1 }}>
          {phase === 'countdown' && (
            <Pressable
              onPress={() => setCountdownPaused(!countdownPaused)}
              style={({ pressed }) => ({
                height: 52,
                borderRadius: Radius.full,
                backgroundColor: countdownPaused ? '#10B981' : '#111318',
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'row',
                gap: 8,
                transform: [{ scale: pressed ? 0.97 : 1 }],
              })}
            >
              <Feather name={countdownPaused ? 'play' : 'pause'} size={16} color={colors.white} />
              <Text style={{ fontSize: Typography.md, fontWeight: '700', color: colors.white }}>
                {countdownPaused ? t('workout.resume') : t('workout.pause')}
              </Text>
            </Pressable>
          )}
          {phase === 'active' && (
            <Pressable
              onPress={finishSet}
              style={({ pressed }) => ({
                height: 52,
                borderRadius: Radius.full,
                backgroundColor: '#111318',
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'row',
                gap: 9,
                transform: [{ scale: pressed ? 0.97 : 1 }],
              })}
            >
              <View style={{
                width: 22,
                height: 22,
                borderRadius: 11,
                backgroundColor: '#10B981',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
                <Feather name="check" size={13} color={colors.white} />
              </View>
              <Text style={{ fontSize: Typography.md, fontWeight: '700', color: colors.white }}>
                {t('workout.finishSet')}
              </Text>
            </Pressable>
          )}
        </View>
      </View>

      {onRequestTerminate && (
        <Pressable
          onPress={onRequestTerminate}
          style={({ pressed }) => ({
            width: '100%',
            marginTop: 12,
            height: 44,
            borderRadius: Radius.full,
            backgroundColor: '#FEF2F2',
            borderWidth: 1,
            borderColor: '#FECACA',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 7,
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <Feather name="square" size={13} color="#DC2626" />
          <Text style={{ fontSize: 13, fontWeight: '700', color: '#DC2626' }}>
            {t('workout.terminateWorkout')}
          </Text>
        </Pressable>
      )}
    </ScrollView>
  );
};

// ── Exercise Details Modal (Crystal-Clear GIF Studio Sheet) ───────────────
const ExerciseModal = ({ exercise, visible, onClose }) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const useNative = Platform.OS !== 'web';
  const [rendered, setRendered] = useState(visible);
  const [previewAlt, setPreviewAlt] = useState(null);
  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const sheetProgress = useRef(new Animated.Value(0)).current;
  const isClosingRef = useRef(false);

  useEffect(() => {
    setPreviewAlt(null);
  }, [exercise?.id, visible]);

  useEffect(() => {
    if (visible && exercise) {
      isClosingRef.current = false;
      backdropOpacity.setValue(0);
      sheetProgress.setValue(0);
      setRendered(true);

      let r1 = 0;
      let r2 = 0;
      r1 = requestAnimationFrame(() => {
        r2 = requestAnimationFrame(() => {
          Animated.parallel([
            Animated.timing(backdropOpacity, {
              toValue: 1,
              duration: 280,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: useNative,
            }),
            Animated.timing(sheetProgress, {
              toValue: 1,
              duration: 380,
              easing: Easing.bezier(0.16, 1, 0.36, 1),
              useNativeDriver: useNative,
            }),
          ]).start();
        });
      });
      return () => {
        if (r1) cancelAnimationFrame(r1);
        if (r2) cancelAnimationFrame(r2);
      };
    } else if (rendered && !isClosingRef.current) {
      animateOut();
    }
  }, [visible, exercise]);

  const animateOut = (afterClose) => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 200,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: useNative,
      }),
      Animated.timing(sheetProgress, {
        toValue: 0,
        duration: 220,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: useNative,
      }),
    ]).start(() => {
      setRendered(false);
      isClosingRef.current = false;
      if (afterClose) afterClose();
    });
  };

  const drag = useSwipeToDismiss(() => animateOut(onClose), rendered);

  if (!rendered || !exercise) return null;

  const activeEx = previewAlt
    ? {
      ...exercise,
      ...previewAlt,
      muscleGroup: previewAlt.muscleGroup || exercise.muscleGroup,
      description: previewAlt.description || `Alternative movement targeting ${exercise.muscleGroup} using ${previewAlt.equipment || 'gym equipment'}.`,
    }
    : exercise;

  const metricCells = [
    { label: t('workout.sets'), val: String(activeEx.sets || '-') },
    { label: t('workout.reps'), val: String(activeEx.reps || '-') },
    { label: 'Load', val: String(activeEx.weight || 'Auto').replace(' (each hand)', '/ea') },
    { label: t('workout.rest'), val: `${activeEx.restSeconds || 60}s` },
  ];

  return (
    <Modal visible={rendered} animationType="none" transparent onRequestClose={() => animateOut(onClose)}>
      <View style={{ flex: 1, justifyContent: 'flex-end', width: '100%', height: '100%' }}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: 'rgba(12, 14, 18, 0.48)',
              opacity: backdropOpacity,
              ...(Platform.OS === 'web' ? { backdropFilter: 'blur(5px)', WebkitBackdropFilter: 'blur(5px)' } : {}),
            },
          ]}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => animateOut(onClose)} />
        </Animated.View>

        <Animated.View
          style={{
            backgroundColor: colors.white,
            height: '88%',
            maxHeight: '88%',
            width: '100%',
            maxWidth: 480,
            alignSelf: 'center',
            borderTopLeftRadius: 30,
            borderTopRightRadius: 30,
            display: 'flex',
            flexDirection: 'column',
            zIndex: 2,
            overflow: 'hidden',
            opacity: sheetProgress.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, 0.95, 1] }),
            transform: [
              { translateY: sheetProgress.interpolate({ inputRange: [0, 1], outputRange: [120, 0] }) },
              { translateY: drag.dragY },
            ],
          }}
        >
          {/* Sleek Modal Header (Hold & Drag Down to Close) */}
          <View
            {...drag.headerPanHandlers}
            style={[
              { paddingTop: 0, paddingHorizontal: Spacing.xl, paddingBottom: 12, borderBottomWidth: 1, borderColor: colors.border },
              Platform.OS === 'web' ? { touchAction: 'pan-x', userSelect: 'none' } : null,
            ]}
          >
            <SheetDragHandle panHandlers={drag.handlePanHandlers} barColor={colors.border} barWidth={38} style={{ paddingBottom: 10 }} />

            {previewAlt && (
              <Pressable
                onPress={() => setPreviewAlt(null)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', backgroundColor: colors.bgSecondary, paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.full, borderWidth: 1, borderColor: colors.border, marginBottom: 8 }}
              >
                <Feather name="arrow-left" size={12} color={colors.black} />
                <Text style={{ fontSize: 11, fontWeight: '700', color: colors.black }}>{t('workout.backTo')} {exercise.name}</Text>
              </Pressable>
            )}

            <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 22, fontWeight: '800', color: colors.black, letterSpacing: -0.6 }} numberOfLines={2}>
                  {activeEx.name}
                </Text>
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted, marginTop: 3, textTransform: 'capitalize' }}>
                  {t(`workout.muscles.${activeEx.muscleGroup}`, { defaultValue: activeEx.muscleGroup })} · {activeEx.equipment || t('workout.bodyweight')}
                </Text>
              </View>
              <Pressable
                onPress={() => animateOut(onClose)}
                style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.bgSecondary, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}
              >
                <Feather name="x" size={16} color={colors.black} />
              </Pressable>
            </View>
          </View>

          <ScrollView style={{ flex: 1, minHeight: 0 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: Spacing.xl, paddingTop: 14, paddingBottom: 34 }}>
            {/* Giant Clear Form Guide GIF Stage */}
            <ExerciseMediaLarge exercise={activeEx} />

            {/* 4-Cell Prescription Bar */}
            <View
              style={{
                flexDirection: 'row',
                backgroundColor: colors.bgSecondary,
                borderRadius: 18,
                borderWidth: 1,
                borderColor: colors.border,
                paddingVertical: 12,
                marginTop: 14,
                marginBottom: 14,
              }}
            >
              {metricCells.map((cell, idx) => (
                <View
                  key={cell.label}
                  style={{
                    flex: 1,
                    alignItems: 'center',
                    paddingHorizontal: 4,
                    borderRightWidth: idx < metricCells.length - 1 ? 1 : 0,
                    borderColor: colors.border,
                  }}
                >
                  <Text style={{ fontSize: 15, fontWeight: '800', color: colors.black, fontVariant: ['tabular-nums'] }} numberOfLines={1} adjustsFontSizeToFit>
                    {cell.val}
                  </Text>
                  <Text style={{ fontSize: 9, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.9, marginTop: 3 }}>
                    {cell.label}
                  </Text>
                </View>
              ))}
            </View>

            {/* Execution Cues */}
            <View style={{ backgroundColor: colors.bgSecondary, borderRadius: 18, borderWidth: 1, borderColor: colors.border, padding: 14, marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <Feather name="book-open" size={12} color={colors.black} />
                <Text style={{ fontSize: 10, fontWeight: '800', color: colors.textMuted, letterSpacing: 1.2, textTransform: 'uppercase' }}>
                  {t('workout.howToPerform')}
                </Text>
              </View>
              <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 20 }}>
                {activeEx.description}
              </Text>
            </View>

            {/* Target Muscle Callout */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 12, marginBottom: 16 }}>
              <View style={{ width: 32, height: 32, borderRadius: 11, backgroundColor: '#ECFDF5', alignItems: 'center', justifyContent: 'center' }}>
                <Feather name="crosshair" size={14} color="#059669" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 10, fontWeight: '700', color: colors.textMuted, letterSpacing: 1.1, textTransform: 'uppercase' }}>
                  {t('workout.targetMuscle')}
                </Text>
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.black, marginTop: 1 }}>
                  {t('workout.developsStrength', { muscle: t(`workout.muscles.${activeEx.muscleGroup}`, { defaultValue: activeEx.muscleGroup }) })}
                </Text>
              </View>
            </View>

            {/* Interactive Alternative GIF Swaps */}
            {exercise.alternatives && exercise.alternatives.length > 0 && (
              <View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <Text style={{ fontSize: 10, fontWeight: '700', color: colors.textMuted, letterSpacing: 1.2, textTransform: 'uppercase' }}>
                    {t('workout.recommendations')}
                  </Text>
                  <Text style={{ fontSize: 10, fontWeight: '600', color: colors.textMuted }}>{t('workout.tapPreviewGif')}</Text>
                </View>
                {exercise.alternatives.map((alt, i) => {
                  const isPreviewing = previewAlt?.name === alt.name;
                  return (
                    <Pressable
                      key={alt.id || i}
                      onPress={() => setPreviewAlt(isPreviewing ? null : alt)}
                      style={({ pressed }) => ({
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 12,
                        padding: 10,
                        marginBottom: 8,
                        borderRadius: 16,
                        backgroundColor: isPreviewing ? colors.bgSecondary : colors.white,
                        borderWidth: 1,
                        borderColor: isPreviewing ? colors.black : colors.border,
                        opacity: pressed ? 0.85 : 1,
                      })}
                    >
                      <View style={{ borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bgSecondary }}>
                        <ExerciseThumbnail exercise={alt} size={46} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 14, fontWeight: '700', color: colors.black }} numberOfLines={1}>{alt.name}</Text>
                        <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>{alt.equipment}</Text>
                      </View>
                      <Feather name={isPreviewing ? 'check-circle' : 'chevron-right'} size={15} color={isPreviewing ? '#059669' : colors.textMuted} />
                    </Pressable>
                  );
                })}
              </View>
            )}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
};


// ── Alt Exercise Button ──────────────────────────────────────────────────
const AltExerciseButton = ({ onPress }) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const spinAnim = useRef(new Animated.Value(0)).current;

  const handlePress = () => {
    Animated.sequence([
      Animated.timing(spinAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.timing(spinAnim, { toValue: 0, duration: 0, useNativeDriver: true })
    ]).start();
    onPress();
  };

  return (
    <Pressable
      onPressIn={() => Animated.spring(scaleAnim, { toValue: 0.88, tension: 300, friction: 15, useNativeDriver: true }).start()}
      onPressOut={() => Animated.spring(scaleAnim, { toValue: 1, tension: 300, friction: 15, useNativeDriver: true }).start()}
      onPress={handlePress}
    >
      <Animated.View style={{
        height: 52, paddingHorizontal: 16, backgroundColor: colors.white, borderRadius: Radius.full,
        borderWidth: 1, borderColor: colors.border,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
        transform: [{ scale: scaleAnim }],
      }}>
        <Animated.View style={{ transform: [{ rotate: spinAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
          <Feather name="refresh-cw" size={14} color="#111318" />
        </Animated.View>
        <Text style={{ color: '#111318', fontSize: 11, fontWeight: '800', letterSpacing: 0.7, textTransform: 'uppercase' }}>{t('common.alternative')}</Text>
      </Animated.View>
    </Pressable>
  );
};


const USE_NATIVE_DRIVER = Platform.OS !== 'web';
const stripLeadingIcons = (str) => String(str || '').replace(/^[^A-Za-z0-9+(]+/, '').trim();

// ── Animated Start / Continue / Review History Button ────────────────────────
const AnimatedStartButton = ({
  onStart,
  onOpenHistory,
  hasStarted = false,
  completedToday = false,
  currentStep = 1,
  totalSteps = 1,
}) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const isReviewMode = completedToday && !hasStarted;

  const handlePressIn = () => {
    Animated.timing(scaleAnim, {
      toValue: 0.975,
      duration: 120,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  };

  const handlePressOut = () => {
    Animated.timing(scaleAnim, {
      toValue: 1,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  };

  const labelText = isReviewMode
    ? t('workout.reviewHistory', { defaultValue: 'Review Exercise History' })
    : hasStarted
      ? t('workout.continueExercise', { defaultValue: 'Continue Exercise' })
      : t('workout.beginWorkout');

  const rightIconName = isReviewMode ? 'clock' : hasStarted ? 'play' : 'arrow-right';

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }], marginTop: Spacing.lg, marginBottom: Spacing.xl, width: '100%' }}>
      <Pressable
        style={({ pressed }) => ({
          height: 58,
          backgroundColor: '#111318',
          borderRadius: Radius.full,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
          opacity: pressed ? 0.92 : 1,
          ...(Platform.OS === 'web' ? { transition: 'opacity 160ms ease' } : {}),
        })}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={isReviewMode ? (onOpenHistory || onStart) : onStart}
      >
        {isReviewMode ? (
          <View style={{
            width: 22,
            height: 22,
            borderRadius: 11,
            backgroundColor: 'rgba(16, 185, 129, 0.2)',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <Feather name="check" size={12} color="#34D399" />
          </View>
        ) : hasStarted ? (
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#10B981' }} />
        ) : null}

        <Text style={{ color: colors.white, fontSize: 13, fontWeight: '800', letterSpacing: isReviewMode ? 1.2 : 1.5, textTransform: 'uppercase' }}>
          {labelText}
        </Text>

        {hasStarted && totalSteps > 1 && (
          <View style={{
            paddingHorizontal: 8,
            paddingVertical: 3,
            borderRadius: Radius.full,
            backgroundColor: 'rgba(16, 185, 129, 0.18)',
          }}>
            <Text style={{
              fontSize: 10,
              fontWeight: '800',
              color: '#34D399',
              fontVariant: ['tabular-nums'],
            }}>
              {currentStep}/{totalSteps}
            </Text>
          </View>
        )}

        <View style={{
          width: 28,
          height: 28,
          borderRadius: 14,
          backgroundColor: (isReviewMode || hasStarted) ? '#10B981' : 'rgba(255,255,255,0.14)',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
          <Feather name={rightIconName} size={13} color={colors.white} />
        </View>
      </Pressable>
    </Animated.View>
  );
};


// ── Training Profile & Archetype Personalization Modal ────────────────────
const ARCHETYPE_OPTIONS = [
  { id: 'balanced', label: 'Balanced' },
  { id: 'boxer', label: 'Boxer / Combat' },
  { id: 'yoga', label: 'Yoga & Flow' },
  { id: 'aerobic', label: 'Aerobic' },
  { id: 'athlete', label: 'Athlete' },
  { id: 'trainer', label: 'Pro Trainer' },
  { id: 'bodybuilding', label: 'Strength & Mass' },
  { id: 'senior_wellness', label: 'Joint Longevity' }
];

const ENV_OPTIONS = [
  { id: 'gym', label: 'Full Gym' },
  { id: 'dumbbells_only', label: 'Dumbbells' },
  { id: 'home', label: 'Home' }
];

const DURATION_OPTIONS = [
  { id: 'short', label: '25m Express' },
  { id: 'standard', label: '45m Standard' },
  { id: 'extended', label: '60m Extended' }
];

const ENERGY_OPTIONS = [
  { id: 'low', label: 'Low (-15%)' },
  { id: 'normal', label: 'Normal' },
  { id: 'peak', label: 'Peak (+Set)' }
];

const INJURY_OPTIONS = ['Knee Pain', 'Back Pain', 'Shoulder Pain', 'Hypertension'];

const WorkoutPersonalizeModal = ({ visible, memberProfile, telemetry, onClose, onSaved }) => {
  const { colors, userContact } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  const { showNotification } = useNotification();
  const [rendered, setRendered] = useState(visible);
  const [saving, setSaving] = useState(false);
  const initialStyleRef = useRef(memberProfile?.trainingStyle || 'balanced');
  const [form, setForm] = useState({
    training_style: 'balanced',
    workout_environment: 'gym',
    session_duration_pref: 'standard',
    readiness_energy: 'normal',
    fitness_level: 5,
    injuries: []
  });

  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const sheetProgress = useRef(new Animated.Value(0)).current;
  const isClosingRef = useRef(false);

  useEffect(() => {
    if (visible && memberProfile) {
      initialStyleRef.current = memberProfile.trainingStyle || 'balanced';
      setForm({
        training_style: memberProfile.trainingStyle || 'balanced',
        workout_environment: memberProfile.environment || 'gym',
        session_duration_pref: memberProfile.sessionDuration || 'standard',
        readiness_energy: memberProfile.readinessEnergy || 'normal',
        fitness_level: memberProfile.fitnessLevel || 5,
        injuries: Array.isArray(memberProfile.injuries) ? memberProfile.injuries : []
      });
    }
  }, [visible, memberProfile]);

  useEffect(() => {
    if (visible) {
      isClosingRef.current = false;
      backdropOpacity.setValue(0);
      sheetProgress.setValue(0);
      setRendered(true);

      let r1 = 0;
      let r2 = 0;
      r1 = requestAnimationFrame(() => {
        r2 = requestAnimationFrame(() => {
          Animated.parallel([
            Animated.timing(backdropOpacity, {
              toValue: 1,
              duration: 280,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: USE_NATIVE_DRIVER,
            }),
            Animated.timing(sheetProgress, {
              toValue: 1,
              duration: 380,
              easing: Easing.bezier(0.16, 1, 0.36, 1),
              useNativeDriver: USE_NATIVE_DRIVER,
            }),
          ]).start();
        });
      });
      return () => {
        if (r1) cancelAnimationFrame(r1);
        if (r2) cancelAnimationFrame(r2);
      };
    } else if (rendered && !isClosingRef.current) {
      animateOut();
    }
  }, [visible]);

  const animateOut = (afterClose) => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 200,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(sheetProgress, {
        toValue: 0,
        duration: 220,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start(() => {
      setRendered(false);
      isClosingRef.current = false;
      if (afterClose) afterClose();
    });
  };

  const handleClose = () => animateOut(() => onClose && onClose());
  const setupDrag = useSwipeToDismiss(handleClose, rendered);

  const toggleInjury = (inj) => {
    setForm(f => ({
      ...f,
      injuries: f.injuries.includes(inj) ? f.injuries.filter(x => x !== inj) : [...f.injuries, inj]
    }));
  };

  if (!rendered) return null;

  const chipStyle = (active) => ({
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radius.full,
    backgroundColor: active ? colors.black : colors.bgSecondary,
    borderWidth: 1,
    borderColor: active ? colors.black : colors.border,
    ...(Platform.OS === 'web' ? { transition: 'all 150ms ease' } : {}),
  });
  const chipText = (active) => ({
    fontSize: 12,
    fontWeight: active ? '700' : '600',
    color: active ? colors.white : colors.textSecondary
  });

  const workoutsCount = memberProfile?.totalWorkouts || 0;
  const streakCount = memberProfile?.streak || 0;
  const toNext = memberProfile?.workoutsToNextLevel || 6;

  return (
    <Modal visible={rendered} animationType="none" transparent={true} onRequestClose={handleClose}>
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
          <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
        </Animated.View>

        <Animated.View
          style={[
            st.modalContent,
            {
              height: '86%',
              maxHeight: '86%',
              width: '100%',
              maxWidth: 480,
              alignSelf: 'center',
              display: 'flex',
              flexDirection: 'column',
              zIndex: 2,
              paddingHorizontal: Spacing.xl,
              paddingTop: 0,
              paddingBottom: 0,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              opacity: sheetProgress.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, 0.94, 1] }),
              transform: [
                { translateY: sheetProgress.interpolate({ inputRange: [0, 1], outputRange: [120, 0] }) },
                { translateY: setupDrag.dragY },
              ],
            },
          ]}
        >
          <View
            {...setupDrag.headerPanHandlers}
            style={Platform.OS === 'web' ? { touchAction: 'pan-x', userSelect: 'none' } : undefined}
          >
            <SheetDragHandle panHandlers={setupDrag.handlePanHandlers} barColor={colors.border} barWidth={38} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.lg }}>
              <View>
                <Text style={{ fontSize: 10, fontWeight: '700', color: colors.textMuted, letterSpacing: 1.4, marginBottom: 2 }}>{t('workout.sessionPreferences')}</Text>
                <Text style={{ fontSize: 22, fontWeight: '800', color: colors.black, letterSpacing: -0.5 }}>{t('workout.trainingSetup')}</Text>
              </View>
              <Pressable onPress={handleClose} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: colors.bgSecondary, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
                <Feather name="x" size={16} color={colors.textSecondary} />
              </Pressable>
            </View>
          </View>

          <ScrollView style={{ flex: 1, minHeight: 0 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: Spacing.xl }}>
            <Text style={[st.targetTitle, { marginBottom: 8 }]}>{t('workout.trainingStyle')}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: Spacing.lg }}>
              {ARCHETYPE_OPTIONS.map(opt => {
                const active = form.training_style === opt.id;
                return (
                  <Pressable key={opt.id} onPress={() => setForm(f => ({ ...f, training_style: opt.id }))} style={chipStyle(active)}>
                    <Text style={chipText(active)}>{t(`workout.styles.${opt.id}`, { defaultValue: opt.label })}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[st.targetTitle, { marginBottom: 8 }]}>{t('workout.equipmentEnvironment')}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: Spacing.lg }}>
              {ENV_OPTIONS.map(opt => {
                const active = form.workout_environment === opt.id;
                return (
                  <Pressable key={opt.id} onPress={() => setForm(f => ({ ...f, workout_environment: opt.id }))} style={chipStyle(active)}>
                    <Text style={chipText(active)}>{t(`workout.envs.${opt.id}`, { defaultValue: opt.label })}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[st.targetTitle, { marginBottom: 8 }]}>{t('workout.durationReadiness')}</Text>
            {(telemetry?.readinessAutoAdjusted || telemetry?.durationAutoAdjusted) && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#FDE68A', paddingHorizontal: 11, paddingVertical: 7, borderRadius: 10, marginBottom: 8 }}>
                <Feather name="activity" size={13} color="#B45309" />
                <Text style={{ fontSize: 11, fontWeight: '700', color: '#92400E', flex: 1 }}>
                  {t('workout.recoveryTunedBanner')}
                </Text>
              </View>
            )}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
              {DURATION_OPTIONS.map(opt => {
                const active = form.session_duration_pref === opt.id;
                return (
                  <Pressable key={opt.id} onPress={() => setForm(f => ({ ...f, session_duration_pref: opt.id }))} style={chipStyle(active)}>
                    <Text style={chipText(active)}>{t(`workout.durations.${opt.id}`, { defaultValue: opt.label })}</Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: Spacing.lg }}>
              {ENERGY_OPTIONS.map(opt => {
                const active = form.readiness_energy === opt.id;
                return (
                  <Pressable key={opt.id} onPress={() => setForm(f => ({ ...f, readiness_energy: opt.id }))} style={chipStyle(active)}>
                    <Text style={chipText(active)}>{t(`workout.energies.${opt.id}`, { defaultValue: opt.label })}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[st.targetTitle, { marginBottom: 8 }]}>{t('workout.fitnessLevel')} ({form.fitness_level} / 10)</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.bgSecondary, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, marginBottom: 10, borderWidth: 1, borderColor: colors.border }}>
              <Feather name="trending-up" size={14} color={colors.black} />
              <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textSecondary, flex: 1 }}>
                {t('workout.autoTracked')} {workoutsCount} {t('workout.workoutsCount')} · {streakCount}{t('workout.dStreak')} · {toNext} {t('workout.toLevel')} {Math.min(10, form.fitness_level + 1)}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 6, marginBottom: Spacing.lg, flexWrap: 'wrap' }}>
              {[2, 4, 5, 7, 9].map(lvl => {
                const active = form.fitness_level === lvl;
                return (
                  <Pressable key={lvl} onPress={() => setForm(f => ({ ...f, fitness_level: lvl }))} style={chipStyle(active)}>
                    <Text style={chipText(active)}>
                      {t(`workout.tierChoices.${lvl}`)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[st.targetTitle, { marginBottom: 8 }]}>{t('workout.injuryGuards')}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {INJURY_OPTIONS.map(inj => {
                const active = form.injuries.includes(inj);
                return (
                  <Pressable key={inj} onPress={() => toggleInjury(inj)} style={chipStyle(active)}>
                    <Text style={chipText(active)}>{t(`workout.injuries.${inj}`, { defaultValue: inj })}</Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <View style={{ paddingTop: Spacing.sm, paddingBottom: Platform.OS === 'ios' ? 28 : Spacing.md, borderTopWidth: 1, borderColor: colors.border, backgroundColor: colors.white }}>
            <HaiilButton
              title={saving ? t('workout.personalizingWorkout') : t('workout.applyRegenerate')}
              disabled={saving}
              onPress={async () => {
                setSaving(true);
                try {
                  const contact = userContact || await AsyncStorage.getItem('@haiil_user_contact');
                  if (!contact) return;
                  const res = await fetchWithFailover(`/members/mobile-profile/${encodeURIComponent(contact)}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      training_style: form.training_style,
                      workout_environment: form.workout_environment,
                      session_duration_pref: form.session_duration_pref,
                      readiness_energy: form.readiness_energy,
                      fitness_level: form.fitness_level,
                      injuries: form.injuries
                    })
                  });
                  const saveData = res.ok ? await res.json().catch(() => ({})) : {};
                  await AsyncStorage.removeItem('@haiil_workout_today');
                  showNotification(t('workout.workoutPersonalized'), t('workout.workoutPersonalizedMsg'), 'success');
                  if (onSaved) await onSaved({
                    ...saveData,
                    styleChanged: saveData.styleChanged ?? (initialStyleRef.current !== form.training_style),
                    newStyle: saveData.newStyle || form.training_style,
                    prevStyle: saveData.prevStyle || initialStyleRef.current,
                  });
                  handleClose();
                } catch (e) {
                  showNotification(t('common.error'), t('workout.setupUpdateError'), 'error');
                } finally {
                  setSaving(false);
                }
              }}
            />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

// ── Early Terminate Workout Bottom Sheet ─────────────────────────────────
const TerminateWorkoutModal = ({ visible, exercisesDoneCount, setsDoneCount, onConfirm, onClose }) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const [reason, setReason] = useState('tired');
  const drag = useSwipeToDismiss(onClose, visible);

  useEffect(() => {
    if (visible) setReason('tired');
  }, [visible]);

  if (!visible) return null;

  const REASONS = [
    { id: 'tired', label: t('workout.reasonTired'), icon: 'battery' },
    { id: 'time', label: t('workout.reasonTime'), icon: 'clock' },
    { id: 'discomfort', label: t('workout.reasonDiscomfort'), icon: 'shield' },
  ];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(12, 14, 18, 0.45)' }}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <Animated.View style={{
          backgroundColor: colors.white,
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          paddingHorizontal: Spacing.xl,
          paddingBottom: Platform.OS === 'ios' ? 34 : Spacing.xl,
          maxWidth: 460,
          width: '100%',
          alignSelf: 'center',
          transform: [{ translateY: drag.dragY }],
        }}>
          <View {...drag.headerPanHandlers} style={Platform.OS === 'web' ? { touchAction: 'pan-x', userSelect: 'none' } : undefined}>
            <SheetDragHandle panHandlers={drag.handlePanHandlers} barColor={colors.border} barWidth={38} />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <Text style={{ fontSize: 21, fontWeight: '800', color: colors.black, letterSpacing: -0.4 }}>
                {t('workout.terminateTitle')}
              </Text>
              <Pressable onPress={onClose} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.bgSecondary, alignItems: 'center', justifyContent: 'center' }}>
                <Feather name="x" size={16} color={colors.textSecondary} />
              </Pressable>
            </View>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#A7F3D0', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 12 }}>
            <Ionicons name="flame" size={16} color="#059669" />
            <Text style={{ flex: 1, fontSize: 12, fontWeight: '700', color: '#065F46' }}>
              {t('workout.progressSoFar', { exercises: exercisesDoneCount, sets: setsDoneCount })}
            </Text>
          </View>

          <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 19, marginBottom: Spacing.md }}>
            {t('workout.terminateSub')}
          </Text>

          <Text style={{ fontSize: 10, fontWeight: '800', color: colors.textMuted, letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 8 }}>
            {t('workout.whyStopping')}
          </Text>
          <View style={{ gap: 8, marginBottom: Spacing.xl }}>
            {REASONS.map((r) => {
              const active = reason === r.id;
              return (
                <Pressable
                  key={r.id}
                  onPress={() => setReason(r.id)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                    borderRadius: 14,
                    borderWidth: 1.5,
                    borderColor: active ? '#111318' : colors.border,
                    backgroundColor: active ? '#111318' : colors.bgSecondary,
                  }}
                >
                  <Feather name={r.icon} size={15} color={active ? '#FFFFFF' : colors.textSecondary} />
                  <Text style={{ flex: 1, fontSize: 13, fontWeight: '700', color: active ? '#FFFFFF' : colors.black }}>
                    {r.label}
                  </Text>
                  {active && <Feather name="check" size={15} color="#34D399" />}
                </Pressable>
              );
            })}
          </View>

          <HaiilButton
            title={t('workout.saveAndEndWorkout')}
            variant="danger"
            onPress={() => onConfirm(reason)}
          />
          <Pressable onPress={onClose} style={{ alignItems: 'center', paddingTop: 14, paddingBottom: 4 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textMuted }}>
              {t('workout.keepTraining')}
            </Text>
          </Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
};

// ── Training Style Changed -> Ask to Review & Update Whole Week Schedule ──
const StyleScheduleConfirmModal = ({ visible, styleId, onConfirmCompare, onKeepCurrent }) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const drag = useSwipeToDismiss(onKeepCurrent, visible);

  if (!visible) return null;

  const styleLabel = t(`workout.styles.${styleId || 'balanced'}`, { defaultValue: styleId || 'Balanced' });

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onKeepCurrent}>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(12, 14, 18, 0.48)', padding: Spacing.lg }}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onKeepCurrent} />
        <Animated.View style={{
          width: '100%',
          maxWidth: 360,
          backgroundColor: colors.white,
          borderRadius: 24,
          padding: Spacing.xl,
          ...Shadow.xl,
          transform: [{ translateY: drag.dragY }],
        }}>
          <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: '#EFF6FF', alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: Spacing.md }}>
            <Feather name="calendar" size={22} color="#2563EB" />
          </View>
          <Text style={{ fontSize: 19, fontWeight: '800', color: colors.black, textAlign: 'center', marginBottom: 8, letterSpacing: -0.3 }}>
            {t('workout.updateWeeklyScheduleTitle')}
          </Text>
          <Text style={{ fontSize: 13, color: colors.textSecondary, textAlign: 'center', lineHeight: 20, marginBottom: Spacing.xl }}>
            {t('workout.updateWeeklyScheduleMsg', { style: styleLabel })}
          </Text>

          <HaiilButton
            title={t('workout.reviewWeeklyPlan')}
            onPress={onConfirmCompare}
          />
          <Pressable onPress={onKeepCurrent} style={{ alignItems: 'center', paddingTop: 14, paddingBottom: 2 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textMuted }}>
              {t('workout.keepCurrentWeek')}
            </Text>
          </Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
};

const ADAPTATION_META = {
  danger: { accent: '#DC2626', tint: '#FEE2E2', softDark: 'rgba(220,38,38,0.2)', icon: 'alert-circle' },
  warning: { accent: '#D97706', tint: '#FEF3C7', softDark: 'rgba(245,158,11,0.2)', icon: 'shield' },
  info: { accent: '#0EA5E9', tint: '#E0F2FE', softDark: 'rgba(14,165,233,0.2)', icon: 'refresh-cw' },
  fasting: { accent: '#4F46E5', tint: '#EEF2FF', softDark: 'rgba(99,102,241,0.2)', icon: 'moon' },
  normal: { accent: '#059669', tint: '#ECFDF5', softDark: 'rgba(16,185,129,0.2)', icon: 'activity' },
};

// ── Cool Adaptation Details Modal ────────────────────────────────────────
const AdaptationModal = ({ visible, adaptation, onClose, onOpenSetup }) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const [rendered, setRendered] = useState(visible);
  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const sheetProgress = useRef(new Animated.Value(0)).current;
  const isClosingRef = useRef(false);

  useEffect(() => {
    if (visible && adaptation?.active) {
      isClosingRef.current = false;
      backdropOpacity.setValue(0);
      sheetProgress.setValue(0);
      setRendered(true);

      let r1 = 0;
      let r2 = 0;
      r1 = requestAnimationFrame(() => {
        r2 = requestAnimationFrame(() => {
          Animated.parallel([
            Animated.timing(backdropOpacity, {
              toValue: 1,
              duration: 280,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: USE_NATIVE_DRIVER,
            }),
            Animated.timing(sheetProgress, {
              toValue: 1,
              duration: 380,
              easing: Easing.bezier(0.16, 1, 0.36, 1),
              useNativeDriver: USE_NATIVE_DRIVER,
            }),
          ]).start();
        });
      });
      return () => {
        if (r1) cancelAnimationFrame(r1);
        if (r2) cancelAnimationFrame(r2);
      };
    } else if (rendered && !isClosingRef.current) {
      animateOut();
    }
  }, [visible]);

  const animateOut = (afterClose) => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 200,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(sheetProgress, {
        toValue: 0,
        duration: 220,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start(() => {
      setRendered(false);
      isClosingRef.current = false;
      if (afterClose) afterClose();
    });
  };

  const adaptDrag = useSwipeToDismiss(() => animateOut(onClose), rendered);

  if (!rendered || !adaptation?.active) return null;

  const meta = ADAPTATION_META[adaptation?.severity] || ADAPTATION_META.warning;
  const cleanHeadline = stripLeadingIcons(adaptation?.headline || '');

  return (
    <Modal visible={rendered} animationType="none" transparent onRequestClose={() => animateOut(onClose)}>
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
          <Pressable style={StyleSheet.absoluteFill} onPress={() => animateOut(onClose)} />
        </Animated.View>

        <Animated.View
          style={{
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
            opacity: sheetProgress.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, 0.95, 1] }),
            transform: [
              { translateY: sheetProgress.interpolate({ inputRange: [0, 1], outputRange: [110, 0] }) },
              { scale: sheetProgress.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] }) },
              { translateY: adaptDrag.dragY },
            ],
          }}
        >
          <SheetDragHandle panHandlers={adaptDrag.handlePanHandlers} barColor={colors.border} barWidth={38} />

          {/* Obsidian Protocol Crest */}
          <View
            {...adaptDrag.headerPanHandlers}
            style={[
              { backgroundColor: '#111318', borderRadius: 20, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
              Platform.OS === 'web' ? { touchAction: 'pan-x', userSelect: 'none' } : null,
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: meta.softDark, alignItems: 'center', justifyContent: 'center' }}>
                  <Feather name={meta.icon} size={17} color={meta.accent} />
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, flex: 1 }}>
                  {Array.from(new Set([...(adaptation.badges || []), ...(adaptation.safetyGuards || [])])).map((b, idx) => (
                    <View key={idx} style={{ backgroundColor: 'rgba(255,255,255,0.1)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radius.full }}>
                      <Text style={{ fontSize: 9, fontWeight: '800', color: '#FFFFFF', letterSpacing: 0.9, textTransform: 'uppercase' }}>
                        {stripLeadingIcons(b)}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
              <Pressable onPress={() => animateOut(onClose)} style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' }}>
                <Feather name="x" size={14} color="#FFFFFF" />
              </Pressable>
            </View>
            <Text style={{ fontSize: 18, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.3 }}>
              {cleanHeadline || adaptation.headline}
            </Text>
            <Text style={{ fontSize: 11, fontWeight: '600', color: 'rgba(255,255,255,0.58)', marginTop: 3 }}>
              {t('workout.adaptationSub')}
            </Text>
          </View>

          {/* Explanation */}
          <View style={{ backgroundColor: colors.bgSecondary, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: colors.border, marginBottom: 12 }}>
            <Text style={{ fontSize: 10, fontWeight: '700', color: colors.textMuted, letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 5 }}>
              {t('workout.coachRationale')}
            </Text>
            <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 19 }}>
              {adaptation.summary}
            </Text>
          </View>

          {/* Active Calibrations */}
          {adaptation.adjustments?.length > 0 && (
            <View style={{ marginBottom: 12 }}>
              <Text style={{ fontSize: 10, fontWeight: '700', color: colors.textMuted, letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 8 }}>
                {t('workout.sessionCalibrations')}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {adaptation.adjustments.map((adj, idx) => (
                  <View key={idx} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.white, paddingHorizontal: 11, paddingVertical: 6, borderRadius: Radius.full, borderWidth: 1, borderColor: colors.border }}>
                    <Feather name="check" size={12} color={meta.accent} />
                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.black }}>{adj}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Timing & Hydration Guidance */}
          {adaptation.timingAdvice && (
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 9, backgroundColor: colors.bgSecondary, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.border, marginBottom: 14 }}>
              <Feather name="clock" size={14} color={meta.accent} style={{ marginTop: 2 }} />
              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary, flex: 1, lineHeight: 17 }}>
                {stripLeadingIcons(adaptation.timingAdvice)}
              </Text>
            </View>
          )}

          <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
            <Pressable
              onPress={() => animateOut(() => { onClose && onClose(); onOpenSetup && onOpenSetup(); })}
              style={({ pressed }) => ({
                flex: 0.9,
                height: 50,
                borderRadius: Radius.full,
                backgroundColor: colors.bgSecondary,
                borderWidth: 1,
                borderColor: colors.border,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <Text style={{ fontSize: 13, fontWeight: '700', color: colors.black }}>{t('workout.adjustSetup')}</Text>
            </Pressable>
            <Pressable
              onPress={() => animateOut(onClose)}
              style={({ pressed }) => ({
                flex: 1.4,
                height: 50,
                borderRadius: Radius.full,
                backgroundColor: '#111318',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.9 : 1,
              })}
            >
              <Text style={{ fontSize: 13, fontWeight: '800', color: '#FFFFFF', letterSpacing: 0.3 }}>{t('common.gotIt')}</Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const isBackMuscle = (m) => /back|lat|trap|glute|hamstring|calf|calves/i.test(String(m || ''));
const ANATOMY_STAGE_W = 148;

// ── Exercise History Studio View ─────────────────────────────────────────
const formatHistoryTimestamp = (isoStr, isTodayFlag = false, todayPrefix = 'Today') => {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '';
  const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (isTodayFlag) return `${todayPrefix} · ${timeStr}`;
  const dateStr = d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  return `${dateStr} · ${timeStr}`;
};

const WorkoutHistoryView = ({ userContact, workout, onBack }) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const [historyData, setHistoryData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedMuscle, setSelectedMuscle] = useState('All');
  const [selectedEx, setSelectedEx] = useState(null);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const loadHistory = async () => {
    const contact = userContact || await AsyncStorage.getItem('@haiil_user_contact');
    if (!contact) {
      setHistoryData({ summary: {}, sessions: [] });
      setLoading(false);
      return;
    }
    const cacheKey = `@haiil_workout_history_${contact}`;
    let hasCached = false;
    try {
      const cachedRaw = await AsyncStorage.getItem(cacheKey);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw);
        if (parsed && Array.isArray(parsed.sessions)) {
          setHistoryData(parsed);
          hasCached = true;
          setLoading(false);
        }
      }
    } catch { }

    try {
      if (!hasCached) setLoading(true);
      const res = await fetchWithFailover(`/workout-ai/history?contact=${encodeURIComponent(contact)}`, {
        headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache', Expires: '0' },
      });
      if (res.ok) {
        const json = await res.json();
        setHistoryData(json);
        AsyncStorage.setItem(cacheKey, JSON.stringify(json)).catch(() => { });
      } else if (!hasCached) {
        setHistoryData({ summary: {}, sessions: [] });
      }
    } catch (err) {
      console.warn('History load offline fallback:', err.message);
      if (!hasCached) setHistoryData({ summary: {}, sessions: [] });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
    fadeAnim.setValue(0);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 280,
      easing: Easing.bezier(0.16, 1, 0.36, 1),
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }, [userContact]);

  const sessions = historyData?.sessions || [];
  const summary = historyData?.summary || {};
  const fitnessLevel = summary.fitnessLevel ?? workout?.memberProfile?.fitnessLevel ?? 4;
  const streak = summary.streak ?? workout?.memberProfile?.streak ?? 0;
  const rankName = fitnessLevel >= 9
    ? t('workout.ranks.elite')
    : fitnessLevel >= 7
      ? t('workout.ranks.vanguard')
      : fitnessLevel >= 5
        ? t('workout.ranks.contender')
        : fitnessLevel >= 3
          ? t('workout.ranks.challenger')
          : t('workout.ranks.foundation');

  const muscleOptions = ['All', ...Array.from(new Set(sessions.flatMap(s => s.muscleGroups || [])))];
  const filteredSessions = selectedMuscle === 'All'
    ? sessions
    : sessions.filter(s => (s.muscleGroups || []).includes(selectedMuscle));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bgSecondary }}>
      <ExerciseModal exercise={selectedEx} visible={!!selectedEx} onClose={() => setSelectedEx(null)} />

      {/* Crisp Executive History Header */}
      <View style={{
        backgroundColor: colors.white,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
        paddingHorizontal: Spacing.lg,
        paddingVertical: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}>
        <Pressable
          onPress={onBack}
          style={({ pressed }) => ({
            width: 38,
            height: 38,
            borderRadius: 19,
            backgroundColor: colors.bgSecondary,
            borderWidth: 1,
            borderColor: colors.border,
            alignItems: 'center',
            justifyContent: 'center',
            transform: [{ scale: pressed ? 0.94 : 1 }],
          })}
        >
          <Feather name="arrow-left" size={17} color="#111318" />
        </Pressable>

        <View style={{ alignItems: 'center' }}>
          <Text style={{
            fontSize: 9,
            fontWeight: '800',
            letterSpacing: 1.4,
            color: colors.textMuted,
            textTransform: 'uppercase',
            marginBottom: 1,
          }}>
            {t('workout.trainingArchive')}
          </Text>
          <Text style={{ fontSize: 16, fontWeight: '800', color: '#111318', letterSpacing: -0.3 }}>
            {t('workout.exerciseHistory')}
          </Text>
        </View>

        <View style={{
          backgroundColor: '#111318',
          paddingHorizontal: 10,
          paddingVertical: 5,
          borderRadius: Radius.full,
        }}>
          <Text style={{
            fontSize: 11,
            fontWeight: '800',
            color: colors.white,
            fontVariant: ['tabular-nums'],
          }}>
            {sessions.length} {sessions.length === 1 ? t('workout.logSingular') : t('workout.logPlural')}
          </Text>
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, paddingBottom: 128 }}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View style={{ opacity: fadeAnim }}>
          {/* Obsidian Summary Telemetry Deck */}
          <View style={{
            backgroundColor: '#111318',
            borderRadius: 22,
            padding: 16,
            marginBottom: Spacing.md,
          }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
                <View style={{
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  backgroundColor: 'rgba(16, 185, 129, 0.18)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                  <Ionicons name="trophy" size={14} color="#34D399" />
                </View>
                <View>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: colors.white }}>
                    {t('workout.level')} {fitnessLevel} · {rankName}
                  </Text>
                  <Text style={{ fontSize: 10, fontWeight: '600', color: 'rgba(255,255,255,0.55)', marginTop: 1 }}>
                    {t('workout.verifiedTelemetry')}
                  </Text>
                </View>
              </View>

              <View style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                backgroundColor: 'rgba(245, 158, 11, 0.16)',
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: Radius.full,
              }}>
                <Ionicons name="flame" size={12} color="#FBBF24" />
                <Text style={{ fontSize: 11, fontWeight: '800', color: '#FBBF24', fontVariant: ['tabular-nums'] }}>
                  {t('workout.streakDaysLabel', { count: streak })}
                </Text>
              </View>
            </View>

            <View style={{
              flexDirection: 'row',
              alignItems: 'center',
              borderTopWidth: 1,
              borderTopColor: 'rgba(255,255,255,0.10)',
              marginTop: 14,
              paddingTop: 12,
            }}>
              {[
                { val: summary.totalWorkouts ?? sessions.length, label: t('workout.sessions') },
                { val: summary.totalExercises ?? 0, label: t('workout.exercisesLabel') },
                { val: `${summary.totalMinutes ?? 0}${t('common.minShort')}`, label: t('workout.activeTime') },
                { val: summary.totalCalories ?? 0, label: t('workout.kcalBurned') },
              ].map((stat, idx) => (
                <View
                  key={stat.label}
                  style={{
                    flex: 1,
                    alignItems: 'center',
                    borderRightWidth: idx < 3 ? 1 : 0,
                    borderRightColor: 'rgba(255,255,255,0.10)',
                  }}
                >
                  <Text style={{ fontSize: 16, fontWeight: '800', color: colors.white, fontVariant: ['tabular-nums'] }}>
                    {stat.val}
                  </Text>
                  <Text style={{
                    fontSize: 9,
                    fontWeight: '700',
                    color: 'rgba(255,255,255,0.5)',
                    textTransform: 'uppercase',
                    letterSpacing: 0.7,
                    marginTop: 2,
                  }}>
                    {stat.label}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          {/* Dynamic Muscle Filter Pills */}
          {muscleOptions.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginBottom: 14 }}
              contentContainerStyle={{ gap: 7 }}
            >
              {muscleOptions.map((m) => {
                const isActive = selectedMuscle === m;
                return (
                  <Pressable
                    key={m}
                    onPress={() => setSelectedMuscle(m)}
                    style={({ pressed }) => ({
                      paddingHorizontal: 13,
                      paddingVertical: 7,
                      borderRadius: Radius.full,
                      backgroundColor: isActive ? '#111318' : colors.white,
                      borderWidth: 1,
                      borderColor: isActive ? '#111318' : colors.border,
                      opacity: pressed ? 0.85 : 1,
                    })}
                  >
                    <Text style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: isActive ? colors.white : colors.textSecondary,
                    }}>
                      {m === 'All' ? t('common.all') : t(`workout.muscles.${m}`, { defaultValue: m })}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}

          {/* Session Archive Content */}
          {loading ? (
            <View style={{
              backgroundColor: colors.white,
              borderRadius: 22,
              borderWidth: 1,
              borderColor: colors.border,
              padding: 32,
              alignItems: 'center',
            }}>
              <ActivityIndicator size="small" color="#111318" />
              <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textMuted, marginTop: 10 }}>
                {t('workout.loadingHistory')}
              </Text>
            </View>
          ) : filteredSessions.length === 0 ? (
            <View style={{
              backgroundColor: colors.white,
              borderRadius: 22,
              borderWidth: 1,
              borderColor: colors.border,
              padding: 28,
              alignItems: 'center',
            }}>
              <View style={{
                width: 52,
                height: 52,
                borderRadius: 26,
                backgroundColor: colors.bgSecondary,
                borderWidth: 1,
                borderColor: colors.border,
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 12,
              }}>
                <Feather name="clock" size={22} color="#111318" />
              </View>
              <Text style={{ fontSize: 17, fontWeight: '800', color: '#111318', marginBottom: 4 }}>
                {t('workout.noCompletedSessions')}
              </Text>
              <Text style={{ fontSize: 13, color: colors.textMuted, textAlign: 'center', lineHeight: 18, marginBottom: 18 }}>
                {t('workout.noCompletedSessionsSub')}
              </Text>
              <Pressable
                onPress={onBack}
                style={({ pressed }) => ({
                  height: 44,
                  paddingHorizontal: 22,
                  borderRadius: Radius.full,
                  backgroundColor: '#111318',
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: pressed ? 0.9 : 1,
                })}
              >
                <Text style={{ fontSize: 12, fontWeight: '800', color: colors.white, letterSpacing: 0.8, textTransform: 'uppercase' }}>
                  {t('workout.backToTodaysPlan')}
                </Text>
              </Pressable>
            </View>
          ) : (
            filteredSessions.map((sess) => (
              <View
                key={sess.id}
                style={{
                  backgroundColor: colors.white,
                  borderRadius: 22,
                  borderWidth: 1,
                  borderColor: colors.border,
                  overflow: 'hidden',
                  marginBottom: 14,
                }}
              >
                {/* Session Header Band */}
                <View style={{ padding: 15, paddingBottom: 13 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                    {sess.sessionStatus === 'terminated' ? (
                      <View style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                        backgroundColor: '#FEF3C7',
                        paddingHorizontal: 9,
                        paddingVertical: 4,
                        borderRadius: Radius.full,
                      }}>
                        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#D97706' }} />
                        <Text style={{ fontSize: 9, fontWeight: '800', color: '#B45309', letterSpacing: 0.8, textTransform: 'uppercase' }}>
                          {t('workout.endedEarlyTag')} · {sess.completionRate || 50}%
                        </Text>
                      </View>
                    ) : sess.isToday ? (
                      <View style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                        backgroundColor: '#ECFDF5',
                        paddingHorizontal: 9,
                        paddingVertical: 4,
                        borderRadius: Radius.full,
                      }}>
                        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#10B981' }} />
                        <Text style={{ fontSize: 9, fontWeight: '800', color: '#059669', letterSpacing: 0.8, textTransform: 'uppercase' }}>
                          {t('workout.completedTodayBadge')}
                        </Text>
                      </View>
                    ) : (
                      <View style={{
                        backgroundColor: colors.bgSecondary,
                        borderWidth: 1,
                        borderColor: colors.border,
                        paddingHorizontal: 9,
                        paddingVertical: 4,
                        borderRadius: Radius.full,
                      }}>
                        <Text style={{ fontSize: 10, fontWeight: '700', color: colors.textSecondary }}>
                          {formatHistoryTimestamp(sess.loggedAt, false)}
                        </Text>
                      </View>
                    )}

                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted, fontVariant: ['tabular-nums'] }}>
                        {sess.totalMinutes}{t('common.minShort')} · {sess.totalCalories} {t('common.kcal')}
                      </Text>
                    </View>
                  </View>

                  <Text style={{ fontSize: 18, fontWeight: '800', color: '#111318', letterSpacing: -0.4 }}>
                    {sess.title}
                  </Text>
                  <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textMuted, marginTop: 2 }}>
                    {formatHistoryTimestamp(sess.loggedAt, sess.isToday, t('workout.todayTimePrefix'))} · {t('workout.exercisesCount', { count: sess.totalExercises })} · {t('workout.setsCount', { count: sess.totalSets })}
                  </Text>
                </View>

                {/* Logged Exercises inside Session */}
                {(sess.exercises || []).map((ex, idx) => {
                  const shortWeight = String(ex.weight || t('workout.bodyweight')).replace(' (each hand)', '/ea');
                  const isWeighted = /\d+(?:\.\d+)?\s*kg/i.test(String(ex.weight || ''));
                  return (
                    <Pressable
                      key={ex.logId || `${sess.id}_${idx}`}
                      onPress={() => setSelectedEx(ex)}
                      style={({ pressed }) => ({
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 11,
                        paddingHorizontal: 14,
                        paddingVertical: 11,
                        borderTopWidth: 1,
                        borderTopColor: colors.border,
                        backgroundColor: pressed ? colors.bgSecondary : colors.white,
                      })}
                    >
                      <View style={{
                        borderRadius: 14,
                        overflow: 'hidden',
                        borderWidth: 1,
                        borderColor: colors.border,
                        backgroundColor: colors.white,
                      }}>
                        <ExerciseThumbnail exercise={ex} size={46} />
                      </View>

                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                          <View style={{
                            paddingHorizontal: 6,
                            paddingVertical: 1,
                            borderRadius: Radius.full,
                            backgroundColor: '#ECFDF5',
                          }}>
                            <Text style={{ fontSize: 8, fontWeight: '800', color: '#059669' }}>
                              ✓ {String(idx + 1).padStart(2, '0')}
                            </Text>
                          </View>
                          <Text style={{ fontSize: 9, fontWeight: '800', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.8 }}>
                            {t(`workout.muscles.${ex.muscleGroup}`, { defaultValue: ex.muscleGroup })}
                          </Text>
                        </View>

                        <Text style={{ fontSize: 14, fontWeight: '700', color: '#111318' }} numberOfLines={1}>
                          {ex.name}
                        </Text>

                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 5 }}>
                          <View style={{
                            paddingHorizontal: 8,
                            paddingVertical: 2.5,
                            borderRadius: 8,
                            backgroundColor: colors.bgSecondary,
                            borderWidth: 1,
                            borderColor: colors.border,
                          }}>
                            <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textSecondary, fontVariant: ['tabular-nums'] }}>
                              {ex.sets} × {ex.reps}
                            </Text>
                          </View>
                          <View style={{
                            paddingHorizontal: 8,
                            paddingVertical: 2.5,
                            borderRadius: 8,
                            backgroundColor: isWeighted ? '#FEF3C7' : colors.bgSecondary,
                            borderWidth: 1,
                            borderColor: isWeighted ? '#FDE68A' : colors.border,
                          }}>
                            <Text style={{ fontSize: 11, fontWeight: '700', color: isWeighted ? '#B45309' : '#111318' }}>
                              {shortWeight}
                            </Text>
                          </View>
                        </View>
                      </View>

                      <Feather name="chevron-right" size={15} color={colors.textMuted} />
                    </Pressable>
                  );
                })}
              </View>
            ))
          )}
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
};

// ── Workout Overview ─────────────────────────────────────────────────────
const WorkoutOverview = ({
  workout,
  onStart,
  onOpenHistory,
  onRefreshWorkout,
  hasStarted = false,
  activeExIdx = 0,
  activeSetNum = 1,
}) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const [selectedEx, setSelectedEx] = useState(null);
  const [setupVisible, setSetupVisible] = useState(false);
  const [adaptationVisible, setAdaptationVisible] = useState(false);
  const exercisesList = workout?.exercises || [];
  const musclesList = workout?.muscleGroups || [];
  const [focusedMuscle, setFocusedMuscle] = useState(null);
  const [activeSideIdx, setActiveSideIdx] = useState(() => (isBackMuscle(musclesList[0]) ? 1 : 0));
  const entrance = useRef(new Animated.Value(0)).current;
  const xpBarAnim = useRef(new Animated.Value(0)).current;
  const mapPulse = useRef(new Animated.Value(1)).current;
  const scrollX = useRef(new Animated.Value((isBackMuscle(musclesList[0]) ? 1 : 0) * ANATOMY_STAGE_W)).current;
  const anatomyScrollRef = useRef(null);
  const didInitAnatomyRef = useRef(false);
  const lastScrollXRef = useRef((isBackMuscle(musclesList[0]) ? 1 : 0) * ANATOMY_STAGE_W);
  const anatomyDragRef = useRef({ active: false, startX: 0, startScrollX: 0 });

  const triggerMapPulse = () => {
    mapPulse.setValue(0.94);
    Animated.timing(mapPulse, {
      toValue: 1,
      duration: 220,
      easing: Easing.bezier(0.22, 1, 0.36, 1),
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  };

  const scrollToSide = (pageIdx, animated = true) => {
    const clamped = pageIdx === 1 ? 1 : 0;
    const targetX = clamped * ANATOMY_STAGE_W;
    setActiveSideIdx(clamped);
    lastScrollXRef.current = targetX;
    if (anatomyScrollRef.current) {
      anatomyScrollRef.current.scrollTo({ x: targetX, animated });
    }
    if (!animated) {
      scrollX.setValue(targetX);
    }
  };

  const handleSelectMuscle = (m) => {
    const next = focusedMuscle === m ? null : m;
    setFocusedMuscle(next);
    const refMuscle = next || musclesList[0];
    scrollToSide(isBackMuscle(refMuscle) ? 1 : 0, true);
    triggerMapPulse();
  };

  const handleAnatomyScroll = (e) => {
    const x = Math.max(0, Math.min(ANATOMY_STAGE_W, e?.nativeEvent?.contentOffset?.x || 0));
    lastScrollXRef.current = x;
    const nextIdx = x >= ANATOMY_STAGE_W * 0.5 ? 1 : 0;
    if (nextIdx !== activeSideIdx) setActiveSideIdx(nextIdx);
  };

  const handleAnatomyMouseDown = (e) => {
    if (Platform.OS !== 'web' || e.button !== 0) return;
    anatomyDragRef.current = {
      active: true,
      startX: e.clientX,
      startScrollX: lastScrollXRef.current,
    };

    const onMove = (ev) => {
      if (!anatomyDragRef.current.active) return;
      const dx = ev.clientX - anatomyDragRef.current.startX;
      const targetX = Math.max(0, Math.min(ANATOMY_STAGE_W, anatomyDragRef.current.startScrollX - dx));
      lastScrollXRef.current = targetX;
      scrollX.setValue(targetX);
      if (anatomyScrollRef.current) {
        anatomyScrollRef.current.scrollTo({ x: targetX, animated: false });
      }
      const nextIdx = targetX >= ANATOMY_STAGE_W * 0.5 ? 1 : 0;
      setActiveSideIdx(nextIdx);
    };

    const onUp = () => {
      anatomyDragRef.current.active = false;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      const snapIdx = lastScrollXRef.current >= ANATOMY_STAGE_W * 0.5 ? 1 : 0;
      scrollToSide(snapIdx, true);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const fitnessLevel = workout?.memberProfile?.fitnessLevel || 4;
  const streak = workout?.memberProfile?.streak || 0;
  const totalWorkouts = workout?.memberProfile?.totalWorkouts || 0;
  const toNext = workout?.memberProfile?.workoutsToNextLevel || 6;
  const nextLevel = Math.min(10, fitnessLevel + 1);
  const rankName = fitnessLevel >= 9
    ? t('workout.ranks.elite')
    : fitnessLevel >= 7
      ? t('workout.ranks.vanguard')
      : fitnessLevel >= 5
        ? t('workout.ranks.contender')
        : fitnessLevel >= 3
          ? t('workout.ranks.challenger')
          : t('workout.ranks.foundation');
  const progressPct = fitnessLevel >= 10
    ? 100
    : Math.max(12, Math.min(94, Math.round(((6 - Math.min(5, toNext)) / 6) * 100)));
  const sessionXp = Math.max(30, exercisesList.length * 25 + (streak > 0 ? 15 : 0));
  const xpPerMove = Math.max(10, Math.round(sessionXp / Math.max(1, exercisesList.length)));

  useEffect(() => {
    setFocusedMuscle(null);
    didInitAnatomyRef.current = false;
    const initPage = isBackMuscle(musclesList[0]) ? 1 : 0;
    scrollToSide(initPage, false);
    entrance.setValue(0);
    xpBarAnim.setValue(0);
    let r1 = 0;
    r1 = requestAnimationFrame(() => {
      Animated.parallel([
        Animated.timing(entrance, {
          toValue: 1,
          duration: 420,
          easing: Easing.bezier(0.16, 1, 0.36, 1),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(xpBarAnim, {
          toValue: progressPct,
          duration: 750,
          easing: Easing.bezier(0.16, 1, 0.36, 1),
          useNativeDriver: false,
        }),
      ]).start();
    });
    return () => { if (r1) cancelAnimationFrame(r1); };
  }, [workout?.id, progressPct]);

  const activeMeta = ADAPTATION_META[workout?.adaptation?.severity] || ADAPTATION_META.warning;
  const cleanHeadline = stripLeadingIcons(workout?.adaptation?.headline || '');
  const mapMuscles = focusedMuscle ? [focusedMuscle] : musclesList;
  const completedToday = Boolean(workout?.completedToday);
  const showCompletedState = completedToday && !hasStarted;
  const currentExIdx = hasStarted
    ? Math.max(0, Math.min(activeExIdx, Math.max(0, exercisesList.length - 1)))
    : 0;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bgSecondary }}>
      <ExerciseModal exercise={selectedEx} visible={!!selectedEx} onClose={() => setSelectedEx(null)} />
      <AdaptationModal
        visible={adaptationVisible}
        adaptation={workout?.adaptation}
        onClose={() => setAdaptationVisible(false)}
        onOpenSetup={() => setSetupVisible(true)}
      />
      <WorkoutPersonalizeModal
        visible={setupVisible}
        memberProfile={workout?.memberProfile}
        telemetry={workout?.telemetry}
        onClose={() => setSetupVisible(false)}
        onSaved={onRefreshWorkout}
      />
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.bgSecondary }}
        contentContainerStyle={{ paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, paddingBottom: 140 }}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          style={{
            opacity: entrance,
            transform: [{ translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
          }}
        >
          {/* Formal Editorial Header + Live Streak & Utility Actions */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, gap: 10 }}>
            <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#10B981', flexShrink: 0 }} />
              <Text
                style={{
                  flexShrink: 1,
                  fontSize: 10,
                  fontWeight: '700',
                  color: (hasStarted || showCompletedState) ? '#059669' : colors.textMuted,
                  letterSpacing: 1.1,
                  textTransform: 'uppercase',
                }}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {hasStarted
                  ? t('workout.coachStep', { step: currentExIdx + 1, total: Math.max(1, exercisesList.length) })
                  : showCompletedState
                    ? (workout?.terminatedToday ? t('workout.endedEarlyTodayBadge') : t('workout.completedTodayBadge'))
                    : t('workout.coachReady')}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  height: 34,
                  paddingHorizontal: 10,
                  borderRadius: 17,
                  backgroundColor: colors.white,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <Ionicons name="flame" size={13} color="#D97706" />
                <Text style={{ fontSize: 12, fontWeight: '800', color: colors.black, fontVariant: ['tabular-nums'] }}>
                  {streak}{t('home.dayStreak')?.[0] === 'ቀ' ? 'ቀ' : 'd'}
                </Text>
              </View>
              {[
                { icon: 'clock', onPress: onOpenHistory },
                { icon: 'sliders', onPress: () => setSetupVisible(true) },
              ].map((btn) => (
                <Pressable
                  key={btn.icon}
                  onPress={btn.onPress}
                  style={({ pressed }) => ({
                    width: 34,
                    height: 34,
                    borderRadius: 17,
                    backgroundColor: pressed ? colors.bgTertiary : colors.white,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: 1,
                    borderColor: colors.border,
                  })}
                >
                  <Feather name={btn.icon} size={14} color={colors.black} />
                </Pressable>
              ))}
            </View>
          </View>

          <Text style={{ fontSize: 28, fontWeight: '800', color: colors.black, letterSpacing: -0.8, lineHeight: 33, marginBottom: 5 }}>
            {workout.name}
          </Text>

          {workout?.memberProfile?.summaryPill && (
            <Text style={{ fontSize: 12, color: colors.textMuted, fontWeight: '500', letterSpacing: 0.2, marginBottom: Spacing.md }}>
              {workout.memberProfile.summaryPill}
            </Text>
          )}

          {/* Classic Obsidian Mastery & XP Bar (flat hairline, zero drop-shadow) */}
          <Pressable
            onPress={() => setSetupVisible(true)}
            style={({ pressed }) => ({
              backgroundColor: '#111318',
              borderRadius: 18,
              paddingHorizontal: 15,
              paddingVertical: 13,
              marginBottom: Spacing.md,
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.08)',
              opacity: pressed ? 0.94 : 1,
            })}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 9 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
                <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(245, 158, 11, 0.16)', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="trophy" size={13} color="#F59E0B" />
                </View>
                <View>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.2 }}>
                    {t('workout.level')} {fitnessLevel} · {rankName}
                  </Text>
                  <Text style={{ fontSize: 10, fontWeight: '600', color: 'rgba(255,255,255,0.55)', marginTop: 1 }}>
                    {t('workout.completedTapAdjust', { count: totalWorkouts })}
                  </Text>
                </View>
              </View>
              <View
                style={{
                  paddingHorizontal: 9,
                  paddingVertical: 4,
                  borderRadius: Radius.full,
                  backgroundColor: toNext === 1 ? 'rgba(16, 185, 129, 0.18)' : 'rgba(245, 158, 11, 0.16)',
                }}
              >
                <Text style={{ fontSize: 10, fontWeight: '800', color: toNext === 1 ? '#34D399' : '#FBBF24', letterSpacing: 0.3 }}>
                  {toNext === 1 ? t('workout.levelUpToday') : t('workout.xpToLvl', { xp: sessionXp, toNext, nextLevel })}
                </Text>
              </View>
            </View>
            <View style={{ height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.14)', overflow: 'hidden' }}>
              <Animated.View
                style={{
                  height: '100%',
                  borderRadius: 3,
                  backgroundColor: toNext === 1 ? '#10B981' : '#F59E0B',
                  width: xpBarAnim.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }),
                }}
              />
            </View>
          </Pressable>

          {/* Minimalist Compact Adaptation Trigger (tap to open full AdaptationModal) */}
          {workout?.adaptation?.active && (
            <Pressable
              onPress={() => setAdaptationVisible(true)}
              style={({ pressed }) => ({
                backgroundColor: colors.white,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: colors.border,
                overflow: 'hidden',
                flexDirection: 'row',
                alignItems: 'center',
                marginBottom: Spacing.md,
                opacity: pressed ? 0.85 : 1,
                transform: [{ scale: pressed ? 0.99 : 1 }],
                ...(Platform.OS === 'web' ? { transition: 'all 140ms ease' } : {}),
              })}
            >
              <View style={{ width: 3.5, alignSelf: 'stretch', backgroundColor: activeMeta.accent }} />
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10 }}>
                <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: activeMeta.tint, alignItems: 'center', justifyContent: 'center' }}>
                  <Feather name={activeMeta.icon} size={14} color={activeMeta.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.black, letterSpacing: -0.2, flexShrink: 1 }} numberOfLines={1}>
                      {cleanHeadline || stripLeadingIcons(workout.adaptation.badges?.[0] || t('workout.adaptedSession'))}
                    </Text>
                    {(workout.adaptation.badges?.length || 0) > 1 && (
                      <View style={{ backgroundColor: activeMeta.tint, paddingHorizontal: 6, paddingVertical: 1, borderRadius: Radius.full }}>
                        <Text style={{ fontSize: 9, fontWeight: '800', color: activeMeta.accent }}>+{workout.adaptation.badges.length - 1}</Text>
                      </View>
                    )}
                  </View>
                  <Text style={{ fontSize: 11, fontWeight: '500', color: colors.textMuted, marginTop: 1 }} numberOfLines={1}>
                    {workout.adaptation.adjustments?.length > 0
                      ? workout.adaptation.adjustments.slice(0, 3).join(' · ')
                      : stripLeadingIcons(workout.adaptation.badges?.[0] || t('workout.tapForDetails'))}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: activeMeta.accent }}>{t('common.details')}</Text>
                  <Feather name="chevron-right" size={14} color={activeMeta.accent} />
                </View>
              </View>
            </Pressable>
          )}

          {/* Redesigned Ice-Cold Bento Card: Top Telemetry Strip + Swipeable Front/Back Anatomy */}
          <View
            style={{
              backgroundColor: colors.white,
              borderRadius: 24,
              borderWidth: 1,
              borderColor: colors.border,
              padding: 16,
            }}
          >
            {/* Top 3-Cell Precision Telemetry Bar */}
            <View
              style={{
                flexDirection: 'row',
                backgroundColor: colors.bgSecondary,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: colors.border,
                paddingVertical: 11,
                alignItems: 'center',
              }}
            >
              <View style={{ flex: 1, alignItems: 'center' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Feather name="clock" size={13} color={colors.black} />
                  <Text style={{ fontSize: 16, fontWeight: '800', color: colors.black, fontVariant: ['tabular-nums'], letterSpacing: -0.4 }}>
                    {workout.duration}{t('common.minShort')}
                  </Text>
                </View>
                <Text style={{ fontSize: 9, fontWeight: '700', color: colors.textMuted, letterSpacing: 1, textTransform: 'uppercase', marginTop: 2 }}>
                  {t('workout.duration')}
                </Text>
              </View>

              <View style={{ width: 1, height: 26, backgroundColor: colors.border }} />

              <View style={{ flex: 1, alignItems: 'center' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Feather name="zap" size={13} color="#D97706" />
                  <Text style={{ fontSize: 16, fontWeight: '800', color: colors.black, fontVariant: ['tabular-nums'], letterSpacing: -0.4 }}>
                    {workout.calories}
                  </Text>
                </View>
                <Text style={{ fontSize: 9, fontWeight: '700', color: colors.textMuted, letterSpacing: 1, textTransform: 'uppercase', marginTop: 2 }}>
                  {t('workout.burnKcal')}
                </Text>
              </View>

              <View style={{ width: 1, height: 26, backgroundColor: colors.border }} />

              <View style={{ flex: 1, alignItems: 'center' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Feather name="layers" size={13} color="#059669" />
                  <Text style={{ fontSize: 16, fontWeight: '800', color: colors.black, fontVariant: ['tabular-nums'], letterSpacing: -0.4 }}>
                    {exercisesList.length}
                  </Text>
                </View>
                <Text style={{ fontSize: 9, fontWeight: '700', color: colors.textMuted, letterSpacing: 1, textTransform: 'uppercase', marginTop: 2 }}>
                  {t('workout.movesLabel')}
                </Text>
              </View>
            </View>

            {/* Bottom Split: Interactive Focus Pills + Swipeable Left/Right Anatomy Carousel */}
            <View style={{ flexDirection: 'row', alignItems: 'stretch', marginTop: 14, gap: 14 }}>
              <View style={{ flex: 1, justifyContent: 'space-between', paddingVertical: 4 }}>
                <View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                    <Text style={{ fontSize: 10, fontWeight: '700', color: colors.textMuted, letterSpacing: 1.2, textTransform: 'uppercase' }}>
                      {t('workout.targetFocus')}
                    </Text>
                    {focusedMuscle && (
                      <Pressable onPress={() => { setFocusedMuscle(null); triggerMapPulse(); }}>
                        <Text style={{ fontSize: 10, fontWeight: '700', color: colors.black }}>{t('common.all')}</Text>
                      </Pressable>
                    )}
                  </View>

                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
                    {musclesList.map((m, i) => {
                      const isSelected = focusedMuscle ? focusedMuscle === m : i === 0;
                      const isBack = isBackMuscle(m);
                      return (
                        <Pressable
                          key={m}
                          onPress={() => handleSelectMuscle(m)}
                          style={({ pressed }) => ({
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 5,
                            paddingHorizontal: 11,
                            paddingVertical: 7,
                            borderRadius: Radius.full,
                            backgroundColor: isSelected ? '#111318' : colors.bgSecondary,
                            borderWidth: 1,
                            borderColor: isSelected ? '#111318' : colors.border,
                            opacity: pressed ? 0.8 : 1,
                            ...(Platform.OS === 'web' ? { transition: 'all 180ms cubic-bezier(0.22, 1, 0.36, 1)' } : {}),
                          })}
                        >
                          <View style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: isSelected ? '#34D399' : (isBack ? '#94A3B8' : '#64748B') }} />
                          <Text style={{ fontSize: 11, fontWeight: '700', color: isSelected ? '#FFFFFF' : colors.textSecondary }}>
                            {t(`workout.muscles.${m}`, { defaultValue: m })}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.bgSecondary, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, alignSelf: 'flex-start', borderWidth: 1, borderColor: colors.border, marginTop: 12 }}>
                  <Feather name="repeat" size={11} color={colors.textMuted} />
                  <Text style={{ fontSize: 10, fontWeight: '600', color: colors.textMuted }}>
                    {t('workout.swipeBody')}
                  </Text>
                </View>
              </View>

              {/* Horizontal Swipeable Front <-> Back Anatomy Carousel (No toggle buttons) */}
              <View
                {...(Platform.OS === 'web' ? { onMouseDown: handleAnatomyMouseDown } : {})}
                style={{
                  width: ANATOMY_STAGE_W,
                  backgroundColor: colors.white === '#FFFFFF' ? '#F3F5F9' : colors.bgSecondary,
                  borderRadius: 20,
                  borderWidth: 1,
                  borderColor: colors.border,
                  paddingVertical: 10,
                  alignItems: 'center',
                  overflow: 'hidden',
                  ...(Platform.OS === 'web' ? { cursor: 'grab', userSelect: 'none' } : {}),
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 4 }}>
                  <Text style={{ fontSize: 9, fontWeight: '800', color: focusedMuscle ? '#DC2626' : colors.black, letterSpacing: 1.1, textTransform: 'uppercase' }} numberOfLines={1}>
                    {activeSideIdx === 0 ? t('workout.frontView') : t('workout.backView')}
                  </Text>
                  {focusedMuscle && (
                    <Text style={{ fontSize: 9, fontWeight: '700', color: '#DC2626', textTransform: 'uppercase' }} numberOfLines={1}>
                      · {t(`workout.muscles.${focusedMuscle}`, { defaultValue: focusedMuscle })}
                    </Text>
                  )}
                </View>

                <Animated.View style={{ width: ANATOMY_STAGE_W, transform: [{ scale: mapPulse }] }}>
                  <Animated.ScrollView
                    ref={anatomyScrollRef}
                    horizontal
                    pagingEnabled
                    snapToInterval={ANATOMY_STAGE_W}
                    decelerationRate="fast"
                    showsHorizontalScrollIndicator={false}
                    nestedScrollEnabled
                    scrollEventThrottle={16}
                    onScroll={Animated.event(
                      [{ nativeEvent: { contentOffset: { x: scrollX } } }],
                      { useNativeDriver: false, listener: handleAnatomyScroll }
                    )}
                    onMomentumScrollEnd={handleAnatomyScroll}
                    onContentSizeChange={() => {
                      if (!didInitAnatomyRef.current) {
                        didInitAnatomyRef.current = true;
                        const targetPage = isBackMuscle(focusedMuscle || musclesList[0]) ? 1 : 0;
                        scrollToSide(targetPage, false);
                      }
                    }}
                    style={Platform.OS === 'web' ? { scrollbarWidth: 'none', msOverflowStyle: 'none' } : undefined}
                  >
                    <Animated.View
                      style={{
                        width: ANATOMY_STAGE_W,
                        alignItems: 'center',
                        justifyContent: 'center',
                        opacity: scrollX.interpolate({
                          inputRange: [0, ANATOMY_STAGE_W * 0.7, ANATOMY_STAGE_W],
                          outputRange: [1, 0.35, 0.2],
                          extrapolate: 'clamp',
                        }),
                        transform: [{
                          scale: scrollX.interpolate({
                            inputRange: [0, ANATOMY_STAGE_W],
                            outputRange: [1, 0.88],
                            extrapolate: 'clamp',
                          }),
                        }],
                      }}
                    >
                      <MuscleMap size={116} muscles={mapMuscles} side="front" gender={workout?.memberProfile?.sex || 'male'} />
                    </Animated.View>

                    <Animated.View
                      style={{
                        width: ANATOMY_STAGE_W,
                        alignItems: 'center',
                        justifyContent: 'center',
                        opacity: scrollX.interpolate({
                          inputRange: [0, ANATOMY_STAGE_W * 0.3, ANATOMY_STAGE_W],
                          outputRange: [0.2, 0.35, 1],
                          extrapolate: 'clamp',
                        }),
                        transform: [{
                          scale: scrollX.interpolate({
                            inputRange: [0, ANATOMY_STAGE_W],
                            outputRange: [0.88, 1],
                            extrapolate: 'clamp',
                          }),
                        }],
                      }}
                    >
                      <MuscleMap size={116} muscles={mapMuscles} side="back" gender={workout?.memberProfile?.sex || 'male'} />
                    </Animated.View>
                  </Animated.ScrollView>
                </Animated.View>

                {/* Minimal Carousel Dots Indicator */}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 }}>
                  <Pressable onPress={() => scrollToSide(0, true)} hitSlop={8}>
                    <Animated.View
                      style={{
                        height: 4,
                        borderRadius: 2,
                        width: scrollX.interpolate({ inputRange: [0, ANATOMY_STAGE_W], outputRange: [16, 5], extrapolate: 'clamp' }),
                        backgroundColor: activeSideIdx === 0 ? '#111318' : colors.borderStrong || '#CBD5E1',
                      }}
                    />
                  </Pressable>
                  <Pressable onPress={() => scrollToSide(1, true)} hitSlop={8}>
                    <Animated.View
                      style={{
                        height: 4,
                        borderRadius: 2,
                        width: scrollX.interpolate({ inputRange: [0, ANATOMY_STAGE_W], outputRange: [5, 16], extrapolate: 'clamp' }),
                        backgroundColor: activeSideIdx === 1 ? '#111318' : colors.borderStrong || '#CBD5E1',
                      }}
                    />
                  </Pressable>
                </View>
              </View>
            </View>
          </View>

          <AnimatedStartButton
            onStart={onStart}
            onOpenHistory={onOpenHistory}
            hasStarted={hasStarted}
            completedToday={completedToday}
            currentStep={currentExIdx + 1}
            totalSteps={exercisesList.length}
          />

          {/* Connected Timeline Sequence + Active / Completed Spotlight */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ fontSize: 11, fontWeight: '800', color: colors.textMuted, letterSpacing: 1.4, textTransform: 'uppercase' }}>
                {showCompletedState ? t('workout.todaysCompletedSeq') : t('workout.exerciseSequence')}
              </Text>
              <View style={{ paddingHorizontal: 7, paddingVertical: 2, borderRadius: Radius.full, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border }}>
                <Text style={{ fontSize: 10, fontWeight: '800', color: colors.black, fontVariant: ['tabular-nums'] }}>
                  {exercisesList.length}
                </Text>
              </View>
            </View>
            {showCompletedState ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#ECFDF5', paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.full }}>
                <Feather name="check-circle" size={11} color="#059669" />
                <Text style={{ fontSize: 10, fontWeight: '800', color: '#059669', letterSpacing: 0.3 }}>
                  {t('workout.doneToday')}
                </Text>
              </View>
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#111318', paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.full }}>
                <Feather name="zap" size={11} color="#FBBF24" />
                <Text style={{ fontSize: 10, fontWeight: '800', color: '#FFFFFF', fontVariant: ['tabular-nums'], letterSpacing: 0.3 }}>
                  +{sessionXp} {t('workout.xp')}
                </Text>
              </View>
            )}
          </View>

          {exercisesList.map((ex, i) => {
            const isHero = !showCompletedState && i === currentExIdx;
            const isDone = showCompletedState || (hasStarted && i < currentExIdx);
            const isLastEx = i === exercisesList.length - 1;
            const shortWeight = String(ex.weight || t('workout.bodyweight')).replace(' (each hand)', '/ea');

            return (
              <View key={ex.id || i} style={{ flexDirection: 'row', alignItems: 'stretch' }}>
                {/* Connected Vertical Progression Rail */}
                <View style={{ width: 28, alignItems: 'center', marginRight: 10, position: 'relative' }}>
                  {i > 0 && (
                    <View style={{
                      position: 'absolute',
                      top: 0,
                      height: '50%',
                      width: 1.5,
                      backgroundColor: (showCompletedState || (hasStarted && i <= currentExIdx)) ? '#10B981' : colors.border,
                    }} />
                  )}
                  {!isLastEx && (
                    <View style={{
                      position: 'absolute',
                      top: '50%',
                      bottom: 0,
                      width: 1.5,
                      backgroundColor: isDone ? '#10B981' : colors.border,
                    }} />
                  )}
                  <View style={{ flex: 1, justifyContent: 'center', paddingBottom: isLastEx ? 0 : 12 }}>
                    <View
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: 12,
                        backgroundColor: isHero ? '#111318' : isDone ? '#ECFDF5' : colors.white,
                        borderWidth: 1.5,
                        borderColor: (isHero || isDone) ? '#10B981' : colors.border,
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 2,
                      }}
                    >
                      {isDone ? (
                        <Feather name="check" size={12} color="#10B981" />
                      ) : (
                        <Text style={{ fontSize: 10, fontWeight: '800', color: isHero ? '#FFFFFF' : colors.textSecondary, fontVariant: ['tabular-nums'] }}>
                          {String(i + 1).padStart(2, '0')}
                        </Text>
                      )}
                    </View>
                  </View>
                </View>

                {/* Exercise Step Card */}
                <Pressable
                  onPress={() => setSelectedEx(ex)}
                  style={({ pressed }) => ({
                    flex: 1,
                    backgroundColor: isHero ? '#111318' : colors.white,
                    borderRadius: 20,
                    borderWidth: 1,
                    borderColor: isHero ? 'rgba(255,255,255,0.1)' : colors.border,
                    padding: 12,
                    marginBottom: isLastEx ? 0 : 12,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    opacity: pressed ? 0.88 : isDone ? 0.85 : 1,
                    transform: [{ scale: pressed ? 0.985 : 1 }],
                    ...(Platform.OS === 'web' ? { transition: 'all 160ms cubic-bezier(0.22, 1, 0.36, 1)' } : {}),
                  })}
                >
                  <View
                    style={{
                      borderRadius: 15,
                      overflow: 'hidden',
                      borderWidth: 1,
                      borderColor: isHero ? 'rgba(255,255,255,0.18)' : colors.border,
                      backgroundColor: '#FFFFFF',
                    }}
                  >
                    <ExerciseThumbnail exercise={ex} size={isHero ? 60 : 54} />
                  </View>

                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 3 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={{ fontSize: 9, fontWeight: '800', color: isHero ? '#34D399' : colors.textMuted, letterSpacing: 1, textTransform: 'uppercase' }}>
                          {t(`workout.muscles.${ex.muscleGroup}`, { defaultValue: ex.muscleGroup })}
                        </Text>
                        {isHero && (
                          <View style={{ paddingHorizontal: 6, paddingVertical: 1.5, borderRadius: Radius.full, backgroundColor: 'rgba(16, 185, 129, 0.18)' }}>
                            <Text style={{ fontSize: 8, fontWeight: '800', color: '#34D399', letterSpacing: 0.6 }}>
                              {hasStarted ? t('workout.inProgressSet', { set: activeSetNum, total: ex.sets }) : t('workout.keyLift')}
                            </Text>
                          </View>
                        )}
                        {isDone && (
                          <View style={{ paddingHorizontal: 6, paddingVertical: 1.5, borderRadius: Radius.full, backgroundColor: '#ECFDF5' }}>
                            <Text style={{ fontSize: 8, fontWeight: '800', color: '#059669', letterSpacing: 0.6 }}>
                              {t('workout.done')}
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text style={{ fontSize: 10, fontWeight: '700', color: isHero ? '#FBBF24' : '#059669' }}>
                        +{xpPerMove} {t('workout.xp')}
                      </Text>
                    </View>

                    <Text
                      style={{
                        fontSize: 15,
                        fontWeight: '800',
                        color: isHero ? '#FFFFFF' : colors.black,
                        letterSpacing: -0.3,
                      }}
                      numberOfLines={1}
                    >
                      {ex.name}
                    </Text>

                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 7 }}>
                      <View
                        style={{
                          paddingHorizontal: 8,
                          paddingVertical: 3,
                          borderRadius: 8,
                          backgroundColor: isHero ? 'rgba(255,255,255,0.1)' : colors.bgSecondary,
                          borderWidth: 1,
                          borderColor: isHero ? 'rgba(255,255,255,0.08)' : colors.border,
                        }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '700', color: isHero ? '#E2E8F0' : colors.textSecondary, fontVariant: ['tabular-nums'] }}>
                          {ex.sets} × {ex.reps}
                        </Text>
                      </View>
                      <View
                        style={{
                          paddingHorizontal: 8,
                          paddingVertical: 3,
                          borderRadius: 8,
                          backgroundColor: isHero ? 'rgba(245, 158, 11, 0.16)' : colors.bgSecondary,
                          borderWidth: 1,
                          borderColor: isHero ? 'rgba(245, 158, 11, 0.25)' : colors.border,
                        }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '700', color: isHero ? '#FBBF24' : colors.black }} numberOfLines={1}>
                          {shortWeight}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 14,
                      backgroundColor: isHero ? 'rgba(255,255,255,0.1)' : colors.bgSecondary,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Feather name="chevron-right" size={14} color={isHero ? '#FFFFFF' : colors.textMuted} />
                  </View>
                </Pressable>
              </View>
            );
          })}
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
};

// ── WORKOUT SCREEN ───────────────────────────────────────────────────────
export const WorkoutScreen = ({ route, navigation }) => {
  const { colors, userContact } = useGlobalContext();
  const { t } = useTranslation();
  const isFocused = useIsFocused();
  const st = getStyles(colors);
  const { showNotification, showOfflineAlert } = useNotification();
  const [workout, setWorkout] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState(route?.params?.targetMode || 'overview'); // overview | player | complete | history
  const [exIdx, setExIdx] = useState(0);
  const [setNum, setSetNum] = useState(1);
  const [completedSetsMap, setCompletedSetsMap] = useState({});
  const [sessionElapsedSec, setSessionElapsedSec] = useState(0);
  const [terminateVisible, setTerminateVisible] = useState(false);
  const [stylePrompt, setStylePrompt] = useState(null);
  const [hasStarted, setHasStarted] = useState(false);
  const [completionMeta, setCompletionMeta] = useState(null);
  const hasStartedRef = useRef(false);
  const workoutRef = useRef(null);
  const sessionElapsedRef = useRef(0);
  const completedSetsRef = useRef({});
  const setLogsRef = useRef({});
  const prefetchedGifSigRef = useRef('');
  workoutRef.current = workout;
  hasStartedRef.current = hasStarted;
  sessionElapsedRef.current = sessionElapsedSec;
  completedSetsRef.current = completedSetsMap;

  // Warm the GIF cache as soon as the workout loads, so cards animate instantly
  // instead of downloading each GIF when they scroll into view.
  useEffect(() => {
    const exercises = workout?.exercises;
    if (!Array.isArray(exercises) || exercises.length === 0) return;
    const signature = exercises
      .map((ex) => `${resolveExerciseGifId(ex) || ''}:${(ex?.alternatives || []).map((a) => resolveExerciseGifId(a) || '').join(',')}`)
      .join('|');
    if (signature === prefetchedGifSigRef.current) return;
    prefetchedGifSigRef.current = signature;
    prefetchExerciseGifs(exercises);
  }, [workout]);

  useEffect(() => {
    if (mode !== 'player') return;
    const ticker = setInterval(() => {
      setSessionElapsedSec(s => s + 1);
    }, 1000);
    return () => clearInterval(ticker);
  }, [mode]);

  useEffect(() => {
    const targetMode = route?.params?.targetMode;
    if (targetMode && ['overview', 'player', 'complete', 'history'].includes(targetMode)) {
      setMode(targetMode);
    }
  }, [route?.params?._ts, route?.params?.targetMode]);

  const getTodayKey = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const lastDateRef = useRef(getTodayKey());
  const routeTargetModeRef = useRef(route?.params?.targetMode || null);
  routeTargetModeRef.current = route?.params?.targetMode || null;
  const getWorkoutSignature = (w) => `${userContact || ''}::${w?.id || w?.name || ''}`;
  const stampWorkoutDate = (w, dayKey = getTodayKey()) => (w ? { ...w, _cachedDate: dayKey } : w);
  const saveProgress = (w, nextExIdx, nextSetNum, started = true, inPlayer = true, setsMapOverride = null, elapsedOverride = null) => {
    hasStartedRef.current = started;
    if (!w) return;
    AsyncStorage.setItem('@haiil_workout_progress', JSON.stringify({
      dateKey: getTodayKey(),
      contact: userContact || '',
      workoutKey: getWorkoutSignature(w),
      exIdx: nextExIdx,
      setNum: nextSetNum,
      completedSetsMap: setsMapOverride ?? completedSetsRef.current,
      sessionElapsedSec: elapsedOverride ?? sessionElapsedRef.current,
      started,
      inPlayer,
    })).catch(() => { });
  };
  const clearProgress = () => {
    hasStartedRef.current = false;
    AsyncStorage.removeItem('@haiil_workout_progress').catch(() => { });
  };
  const resetSessionProgress = () => {
    clearProgress();
    setHasStarted(false);
    setExIdx(0);
    setSetNum(1);
    setCompletedSetsMap({});
    setSessionElapsedSec(0);
  };

  const applySavedProgress = (data, savedProg, { allowSameDayFallback = false } = {}) => {
    const total = (data?.exercises || []).length;
    const sameContact = !savedProg?.contact || !userContact || savedProg.contact === userContact;
    const keyMatches = savedProg?.workoutKey === getWorkoutSignature(data) || allowSameDayFallback;
    if (
      savedProg &&
      savedProg.started &&
      savedProg.dateKey === getTodayKey() &&
      sameContact &&
      keyMatches &&
      total > 0
    ) {
      const clampedIdx = Math.max(0, Math.min(Number(savedProg.exIdx) || 0, total - 1));
      const nextSet = Math.max(1, Number(savedProg.setNum) || 1);
      hasStartedRef.current = true;
      setHasStarted(true);
      setExIdx(clampedIdx);
      setSetNum(nextSet);
      if (savedProg.completedSetsMap && typeof savedProg.completedSetsMap === 'object') {
        setCompletedSetsMap(savedProg.completedSetsMap);
      }
      if (Number(savedProg.sessionElapsedSec) > 0) {
        setSessionElapsedSec(Number(savedProg.sessionElapsedSec));
      }
      if (savedProg.inPlayer && !routeTargetModeRef.current) {
        setMode('player');
      }
      return true;
    }
    return false;
  };

  const fetchWorkout = async (silent = false, forceReset = false) => {
    let cachedWorkout = null;
    try {
      const contact = userContact || await AsyncStorage.getItem('@haiil_user_contact');
      if (!contact) return;
      const todayKey = getTodayKey();
      const [cached, progRaw] = await Promise.all([
        AsyncStorage.getItem('@haiil_workout_today'),
        AsyncStorage.getItem('@haiil_workout_progress'),
      ]);
      const parsedCache = cached ? JSON.parse(cached) : null;
      const savedProg = progRaw ? JSON.parse(progRaw) : null;
      const cacheIsToday = parsedCache && parsedCache._cachedDate === todayKey;
      cachedWorkout = cacheIsToday ? parsedCache : null;
      if (parsedCache && !cacheIsToday) {
        await AsyncStorage.multiRemove(['@haiil_workout_today', '@haiil_workout_progress']).catch(() => { });
      }

      // Only preserve active in-memory session across same-day tab switches if today's cache is still valid
      if (!forceReset && silent && cachedWorkout && hasStartedRef.current && workoutRef.current) {
        return;
      }
      if (!silent) setLoading(true);
      const hasMatchingSaved = !forceReset && cachedWorkout && applySavedProgress(cachedWorkout, savedProg, { allowSameDayFallback: true });

      if (cachedWorkout && (!silent || hasMatchingSaved)) {
        setWorkout(cachedWorkout);
        setLoading(false);
        if (hasMatchingSaved && silent) return;
      }

      const res = await fetchWithFailover(`/workout-ai/today?contact=${encodeURIComponent(contact)}`, {
        headers: {
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache',
          'Expires': '0',
        },
      });

      if (res.ok) {
        const data = await res.json();
        if (hasMatchingSaved && cachedWorkout && savedProg?.started) {
          // Never wipe or regenerate an active in-progress workout on reload — only sync live metadata
          const merged = stampWorkoutDate({
            ...cachedWorkout,
            streak: data?.streak ?? cachedWorkout.streak,
            completedToday: Boolean(data?.completedToday || cachedWorkout.completedToday),
            todaySummary: data?.todaySummary || cachedWorkout.todaySummary,
            memberProfile: data?.memberProfile || cachedWorkout.memberProfile,
          }, todayKey);
          setWorkout(merged);
          await AsyncStorage.setItem('@haiil_workout_today', JSON.stringify(merged));
        } else if (data && data.exists === false) {
          resetSessionProgress();
          await generateAIWorkout();
        } else if (!forceReset && applySavedProgress(data, savedProg)) {
          // Keep user's in-progress weight edits/swaps if cached workout shares the same session today
          const keepCached = cachedWorkout && getWorkoutSignature(cachedWorkout) === getWorkoutSignature(data);
          const base = keepCached ? cachedWorkout : data;
          const resolved = stampWorkoutDate({
            ...base,
            completedToday: Boolean(data?.completedToday || cachedWorkout?.completedToday),
          }, todayKey);
          setWorkout(resolved);
          await AsyncStorage.setItem('@haiil_workout_today', JSON.stringify(resolved));
        } else {
          resetSessionProgress();
          const stamped = stampWorkoutDate({
            ...data,
            completedToday: Boolean(data?.completedToday || (!forceReset && cachedWorkout?.completedToday)),
          }, todayKey);
          setWorkout(stamped);
          await AsyncStorage.setItem('@haiil_workout_today', JSON.stringify(stamped));
        }
      } else if (res.status === 404) {
        if (hasMatchingSaved && cachedWorkout) {
          // Preserve today's active workout even if backup endpoint returns 404
          setWorkout(cachedWorkout);
        } else {
          // Fallback for live server which still returns 404
          resetSessionProgress();
          await generateAIWorkout();
        }
      } else {
        if (!cachedWorkout) setWorkout(null);
      }
    } catch (err) {
      if (isNetworkError(err)) {
        if (!cachedWorkout) {
          setWorkout(null);
          showOfflineAlert({
            title: t('common.connectionRequired'),
            message: t('workout.firstLoadOfflineMsg'),
            actionLabel: t('common.retry'),
            onRetry: () => fetchWorkout(false, true),
          });
        }
      } else {
        console.warn('Failed to load workout', err);
        if (!silent && !cachedWorkout) setWorkout(null);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDayRolloverCheck = () => {
    const currentKey = getTodayKey();
    if (currentKey !== lastDateRef.current) {
      lastDateRef.current = currentKey;
      setMode('overview');
      setCompletionMeta(null);
      resetSessionProgress();
      AsyncStorage.multiRemove(['@haiil_workout_today', '@haiil_workout_progress']).catch(() => { });
      fetchWorkout(false, true);
      return true;
    }
    return false;
  };

  useEffect(() => {
    if (isFocused) {
      if (!handleDayRolloverCheck()) {
        fetchWorkout(!!workout);
      }
    }
  }, [userContact, isFocused]);

  useEffect(() => {
    const timer = setInterval(() => {
      handleDayRolloverCheck();
    }, 60000);

    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const onVis = () => {
        if (document.visibilityState === 'visible') {
          handleDayRolloverCheck();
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
        handleDayRolloverCheck();
      }
    });
    return () => {
      clearInterval(timer);
      sub?.remove?.();
    };
  }, [userContact]);

  const generateAIWorkout = async () => {
    try {
      setLoading(true);
      const res = await fetchWithFailover(`/workout-ai/generate?contact=${encodeURIComponent(userContact || '')}`, { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        if (data.statusCode >= 400 || data.error) {
          let errMsg = t('workout.errAiBusy');
          try {
            if (data.error && data.error.message) errMsg = data.error.message;
            else if (typeof data.message === 'string' && data.message.includes('"error"')) {
              const parsed = JSON.parse(data.message);
              if (parsed.error && parsed.error.message) errMsg = parsed.error.message;
            } else if (data.message) {
              errMsg = data.message;
            }
          } catch (e) { }
          showNotification(t('workout.coachAi'), errMsg, 'error');
          return;
        }
        resetSessionProgress();
        const stamped = stampWorkoutDate(data, getTodayKey());
        setWorkout(stamped);
        await AsyncStorage.setItem('@haiil_workout_today', JSON.stringify(stamped));
        showNotification(t('workout.coachAi'), t('workout.workoutGenerated'), 'success');
      }
    } catch (err) {
      if (isNetworkError(err)) {
        showOfflineAlert({
          title: t('common.internetNeeded'),
          message: t('workout.generateOfflineMsg'),
          actionLabel: t('common.tryAgain'),
          onRetry: generateAIWorkout,
        });
      } else {
        console.warn('Failed to generate AI workout', err);
        showNotification(t('workout.coachAi'), t('workout.generateFailed'), 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={{ marginTop: 16, color: colors.textSecondary, fontWeight: '600' }}>{t('workout.buildingWorkout')}</Text>
      </View>
    );
  }

  if (!workout) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background, padding: 24 }}>
        <Text style={{ fontSize: 48, marginBottom: 16 }}>🤖</Text>
        <Text style={{ fontSize: 24, fontWeight: '800', color: colors.text, marginBottom: 8 }}>{t('workout.noWorkoutToday')}</Text>
        <Text style={{ textAlign: 'center', color: colors.textSecondary, marginBottom: 32 }}>{t('workout.noWorkoutTodaySub')}</Text>
        <HaiilButton title={t('workout.generateAiWorkout')} onPress={generateAIWorkout} />
      </View>
    );
  }


  const exList = workout.exercises || [];
  const ex = exList[exIdx] || exList[0];
  const isLast = exIdx >= exList.length - 1;

  const handleNextExercise = async () => {
    if (isLast) {
      setHasStarted(false);
      clearProgress();
      const actualSec = Math.max(60, sessionElapsedRef.current || ((workout.duration || 45) * 60));
      const actualMin = Math.max(1, Math.round(actualSec / 60));
      const exercisesWithSets = exList.map((e, idx) => ({
        ...e,
        plannedSets: Math.max(1, parseInt(e.sets, 10) || 3),
        completedSets: Math.max(parseInt(e.sets, 10) || 1, completedSetsRef.current[idx] || parseInt(e.sets, 10) || 1),
        weightKg: parseLoad(e.weight).totalKg,
        externalWeightKg: parseLoad(e.weight).externalKg,
        actualSets: setLogsRef.current[idx] || [],
      }));
      setCompletionMeta({
        sessionStatus: 'completed',
        actualMinutes: workout.duration || actualMin,
        actualCalories: workout.calories || 350,
        exercisesLogged: exercisesWithSets.length,
        streak: workout?.memberProfile?.streak || 0,
        fitnessLevel: workout?.memberProfile?.fitnessLevel || 4,
      });
      setMode('complete');
      showNotification(t('workout.workoutCompleteTitle'), t('workout.workoutCompleteMsg', { calories: workout.calories, duration: workout.duration }), 'success');
      const stampedComplete = { ...workout, completedToday: true, terminatedToday: false };
      await AsyncStorage.setItem('@haiil_workout_today', JSON.stringify(stampedComplete)).catch(() => { });
      const contact = userContact || await AsyncStorage.getItem('@haiil_user_contact');
      const payload = {
        contact,
        workoutName: workout.name,
        durationMin: workout.duration || actualMin,
        actualDurationSec: actualSec,
        caloriesBurned: workout.calories,
        exercises: exercisesWithSets,
        sessionStatus: 'completed',
        totalPlannedExercises: exList.length,
      };
      try {
        if (contact) {
          const logRes = await fetchWithFailover('/workout-ai/log', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          if (logRes.ok) {
            const logData = await logRes.json();
            setCompletionMeta(prev => ({ ...prev, ...logData, sessionStatus: 'completed' }));
            if (logData?.leveledUp) {
              showNotification(t('workout.levelUpTitle'), t('workout.levelUpMsg', { level: logData.fitnessLevel }), 'success');
            }
          }
        }
      } catch (e) {
        if (isNetworkError(e) && contact) {
          await enqueueOfflineMutation({ type: 'workout_log', payload });
          setCompletionMeta(prev => ({
            ...prev,
            offlineQueued: true
          }));
          showNotification(t('workout.savedOfflineTitle'), t('workout.savedOfflineMsg'), 'info');
        } else {
          console.warn('Workout log warning:', e.message);
        }
      }
    } else {
      const nextSetsMap = {
        ...completedSetsRef.current,
        [exIdx]: Math.max(parseInt(ex?.sets, 10) || 1, completedSetsRef.current[exIdx] || parseInt(ex?.sets, 10) || 1),
      };
      setCompletedSetsMap(nextSetsMap);
      const nextEx = exIdx + 1;
      setExIdx(nextEx);
      setSetNum(1);
      setHasStarted(true);
      saveProgress(workout, nextEx, 1, true, true, nextSetsMap);
    }
  };

  const handleTerminateWorkout = async (reason = 'tired') => {
    setTerminateVisible(false);
    setHasStarted(false);
    clearProgress();
    const actualSec = Math.max(30, sessionElapsedRef.current || 60);
    const actualMin = Math.max(1, Math.round(actualSec / 60));
    const loggedExercises = exList.slice(0, Math.min(exList.length, exIdx + 1)).map((e, idx) => ({
      ...e,
      plannedSets: Math.max(1, parseInt(e.sets, 10) || 3),
      completedSets: idx < exIdx
        ? Math.max(1, completedSetsRef.current[idx] || parseInt(e.sets, 10) || 1)
        : Math.max(1, completedSetsRef.current[idx] || setNum || 1),
      weightKg: parseLoad(e.weight).totalKg,
      externalWeightKg: parseLoad(e.weight).externalKg,
      actualSets: setLogsRef.current[idx] || [],
    }));
    const totalPlannedSets = exList.reduce((acc, e) => acc + (parseInt(e.sets, 10) || 3), 0);
    const doneSetsTotal = loggedExercises.reduce((acc, e) => acc + (parseInt(e.completedSets, 10) || 1), 0);
    const ratio = Math.min(1, Math.max(0.15, doneSetsTotal / Math.max(1, totalPlannedSets)));
    const actualCalories = Math.max(15, Math.round((workout.calories || 240) * ratio));

    const baseMeta = {
      sessionStatus: 'terminated',
      terminationReason: reason,
      actualMinutes: actualMin,
      actualCalories,
      exercisesLogged: loggedExercises.length,
      streak: workout?.memberProfile?.streak || 0,
      fitnessLevel: workout?.memberProfile?.fitnessLevel || 4,
    };
    setCompletionMeta(baseMeta);
    setMode('complete');
    showNotification(t('workout.endedEarlyTag'), t('workout.endedEarlySavedMsg'), 'info');

    const stampedTerminated = { ...workout, completedToday: true, terminatedToday: true };
    await AsyncStorage.setItem('@haiil_workout_today', JSON.stringify(stampedTerminated)).catch(() => { });
    const contact = userContact || await AsyncStorage.getItem('@haiil_user_contact');
    const payload = {
      contact,
      workoutName: workout.name,
      durationMin: actualMin,
      actualDurationSec: actualSec,
      caloriesBurned: actualCalories,
      exercises: loggedExercises,
      sessionStatus: 'terminated',
      terminationReason: reason,
      totalPlannedExercises: exList.length,
    };
    try {
      if (contact) {
        const logRes = await fetchWithFailover('/workout-ai/log', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (logRes.ok) {
          const logData = await logRes.json();
          setCompletionMeta(prev => ({
            ...prev,
            ...logData,
            sessionStatus: 'terminated',
            actualMinutes: actualMin,
            actualCalories,
            exercisesLogged: loggedExercises.length,
          }));
          if (logData?.leveledUp) {
            showNotification(t('workout.levelUpTitle'), t('workout.levelUpMsg', { level: logData.fitnessLevel }), 'success');
          }
        }
      }
    } catch (e) {
      if (isNetworkError(e) && contact) {
        await enqueueOfflineMutation({ type: 'workout_log', payload });
        setCompletionMeta(prev => ({ ...prev, offlineQueued: true }));
        showNotification(t('workout.savedOfflineTitle'), t('workout.savedOfflineMsg'), 'info');
      } else {
        console.warn('Workout termination log warning:', e.message);
      }
    }
  };

  // Completion
  if (mode === 'complete') {
    const isTerminated = completionMeta?.sessionStatus === 'terminated';
    const earnedStreak = completionMeta?.streak ?? Math.max(1, (workout?.memberProfile?.streak || 0) + 1);
    const earnedLevel = completionMeta?.fitnessLevel ?? (workout?.memberProfile?.fitnessLevel || 4);
    const exLoggedCount = completionMeta?.exercisesLogged ?? exList.length;
    const earnedXp = isTerminated
      ? Math.max(15, exLoggedCount * 18 + (earnedStreak > 0 ? 15 : 0))
      : Math.max(30, exLoggedCount * 25 + (earnedStreak > 0 ? 15 : 0));
    return (
      <View style={st.completeScreen}>
        <View style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: '#111318', alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.lg, borderWidth: 3, borderColor: isTerminated ? '#F59E0B' : '#F59E0B', ...Shadow.md }}>
          <Ionicons name={isTerminated ? 'checkmark-done' : 'trophy'} size={38} color={isTerminated ? '#34D399' : '#FBBF24'} />
        </View>
        <Text style={{ fontSize: 11, fontWeight: '700', color: isTerminated ? '#D97706' : '#059669', letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 6 }}>
          {isTerminated
            ? t('workout.endedEarlyTag')
            : (completionMeta?.leveledUp ? t('workout.levelUnlocked', { level: earnedLevel }) : t('workout.sessionLogged'))}
        </Text>
        <Text style={[st.completeTitle, { fontSize: 34, lineHeight: 38 }]}>
          {isTerminated ? t('workout.endedEarlyHeading') : `${t('workout.workoutHeading')}\n${t('workout.completeHeading')}`}
        </Text>
        <Text style={[st.completeSub, { marginBottom: isTerminated ? Spacing.sm : Spacing.md }]}>{workout.name}</Text>

        {isTerminated && (
          <View style={{ backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#FDE68A', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8, marginBottom: Spacing.md }}>
            <Text style={{ fontSize: 12, fontWeight: '600', color: '#92400E', textAlign: 'center' }}>
              {t('workout.endedEarlySavedMsg')}
            </Text>
          </View>
        )}

        <View style={{ flexDirection: 'row', gap: 8, marginBottom: Spacing.xl }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#FEF3C7', paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.full }}>
            <Ionicons name="flame" size={14} color="#D97706" />
            <Text style={{ fontSize: 12, fontWeight: '800', color: '#B45309' }}>{t('workout.streakDaysLabel', { count: earnedStreak })}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#ECFDF5', paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.full }}>
            <Feather name="award" size={14} color="#059669" />
            <Text style={{ fontSize: 12, fontWeight: '800', color: '#047857' }}>+{earnedXp} {t('workout.xp')} · {t('workout.level')} {earnedLevel}</Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', width: '100%', backgroundColor: colors.bgSecondary, borderRadius: 20, borderWidth: 1, borderColor: colors.border, paddingVertical: Spacing.lg }}>
          {[
            [completionMeta?.actualMinutes || workout?.duration || 45, t('workout.minutesStat')],
            [completionMeta?.actualCalories || workout?.calories || 350, t('workout.caloriesStat')],
            [exLoggedCount, t('workout.exercisesStat')],
          ].map(([v, k], idx) => (
            <View key={k} style={{ flex: 1, alignItems: 'center', borderRightWidth: idx < 2 ? 1 : 0, borderColor: colors.border }}>
              <Text style={[st.completeStatVal, { fontVariant: ['tabular-nums'] }]}>{v}</Text>
              <Text style={[st.completeStatKey, { textTransform: 'uppercase', fontSize: 10, letterSpacing: 0.9, fontWeight: '700' }]}>{k}</Text>
            </View>
          ))}
        </View>
        <HaiilButton
          title={t('workout.reviewHistory')}
          onPress={() => { setMode('history'); setCompletionMeta(null); resetSessionProgress(); fetchWorkout(false, true); }}
          style={{ marginTop: Spacing.xxl, width: '100%' }}
        />
        <Pressable
          onPress={() => { setMode('overview'); setCompletionMeta(null); resetSessionProgress(); fetchWorkout(false, true); }}
          style={({ pressed }) => ({
            marginTop: 10,
            width: '100%',
            height: 50,
            borderRadius: Radius.full,
            backgroundColor: colors.white,
            borderWidth: 1,
            borderColor: colors.border,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.85 : 1,
          })}
        >
          <Text style={{ fontSize: 13, fontWeight: '700', color: '#111318' }}>
            {t('workout.backToOverview')}
          </Text>
        </Pressable>
      </View>
    );
  }

  if (mode === 'history') {
    return (
      <WorkoutHistoryView
        userContact={userContact}
        workout={workout}
        onBack={() => { setMode('overview'); setCompletionMeta(null); }}
      />
    );
  }

  if (mode === 'player') {
    const exercisesList = workout.exercises || [];
    const doneExercisesCount = Math.min(exercisesList.length, exIdx + 1);
    const doneSetsTotal = exercisesList.slice(0, exIdx).reduce(
      (acc, item, idx) => acc + Math.max(1, completedSetsMap[idx] || parseInt(item.sets, 10) || 1),
      0
    ) + Math.max(1, completedSetsMap[exIdx] || setNum || 1);
    return (
      <View style={[st.playerScreen, { backgroundColor: colors.bgSecondary }]}>
        <TerminateWorkoutModal
          visible={terminateVisible}
          exercisesDoneCount={doneExercisesCount}
          setsDoneCount={doneSetsTotal}
          onConfirm={handleTerminateWorkout}
          onClose={() => setTerminateVisible(false)}
        />
        {/* Executive Studio Player Header & Segmented Track */}
        <View style={{
          backgroundColor: colors.white,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
        }}>
          <View style={[st.playerHeader, { borderBottomWidth: 0, paddingBottom: 10 }]}>
            <Pressable
              style={({ pressed }) => ({
                width: 38,
                height: 38,
                borderRadius: 19,
                backgroundColor: colors.bgSecondary,
                borderWidth: 1,
                borderColor: colors.border,
                alignItems: 'center',
                justifyContent: 'center',
                transform: [{ scale: pressed ? 0.94 : 1 }],
              })}
              onPress={() => {
                saveProgress(workout, exIdx, setNum, true, false);
                setMode('overview');
              }}
            >
              <Feather name="x" size={17} color="#111318" />
            </Pressable>
            <View style={{ alignItems: 'center', flex: 1, paddingHorizontal: 10 }}>
              <Text style={{
                fontSize: 9,
                fontWeight: '800',
                letterSpacing: 1.4,
                color: colors.textMuted,
                textTransform: 'uppercase',
                marginBottom: 1,
              }}>
                {t('workout.activeSession')}
              </Text>
              <Text style={[st.playerHeaderTitle, { color: '#111318' }]} numberOfLines={1}>
                {workout.name}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Pressable
                onPress={() => setTerminateVisible(true)}
                style={({ pressed }) => ({
                  backgroundColor: '#FEF2F2',
                  borderWidth: 1,
                  borderColor: '#FECACA',
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: Radius.full,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  opacity: pressed ? 0.8 : 1,
                })}
              >
                <Feather name="square" size={10} color="#DC2626" />
                <Text style={{ fontSize: 11, fontWeight: '800', color: '#DC2626' }}>
                  {t('workout.endSession')}
                </Text>
              </Pressable>
              <View style={{
                backgroundColor: '#111318',
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: Radius.full,
                minWidth: 42,
                alignItems: 'center',
              }}>
                <Text style={{
                  fontSize: 11,
                  fontWeight: '800',
                  color: colors.white,
                  fontVariant: ['tabular-nums'],
                }}>
                  {exIdx + 1}/{exercisesList.length}
                </Text>
              </View>
            </View>
          </View>

          {/* Segmented Exercise Progress Strip */}
          <View style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 5,
            paddingHorizontal: 20,
            paddingBottom: 12,
          }}>
            {exercisesList.map((_, idx) => (
              <View
                key={idx}
                style={{
                  flex: 1,
                  height: 4,
                  borderRadius: 2,
                  backgroundColor: idx < exIdx ? '#111318' : idx === exIdx ? '#10B981' : colors.border,
                }}
              />
            ))}
          </View>
        </View>
        <ExercisePlayer
          key={ex.id}
          exercise={ex}
          setNum={setNum}
          totalSets={ex.sets}
          onNextSet={() => {
            setSetNum(n => {
              const nextSet = n + 1;
              saveProgress(workout, exIdx, nextSet, true);
              return nextSet;
            });
          }}
          onSetCompleted={(finishedSetNum) => {
            const loggedSet = {
              set: finishedSetNum,
              weight: ex?.weight || 'Bodyweight',
              weightKg: parseLoad(ex?.weight).totalKg,
              externalWeightKg: parseLoad(ex?.weight).externalKg,
              reps: ex?.reps || '10',
            };
            const prevSets = setLogsRef.current[exIdx] || [];
            setLogsRef.current = {
              ...setLogsRef.current,
              [exIdx]: [...prevSets.filter(s => s.set !== finishedSetNum), loggedSet].sort((a, b) => a.set - b.set),
            };
            setCompletedSetsMap(prev => {
              const next = { ...prev, [exIdx]: Math.max(prev[exIdx] || 0, finishedSetNum) };
              saveProgress(workout, exIdx, finishedSetNum, true, true, next);
              return next;
            });
          }}
          onNextExercise={handleNextExercise}
          onRequestTerminate={() => setTerminateVisible(true)}
          onAdjustWeight={(deltaKg) => {
            setWorkout(prev => {
              const next = stampWorkoutDate({ ...prev, exercises: [...prev.exercises] });
              const cur = next.exercises[exIdx];
              const adjusted = adjustLoad(cur.weight, deltaKg);
              if (adjusted === String(cur.weight || '')) return prev;
              next.exercises[exIdx] = { ...cur, weight: adjusted };
              AsyncStorage.setItem('@haiil_workout_today', JSON.stringify(next)).catch(() => { });
              return next;
            });
          }}
          onAlternative={(alt) => {
            setWorkout(prev => {
              const next = stampWorkoutDate({ ...prev });
              const currentEx = next.exercises[exIdx];
              const newEx = {
                ...currentEx,
                id: alt.id,
                name: alt.name,
                equipment: alt.equipment,
                gifUrl: resolveExerciseGifUrl(alt) || currentEx.gifUrl,
                // Make the old exercise an alternative!
                alternatives: currentEx.alternatives.filter(a => a.id !== alt.id).concat({
                  id: currentEx.id,
                  name: currentEx.name,
                  equipment: currentEx.equipment,
                  gifUrl: resolveExerciseGifUrl(currentEx),
                }),
              };
              next.exercises = [...next.exercises];
              next.exercises[exIdx] = newEx;
              AsyncStorage.setItem('@haiil_workout_today', JSON.stringify(next)).catch(() => { });
              return next;
            });
            showNotification(t('workout.exerciseSwapped'), t('workout.switchedTo', { name: alt.name }), 'success');
          }}
          isLast={isLast}
        />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <WorkoutOverview
        workout={workout}
        hasStarted={hasStarted}
        activeExIdx={exIdx}
        activeSetNum={setNum}
        onOpenHistory={() => setMode('history')}
        onStart={() => {
          setHasStarted(true);
          saveProgress(workout, exIdx, setNum, true, true);
          setMode('player');
        }}
        onRefreshWorkout={async (saveMeta) => {
          resetSessionProgress();
          await fetchWorkout(true, true);
          if (saveMeta?.styleChanged) {
            setTimeout(() => setStylePrompt(saveMeta), 260);
          }
        }}
      />
      <StyleScheduleConfirmModal
        visible={Boolean(stylePrompt)}
        styleId={stylePrompt?.newStyle}
        onKeepCurrent={() => setStylePrompt(null)}
        onConfirmCompare={() => {
          const promptData = stylePrompt;
          setStylePrompt(null);
          navigation?.navigate?.('WeeklySchedule', {
            currentSplit: promptData?.currentSplit,
            suggestedSplit: promptData?.suggestedSplit,
            newStyle: promptData?.newStyle,
            prevStyle: promptData?.prevStyle,
            goal: promptData?.newGoal,
            onApplied: () => {
              resetSessionProgress();
              fetchWorkout(true, true);
            },
          });
        }}
      />
    </View>
  );
};

const getStyles = (colors) => StyleSheet.create({
  // Overview
  ovBadge: { alignSelf: 'flex-start', backgroundColor: colors.black, paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.full, marginBottom: Spacing.md },
  ovBadgeText: { fontSize: Typography.xs, color: colors.white, fontWeight: Typography.bold, letterSpacing: 0.5, textTransform: 'uppercase' },
  ovTitle: { fontSize: 44, fontWeight: Typography.black_w, color: colors.black, letterSpacing: -1.5, marginBottom: Spacing.sm, lineHeight: 48 },

  statRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  statIconWrap: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', shadowColor: colors.black, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.06, shadowRadius: 10, elevation: 2 },
  statIcon: { fontSize: 20 },
  statValue: { fontSize: Typography.lg, fontWeight: Typography.bold, color: colors.black, textTransform: 'capitalize' },
  statLabel: { fontSize: 11, color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: Typography.bold, marginTop: 2 },

  targetTitle: { fontSize: 12, color: colors.textMuted, textTransform: 'uppercase', fontWeight: Typography.bold, letterSpacing: 1.5, marginBottom: Spacing.md },
  focusTag: { backgroundColor: colors.white, paddingHorizontal: 16, paddingVertical: 10, borderRadius: Radius.full, shadowColor: colors.black, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 8, elevation: 1 },
  focusTagPrimary: { backgroundColor: colors.black },
  focusTagText: { fontSize: Typography.sm, color: colors.textSecondary, fontWeight: Typography.bold },
  focusTagTextPrimary: { color: colors.white },
  exListRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  exNumBadge: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.bgSecondary, alignItems: 'center', justifyContent: 'center' },
  exNumText: { fontSize: Typography.base, fontWeight: Typography.bold, color: colors.black },
  exListName: { fontSize: Typography.base, fontWeight: Typography.semiBold, color: colors.black },
  exListMeta: { fontSize: Typography.xs, color: colors.textTertiary, marginTop: 2 },
  exListMuscle: { fontSize: Typography.xs, color: colors.textMuted, marginTop: 1 },

  // Player Screen
  playerScreen: { flex: 1, backgroundColor: colors.white },
  playerHeader: { flexDirection: 'row', alignItems: 'center', paddingTop: Spacing.lg, paddingHorizontal: Spacing.lg, paddingBottom: Spacing.md, borderBottomWidth: 1, borderColor: colors.border },
  closeBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.bgSecondary, alignItems: 'center', justifyContent: 'center' },
  closeBtnText: { fontSize: Typography.lg, color: colors.black },
  playerHeaderTitle: { fontSize: Typography.base, fontWeight: Typography.bold, color: colors.black },
  playerHeaderSub: { fontSize: Typography.xs, color: colors.textMuted, marginTop: 2 },
  totalBar: { height: 3, backgroundColor: colors.bgTertiary },
  totalFill: { height: '100%', backgroundColor: colors.black },

  // Player Container
  playerContainer: { flexGrow: 1, padding: Spacing.lg, paddingBottom: 140, alignItems: 'center' },
  setProgress: { width: '100%', alignItems: 'center', marginBottom: Spacing.md },
  setLabel: { fontSize: Typography.sm, color: colors.textMuted, marginBottom: 8 },
  setDots: { flexDirection: 'row', gap: 8 },
  setDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.bgTertiary, borderWidth: 1.5, borderColor: colors.border },
  setDotFilled: { backgroundColor: colors.black, borderColor: colors.black },

  exVisual: { width: '100%', height: 180, backgroundColor: colors.bgSecondary, borderRadius: Radius.xl, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.md },
  exEmoji: { fontSize: 88 },
  exName: { fontSize: Typography.xxl, fontWeight: Typography.bold, color: colors.black, textAlign: 'center', letterSpacing: -0.5 },
  exMuscle: { fontSize: Typography.sm, color: colors.textMuted, marginBottom: Spacing.md },

  metricsRow: { flexDirection: 'row', backgroundColor: colors.bgSecondary, borderRadius: Radius.lg, padding: Spacing.lg, width: '100%', marginBottom: Spacing.sm, alignItems: 'center', gap: 1 },
  metric: { flex: 1, alignItems: 'center' },
  metricVal: { fontSize: Typography.xl, fontWeight: Typography.bold, color: colors.black },
  metricKey: { fontSize: Typography.xs, color: colors.textMuted, marginTop: 2 },

  elapsedText: { fontSize: Typography.hero, fontWeight: Typography.black_w, color: colors.black, letterSpacing: -3, marginVertical: Spacing.xs },
  exDesc: { fontSize: Typography.sm, color: colors.textTertiary, textAlign: 'center', lineHeight: 20, marginBottom: Spacing.sm, paddingHorizontal: Spacing.sm },

  altSheet: { width: '100%', backgroundColor: colors.bgSecondary, borderRadius: Radius.lg, padding: Spacing.md, marginBottom: Spacing.sm },
  altTitle: { fontSize: Typography.sm, fontWeight: Typography.bold, color: colors.black, marginBottom: Spacing.sm },
  altRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.border },
  altName: { fontSize: Typography.base, fontWeight: Typography.semiBold, color: colors.black },
  altEquip: { fontSize: Typography.sm, color: colors.textMuted },

  playerBtns: { flexDirection: 'row', gap: Spacing.md, width: '100%', marginTop: 'auto', paddingTop: Spacing.md },
  altBtn: { width: 90, backgroundColor: colors.white, borderRadius: Radius.xl, alignItems: 'center', justifyContent: 'center', paddingVertical: Spacing.sm, borderWidth: 1, borderColor: colors.border, ...Shadow.sm },
  altBtnText: { fontSize: 10, fontWeight: '800', color: colors.textSecondary, textAlign: 'center', textTransform: 'uppercase', letterSpacing: 0.5 },

  // Rest
  restWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', width: '100%' },
  restHeading: { fontSize: Typography.xl, fontWeight: Typography.bold, color: colors.black },
  restAdapt: { fontSize: Typography.sm, color: colors.textMuted, marginBottom: Spacing.xl, marginTop: 4 },
  restCount: { fontSize: 108, fontWeight: Typography.black_w, color: colors.black, letterSpacing: -5, lineHeight: 112 },
  restSecs: { fontSize: Typography.base, color: colors.textMuted, marginBottom: Spacing.xl },
  restBar: { width: '80%', height: 6, backgroundColor: colors.bgTertiary, borderRadius: Radius.full, overflow: 'hidden' },
  restFill: { height: '100%', backgroundColor: colors.black, borderRadius: Radius.full },
  skipBtn: { marginTop: Spacing.xl, padding: Spacing.md },
  skipText: { fontSize: Typography.base, color: colors.textTertiary, fontWeight: Typography.semiBold },

  // GIF Visual
  gifContainer: { width: '100%', height: 220, backgroundColor: colors.white, borderRadius: Radius.xl, overflow: 'hidden', marginBottom: Spacing.md, position: 'relative' },
  gifImage: { width: '100%', height: '100%' },
  gifLoading: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  gifBadge: { position: 'absolute', top: 12, right: 12, backgroundColor: 'rgba(0,0,0,0.7)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.full },
  gifBadgeText: { fontSize: 11, fontWeight: Typography.bold, color: colors.white, textTransform: 'uppercase', letterSpacing: 0.5 },

  // Done
  doneTitle: { fontSize: Typography.xxl, fontWeight: Typography.bold, color: colors.black, textAlign: 'center', letterSpacing: -0.5 },
  doneSub: { fontSize: Typography.base, color: colors.textMuted, textAlign: 'center', marginTop: 8 },

  // Complete
  completeScreen: { flex: 1, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  completeTitle: { fontSize: Typography.display, fontWeight: Typography.black_w, color: colors.black, letterSpacing: -2, textAlign: 'center' },
  completeSub: { fontSize: Typography.lg, color: colors.textMuted, marginTop: Spacing.sm, textAlign: 'center' },
  completeStats: { flexDirection: 'row', gap: Spacing.xxl, marginTop: Spacing.xxl },
  completeStat: { alignItems: 'center' },
  completeStatVal: { fontSize: Typography.xxxl, fontWeight: Typography.bold, color: colors.black },
  completeStatKey: { fontSize: Typography.sm, color: colors.textMuted, marginTop: 4 },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: colors.white, height: '85%', borderTopLeftRadius: Radius.xxl, borderTopRightRadius: Radius.xxl, overflow: 'hidden' },
  modalClose: { position: 'absolute', top: 16, right: 16, zIndex: 100, elevation: 10, width: 40, height: 40, backgroundColor: 'rgba(0,0,0,0.4)', borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  modalHeader: { width: '100%', alignItems: 'center', marginBottom: Spacing.xl },
  modalEmojiWrap: { width: 90, height: 90, backgroundColor: colors.bgSecondary, borderRadius: 45, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.md },
  modalTitle: { fontSize: Typography.xxl, fontWeight: Typography.bold, color: colors.black, textAlign: 'center', letterSpacing: -0.5 },
  modalSubtitle: { fontSize: Typography.sm, color: colors.textMuted, marginTop: 4, textTransform: 'capitalize' },
  modalMetrics: { flexDirection: 'row', backgroundColor: colors.bgSecondary, borderRadius: Radius.lg, padding: Spacing.md, gap: 1, marginBottom: Spacing.xl },
  modalMetric: { flex: 1, alignItems: 'center' },
  modalMetricVal: { fontSize: Typography.xl, fontWeight: Typography.bold, color: colors.black },
  modalMetricKey: { fontSize: Typography.xs, color: colors.textMuted, marginTop: 2 },
  modalSectionTitle: { fontSize: Typography.base, fontWeight: Typography.bold, color: colors.black, marginBottom: Spacing.sm, marginTop: Spacing.md },
  modalDesc: { fontSize: Typography.sm, color: colors.textSecondary, lineHeight: 22, marginBottom: Spacing.md },
  modalAltRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: Spacing.sm, borderBottomWidth: 1, borderColor: colors.border },
  modalAltName: { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: colors.black },
  modalAltEq: { fontSize: Typography.xs, color: colors.textMuted },
});
