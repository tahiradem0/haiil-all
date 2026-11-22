import { fetchWithFailover } from '../utils/apiFailover';
import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Animated, Modal, Image as RNImage, Platform, ActivityIndicator, PanResponder } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Typography, Radius, Shadow, Spacing } from '../theme';
import { useGlobalContext } from '../context/GlobalContext';
import { HaiilButton, HaiilCard, SectionHeader, Tag } from '../components/UIComponents';
import { useNotification } from '../components/NotificationProvider';
import { MuscleMap } from '../components/MuscleMap';
import { Feather, FontAwesome5 } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system/legacy';
import { useTranslation } from 'react-i18next';
import { Video, ResizeMode } from 'expo-av';

const API_KEY = process.env.EXPO_PUBLIC_RAPID_API_KEY || '';
const API_HOST = 'exercisedb.p.rapidapi.com';

// ── Adaptive Rest Timer ──────────────────────────────────────────────────
const RestTimer = ({ baseSeconds, intensity, onComplete }) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  const { showNotification } = useNotification();
  const adapted = intensity === 'hard' ? baseSeconds + 30 : intensity === 'easy' ? Math.max(30, baseSeconds - 15) : baseSeconds;
  const [remaining, setRemaining] = useState(adapted);
  const progress = useRef(new Animated.Value(1)).current;
  const bounce   = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(progress, { toValue: 0, duration: adapted * 1000, useNativeDriver: false }).start();
    
    const interval = setInterval(() => {
      setRemaining(r => {
        if (r <= 1) {
          clearInterval(interval);
          // Trigger the beautiful in-app toast instead of native push
          showNotification('Rest Complete! ⏱️', 'Time to get back to the workout.');
          Animated.sequence([
            Animated.spring(bounce, { toValue: 1.15, tension: 200, friction: 5, useNativeDriver: true }),
            Animated.spring(bounce, { toValue: 1,    tension: 200, friction: 5, useNativeDriver: true }),
          ]).start(() => setTimeout(onComplete, 400));
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const barW = progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  const adaptLabel = intensity === 'hard' ? '⬆ +30s (Intense set)' : intensity === 'easy' ? '⬇ −15s (Easy set)' : 'Standard rest';

  return (
    <View style={st.restWrap}>
      <Text style={st.restHeading}>{t('workout.restTime')}</Text>
      <Text style={st.restAdapt}>{adaptLabel}</Text>
      <Animated.Text style={[st.restCount, { transform: [{ scale: bounce }] }]}>{remaining}</Animated.Text>
      <Text style={st.restSecs}>{t('workout.seconds')}</Text>
      <View style={st.restBar}>
        <Animated.View style={[st.restFill, { width: barW }]} />
      </View>
      <Pressable style={st.skipBtn} onPress={onComplete}>
        <Text style={st.skipText}>{t('workout.skipRest')}</Text>
      </Pressable>
    </View>
  );
};

// ── useExerciseGif Hook ──────────────────────────────────────────────────
const useExerciseGif = (gifUrl) => {
  const [gifFailed, setGifFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [localUri, setLocalUri] = useState(null);

  useEffect(() => {
    let isMounted = true;
    const setupGif = async () => {
      if (!gifUrl) {
        if (isMounted) { setGifFailed(true); setLoading(false); }
        return;
      }

      // Check if it's a RapidAPI ExerciseDB URL
      const isExerciseDb = gifUrl.includes('exercisedb.io/image/');
      const match = isExerciseDb ? gifUrl.match(/image\/(\d+)/) : null;

      // If it's NOT an ExerciseDB URL (e.g., Cloudinary admin media), just use it directly
      if (!isExerciseDb) {
        if (isMounted) {
          setLocalUri(gifUrl);
          setLoading(false);
        }
        return;
      }

      // Handle ExerciseDB proxy download
      if (!match) {
        if (isMounted) { setGifFailed(true); setLoading(false); }
        return;
      }

      const imageEndpoint = `https://${API_HOST}/image?exerciseId=${match[1]}&resolution=180&ext=.gif`;
      const downloadUrl = `${imageEndpoint}&rapidapi-key=${API_KEY}`;

      if (Platform.OS === 'web') {
        if (isMounted) {
          setLocalUri(downloadUrl);
          setLoading(false);
        }
        return;
      }

      const fileUri = `${FileSystem.documentDirectory}exercise_${match[1]}.gif`;
      try {
        const info = await FileSystem.getInfoAsync(fileUri);
        if (info.exists) {
          if (isMounted) { setLocalUri(fileUri); setLoading(false); }
        } else {
          const result = await FileSystem.downloadAsync(downloadUrl, fileUri);
          if (result.status === 200 && isMounted) {
            setLocalUri(fileUri); setLoading(false);
          } else {
            if (isMounted) { setGifFailed(true); setLoading(false); }
          }
        }
      } catch (e) {
        if (isMounted) { setGifFailed(true); setLoading(false); }
      }
    };
    setupGif();
    return () => { isMounted = false; };
  }, [gifUrl]);

  return { localUri, loading, gifFailed, setLoading, setGifFailed };
};

// ── Exercise Thumbnail ──────────────────────────────────────────────────
const ExerciseThumbnail = ({ exercise, size = 56 }) => {
  const { colors } = useGlobalContext();
  const st = getStyles(colors);
  const { localUri, loading, gifFailed, setLoading, setGifFailed } = useExerciseGif(exercise.gifUrl);
  
  const isVideo = exercise.mediaType === 'video';
  const isCustom = exercise.gifUrl && !exercise.gifUrl.includes('exercisedb');

  if (localUri && !gifFailed) {
    return (
      <View style={{ width: size, height: size, borderRadius: 12, backgroundColor: isCustom ? '#000000' : colors.white, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', shadowColor: colors.black, shadowOpacity: 0.05, shadowRadius: 5, elevation: 2 }}>
        {loading && <ActivityIndicator size="small" color={colors.textMuted} style={{ position: 'absolute' }} />}
        {isVideo ? (
          <Video
            source={{ uri: localUri }}
            style={{ width: '100%', height: '100%' }}
            resizeMode={ResizeMode.CONTAIN}
            shouldPlay
            isLooping
            isMuted
            onLoad={() => setLoading(false)}
            onError={() => { setGifFailed(true); setLoading(false); }}
          />
        ) : (
          <RNImage
            source={{ uri: localUri }}
            style={{ width: '100%', height: '100%' }}
            resizeMode="contain"
            onLoad={() => setLoading(false)}
            onError={() => { setGifFailed(true); setLoading(false); }}
          />
        )}
      </View>
    );
  }

  return (
    <View style={{ width: size, height: size, borderRadius: 12, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', shadowColor: colors.black, shadowOpacity: 0.05, shadowRadius: 5, elevation: 2 }}>
      {loading && exercise.gifUrl && !gifFailed ? (
        <ActivityIndicator size="small" color={colors.textMuted} />
      ) : (
        <Text style={{ fontSize: size * 0.4 }}>{exercise.emoji || '🏋️'}</Text>
      )}
    </View>
  );
};

// ── Exercise Media Large (For Modal) ───────────────────────────────────────
const ExerciseMediaLarge = ({ exercise }) => {
  const { colors } = useGlobalContext();
  const { localUri, loading, gifFailed, setLoading, setGifFailed } = useExerciseGif(exercise.gifUrl);
  const isVideo = exercise.mediaType === 'video';
  const isCustom = exercise.gifUrl && !exercise.gifUrl.includes('exercisedb');

  if (localUri && !gifFailed) {
    if (isCustom) {
      return (
        <View style={{ width: '100%', aspectRatio: 1.1, marginBottom: Spacing.xl, backgroundColor: '#000000', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
          {loading && <ActivityIndicator size="large" color={colors.white} style={{ position: 'absolute' }} />}
          {isVideo ? (
            <Video
              source={{ uri: localUri }}
              style={{ width: '100%', height: '100%' }}
              resizeMode={ResizeMode.CONTAIN}
              shouldPlay
              isLooping
              isMuted
              onLoad={() => setLoading(false)}
              onError={() => { setGifFailed(true); setLoading(false); }}
            />
          ) : (
            <RNImage
              source={{ uri: localUri }}
              style={{ width: '100%', height: '100%' }}
              resizeMode="contain"
              onLoad={() => setLoading(false)}
              onError={() => { setGifFailed(true); setLoading(false); }}
            />
          )}
        </View>
      );
    } else {
      return (
        <View style={{ width: 110, height: 110, borderRadius: 55, backgroundColor: colors.bgSecondary, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.xl }}>
          <ExerciseThumbnail exercise={exercise} size={110} />
        </View>
      );
    }
  }

  return (
    <View style={{ width: 100, height: 100, borderRadius: 50, backgroundColor: colors.bgSecondary, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 24 }}>
      {loading && exercise.gifUrl && !gifFailed ? (
        <ActivityIndicator size="small" color={colors.textMuted} />
      ) : (
        <Text style={{ fontSize: 45 }}>{exercise.emoji || '🏋️'}</Text>
      )}
    </View>
  );
};

// ── Exercise GIF Visual ─────────────────────────────────────────────────
const ExerciseVisual = ({ exercise, active }) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  const { localUri, loading, gifFailed, setLoading, setGifFailed } = useExerciseGif(exercise.gifUrl);
  const bounce = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (active && !exercise.gifUrl) {
      Animated.loop(Animated.sequence([
        Animated.timing(bounce, { toValue: -10, duration: 480, useNativeDriver: true }),
        Animated.timing(bounce, { toValue: 0,   duration: 480, useNativeDriver: true }),
      ])).start();
    } else {
      bounce.stopAnimation(); bounce.setValue(0);
    }
  }, [active]);

  if (localUri && !gifFailed) {
    return (
      <View style={st.gifContainer}>
        {loading && (
          <View style={st.gifLoading}>
            <ActivityIndicator size="small" color={colors.textMuted} />
          </View>
        )}
        <RNImage
          source={{ uri: localUri }}
          style={st.gifImage}
          resizeMode="contain"
          onLoad={() => setLoading(false)}
          onError={(e) => { 
            console.warn('GIF load error:', e.nativeEvent.error || 'Unknown error');
            setGifFailed(true); 
            setLoading(false); 
          }}
        />
        {!loading && (
          <View style={st.gifBadge}>
            <Text style={st.gifBadgeText}>{exercise.muscleGroup}</Text>
          </View>
        )}
      </View>
    );
  }

  if (exercise.gifUrl && loading && !gifFailed) {
     return (
      <View style={st.gifContainer}>
          <View style={st.gifLoading}>
            <ActivityIndicator size="small" color={colors.textMuted} />
            <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 8 }}>{t('workout.downloading')}</Text>
          </View>
      </View>
     );
  }

  return (
    <Animated.View style={[st.exVisual, { transform: [{ translateY: bounce }] }]}>
      <Text style={st.exEmoji}>{exercise.emoji}</Text>
    </Animated.View>
  );
};

// ── Exercise Player ──────────────────────────────────────────────────────
const ExercisePlayer = ({ exercise, setNum, totalSets, onNextSet, onNextExercise, onAlternative, isLast }) => {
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
      <View style={[st.playerContainer, { justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={{ fontSize: 72, marginBottom: Spacing.md }}>✅</Text>
        <Text style={st.doneTitle}>{exercise.name}</Text>
        <Text style={st.doneSub}>{t('workout.allSetsComplete', { count: totalSets })}</Text>
        <HaiilButton
          title={isLast ? t('workout.finishWorkout') : t('workout.nextExercise')}
          onPress={onNextExercise}
          style={{ marginTop: Spacing.xxl, width: '100%' }}
        />
      </View>
    );
  }

  return (
    <ScrollView style={{ flex: 1, width: '100%' }} contentContainerStyle={st.playerContainer} showsVerticalScrollIndicator={false}>
      {/* Set Progress */}
      <View style={st.setProgress}>
        <Text style={st.setLabel}>{t('workout.set')} {setNum} / {totalSets}</Text>
        <View style={st.setDots}>
          {Array.from({ length: totalSets }).map((_, i) => (
            <View key={i} style={[st.setDot, i < setNum && st.setDotFilled]} />
          ))}
        </View>
      </View>

      {/* Visual */}
      <ExerciseVisual exercise={exercise} active={phase === 'active'} />

      <Text style={st.exName}>{exercise.name}</Text>
      <Text style={st.exMuscle}>{exercise.muscleGroup}</Text>

      {/* Metrics */}
      <View style={st.metricsRow}>
        {[[t('workout.reps'), exercise.reps], [t('workout.weight'), exercise.weight], [t('workout.rest'), `${exercise.restSeconds}s`]].map(([k, v]) => (
          <View key={k} style={st.metric}>
            <Text style={st.metricVal} numberOfLines={1} adjustsFontSizeToFit>{v}</Text>
            <Text style={st.metricKey}>{k}</Text>
          </View>
        ))}
      </View>

      {/* Elapsed / Countdown */}
      {phase === 'countdown' && (
        <View style={{ alignItems: 'center', marginVertical: Spacing.md }}>
           <Text style={{ fontSize: 64, fontWeight: '900', color: colors.black, letterSpacing: -2, lineHeight: 70 }}>{countdown}</Text>
           <Text style={{ fontSize: Typography.sm, color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 4, fontWeight: '700' }}>{t('workout.getReady')}</Text>
        </View>
      )}
      {phase === 'active' && (
        <Text style={st.elapsedText}>{elapsed}s</Text>
      )}

      <Text style={st.exDesc} numberOfLines={3}>{exercise.description}</Text>

      {/* Alternatives */}
      {showAlts && (exercise.alternatives || []).length > 0 && (
        <View style={st.altSheet}>
          <Text style={st.altTitle}>{t('workout.alternatives')}</Text>
          {(exercise.alternatives || []).map(a => (
            <Pressable key={a.id} style={st.altRow} onPress={() => { setShowAlts(false); onAlternative(a); }}>
              <ExerciseThumbnail exercise={a} size={48} />
              <View style={{ flex: 1, paddingHorizontal: Spacing.md }}>
                <Text style={st.altName}>{a.name}</Text>
                <Text style={st.altEquip}>{a.equipment}</Text>
              </View>
              <View style={{ backgroundColor: 'rgba(0,0,0,0.05)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.full }}>
                <Text style={{ fontSize: 10, fontWeight: '800', color: colors.black, textTransform: 'uppercase' }}>{t('workout.switch')}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      )}

      {/* Buttons */}
      <View style={st.playerBtns}>
        <AltExerciseButton onPress={() => setShowAlts(!showAlts)} />
        
        <View style={{ flex: 1 }}>
          {phase === 'countdown' && (
            <Pressable 
              onPress={() => setCountdownPaused(!countdownPaused)} 
              style={({ pressed }) => [
                { 
                  flex: 1, height: 56, borderRadius: Radius.full, 
                  backgroundColor: countdownPaused ? colors.black : colors.white, 
                  alignItems: 'center', justifyContent: 'center', 
                  flexDirection: 'row', gap: 8,
                  shadowColor: colors.black, shadowOpacity: 0.05, shadowRadius: 10, elevation: 2,
                  transform: [{ scale: pressed ? 0.96 : 1 }]
                }
              ]}
            >
              <Feather name={countdownPaused ? 'play' : 'pause'} size={18} color={countdownPaused ? colors.white : colors.black} />
              <Text style={{ fontSize: Typography.md, fontWeight: '700', color: countdownPaused ? colors.white : colors.black }}>
                {countdownPaused ? t('workout.resume') : t('workout.pause')}
              </Text>
            </Pressable>
          )}
          {phase === 'active' && (
            <HaiilButton title={t('workout.finishSet')} onPress={finishSet} variant="secondary" />
          )}
        </View>
      </View>
    </ScrollView>
  );
};

// ── Exercise Details Modal ───────────────────────────────────────────────
const ExerciseModal = ({ exercise, visible, onClose }) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  if (!exercise) return null;
  return (
    <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
      <View style={st.modalOverlay}>
        <View style={st.modalContent}>
          <Pressable style={st.modalClose} onPress={onClose}><Text style={{fontSize: 18, color: 'white', fontWeight: 'bold'}}>✕</Text></Pressable>
          
          <View style={st.modalHeader}>
            <ExerciseMediaLarge exercise={exercise} />
            <View style={{ paddingHorizontal: Spacing.xl, alignItems: 'center', width: '100%' }}>
              <Text style={st.modalTitle}>{exercise.name}</Text>
              <Text style={st.modalSubtitle}>{exercise.muscleGroup} • {exercise.equipment}</Text>
            </View>
          </View>
          
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{paddingBottom: 40, paddingHorizontal: Spacing.xl}}>
            <View style={st.modalMetrics}>
              <View style={st.modalMetric}>
                <Text style={st.modalMetricVal}>{exercise.sets}</Text>
                <Text style={st.modalMetricKey}>{t('workout.sets')}</Text>
              </View>
              <View style={st.modalMetric}>
                <Text style={st.modalMetricVal}>{exercise.reps}</Text>
                <Text style={st.modalMetricKey}>{t('workout.reps')}</Text>
              </View>
              <View style={st.modalMetric}>
                <Text style={st.modalMetricVal}>{exercise.restSeconds}s</Text>
                <Text style={st.modalMetricKey}>{t('workout.rest')}</Text>
              </View>
            </View>

            <Text style={st.modalSectionTitle}>{t('workout.howToPerform')}</Text>
            <Text style={st.modalDesc}>{exercise.description}</Text>

            <Text style={st.modalSectionTitle}>{t('workout.targetMuscle')}</Text>
            <Text style={st.modalDesc}>Used for developing strength and size in the {exercise.muscleGroup}.</Text>

            {exercise.alternatives && exercise.alternatives.length > 0 && (
              <>
                <Text style={st.modalSectionTitle}>{t('workout.recommendations')}</Text>
                {exercise.alternatives.map((alt, i) => (
                  <View key={i} style={st.modalAltRow}>
                    <Text style={st.modalAltName}>{alt.name}</Text>
                    <Text style={st.modalAltEq}>{alt.equipment}</Text>
                  </View>
                ))}
              </>
            )}
          </ScrollView>
        </View>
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
        height: 56, paddingHorizontal: Spacing.lg, backgroundColor: colors.black, borderRadius: Radius.full, 
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
        transform: [{ scale: scaleAnim }],
        shadowColor: colors.black, shadowOpacity: 0.15, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 4
      }}>
        <Animated.View style={{ transform: [{ rotate: spinAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
          <Feather name="refresh-cw" size={14} color={colors.white} />
        </Animated.View>
        <Text style={{ color: colors.white, fontSize: 10, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase' }}>{t('common.alternative')}</Text>
      </Animated.View>
    </Pressable>
  );
};


// ── Animated Start Button ──────────────────────────────────────────────────
const AnimatedStartButton = ({ onStart }) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const arrowAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(arrowAnim, { toValue: 6, duration: 600, useNativeDriver: true }),
        Animated.timing(arrowAnim, { toValue: 0, duration: 600, useNativeDriver: true })
      ])
    ).start();
  }, []);

  const handlePressIn = () => {
    Animated.spring(scaleAnim, { toValue: 0.96, tension: 300, friction: 20, useNativeDriver: true }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, { toValue: 1, tension: 300, friction: 20, useNativeDriver: true }).start();
  };

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }], marginTop: Spacing.lg, marginBottom: Spacing.xl, width: '100%', zIndex: 100 }}>
      <Pressable 
        style={{ 
          height: 64, backgroundColor: colors.black, borderRadius: Radius.full, 
          flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
          shadowColor: colors.black, shadowOpacity: 0.2, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 6
        }}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={onStart}
      >
        <Text style={{ color: colors.white, fontSize: 15, fontWeight: '900', letterSpacing: 2, textTransform: 'uppercase', marginRight: 8 }}>{t('workout.beginWorkout')}</Text>
        <Animated.View style={{ transform: [{ translateX: arrowAnim }] }}>
          <Feather name="arrow-right" size={20} color={colors.white} />
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
};


// ── Workout Overview ─────────────────────────────────────────────────────
const WorkoutOverview = ({ workout, onStart }) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const st = getStyles(colors);
  const [selectedEx, setSelectedEx] = useState(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const slideY  = useRef(new Animated.Value(24)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.spring(slideY,  { toValue: 0, tension: 80, friction: 14, useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bgSecondary }}>
      <ExerciseModal exercise={selectedEx} visible={!!selectedEx} onClose={() => setSelectedEx(null)} />
      <Animated.ScrollView style={{ flex: 1, backgroundColor: colors.bgSecondary }}
        contentContainerStyle={{ padding: Spacing.lg, paddingTop: Spacing.md, paddingBottom: 140 }}
        showsVerticalScrollIndicator={false}>

      <Animated.View style={{ opacity, transform: [{ translateY: slideY }], marginBottom: Spacing.md }}>
        <View style={st.ovBadge}><Text style={st.ovBadgeText}>AI Generated</Text></View>
        <Text style={st.ovTitle}>{workout.name}</Text>
        
        <View style={{ flexDirection: 'row', zIndex: 10, marginTop: Spacing.md }}>
          <View style={{ flex: 1.2, gap: Spacing.md }}>
            <View style={st.statRow}>
              <View style={st.statIconWrap}><Text style={st.statIcon}>⏱</Text></View>
              <View>
                <Text style={st.statValue}>{workout.duration} min</Text>
                <Text style={st.statLabel}>Duration</Text>
              </View>
            </View>
            
            <View style={st.statRow}>
              <View style={st.statIconWrap}><Text style={st.statIcon}>🔥</Text></View>
              <View>
                <Text style={st.statValue}>{workout.calories} kcal</Text>
                <Text style={st.statLabel}>Burn</Text>
              </View>
            </View>

            <View style={{ marginTop: Spacing.xs }}>
              <Text style={st.targetTitle}>Focus Areas</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {(workout?.muscleGroups || []).map((m, i) => (
                  <View key={m} style={[st.focusTag, i === 0 && st.focusTagPrimary]}>
                    <Text style={[st.focusTagText, i === 0 && st.focusTagTextPrimary]}>{m}</Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
          
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-start', marginTop: 10, marginLeft: -10, zIndex: 1 }}>
            <MuscleMap size={160} muscles={workout?.muscleGroups || []} />
          </View>
        </View>
      </Animated.View>

      <AnimatedStartButton onStart={onStart} />

      <SectionHeader title={`${(workout?.exercises || []).length} Exercises`} />
      {(workout?.exercises || []).map((ex, i) => (
        <HaiilCard key={ex.id} onPress={() => setSelectedEx(ex)}>
          <View style={st.exListRow}>
            <View style={st.exNumBadge}><Text style={st.exNumText}>{i + 1}</Text></View>
            <View style={{ flex: 1, paddingRight: Spacing.sm }}>
              <Text style={st.exListName}>{ex.name}</Text>
              <Text style={st.exListMeta}>{ex.sets} sets × {ex.reps}  ·  {ex.weight}</Text>
              <Text style={st.exListMuscle}>{ex.muscleGroup}</Text>
            </View>
            <ExerciseThumbnail exercise={ex} size={56} />
          </View>
        </HaiilCard>
      ))}
      </Animated.ScrollView>
    </SafeAreaView>
  );
};

// ── WORKOUT SCREEN ───────────────────────────────────────────────────────
export const WorkoutScreen = () => {
  const { colors, userContact } = useGlobalContext();
  const st = getStyles(colors);
  const { showNotification } = useNotification();
  const [workout, setWorkout] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState('overview'); // overview | player | complete
  const [exIdx, setExIdx] = useState(0);
  const [setNum, setSetNum] = useState(1);

  const fetchWorkout = async () => {
    try {
      if (!userContact) return;
      setLoading(true);

      const cached = await AsyncStorage.getItem('@haiil_workout_today');
      if (cached) {
        setWorkout(JSON.parse(cached));
        setLoading(false);
      }

      const res = await fetchWithFailover(`/workout-ai/today?contact=${userContact}`, {
        headers: {
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache',
          'Expires': '0',
        },
      });
      
      if (res.ok) {
        const data = await res.json();
        if (data && data.exists === false) {
           await generateAIWorkout();
        } else {
           setWorkout(data);
           await AsyncStorage.setItem('@haiil_workout_today', JSON.stringify(data));
        }
      } else if (res.status === 404) {
        // Fallback for live server which still returns 404
        await generateAIWorkout();
      } else {
        if (!cached) setWorkout(null);
      }
    } catch (err) {
      console.warn('Failed to load workout', err);
      setWorkout(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWorkout();
  }, [userContact]);

  const generateAIWorkout = async () => {
    try {
      setLoading(true);
      const res = await fetchWithFailover(`/workout-ai/generate?contact=${userContact}`, { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        if (data.statusCode >= 400 || data.error) {
           let errMsg = 'Failed to generate workout. The AI model might be busy.';
           try {
             if (data.error && data.error.message) errMsg = data.error.message;
             else if (typeof data.message === 'string' && data.message.includes('"error"')) {
               const parsed = JSON.parse(data.message);
               if (parsed.error && parsed.error.message) errMsg = parsed.error.message;
             } else if (data.message) {
               errMsg = data.message;
             }
           } catch (e) {}
           showNotification('Coach AI', errMsg, 'error');
           return;
        }
        setWorkout(data);
        await AsyncStorage.setItem('@haiil_workout_today', JSON.stringify(data));
        showNotification('Coach AI', 'Workout generated successfully!', 'success');
      }
    } catch (err) {
      console.warn('Failed to generate AI workout', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={{ marginTop: 16, color: colors.textSecondary, fontWeight: '600' }}>Coach AI is building your workout...</Text>
      </View>
    );
  }

  if (!workout) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background, padding: 24 }}>
        <Text style={{ fontSize: 48, marginBottom: 16 }}>🤖</Text>
        <Text style={{ fontSize: 24, fontWeight: '800', color: colors.text, marginBottom: 8 }}>No Workout Today</Text>
        <Text style={{ textAlign: 'center', color: colors.textSecondary, marginBottom: 32 }}>Have Coach AI build a personalized, scientifically sound workout for you based on your profile.</Text>
        <HaiilButton title="Generate AI Workout" onPress={generateAIWorkout} />
      </View>
    );
  }


  const ex = workout.exercises[exIdx];
  const isLast = exIdx === workout.exercises.length - 1;

  const handleNextExercise = () => {
    if (isLast) { 
      setMode('complete'); 
      showNotification('Workout Complete! 🎉', `You burned ${workout.calories} kcal in ${workout.duration} min.`, 'success');
    }
    else { setExIdx(i => i + 1); setSetNum(1); }
  };

  // Completion
  if (mode === 'complete') {
    return (
      <View style={st.completeScreen}>
        <Text style={{ fontSize: 88, marginBottom: Spacing.lg }}>🎉</Text>
        <Text style={st.completeTitle}>Workout{'\n'}Complete!</Text>
        <Text style={st.completeSub}>{workout.name}</Text>
        <View style={st.completeStats}>
          {[[workout?.duration || 45, 'minutes'], [workout?.calories || 350, 'calories'], [(workout?.exercises || []).length, 'exercises']].map(([v, k]) => (
            <View key={k} style={st.completeStat}>
              <Text style={st.completeStatVal}>{v}</Text>
              <Text style={st.completeStatKey}>{k}</Text>
            </View>
          ))}
        </View>
        <HaiilButton title="Back to Home" onPress={() => { setMode('overview'); setExIdx(0); setSetNum(1); }}
          style={{ marginTop: Spacing.xxl, width: '80%' }} />
      </View>
    );
  }

  if (mode === 'player') {
    const totalPct = (exIdx / workout.exercises.length) * 100;
    return (
      <View style={st.playerScreen}>
        {/* Header */}
        <View style={st.playerHeader}>
          <Pressable style={st.closeBtn} onPress={() => setMode('overview')}>
            <Text style={st.closeBtnText}>✕</Text>
          </Pressable>
          <View style={{ alignItems: 'center', flex: 1 }}>
            <Text style={st.playerHeaderTitle}>{workout.name}</Text>
            <Text style={st.playerHeaderSub}>{exIdx + 1} / {workout.exercises.length} exercises</Text>
          </View>
          <View style={{ width: 40 }} />
        </View>
        {/* Overall progress */}
        <View style={st.totalBar}>
          <View style={[st.totalFill, { width: `${totalPct}%` }]} />
        </View>
        <ExercisePlayer
          key={ex.id}
          exercise={ex}
          setNum={setNum}
          totalSets={ex.sets}
          onNextSet={() => setSetNum(n => n + 1)}
          onNextExercise={handleNextExercise}
          onAlternative={(alt) => {
            setWorkout(prev => {
              const next = { ...prev };
              const currentEx = next.exercises[exIdx];
              const newEx = {
                ...currentEx,
                id: alt.id,
                name: alt.name,
                equipment: alt.equipment,
                gifUrl: alt.gifUrl || currentEx.gifUrl,
                // Make the old exercise an alternative!
                alternatives: currentEx.alternatives.filter(a => a.id !== alt.id).concat({
                  id: currentEx.id,
                  name: currentEx.name,
                  equipment: currentEx.equipment,
                  gifUrl: currentEx.gifUrl,
                }),
              };
              next.exercises = [...next.exercises];
              next.exercises[exIdx] = newEx;
              return next;
            });
            showNotification('Exercise Swapped', `Switched to ${alt.name}`, 'success');
          }}
          isLast={isLast}
        />
      </View>
    );
  }

  return <WorkoutOverview workout={workout} onStart={() => setMode('player')} />;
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
