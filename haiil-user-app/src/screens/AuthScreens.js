import { fetchWithFailover } from '../utils/apiFailover';
import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, TextInput, Pressable,
  Animated, KeyboardAvoidingView, Platform, Dimensions, ScrollView,
} from 'react-native';
import { Colors, Typography, Radius, Shadow, Spacing } from '../theme';
import { HaiilButton, PinDot, HaiilLogo } from '../components/UIComponents';
import { calculateMetrics } from '../utils/calculations';
import { useGlobalContext } from '../context/GlobalContext';
import { useTranslation } from 'react-i18next';

const { width, height } = Dimensions.get('window');

// ── Splash ────────────────────────────────────────────────────────────────
export const SplashScreen = ({ onFinish }) => {
  const { t } = useTranslation();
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
    <Animated.View style={[s.splash, { opacity }]}>
      <Animated.View style={{ alignItems: 'center', transform: [{ scale }] }}>
        <HaiilLogo size={88} style={{ marginBottom: Spacing.md }} />
        <Text style={s.splashBrand}>{t('onboarding.brandName')}</Text>
        <Text style={s.splashTag}>{t('onboarding.splashTag')}</Text>
      </Animated.View>
    </Animated.View>
  );
};

// ── Auth Entry ───────────────────────────────────────────────────────────
export const AuthScreen = ({ onOTPSent }) => {
  const { t } = useTranslation();
  const { isAmharic, toggleAmharic, colors } = useGlobalContext();
  const [contact, setContact] = useState('');
  const [loading, setLoading] = useState(false);
  const slideY = useRef(new Animated.Value(50)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.spring(slideY,  { toValue: 0, tension: 80, friction: 14, useNativeDriver: true }),
    ]).start();
  }, []);

  const send = () => {
    if (!contact.trim()) return;
    setLoading(true);

    fetchWithFailover('/members/request-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contact })
    })
    .then(async res => {
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || t('onboarding.otpSendError'));
      setLoading(false);
      onOTPSent(contact);
    })
    .catch(err => {
      setLoading(false);
      alert(err.message || t('onboarding.serverError'));
    });
  };

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Animated.View style={[s.container, { opacity, transform: [{ translateY: slideY }] }]}>
        <View style={{ position: 'absolute', top: 50, right: 20, zIndex: 10 }}>
          <Pressable 
            onPress={() => toggleAmharic(!isAmharic)}
            style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: colors.bgSecondary, borderWidth: 1, borderColor: colors.border }}
          >
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textPrimary }}>
              {isAmharic ? 'English' : 'አማርኛ'}
            </Text>
          </Pressable>
        </View>

        <View style={s.logoRow}>
          <HaiilLogo size={54} />
        </View>
        <Text style={[s.title, { color: colors.textPrimary }]}>{t('login.title')}</Text>
        <Text style={s.sub}>{t('login.subtitle')}</Text>
        <TextInput
          style={[s.input, { color: colors.textPrimary, backgroundColor: colors.bgSecondary, borderColor: colors.border }]}
          value={contact}
          onChangeText={setContact}
          placeholder={t('login.phoneNumberPlaceholder') || "Phone or Email"}
          placeholderTextColor={colors.textMuted}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <HaiilButton title={t('login.loginButton')} onPress={send} loading={loading} style={{ marginTop: Spacing.sm }} />
        <Text style={s.note}>{t('login.mustBeRegistered')}</Text>
      </Animated.View>
    </KeyboardAvoidingView>
  );
};

// ── OTP ──────────────────────────────────────────────────────────────────
export const OTPScreen = ({ contact, onVerified }) => {
  const { t } = useTranslation();
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const inputs = useRef([]);
  const opacity = useRef(new Animated.Value(0)).current;
  const slideY  = useRef(new Animated.Value(40)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.spring(slideY,  { toValue: 0, tension: 80, friction: 14, useNativeDriver: true }),
    ]).start();
  }, []);

  const handleChange = (text, idx) => {
    // Handle pasting a full code
    if (text.length > 1) {
      const pasted = text.replace(/[^0-9]/g, '').slice(0, 6).split('');
      const next = [...otp];
      pasted.forEach((char, i) => { if (i < 6) next[i] = char; });
      setOtp(next);
      const nextFocus = Math.min(pasted.length, 5);
      inputs.current[nextFocus]?.focus();
      
      if (next.every(d => d)) {
        setLoading(true);
        const code = next.join('');
        fetchWithFailover('/members/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: contact, code })
        })
        .then(res => {
          if (!res.ok) throw new Error(t('otp.verificationFailed'));
          return res.json();
        })
        .then(data => {
          setLoading(false);
          onVerified(data);
        })
        .catch(err => {
          setLoading(false);
          alert(t('otp.invalidCode'));
        });
      }
      return;
    }

    // Normal typing
    const next = [...otp];
    next[idx] = text;
    setOtp(next);

    if (text && idx < 5) {
      inputs.current[idx + 1]?.focus();
    }
    
    if (next.every(d => d)) {
      setLoading(true);
      const code = next.join('');
      fetchWithFailover('/members/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: contact, code })
      })
      .then(res => {
        if (!res.ok) throw new Error(t('otp.verificationFailed'));
        return res.json();
      })
      .then(data => {
        setLoading(false);
        onVerified(data);
      })
      .catch(err => {
        setLoading(false);
        alert(t('otp.invalidCode'));
      });
    }
  };

  const handleKeyPress = (e, idx) => {
    if (e.nativeEvent.key === 'Backspace' && !otp[idx] && idx > 0) {
      inputs.current[idx - 1]?.focus();
    }
  };

  const handleResend = () => {
    setLoading(true);
    fetchWithFailover('/members/request-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contact })
    })
    .then(async res => {
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || t('otp.resendFailed'));
      setLoading(false);
      alert(t('otp.resentSuccess'));
    })
    .catch(err => {
      setLoading(false);
      alert(err.message || t('otp.resendError'));
    });
  };

  return (
    <Animated.View style={[s.screen, { opacity, transform: [{ translateY: slideY }] }]}>
      <View style={s.container}>
        <Text style={s.title}>{t('otp.verifyCode')}</Text>
        <Text style={s.sub}>{t('otp.sentCode')}{'\n'}
          <Text style={{ fontWeight: Typography.bold, color: Colors.black }}>{contact}</Text>
        </Text>
        <View style={s.otpRow}>
          {otp.map((d, i) => (
            <TextInput
              key={i} ref={r => inputs.current[i] = r}
              style={[s.otpBox, d && s.otpBoxFilled]}
              value={d} onChangeText={t => handleChange(t, i)}
              onKeyPress={e => handleKeyPress(e, i)}
              keyboardType="number-pad" textAlign="center"
              maxLength={6}
            />
          ))}
        </View>
        <HaiilButton title={t('otp.verify')} onPress={() => {}} loading={loading} />
        <Pressable style={{ alignItems: 'center', marginTop: Spacing.lg }} onPress={handleResend} disabled={loading}>
          <Text style={s.note}>{t('otp.didntGetIt')} <Text style={{ color: Colors.black, fontWeight: Typography.bold }}>{t('otp.resend')}</Text></Text>
        </Pressable>
      </View>
    </Animated.View>
  );
};

// ── PIN Setup ─────────────────────────────────────────────────────────────
export const PinSetupScreen = ({ onPinSet }) => {
  const { t } = useTranslation();
  const [pin, setPin] = useState([]);
  const [stage, setStage] = useState('create');
  const [firstPin, setFirstPin] = useState([]);
  const shakeX = useRef(new Animated.Value(0)).current;

  const shake = () => Animated.sequence([
    Animated.timing(shakeX, { toValue: 10, duration: 55, useNativeDriver: true }),
    Animated.timing(shakeX, { toValue: -10, duration: 55, useNativeDriver: true }),
    Animated.timing(shakeX, { toValue: 8, duration: 55, useNativeDriver: true }),
    Animated.timing(shakeX, { toValue: 0, duration: 55, useNativeDriver: true }),
  ]).start();

  const keys = ['1','2','3','4','5','6','7','8','9','','0','⌫'];

  const tap = (k) => {
    if (!k) return;
    if (k === '⌫') { setPin(p => p.slice(0, -1)); return; }
    const next = [...pin, k];
    setPin(next);
    if (next.length === 4) {
      if (stage === 'create') {
        setFirstPin(next); setStage('confirm');
        setTimeout(() => setPin([]), 300);
      } else {
        if (next.join('') === firstPin.join('')) {
          onPinSet(next.join(''));
        } else {
          shake();
          setTimeout(() => { setPin([]); setStage('create'); setFirstPin([]); }, 600);
        }
      }
    }
  };

  return (
    <View style={[s.screen, s.pinScreen]}>
      <Text style={s.title}>{stage === 'create' ? t('pin.createPin') : t('pin.confirmPin')}</Text>
      <Text style={s.sub}>{stage === 'create' ? t('pin.createSub') : t('pin.confirmSub')}</Text>
      <Animated.View style={[s.dotsRow, { transform: [{ translateX: shakeX }] }]}>
        {[0,1,2,3].map(i => <PinDot key={i} filled={i < pin.length} />)}
      </Animated.View>
      <View style={s.keypad}>
        {keys.map((k, i) => (
          <Pressable key={i} onPress={() => tap(k)}
            style={({ pressed }) => [s.key, pressed && s.keyPressed, !k && { opacity: 0 }]}>
            <Text style={s.keyText}>{k}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
};

// ── PIN Login ─────────────────────────────────────────────────────────────
export const PinLoginScreen = ({ contact, onLogin, onSwitchAccount }) => {
  const { t } = useTranslation();
  const [pin, setPin] = useState([]);
  const [verifying, setVerifying] = useState(false);
  const shakeX = useRef(new Animated.Value(0)).current;

  const shake = () => Animated.sequence([
    Animated.timing(shakeX, { toValue: 10, duration: 55, useNativeDriver: true }),
    Animated.timing(shakeX, { toValue: -10, duration: 55, useNativeDriver: true }),
    Animated.timing(shakeX, { toValue: 8, duration: 55, useNativeDriver: true }),
    Animated.timing(shakeX, { toValue: 0, duration: 55, useNativeDriver: true }),
  ]).start();

  const keys = ['1','2','3','4','5','6','7','8','9','','0','⌫'];

  const tap = async (k) => {
    if (!k || verifying) return;
    if (k === '⌫') { setPin(p => p.slice(0, -1)); return; }
    const next = [...pin, k]; setPin(next);
    if (next.length === 4) {
      setVerifying(true);
      try {
        const res = await fetchWithFailover('/members/verify-pin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contact, pin: next.join('') })
        });
        if (res.ok) {
          onLogin();
        } else {
          shake(); 
          setTimeout(() => { setPin([]); setVerifying(false); }, 600);
        }
      } catch (err) {
        shake();
        setTimeout(() => { setPin([]); setVerifying(false); }, 600);
      }
    }
  };

  return (
    <View style={[s.screen, s.pinScreen]}>
      <View style={s.logoRow}><HaiilLogo size={54} /></View>
      <Text style={s.title}>{t('pin.welcomeBack')}</Text>
      <Text style={s.sub}>{t('pin.enterPin')}</Text>
      <Animated.View style={[s.dotsRow, { transform: [{ translateX: shakeX }] }]}>
        {[0,1,2,3].map(i => <PinDot key={i} filled={i < pin.length} />)}
      </Animated.View>
      <View style={s.keypad}>
        {keys.map((k, i) => (
          <Pressable key={i} onPress={() => tap(k)}
            style={({ pressed }) => [s.key, pressed && s.keyPressed, !k && { opacity: 0 }]}>
            <Text style={s.keyText}>{k}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={[s.note, { marginTop: Spacing.md, opacity: verifying ? 0.5 : 0 }]}></Text>
      
      <Pressable onPress={onSwitchAccount} style={{ marginTop: Spacing.xl, padding: 10 }}>
        <Text style={{ color: Colors.primary, fontWeight: Typography.bold }}>{t('onboarding.switchAccount')}</Text>
      </Pressable>
    </View>
  );
};

// ── Onboarding ────────────────────────────────────────────────────────────
export const OnboardingScreen = ({ onComplete }) => {
  const { t } = useTranslation();
  const [step, setStep] = useState(0);
  const [data, setData] = useState({
    age: '', sex: '', height_cm: '', weight_kg: '', waist_cm: '', neck_cm: '', hip_cm: '',
    goal: '', meals_per_day_default: '', food_culture: '',
    allergies: [], religious_restrictions: [], health_conditions: [], disliked_foods: []
  });
  const slideX = useRef(new Animated.Value(0)).current;

  // Multi-select helper UI state
  const [activeMulti, setActiveMulti] = useState(null); // 'allergies' | 'religious' | 'health' | 'disliked'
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
        { key: 'sex', label: t('onboarding.sex'), options: [{id:'male', label: t('onboarding.male')}, {id:'female', label: t('onboarding.female')}] },
        { key: 'height_cm', placeholder: t('onboarding.heightPlaceholder'), keyboard: 'numeric' },
        { key: 'weight_kg', placeholder: t('onboarding.weightPlaceholder'), keyboard: 'numeric' },
        { key: 'waist_cm', placeholder: t('onboarding.waistPlaceholder'), keyboard: 'numeric' },
        { key: 'neck_cm', placeholder: t('onboarding.neckPlaceholder'), keyboard: 'numeric' },
      ],
      dynamicFields: (data) => (data.sex === 'female' ? [{ key: 'hip_cm', placeholder: t('onboarding.hipPlaceholder'), keyboard: 'numeric' }] : [])
    },
    {
      id: 'B',
      title: t('onboarding.goalStructure'),
      sub: t('onboarding.goalStructureSub'),
      fields: [
        { key: 'goal', label: t('onboarding.goal'), options: [{id:'fat_loss',label:t('onboarding.fatLoss')}, {id:'muscle_gain',label:t('onboarding.muscleGain')}, {id:'maintain',label:t('onboarding.maintain')}, {id:'performance',label:t('onboarding.performance')}, {id:'health_improvement',label:t('onboarding.healthImprovement')}] },
        { key: 'meals_per_day_default', label: t('onboarding.mealsPerDay'), options: [{id:'2',label:'2'}, {id:'3',label:'3'}, {id:'4',label:'4'}, {id:'5',label:'5'}, {id:'6',label:'6'}] },
        { key: 'food_culture', label: t('onboarding.foodCulture'), options: [{id:'ethiopian',label:t('onboarding.ethiopian')}, {id:'global',label:t('onboarding.global')}, {id:'mixed',label:t('onboarding.mixed')}] },
      ]
    },
    {
      id: 'C',
      title: t('onboarding.medicalRestrictions'),
      sub: t('onboarding.medicalRestrictionsSub'),
      multiSelects: [
        { key: 'allergies', label: t('onboarding.allergies') },
        { key: 'religious_restrictions', label: t('onboarding.religiousRestrictions') },
        { key: 'health_conditions', label: t('onboarding.healthConditions') }
      ]
    },
    {
      id: 'D',
      title: t('onboarding.foodExclusions'),
      sub: t('onboarding.foodExclusionsSub'),
      multiSelects: [
        { key: 'disliked_foods', label: t('onboarding.dislikedFoods') }
      ]
    }
  ];

  const goNext = () => {
    if (step < steps.length - 1) {
      Animated.timing(slideX, { toValue: -width, duration: 320, useNativeDriver: true }).start(() => {
        setStep(i => i + 1); slideX.setValue(width);
        Animated.timing(slideX, { toValue: 0, duration: 320, useNativeDriver: true }).start();
      });
    } else { 
      const metrics = calculateMetrics(data);
      console.log('User Input Data:', data);
      console.log('Auto-calculated fields:', metrics);
      onComplete({ ...data, ...metrics }); 
    }
  };

  const toggleMultiSelect = (key, val) => {
    setData(d => {
      const current = d[key] || [];
      if (current.includes(val)) return { ...d, [key]: current.filter(x => x !== val) };
      return { ...d, [key]: [...current, val] };
    });
  };

  const cur = steps[step];
  if (!cur) return null;

  if (activeMulti) {
    const list = OPTIONS[activeMulti].filter(x => {
      const lbl = t(`onboarding.options.${x}`, { defaultValue: x });
      return x.toLowerCase().includes(searchText.toLowerCase()) || lbl.toLowerCase().includes(searchText.toLowerCase());
    });
    return (
      <View style={s.screen}>
        <View style={s.container}>
          <Pressable onPress={() => { setActiveMulti(null); setSearchText(''); }} style={{ marginBottom: Spacing.xl }}>
            <Text style={{ fontSize: Typography.lg, color: Colors.textMuted }}>← {t('common.back')}</Text>
          </Pressable>
          <Text style={s.title}>{t('onboarding.selectPrefix')} {multiLabelMap[activeMulti] || activeMulti.replace('_', ' ')}</Text>
          <TextInput
            style={s.input}
            value={searchText}
            onChangeText={setSearchText}
            placeholder={t('common.search')}
            placeholderTextColor={Colors.textMuted}
            autoFocus
          />
          <ScrollView style={{ marginTop: Spacing.xl }}>
            {list.map(opt => {
              const selected = data[activeMulti].includes(opt);
              return (
                <Pressable key={opt} style={[s.optionCard, selected && s.optionActive, { marginBottom: Spacing.sm }]} onPress={() => toggleMultiSelect(activeMulti, opt)}>
                  <Text style={[s.optionText, selected && s.optionTextActive]}>{t(`onboarding.options.${opt}`, { defaultValue: opt })}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    );
  }

  return (
    <View style={s.screen}>
      <View style={s.progressTrack}>
        <View style={[s.progressFill, { width: `${((step + 1) / steps.length) * 100}%` }]} />
      </View>
      <Animated.View style={[s.container, { transform: [{ translateX: slideX }], flex: 1 }]}>
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text style={s.stepLabel}>{t('onboarding.section')} {cur.id} - {step + 1} {t('onboarding.of')} {steps.length}</Text>
          <Text style={s.title}>{cur.title}</Text>
          <Text style={s.sub}>{cur.sub}</Text>
          
          {cur.fields && cur.fields.map(f => {
            if (f.options) {
              return (
                <View key={f.key} style={{ marginTop: Spacing.xl }}>
                  <Text style={{ fontSize: Typography.sm, fontWeight: Typography.bold, marginBottom: Spacing.sm }}>{f.label}</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {f.options.map(opt => (
                      <Pressable key={opt.id} style={[s.optionCard, data[f.key] === opt.id && s.optionActive, { marginRight: Spacing.sm }]} onPress={() => setData(d => ({ ...d, [f.key]: opt.id }))}>
                        <Text style={[s.optionText, data[f.key] === opt.id && s.optionTextActive]}>{opt.label}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
              );
            }
            return (
              <TextInput key={f.key} style={[s.input, { marginTop: Spacing.lg }]}
                value={data[f.key]} onChangeText={t => setData(d => ({ ...d, [f.key]: t }))}
                placeholder={f.placeholder} placeholderTextColor={Colors.textMuted}
                keyboardType={f.keyboard} />
            );
          })}

          {cur.dynamicFields && cur.dynamicFields(data).map(f => (
             <TextInput key={f.key} style={[s.input, { marginTop: Spacing.lg }]}
              value={data[f.key]} onChangeText={t => setData(d => ({ ...d, [f.key]: t }))}
              placeholder={f.placeholder} placeholderTextColor={Colors.textMuted}
              keyboardType={f.keyboard} />
          ))}

          {cur.multiSelects && cur.multiSelects.map(m => (
            <Pressable key={m.key} style={[s.input, { marginTop: Spacing.lg, justifyContent: 'center' }]} onPress={() => setActiveMulti(m.key)}>
              <Text style={{ color: data[m.key].length ? Colors.black : Colors.textMuted }}>
                {data[m.key].length ? `${data[m.key].length} ${m.label} ${t('onboarding.selected')}` : `${t('onboarding.searchSelect')} ${m.label}`}
              </Text>
            </Pressable>
          ))}
          <View style={{ height: 40 }} />
        </ScrollView>
      </Animated.View>
      <HaiilButton
        title={step === steps.length - 1 ? t('onboarding.completeRegistration') : t('onboarding.continue')}
        onPress={goNext}
        style={{ margin: Spacing.xl }}
      />
    </View>
  );
};

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.white },
  splash: { flex: 1, backgroundColor: Colors.white, alignItems: 'center', justifyContent: 'center' },
  splashLogo: { width: 88, height: 88, borderRadius: Radius.xl, backgroundColor: Colors.black, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.md },
  splashH: { fontSize: 46, fontWeight: Typography.black_w, color: Colors.white, letterSpacing: -2 },
  splashBrand: { fontSize: Typography.xxxl, fontWeight: Typography.black_w, color: Colors.black, letterSpacing: -1 },
  splashTag: { fontSize: Typography.base, color: Colors.textMuted, marginTop: 6 },
  container: { flex: 1, padding: Spacing.xl, paddingTop: height * 0.1 },
  logoRow: { marginBottom: Spacing.xxl },
  logo: { width: 54, height: 54, borderRadius: Radius.md, backgroundColor: Colors.black, alignItems: 'center', justifyContent: 'center' },
  logoH: { fontSize: 28, fontWeight: Typography.black_w, color: Colors.white },
  title: { fontSize: Typography.xxxl, fontWeight: Typography.bold, color: Colors.black, letterSpacing: -1, marginBottom: Spacing.sm },
  sub: { fontSize: Typography.base, color: Colors.textTertiary, lineHeight: 22, marginBottom: Spacing.xl },
  input: { height: 56, backgroundColor: Colors.bgSecondary, borderRadius: Radius.lg, paddingHorizontal: Spacing.lg, fontSize: Typography.md, color: Colors.black, borderWidth: 1, borderColor: Colors.border },
  note: { fontSize: Typography.xs, color: Colors.textMuted, textAlign: 'center', marginTop: Spacing.xl, lineHeight: 18 },
  otpRow: { flexDirection: 'row', justifyContent: 'center', marginBottom: Spacing.xl, gap: 10 },
  otpBox: { width: 48, height: 56, backgroundColor: Colors.bgSecondary, borderRadius: Radius.lg, fontSize: Typography.xxl, fontWeight: Typography.bold, color: Colors.black, textAlign: 'center', borderWidth: 1.5, borderColor: Colors.border },
  otpBoxFilled: { borderColor: Colors.black, backgroundColor: Colors.white },
  pinScreen: { justifyContent: 'center', alignItems: 'center', paddingTop: 60 },
  dotsRow: { flexDirection: 'row', marginVertical: Spacing.xxl },
  keypad: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', width: 300, alignSelf: 'center' },
  key: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', margin: 8, backgroundColor: Colors.bgSecondary },
  keyPressed: { backgroundColor: Colors.bgTertiary },
  keyText: { fontSize: Typography.xxl, fontWeight: Typography.medium, color: Colors.black },
  progressTrack: { height: 3, backgroundColor: Colors.bgSecondary },
  progressFill: { height: '100%', backgroundColor: Colors.black, borderRadius: Radius.full },
  stepLabel: { fontSize: Typography.xs, color: Colors.textMuted, fontWeight: Typography.semiBold, letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: Spacing.md, marginTop: Spacing.xl },
  optionCard: { padding: Spacing.lg, borderRadius: Radius.lg, backgroundColor: Colors.white, borderWidth: 1.5, borderColor: Colors.border, alignItems: 'center' },
  optionActive: { backgroundColor: Colors.black, borderColor: Colors.black },
  optionText: { fontSize: Typography.md, fontWeight: Typography.semiBold, color: Colors.black },
  optionTextActive: { color: Colors.white },
});
