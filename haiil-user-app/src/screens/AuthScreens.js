import { fetchWithFailover } from '../utils/apiFailover';
import React, { useState, useRef, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  View, Text, StyleSheet, TextInput, Pressable,
  Animated, KeyboardAvoidingView, Platform, Dimensions, ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Radius, Spacing } from '../theme';
import { HaiilButton, PinDot, HaiilLogo } from '../components/UIComponents';
import { calculateMetrics } from '../utils/calculations';
import { useGlobalContext } from '../context/GlobalContext';
import { useTranslation } from 'react-i18next';

const { width, height } = Dimensions.get('window');

// Persist member session JWT & short-lived OTP token before screen transitions.
const persistAuth = async (data) => {
  try {
    if (data?.access_token) {
      await AsyncStorage.setItem('haiil_member_jwt', data.access_token);
    }
    if (data?.otp_session) {
      await AsyncStorage.setItem('haiil_otp_session', data.otp_session);
    }
  } catch (e) {
    // Non-fatal; protected requests will trigger re-auth on 401 if storage failed.
  }
};

const isValidContactFormat = (raw) => {
  const clean = String(raw || '').trim();
  if (!clean) return false;
  if (clean.includes('@')) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean);
  }
  const digits = clean.replace(/[\s\-()+]/g, '');
  return /^\d{7,15}$/.test(digits);
};

// ── Contact helpers (phone autofill / auto-format) ────────────────────────
const phoneDigits = (raw) => String(raw || '').replace(/[^\d]/g, '');

// Accepts 09XXXXXXXX, 9XXXXXXXX, 2519XXXXXXXX and +2519XXXXXXXX, and returns
// one consistent value the API understands. Email addresses pass through.
const canonicalContactValue = (raw, type = 'phone') => {
  const clean = String(raw || '').trim();
  if (type === 'email' || clean.includes('@')) return clean.toLowerCase();
  const d = phoneDigits(clean);
  if (!d) return '';
  if (d.startsWith('251') && d.length >= 12) return `+${d.slice(0, 12)}`;
  if (d.startsWith('0')) return d.slice(0, 10);
  if ((d.startsWith('7') || d.startsWith('9')) && d.length >= 9) return `0${d.slice(0, 9)}`;
  return d;
};

// The API is happiest with one canonical international form; sending +251…
// works on both the current backend and older deployments.
const toApiContact = (raw, type = 'phone') => {
  const clean = canonicalContactValue(raw, type);
  if (!clean || clean.includes('@')) return clean;
  const d = phoneDigits(clean);
  if (d.startsWith('251') && d.length >= 12) return `+${d.slice(0, 12)}`;
  if (d.startsWith('0') && d.length >= 10) return `+251${d.slice(1, 10)}`;
  if ((d.startsWith('7') || d.startsWith('9')) && d.length >= 9) return `+251${d.slice(0, 9)}`;
  return clean;
};

// Human-friendly grouping while the field is not focused.
const formatPhoneDisplay = (raw) => {
  const value = canonicalContactValue(raw, 'phone');
  if (!value) return '';
  if (value.startsWith('+251')) {
    const rest = value.slice(4);
    return [`+251`, rest.slice(0, 2), rest.slice(2, 5), rest.slice(5, 9)]
      .filter(Boolean)
      .join(' ');
  }
  if (value.startsWith('0')) {
    return [value.slice(0, 4), value.slice(4, 7), value.slice(7, 10)]
      .filter(Boolean)
      .join(' ');
  }
  return value;
};

const maskContact = (contact) => {
  const value = String(contact || '');
  if (value.includes('@')) {
    const [name, domain] = value.split('@');
    return `${name.slice(0, 2)}…@${domain}`;
  }
  return formatPhoneDisplay(value) || value;
};

// Keyboard digit/backspace listener on web so PIN screens support desktop typing.
const useWebPinKeyboard = (enabled, onDigit, onBackspace) => {
  const handlersRef = useRef({ onDigit, onBackspace });
  handlersRef.current = { onDigit, onBackspace };

  useEffect(() => {
    if (!enabled || Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const onKeyDown = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handlersRef.current.onDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handlersRef.current.onBackspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled]);
};

const NoticeBanner = ({ message, tone = 'error' }) => {
  if (!message) return null;
  const isSuccess = tone === 'success';
  return (
    <View style={[s.banner, isSuccess ? s.bannerSuccess : s.bannerError]}>
      <Ionicons
        name={isSuccess ? 'checkmark-circle' : 'alert-circle'}
        size={16}
        color={isSuccess ? '#15803D' : '#DC2626'}
        style={{ marginRight: 8 }}
      />
      <Text style={[s.bannerText, { color: isSuccess ? '#15803D' : '#DC2626' }]}>
        {message}
      </Text>
    </View>
  );
};

// ── Splash ────────────────────────────────────────────────────────────────
export const SplashScreen = ({ onFinish }) => {
  const { t } = useTranslation();
  const { colors } = useGlobalContext();
  const opacity = useRef(new Animated.Value(0)).current;
  const scale   = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
      Animated.spring(scale,   { toValue: 1, tension: 80, friction: 10, useNativeDriver: true }),
    ]).start(() =>
      setTimeout(() =>
        Animated.timing(opacity, { toValue: 0, duration: 400, useNativeDriver: true }).start(onFinish),
      1600)
    );
  }, []);

  return (
    <Animated.View style={[s.splash, { backgroundColor: colors.white, opacity }]}>
      <Animated.View style={{ alignItems: 'center', transform: [{ scale }] }}>
        <HaiilLogo size={88} style={{ marginBottom: Spacing.md }} />
        <Text style={[s.splashBrand, { color: colors.black }]}>{t('onboarding.brandName')}</Text>
        <Text style={[s.splashTag, { color: colors.textMuted }]}>{t('onboarding.splashTag')}</Text>
      </Animated.View>
    </Animated.View>
  );
};

// ── Auth Entry (OTP First-Time Activation + Returning Member PIN Login) ────
export const AuthScreen = ({
  initialContact = '',
  initialMode = 'otp',
  onOTPSent,
  onPinLogin,
}) => {
  const { t } = useTranslation();
  const { isAmharic, toggleAmharic, colors, userContact } = useGlobalContext();
  const [mode, setMode] = useState(initialMode === 'pin' ? 'pin' : 'otp');
  const initialIsEmail = String(initialContact || '').includes('@');
  const [contact, setContact] = useState(
    initialIsEmail ? (initialContact || '') : formatPhoneDisplay(initialContact),
  );
  const [contactType, setContactType] = useState(initialIsEmail ? 'email' : 'phone');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const pinInputRef = useRef(null);
  const slideY = useRef(new Animated.Value(40)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const isEmail = String(initialContact || '').includes('@');
    setContact(isEmail ? (initialContact || '') : formatPhoneDisplay(initialContact));
    setContactType(isEmail ? 'email' : 'phone');
  }, [initialContact]);

  useEffect(() => {
    setMode(initialMode === 'pin' ? 'pin' : 'otp');
  }, [initialMode]);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.spring(slideY,  { toValue: 0, tension: 80, friction: 14, useNativeDriver: true }),
    ]).start();
  }, []);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setErrorMsg('');
  };

  const switchContactType = (nextType) => {
    if (nextType === contactType) return;
    setContactType(nextType);
    setContact('');
    setPin('');
    setErrorMsg('');
  };

  const resolvedContact = () => toApiContact(contact, contactType);

  const applySavedContact = () => {
    if (!userContact) return;
    setContact(userContact);
    setContactType(String(userContact).includes('@') ? 'email' : 'phone');
    setErrorMsg('');
  };

  const sendOtp = async () => {
    const cleanContact = resolvedContact();
    if (!cleanContact) {
      setErrorMsg(t('login.errorContactRequired'));
      return;
    }
    if (!isValidContactFormat(cleanContact)) {
      setErrorMsg(t('login.errorInvalidContact'));
      return;
    }
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await fetchWithFailover('/members/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contact: cleanContact }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || t('onboarding.otpSendError'));
      setLoading(false);
      onOTPSent(cleanContact);
    } catch (err) {
      setLoading(false);
      setErrorMsg(err.message || t('onboarding.serverError'));
    }
  };

  const signInWithPin = async () => {
    const cleanContact = resolvedContact();
    const cleanPin = pin.replace(/[^0-9]/g, '').slice(0, 4);
    if (!cleanContact) {
      setErrorMsg(t('login.errorContactRequired'));
      return;
    }
    if (!isValidContactFormat(cleanContact)) {
      setErrorMsg(t('login.errorInvalidContact'));
      return;
    }
    if (!/^\d{4}$/.test(cleanPin)) {
      setErrorMsg(t('login.errorInvalidPin'));
      return;
    }
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await fetchWithFailover('/members/verify-pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contact: cleanContact, pin: cleanPin }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || t('pin.incorrectPin'));
      await persistAuth(data);
      setLoading(false);
      onPinLogin?.(data.contact || cleanContact, data);
    } catch (err) {
      setLoading(false);
      setErrorMsg(err.message || t('pin.incorrectPin'));
    }
  };

  const showSavedContact = Boolean(
    userContact && userContact !== contact && userContact !== resolvedContact(),
  );

  return (
    <KeyboardAvoidingView
      style={[s.screen, { backgroundColor: colors.white }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={s.authScroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Animated.View style={[s.authCard, { opacity, transform: [{ translateY: slideY }] }]}>
          <View style={s.topHeaderRow}>
            <HaiilLogo size={44} />
            <Pressable
              onPress={() => toggleAmharic(!isAmharic)}
              style={[s.langPill, { backgroundColor: colors.bgSecondary }]}
            >
              <Ionicons name="globe-outline" size={14} color={colors.textSecondary} />
              <Text style={[s.langPillText, { color: colors.textSecondary }]}>
                {isAmharic ? 'English' : 'አማርኛ'}
              </Text>
            </Pressable>
          </View>

          <Text style={[s.authTitle, { color: colors.textPrimary }]}>{t('login.title')}</Text>
          <Text style={[s.authSubtitle, { color: colors.textTertiary }]}>{t('login.subtitle')}</Text>

          <View style={[s.segmented, { backgroundColor: colors.bgSecondary }]}>
            {[
              { id: 'otp', label: t('login.modeOtp') },
              { id: 'pin', label: t('login.modePin') },
            ].map((tab) => {
              const active = mode === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => switchMode(tab.id)}
                  style={[s.segTab, active && { backgroundColor: colors.white }]}
                >
                  <Text style={[s.segTabText, { color: active ? colors.black : colors.textTertiary }]}>
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={s.labelRow}>
            <Text style={[s.fieldLabel, { color: colors.textSecondary }]}>
              {contactType === 'phone' ? t('login.phoneNumber') : t('login.emailLabel')}
            </Text>
            <Pressable
              onPress={() => switchContactType(contactType === 'phone' ? 'email' : 'phone')}
              hitSlop={10}
            >
              <Text style={[s.labelAction, { color: colors.textTertiary }]}>
                {contactType === 'phone' ? t('login.useEmail') : t('login.usePhone')}
              </Text>
            </Pressable>
          </View>

          <View style={[s.inputShell, { backgroundColor: colors.bgSecondary, borderColor: colors.border }]}>
            <Ionicons
              name={contactType === 'phone' ? 'call-outline' : 'mail-outline'}
              size={18}
              color={colors.textMuted}
              style={{ marginRight: 10 }}
            />
            <TextInput
              style={[s.inputInner, { color: colors.textPrimary }]}
              value={contact}
              onChangeText={(val) => {
                setContact(val);
                if (errorMsg) setErrorMsg('');
              }}
              onBlur={() => {
                if (contactType === 'phone' && contact) setContact(formatPhoneDisplay(contact));
              }}
              placeholder={
                contactType === 'phone'
                  ? t('login.phoneOnlyPlaceholder')
                  : t('login.emailPlaceholder')
              }
              placeholderTextColor={colors.textMuted}
              keyboardType={contactType === 'phone' ? 'phone-pad' : 'email-address'}
              autoComplete={contactType === 'phone' ? 'tel' : 'email'}
              textContentType={contactType === 'phone' ? 'telephoneNumber' : 'emailAddress'}
              inputMode={contactType === 'phone' ? 'tel' : 'email'}
              name={contactType === 'phone' ? 'tel' : 'email'}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={contactType === 'phone' ? 18 : 120}
              returnKeyType={mode === 'otp' ? 'send' : 'next'}
              onSubmitEditing={mode === 'otp' ? sendOtp : () => pinInputRef.current?.focus()}
            />
          </View>

          {contactType === 'phone' && (
            <Text style={[s.fieldHint, { color: colors.textMuted }]}>
              {t('login.phoneHint')}
            </Text>
          )}

          {showSavedContact && (
            <Pressable
              onPress={applySavedContact}
              style={[s.savedRow, { backgroundColor: colors.bgSecondary }]}
            >
              <Ionicons name="person-circle-outline" size={18} color={colors.textTertiary} />
              <Text style={[s.savedText, { color: colors.textSecondary }]} numberOfLines={1}>
                {t('login.continueAs', { contact: maskContact(userContact) })}
              </Text>
              <Ionicons name="arrow-forward" size={16} color={colors.textMuted} />
            </Pressable>
          )}

          {mode === 'pin' && (
            <View style={{ marginTop: Spacing.lg }}>
              <Text style={[s.fieldLabel, { color: colors.textSecondary }]}>
                {t('login.pinLabel')}
              </Text>
              <View style={[s.pinInputShell, { backgroundColor: colors.bgSecondary }]}>
                <TextInput
                  ref={pinInputRef}
                  style={[s.pinInput, { color: colors.textPrimary }]}
                  value={pin}
                  onChangeText={(val) => {
                    setPin(val.replace(/[^0-9]/g, '').slice(0, 4));
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="••••"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="number-pad"
                  inputMode="numeric"
                  secureTextEntry
                  autoComplete="off"
                  textContentType="none"
                  maxLength={4}
                  returnKeyType="done"
                  onSubmitEditing={signInWithPin}
                />
              </View>
            </View>
          )}

          <NoticeBanner message={errorMsg} tone="error" />

          <HaiilButton
            title={mode === 'otp' ? t('login.loginButton') : t('login.signInWithPinButton')}
            onPress={mode === 'otp' ? sendOtp : signInWithPin}
            loading={loading}
            style={{ marginTop: Spacing.lg, borderRadius: Radius.lg }}
          />

          {mode === 'pin' && (
            <Pressable
              onPress={() => switchMode('otp')}
              style={{ alignItems: 'center', marginTop: Spacing.md, paddingVertical: 6 }}
            >
              <Text style={[s.linkText, { color: colors.textSecondary }]}>{t('login.forgotPinUseOtp')}</Text>
            </Pressable>
          )}

          <Text style={[s.note, { color: colors.textMuted }]}>{t('login.mustBeRegistered')}</Text>
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

// ── OTP ──────────────────────────────────────────────────────────────────
export const OTPScreen = ({ contact, onVerified, onBack }) => {
  const { t } = useTranslation();
  const { colors } = useGlobalContext();
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const inputs = useRef([]);
  const opacity = useRef(new Animated.Value(0)).current;
  const slideY  = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 450, useNativeDriver: true }),
      Animated.spring(slideY,  { toValue: 0, tension: 80, friction: 14, useNativeDriver: true }),
    ]).start();
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const verifyOtpCode = async (codeStr) => {
    const cleanCode = String(codeStr || '').replace(/[^0-9]/g, '');
    if (cleanCode.length !== 6) {
      setErrorMsg(t('otp.enterAllDigits'));
      return;
    }
    setErrorMsg('');
    setStatusMsg('');
    setLoading(true);
    try {
      const res = await fetchWithFailover('/members/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: contact, code: cleanCode }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || t('otp.invalidCode'));
      await persistAuth(data);
      setLoading(false);
      onVerified(data);
    } catch (err) {
      setLoading(false);
      setErrorMsg(err.message || t('otp.invalidCode'));
    }
  };

  const handleChange = (text, idx) => {
    if (errorMsg) setErrorMsg('');
    if (statusMsg) setStatusMsg('');
    const digitsOnly = String(text || '').replace(/[^0-9]/g, '');

    if (digitsOnly.length > 1) {
      const pasted = digitsOnly.slice(0, 6).split('');
      const pastedOtp = ['', '', '', '', '', ''];
      pasted.forEach((char, i) => { pastedOtp[i] = char; });
      setOtp(pastedOtp);
      const nextFocus = Math.min(pasted.length - 1, 5);
      inputs.current[nextFocus]?.focus();
      if (pastedOtp.every((d) => d)) {
        verifyOtpCode(pastedOtp.join(''));
      }
      return;
    }

    const updatedOtp = [...otp];
    updatedOtp[idx] = digitsOnly;
    setOtp(updatedOtp);

    if (digitsOnly && idx < 5) {
      inputs.current[idx + 1]?.focus();
    }

    if (updatedOtp.every((d) => d)) {
      verifyOtpCode(updatedOtp.join(''));
    }
  };

  const handleKeyPress = (e, idx) => {
    if (e.nativeEvent.key === 'Backspace' && !otp[idx] && idx > 0) {
      const updatedOtp = [...otp];
      updatedOtp[idx - 1] = '';
      setOtp(updatedOtp);
      inputs.current[idx - 1]?.focus();
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || loading) return;
    setErrorMsg('');
    setStatusMsg('');
    setLoading(true);
    try {
      const res = await fetchWithFailover('/members/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contact }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || t('otp.resendFailed'));
      setLoading(false);
      setStatusMsg(t('otp.resentSuccess'));
      setCooldown(30);
    } catch (err) {
      setLoading(false);
      setErrorMsg(err.message || t('otp.resendError'));
    }
  };

  return (
    <KeyboardAvoidingView
      style={[s.screen, { backgroundColor: colors.white }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={s.scrollCenter} keyboardShouldPersistTaps="handled">
        <Animated.View style={[s.authCard, { opacity, transform: [{ translateY: slideY }] }]}>
          {onBack && (
            <Pressable onPress={onBack} style={s.backRow}>
              <Ionicons name="arrow-back" size={18} color={colors.textSecondary} />
              <Text style={[s.backText, { color: colors.textSecondary }]}>
                {t('otp.changeContact')}
              </Text>
            </Pressable>
          )}

          <Text style={[s.title, { color: colors.textPrimary }]}>{t('otp.verifyCode')}</Text>
          <Text style={[s.sub, { color: colors.textTertiary }]}>
            {t('otp.sentCode')}{'\n'}
            <Text style={{ fontWeight: Typography.bold, color: colors.black }}>{contact}</Text>
          </Text>

          <View style={s.otpRow}>
            {otp.map((d, i) => (
              <TextInput
                key={i}
                ref={(r) => { inputs.current[i] = r; }}
                style={[
                  s.otpBox,
                  { backgroundColor: colors.bgSecondary, color: colors.black, borderColor: colors.border },
                  d && { borderColor: colors.black, backgroundColor: colors.white },
                  errorMsg && { borderColor: '#DC2626' },
                ]}
                value={d}
                onChangeText={(val) => handleChange(val, i)}
                onKeyPress={(e) => handleKeyPress(e, i)}
                keyboardType="number-pad"
                textAlign="center"
                maxLength={6}
              />
            ))}
          </View>

          <NoticeBanner message={errorMsg} tone="error" />
          <NoticeBanner message={statusMsg} tone="success" />

          <HaiilButton
            title={t('otp.verify')}
            onPress={() => verifyOtpCode(otp.join(''))}
            loading={loading}
            style={{ marginTop: Spacing.md }}
          />

          <Pressable
            style={{ alignItems: 'center', marginTop: Spacing.lg }}
            onPress={handleResend}
            disabled={loading || cooldown > 0}
          >
            <Text style={[s.note, { color: colors.textMuted, marginTop: 0 }]}>
              {cooldown > 0 ? (
                t('otp.resendIn', { sec: cooldown })
              ) : (
                <>
                  {t('otp.didntGetIt')}{' '}
                  <Text style={{ color: colors.black, fontWeight: Typography.bold }}>{t('otp.resend')}</Text>
                </>
              )}
            </Text>
          </Pressable>

          <Text style={[s.note, { color: colors.textMuted }]}>{t('otp.checkContactHint')}</Text>
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

// ── PIN Setup ─────────────────────────────────────────────────────────────
export const PinSetupScreen = ({ onPinSet, onBack }) => {
  const { t } = useTranslation();
  const { colors } = useGlobalContext();
  const [pin, setPin] = useState([]);
  const [stage, setStage] = useState('create');
  const [firstPin, setFirstPin] = useState([]);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const shakeX = useRef(new Animated.Value(0)).current;

  const shake = () => Animated.sequence([
    Animated.timing(shakeX, { toValue: 10, duration: 55, useNativeDriver: true }),
    Animated.timing(shakeX, { toValue: -10, duration: 55, useNativeDriver: true }),
    Animated.timing(shakeX, { toValue: 8, duration: 55, useNativeDriver: true }),
    Animated.timing(shakeX, { toValue: 0, duration: 55, useNativeDriver: true }),
  ]).start();

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];

  const handleDigit = async (k) => {
    if (!k || saving) return;
    if (errorMsg) setErrorMsg('');
    if (pin.length >= 4) return;
    const nextPin = [...pin, k];
    setPin(nextPin);
    if (nextPin.length === 4) {
      if (stage === 'create') {
        setFirstPin(nextPin);
        setStage('confirm');
        setTimeout(() => setPin([]), 250);
      } else if (nextPin.join('') === firstPin.join('')) {
        setSaving(true);
        try {
          await onPinSet(nextPin.join(''));
        } catch (err) {
          setSaving(false);
          setErrorMsg(err?.message || t('onboarding.serverError'));
          shake();
          setTimeout(() => { setPin([]); setStage('create'); setFirstPin([]); }, 500);
        }
      } else {
        setErrorMsg(t('pin.mismatchError'));
        shake();
        setTimeout(() => { setPin([]); setStage('create'); setFirstPin([]); }, 550);
      }
    }
  };

  const handleBackspace = () => {
    if (saving) return;
    setPin((p) => p.slice(0, -1));
  };

  useWebPinKeyboard(true, handleDigit, handleBackspace);

  return (
    <View style={[s.screen, s.pinScreen, { backgroundColor: colors.white }]}>
      <View style={s.pinContainer}>
        {onBack && (
          <Pressable onPress={onBack} style={[s.backRow, { alignSelf: 'flex-start' }]}>
            <Ionicons name="arrow-back" size={18} color={colors.textSecondary} />
            <Text style={[s.backText, { color: colors.textSecondary }]}>{t('pin.backToOtp')}</Text>
          </Pressable>
        )}
        <Text style={[s.title, { color: colors.textPrimary, textAlign: 'center' }]}>
          {stage === 'create' ? t('pin.createPin') : t('pin.confirmPin')}
        </Text>
        <Text style={[s.sub, { color: colors.textTertiary, textAlign: 'center' }]}>
          {saving ? t('pin.savingPin') : (stage === 'create' ? t('pin.createSub') : t('pin.confirmSub'))}
        </Text>
        <Animated.View style={[s.dotsRow, { transform: [{ translateX: shakeX }] }]}>
          {[0, 1, 2, 3].map((i) => <PinDot key={i} filled={i < pin.length} />)}
        </Animated.View>
        <NoticeBanner message={errorMsg} tone="error" />
        <View style={s.keypad}>
          {keys.map((k, i) => (
            <Pressable
              key={i}
              disabled={!k || saving}
              onPress={() => (k === '⌫' ? handleBackspace() : handleDigit(k))}
              style={({ pressed }) => [
                s.key,
                pressed && { backgroundColor: colors.bgSecondary },
                !k && { opacity: 0 },
              ]}
            >
              {k === '⌫'
                ? <Ionicons name="backspace-outline" size={24} color={colors.textSecondary} />
                : <Text style={[s.keyText, { color: colors.textPrimary }]}>{k}</Text>}
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
};

// ── PIN Login ─────────────────────────────────────────────────────────────
export const PinLoginScreen = ({ contact, onLogin, onForgotPin, onSwitchAccount }) => {
  const { t } = useTranslation();
  const { colors } = useGlobalContext();
  const [pin, setPin] = useState([]);
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const shakeX = useRef(new Animated.Value(0)).current;

  const shake = () => Animated.sequence([
    Animated.timing(shakeX, { toValue: 10, duration: 55, useNativeDriver: true }),
    Animated.timing(shakeX, { toValue: -10, duration: 55, useNativeDriver: true }),
    Animated.timing(shakeX, { toValue: 8, duration: 55, useNativeDriver: true }),
    Animated.timing(shakeX, { toValue: 0, duration: 55, useNativeDriver: true }),
  ]).start();

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];

  const handleDigit = async (k) => {
    if (!k || verifying) return;
    if (errorMsg) setErrorMsg('');
    if (pin.length >= 4) return;
    const nextPin = [...pin, k];
    setPin(nextPin);
    if (nextPin.length === 4) {
      setVerifying(true);
      try {
        const res = await fetchWithFailover('/members/verify-pin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contact, pin: nextPin.join('') }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          await persistAuth(data);
          onLogin(data);
        } else {
          setErrorMsg(data.message || t('pin.incorrectPin'));
          shake();
          setTimeout(() => { setPin([]); setVerifying(false); }, 550);
        }
      } catch (err) {
        setErrorMsg(err?.message || t('onboarding.serverError'));
        shake();
        setTimeout(() => { setPin([]); setVerifying(false); }, 550);
      }
    }
  };

  const handleBackspace = () => {
    if (verifying) return;
    setPin((p) => p.slice(0, -1));
  };

  useWebPinKeyboard(true, handleDigit, handleBackspace);

  return (
    <View style={[s.screen, s.pinScreen, { backgroundColor: colors.white }]}>
      <View style={s.pinContainer}>
        <View style={s.logoRow}><HaiilLogo size={54} /></View>
        <Text style={[s.title, { color: colors.textPrimary, textAlign: 'center' }]}>
          {t('pin.welcomeBack')}
        </Text>
        <Text style={[s.sub, { color: colors.textTertiary, textAlign: 'center', marginBottom: 4 }]}>
          {t('pin.enterPin')}
        </Text>
        {Boolean(contact) && (
          <Text style={[s.note, { color: colors.textMuted, marginTop: 0, marginBottom: Spacing.sm }]}>
            {t('pin.signingInAs', {
              contact: String(contact).includes('@') ? contact : formatPhoneDisplay(contact),
            })}
          </Text>
        )}
        <Animated.View style={[s.dotsRow, { transform: [{ translateX: shakeX }] }]}>
          {[0, 1, 2, 3].map((i) => <PinDot key={i} filled={i < pin.length} />)}
        </Animated.View>
        <NoticeBanner message={errorMsg} tone="error" />
        <View style={s.keypad}>
          {keys.map((k, i) => (
            <Pressable
              key={i}
              disabled={!k || verifying}
              onPress={() => (k === '⌫' ? handleBackspace() : handleDigit(k))}
              style={({ pressed }) => [
                s.key,
                pressed && { backgroundColor: colors.bgSecondary },
                !k && { opacity: 0 },
              ]}
            >
              {k === '⌫'
                ? <Ionicons name="backspace-outline" size={24} color={colors.textSecondary} />
                : <Text style={[s.keyText, { color: colors.textPrimary }]}>{k}</Text>}
            </Pressable>
          ))}
        </View>

        {onForgotPin && (
          <Pressable onPress={() => onForgotPin(contact)} style={{ marginTop: Spacing.lg, padding: 8 }}>
            <Text style={[s.linkText, { color: colors.black }]}>{t('pin.forgotPinOtp')}</Text>
          </Pressable>
        )}

        <Pressable onPress={onSwitchAccount} style={{ marginTop: Spacing.xs, padding: 8 }}>
          <Text style={{ color: colors.textTertiary, fontWeight: Typography.semiBold, fontSize: Typography.sm }}>
            {t('onboarding.switchAccount')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
};

// ── Onboarding (Member Sign-Up Registration Steps) ────────────────────────
export const OnboardingScreen = ({ onComplete }) => {
  const { t } = useTranslation();
  const { colors } = useGlobalContext();
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [data, setData] = useState({
    age: '', sex: '', height_cm: '', weight_kg: '', waist_cm: '', neck_cm: '', hip_cm: '',
    goal: '', meals_per_day_default: '', food_culture: '', training_style: 'balanced',
    allergies: [], religious_restrictions: [], health_conditions: [], disliked_foods: [],
  });
  const slideX = useRef(new Animated.Value(0)).current;

  const [activeMulti, setActiveMulti] = useState(null);
  const [searchText, setSearchText] = useState('');

  const OPTIONS = {
    allergies: ['Peanuts', 'Dairy', 'Gluten', 'Seafood', 'Eggs', 'Soy', 'Tree Nuts'],
    religious_restrictions: ['Halal', 'Kosher', 'Fasting (Orthodox)'],
    health_conditions: ['Diabetes', 'Hypertension', 'PCOS', 'Celiac', 'IBS'],
    disliked_foods: ['Broccoli', 'Tomato', 'Onion', 'Mushroom', 'Fish', 'Chicken', 'Beef', 'Pork'],
  };

  const multiLabelMap = {
    allergies: t('onboarding.allergies'),
    religious_restrictions: t('onboarding.religiousRestrictions'),
    health_conditions: t('onboarding.healthConditions'),
    disliked_foods: t('onboarding.dislikedFoods'),
  };

  const steps = [
    {
      id: 'A',
      title: t('onboarding.basicBody'),
      sub: t('onboarding.basicBodySub'),
      fields: [
        { key: 'age', placeholder: t('onboarding.agePlaceholder'), keyboard: 'numeric' },
        { key: 'sex', label: t('onboarding.sex'), options: [{ id: 'male', label: t('onboarding.male') }, { id: 'female', label: t('onboarding.female') }] },
        { key: 'height_cm', placeholder: t('onboarding.heightPlaceholder'), keyboard: 'numeric' },
        { key: 'weight_kg', placeholder: t('onboarding.weightPlaceholder'), keyboard: 'numeric' },
        { key: 'waist_cm', placeholder: t('onboarding.waistPlaceholder'), keyboard: 'numeric' },
        { key: 'neck_cm', placeholder: t('onboarding.neckPlaceholder'), keyboard: 'numeric' },
      ],
      dynamicFields: (d) => (d.sex === 'female' ? [{ key: 'hip_cm', placeholder: t('onboarding.hipPlaceholder'), keyboard: 'numeric' }] : []),
    },
    {
      id: 'B',
      title: t('onboarding.goalStructure'),
      sub: t('onboarding.goalStructureSub'),
      fields: [
        {
          key: 'goal',
          label: t('onboarding.goal'),
          options: [
            { id: 'fat_loss', label: t('onboarding.fatLoss') },
            { id: 'muscle_gain', label: t('onboarding.muscleGain') },
            { id: 'maintain', label: t('onboarding.maintain') },
            { id: 'performance', label: t('onboarding.performance') },
            { id: 'health_improvement', label: t('onboarding.healthImprovement') },
          ],
        },
        {
          key: 'training_style',
          label: t('onboarding.trainingStyle'),
          options: [
            { id: 'balanced', label: t('onboarding.styleBalanced') },
            { id: 'strength_mass', label: t('onboarding.styleMass') },
            { id: 'athlete', label: t('onboarding.styleAthlete') },
            { id: 'boxer', label: t('onboarding.styleBoxer') },
            { id: 'yoga', label: t('onboarding.styleYoga') },
            { id: 'aerobic', label: t('onboarding.styleAerobic') },
          ],
        },
        {
          key: 'meals_per_day_default',
          label: t('onboarding.mealsPerDay'),
          options: [{ id: '2', label: '2' }, { id: '3', label: '3' }, { id: '4', label: '4' }, { id: '5', label: '5' }, { id: '6', label: '6' }],
        },
        {
          key: 'food_culture',
          label: t('onboarding.foodCulture'),
          options: [{ id: 'ethiopian', label: t('onboarding.ethiopian') }, { id: 'global', label: t('onboarding.global') }, { id: 'mixed', label: t('onboarding.mixed') }],
        },
      ],
    },
    {
      id: 'C',
      title: t('onboarding.medicalRestrictions'),
      sub: t('onboarding.medicalRestrictionsSub'),
      multiSelects: [
        { key: 'allergies', label: t('onboarding.allergies') },
        { key: 'religious_restrictions', label: t('onboarding.religiousRestrictions') },
        { key: 'health_conditions', label: t('onboarding.healthConditions') },
      ],
    },
    {
      id: 'D',
      title: t('onboarding.foodExclusions'),
      sub: t('onboarding.foodExclusionsSub'),
      multiSelects: [
        { key: 'disliked_foods', label: t('onboarding.dislikedFoods') },
      ],
    },
  ];

  const validateCurrentStep = () => {
    if (step === 0) {
      const ageNum = parseInt(data.age, 10);
      const heightNum = parseFloat(data.height_cm);
      const weightNum = parseFloat(data.weight_kg);
      if (
        !data.sex ||
        Number.isNaN(ageNum) || ageNum < 13 || ageNum > 100 ||
        Number.isNaN(heightNum) || heightNum < 100 || heightNum > 250 ||
        Number.isNaN(weightNum) || weightNum < 30 || weightNum > 250
      ) {
        setErrorMsg(t('onboarding.errorRequiredBody'));
        return false;
      }
    }
    if (step === 1) {
      if (!data.goal || !data.meals_per_day_default || !data.food_culture) {
        setErrorMsg(t('onboarding.errorGoalFields'));
        return false;
      }
    }
    setErrorMsg('');
    return true;
  };

  const goBack = () => {
    if (step <= 0 || submitting) return;
    setErrorMsg('');
    Animated.timing(slideX, { toValue: width, duration: 240, useNativeDriver: true }).start(() => {
      setStep((i) => Math.max(0, i - 1));
      slideX.setValue(-width);
      Animated.timing(slideX, { toValue: 0, duration: 240, useNativeDriver: true }).start();
    });
  };

  const goNext = async () => {
    if (submitting) return;
    if (!validateCurrentStep()) return;

    if (step < steps.length - 1) {
      Animated.timing(slideX, { toValue: -width, duration: 280, useNativeDriver: true }).start(() => {
        setStep((i) => i + 1);
        slideX.setValue(width);
        Animated.timing(slideX, { toValue: 0, duration: 280, useNativeDriver: true }).start();
      });
    } else {
      const metrics = calculateMetrics(data);
      setSubmitting(true);
      setErrorMsg('');
      try {
        await onComplete({ ...data, ...metrics });
      } catch (err) {
        setSubmitting(false);
        setErrorMsg(err?.message || t('onboarding.saveFailed'));
      }
    }
  };

  const toggleMultiSelect = (key, val) => {
    setData((d) => {
      const current = d[key] || [];
      if (current.includes(val)) return { ...d, [key]: current.filter((x) => x !== val) };
      return { ...d, [key]: [...current, val] };
    });
  };

  const cur = steps[step];
  if (!cur) return null;

  if (activeMulti) {
    const list = OPTIONS[activeMulti].filter((x) => {
      const lbl = t(`onboarding.options.${x}`, { defaultValue: x });
      return x.toLowerCase().includes(searchText.toLowerCase()) || lbl.toLowerCase().includes(searchText.toLowerCase());
    });
    return (
      <View style={[s.screen, { backgroundColor: colors.white }]}>
        <View style={[s.container, s.centeredMax]}>
          <Pressable onPress={() => { setActiveMulti(null); setSearchText(''); }} style={{ marginBottom: Spacing.xl }}>
            <Text style={{ fontSize: Typography.lg, color: colors.textMuted }}>← {t('common.back')}</Text>
          </Pressable>
          <Text style={[s.title, { color: colors.textPrimary }]}>
            {t('onboarding.selectPrefix')} {multiLabelMap[activeMulti] || activeMulti.replace('_', ' ')}
          </Text>
          <TextInput
            style={[s.input, { color: colors.textPrimary, backgroundColor: colors.bgSecondary, borderColor: colors.border }]}
            value={searchText}
            onChangeText={setSearchText}
            placeholder={t('common.search')}
            placeholderTextColor={colors.textMuted}
            autoFocus
          />
          <ScrollView style={{ marginTop: Spacing.xl }}>
            {list.map((opt) => {
              const selected = data[activeMulti].includes(opt);
              return (
                <Pressable
                  key={opt}
                  style={[
                    s.optionCard,
                    { backgroundColor: colors.white, borderColor: colors.border, marginBottom: Spacing.sm },
                    selected && { backgroundColor: colors.black, borderColor: colors.black },
                  ]}
                  onPress={() => toggleMultiSelect(activeMulti, opt)}
                >
                  <Text style={[s.optionText, { color: selected ? colors.white : colors.black }]}>
                    {t(`onboarding.options.${opt}`, { defaultValue: opt })}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    );
  }

  return (
    <View style={[s.screen, { backgroundColor: colors.white }]}>
      <View style={[s.progressTrack, { backgroundColor: colors.bgSecondary }]}>
        <View style={[s.progressFill, { backgroundColor: colors.black, width: `${((step + 1) / steps.length) * 100}%` }]} />
      </View>
      <Animated.View style={[s.container, s.centeredMax, { transform: [{ translateX: slideX }], flex: 1 }]}>
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {step > 0 && (
            <Pressable onPress={goBack} style={s.backRow}>
              <Ionicons name="arrow-back" size={18} color={colors.textSecondary} />
              <Text style={[s.backText, { color: colors.textSecondary }]}>{t('common.back')}</Text>
            </Pressable>
          )}
          <Text style={[s.stepLabel, { color: colors.textMuted }]}>
            {t('onboarding.section')} {cur.id} - {step + 1} {t('onboarding.of')} {steps.length}
          </Text>
          <Text style={[s.title, { color: colors.textPrimary }]}>{cur.title}</Text>
          <Text style={[s.sub, { color: colors.textTertiary }]}>{cur.sub}</Text>

          {cur.fields && cur.fields.map((f) => {
            if (f.options) {
              return (
                <View key={f.key} style={{ marginTop: Spacing.xl }}>
                  <Text style={{ fontSize: Typography.sm, fontWeight: Typography.bold, color: colors.textPrimary, marginBottom: Spacing.sm }}>
                    {f.label}
                  </Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {f.options.map((opt) => {
                      const active = data[f.key] === opt.id;
                      return (
                        <Pressable
                          key={opt.id}
                          style={[
                            s.optionCard,
                            { backgroundColor: colors.white, borderColor: colors.border, marginRight: Spacing.sm },
                            active && { backgroundColor: colors.black, borderColor: colors.black },
                          ]}
                          onPress={() => {
                            setData((d) => ({ ...d, [f.key]: opt.id }));
                            if (errorMsg) setErrorMsg('');
                          }}
                        >
                          <Text style={[s.optionText, { color: active ? colors.white : colors.black }]}>
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              );
            }
            return (
              <TextInput
                key={f.key}
                style={[s.input, { marginTop: Spacing.lg, color: colors.textPrimary, backgroundColor: colors.bgSecondary, borderColor: colors.border }]}
                value={data[f.key]}
                onChangeText={(val) => {
                  setData((d) => ({ ...d, [f.key]: val }));
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder={f.placeholder}
                placeholderTextColor={colors.textMuted}
                keyboardType={f.keyboard}
              />
            );
          })}

          {cur.dynamicFields && cur.dynamicFields(data).map((f) => (
            <TextInput
              key={f.key}
              style={[s.input, { marginTop: Spacing.lg, color: colors.textPrimary, backgroundColor: colors.bgSecondary, borderColor: colors.border }]}
              value={data[f.key]}
              onChangeText={(val) => {
                setData((d) => ({ ...d, [f.key]: val }));
                if (errorMsg) setErrorMsg('');
              }}
              placeholder={f.placeholder}
              placeholderTextColor={colors.textMuted}
              keyboardType={f.keyboard}
            />
          ))}

          {cur.multiSelects && cur.multiSelects.map((m) => (
            <Pressable
              key={m.key}
              style={[s.input, { marginTop: Spacing.lg, justifyContent: 'center', backgroundColor: colors.bgSecondary, borderColor: colors.border }]}
              onPress={() => setActiveMulti(m.key)}
            >
              <Text style={{ color: data[m.key].length ? colors.black : colors.textMuted }}>
                {data[m.key].length ? `${data[m.key].length} ${m.label} ${t('onboarding.selected')}` : `${t('onboarding.searchSelect')} ${m.label}`}
              </Text>
            </Pressable>
          ))}

          <NoticeBanner message={errorMsg} tone="error" />
          <View style={{ height: 40 }} />
        </ScrollView>
      </Animated.View>
      <View style={s.footerWrap}>
        <HaiilButton
          title={submitting
            ? t('onboarding.savingProfile')
            : (step === steps.length - 1 ? t('onboarding.completeRegistration') : t('onboarding.continue'))}
          onPress={goNext}
          loading={submitting}
          style={{ margin: Spacing.xl }}
        />
      </View>
    </View>
  );
};

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.white },
  scrollCenter: { flexGrow: 1, justifyContent: 'center', padding: Spacing.xl },
  authScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.xxl,
  },
  authCard: { width: '100%', maxWidth: 440, alignSelf: 'center', paddingVertical: Spacing.lg },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.full,
  },
  langPillText: { fontSize: Typography.xs, fontWeight: Typography.semiBold },
  authTitle: {
    fontSize: Typography.display,
    fontWeight: Typography.bold,
    letterSpacing: -1.2,
    marginBottom: 6,
  },
  authSubtitle: { fontSize: Typography.base, lineHeight: 22, marginBottom: Spacing.xl },
  segmented: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: Radius.full,
    marginBottom: Spacing.xl,
  },
  segTab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segTabText: { fontSize: Typography.sm, fontWeight: Typography.semiBold },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  labelAction: { fontSize: Typography.xs, fontWeight: Typography.semiBold },
  inputShell: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 56,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
  },
  inputInner: { flex: 1, fontSize: Typography.md, height: '100%' },
  fieldHint: { fontSize: Typography.xs, marginTop: 6, lineHeight: 16 },
  savedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
    borderRadius: Radius.lg,
  },
  savedText: { flex: 1, fontSize: Typography.sm, fontWeight: Typography.medium },
  pinInputShell: { height: 60, borderRadius: Radius.lg, justifyContent: 'center' },
  pinInput: {
    fontSize: 24,
    letterSpacing: 14,
    textAlign: 'center',
    height: '100%',
    paddingLeft: 14,
  },
  centeredMax: { width: '100%', maxWidth: 520, alignSelf: 'center' },
  footerWrap: { width: '100%', maxWidth: 520, alignSelf: 'center' },
  topHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xl,
  },
  langBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  langBtnText: { fontSize: Typography.xs, fontWeight: Typography.bold },
  modeRow: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: Radius.lg,
    borderWidth: 1,
    marginBottom: Spacing.lg,
    gap: 6,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTabText: { fontSize: Typography.xs, fontWeight: Typography.bold },
  fieldLabel: { fontSize: Typography.xs, fontWeight: Typography.semiBold, marginBottom: 6 },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 56,
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingLeft: Spacing.lg,
    paddingRight: Spacing.sm,
  },
  passwordInput: { flex: 1, fontSize: Typography.md, height: '100%' },
  eyeBtn: { padding: 10 },
  backRow: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.lg, gap: 6 },
  backText: { fontSize: Typography.sm, fontWeight: Typography.semiBold },
  linkText: { fontSize: Typography.sm, fontWeight: Typography.semiBold, textDecorationLine: 'underline' },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    marginTop: Spacing.md,
    borderWidth: 1,
  },
  bannerError: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  bannerSuccess: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  bannerText: { flex: 1, fontSize: Typography.xs, fontWeight: Typography.semiBold, lineHeight: 18 },
  splash: { flex: 1, backgroundColor: Colors.white, alignItems: 'center', justifyContent: 'center' },
  splashBrand: { fontSize: Typography.xxxl, fontWeight: Typography.black_w, color: Colors.black, letterSpacing: -1 },
  splashTag: { fontSize: Typography.base, color: Colors.textMuted, marginTop: 6 },
  container: { flex: 1, padding: Spacing.xl, paddingTop: Math.min(height * 0.06, 48) },
  logoRow: { marginBottom: Spacing.xl, alignItems: 'center' },
  title: { fontSize: Typography.xxxl, fontWeight: Typography.bold, color: Colors.black, letterSpacing: -1, marginBottom: Spacing.sm },
  sub: { fontSize: Typography.base, color: Colors.textTertiary, lineHeight: 22, marginBottom: Spacing.lg },
  input: { height: 56, backgroundColor: Colors.bgSecondary, borderRadius: Radius.lg, paddingHorizontal: Spacing.lg, fontSize: Typography.md, color: Colors.black, borderWidth: 1, borderColor: Colors.border },
  note: { fontSize: Typography.xs, color: Colors.textMuted, textAlign: 'center', marginTop: Spacing.xl, lineHeight: 18 },
  otpRow: { flexDirection: 'row', justifyContent: 'center', marginBottom: Spacing.md, gap: 10 },
  otpBox: { width: 48, height: 56, backgroundColor: Colors.bgSecondary, borderRadius: Radius.lg, fontSize: Typography.xxl, fontWeight: Typography.bold, color: Colors.black, textAlign: 'center', borderWidth: 1.5, borderColor: Colors.border },
  pinScreen: { justifyContent: 'center', alignItems: 'center', padding: Spacing.lg },
  pinContainer: { width: '100%', maxWidth: 380, alignItems: 'center' },
  dotsRow: { flexDirection: 'row', marginVertical: Spacing.xl },
  keypad: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', width: 276, alignSelf: 'center', marginTop: Spacing.sm },
  key: { width: 76, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center', margin: 8 },
  keyText: { fontSize: 26, fontWeight: Typography.medium, color: Colors.black },
  progressTrack: { height: 3, backgroundColor: Colors.bgSecondary },
  progressFill: { height: '100%', backgroundColor: Colors.black, borderRadius: Radius.full },
  stepLabel: { fontSize: Typography.xs, color: Colors.textMuted, fontWeight: Typography.semiBold, letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: Spacing.md, marginTop: Spacing.sm },
  optionCard: { padding: Spacing.lg, borderRadius: Radius.lg, backgroundColor: Colors.white, borderWidth: 1.5, borderColor: Colors.border, alignItems: 'center' },
  optionText: { fontSize: Typography.md, fontWeight: Typography.semiBold, color: Colors.black },
});
