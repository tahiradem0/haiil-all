import { fetchWithFailover } from '../utils/apiFailover';
import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, TextInput, Pressable, ScrollView,
  Image, Alert, Animated, ActivityIndicator, Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FontAwesome5, Feather, Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Typography, Radius, Spacing } from '../theme';
import { useGlobalContext } from '../context/GlobalContext';
import { useNotification } from '../components/NotificationProvider';
import { useTranslation } from 'react-i18next';

// ── Deterministic color from name ───────────────────────────────────────────
const AVATAR_COLORS = [
  '#FF6B6B', '#845EF7', '#339AF0', '#20C997', '#FCC419',
  '#FF922B', '#F06595', '#5C7CFA', '#22B8CF', '#51CF66',
  '#E64980', '#7950F2', '#4C6EF5', '#15AABF', '#82C91E',
];

const getAvatarColor = (name) => {
  let hash = 0;
  for (let i = 0; i < (name || '').length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
};

const getInitials = (name) => {
  if (!name) return '??';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.substring(0, 2).toUpperCase();
};

// ── Input Field Component ───────────────────────────────────────────────────
const ProfileField = ({ label, value, onChangeText, icon, editable = true, keyboardType = 'default', colors, placeholder }) => (
  <View style={st.fieldContainer}>
    <Text style={[st.fieldLabel, { color: colors.textMuted }]}>{label}</Text>
    <View style={[st.fieldInputWrap, { backgroundColor: colors.white, borderColor: editable ? colors.border : colors.bgTertiary }]}>
      <View style={[st.fieldIconWrap, { backgroundColor: editable ? colors.bgSecondary : colors.bgTertiary }]}>
        <FontAwesome5 name={icon} size={14} color={editable ? colors.black : colors.textMuted} />
      </View>
      <TextInput
        style={[st.fieldInput, { color: editable ? colors.black : colors.textMuted }]}
        value={value}
        onChangeText={onChangeText}
        editable={editable}
        keyboardType={keyboardType}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
      />
      {!editable && (
        <View style={[st.lockBadge, { backgroundColor: colors.bgTertiary }]}>
          <Feather name="lock" size={12} color={colors.textMuted} />
        </View>
      )}
    </View>
  </View>
);

// ── EDIT PROFILE SCREEN ─────────────────────────────────────────────────────
export const EditProfileScreen = ({ navigation, route }) => {
  const { colors, userContact, isAmharic, toggleAmharic } = useGlobalContext();
  const { t } = useTranslation();
  const { showNotification } = useNotification();
  const initialUser = route?.params?.user || {};

  const rawRestrictions = initialUser.stats?.restrictions || initialUser.profile?.restrictions;
  const initialRestrictions = Array.isArray(rawRestrictions) ? rawRestrictions : ['Halal', 'Fasting (Tsom)'];
  const [name, setName] = useState(initialUser.name || '');
  const [email, setEmail] = useState(initialUser.email || '');
  const [phone] = useState(initialUser.phone || userContact || '');
  const [restrictions, setRestrictions] = useState(initialRestrictions);
  const [profileImage, setProfileImage] = useState(null);
  const [saving, setSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  // Animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const scaleAnim = useRef(new Animated.Value(0.95)).current;
  const avatarPulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.spring(slideAnim, { toValue: 0, tension: 60, friction: 12, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, tension: 60, friction: 12, useNativeDriver: true }),
    ]).start();

    const contact = userContact || phone;
    if (contact) {
      fetchWithFailover(`/members/mobile-profile/${encodeURIComponent(contact)}`)
        .then(r => r.json())
        .then(data => {
          if (data?.stats?.restrictions && Array.isArray(data.stats.restrictions)) {
            setRestrictions(data.stats.restrictions);
          }
        })
        .catch(() => {});
    }
  }, []);

  const toggleRestriction = (tag) => {
    setRestrictions(prev => {
      const arr = Array.isArray(prev) ? prev : [];
      const updated = arr.includes(tag) ? arr.filter(r => r !== tag) : [...arr, tag];
      return updated;
    });
  };

  useEffect(() => {
    const currentList = Array.isArray(restrictions) ? restrictions : [];
    const baseList = Array.isArray(initialRestrictions) ? initialRestrictions : [];
    const isRestrictionsChanged = JSON.stringify([...currentList].sort()) !== JSON.stringify([...baseList].sort());
    const changed = name !== (initialUser.name || '') || email !== (initialUser.email || '') || profileImage !== null || isRestrictionsChanged;
    setHasChanges(changed);
  }, [name, email, profileImage, restrictions]);

  const pickImage = async () => {
    // Pulse animation on press
    Animated.sequence([
      Animated.timing(avatarPulse, { toValue: 0.9, duration: 100, useNativeDriver: true }),
      Animated.spring(avatarPulse, { toValue: 1, tension: 200, friction: 10, useNativeDriver: true }),
    ]).start();

    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Denied', 'We need camera roll permissions to change your profile picture.');
      return;
    }

    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled) {
      setProfileImage(result.assets[0].uri);
    }
  };

  const handleSave = async () => {
    if (!hasChanges) return;
    setSaving(true);

    try {
      const contact = userContact || phone;
      const res = await fetchWithFailover(`/members/mobile-profile/${encodeURIComponent(contact)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, restrictions }),
      });

      if (res.ok) {
        showNotification('Profile Updated', 'Your changes have been saved successfully.', 'success');
        // Small delay so user sees success state
        setTimeout(() => navigation.goBack(), 600);
      } else {
        const err = await res.json();
        showNotification('Update Failed', err.message || 'Something went wrong.', 'error');
      }
    } catch (err) {
      console.error('Profile update error:', err);
      showNotification('Network Error', 'Could not reach the server. Please try again.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const avatarColor = getAvatarColor(name);
  const initials = getInitials(name);

  return (
    <SafeAreaView style={[st.screen, { backgroundColor: colors.bgSecondary }]}>
      {/* Header */}
      <View style={st.header}>
        <Pressable onPress={() => navigation.goBack()} style={[st.backBtn, { backgroundColor: colors.white, borderColor: colors.border }]}>
          <FontAwesome5 name="arrow-left" size={16} color={colors.black} />
        </Pressable>
        <Text style={[st.headerTitle, { color: colors.black }]}>{t('editProfile.title')}</Text>
        <View style={{ width: 44 }} />
      </View>

      <Animated.ScrollView
        contentContainerStyle={st.content}
        showsVerticalScrollIndicator={false}
        style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}
      >
        {/* Profile Picture Section */}
        <Animated.View style={[st.imageSection, { transform: [{ scale: scaleAnim }] }]}>
          <Pressable onPress={pickImage}>
            <Animated.View style={[st.imageContainer, { borderColor: avatarColor + '40', transform: [{ scale: avatarPulse }] }]}>
              {profileImage ? (
                <Image source={{ uri: profileImage }} style={st.image} />
              ) : (
                <View style={[st.imagePlaceholder, { backgroundColor: avatarColor }]}>
                  <Text style={st.initialsText}>{initials}</Text>
                </View>
              )}
              <View style={[st.editIcon, { backgroundColor: colors.black }]}>
                <Feather name="camera" size={14} color={colors.white} />
              </View>
            </Animated.View>
          </Pressable>
          <Text style={[st.tapToChange, { color: colors.textMuted }]}>{t('editProfile.tapToChange')}</Text>
        </Animated.View>

        {/* Account Information Section */}
        <View style={st.sectionContainer}>
          <View style={st.sectionHeaderRow}>
            <View style={[st.sectionIcon, { backgroundColor: colors.bgTertiary }]}>
              <FontAwesome5 name="user-edit" size={14} color={colors.black} />
            </View>
            <Text style={[st.sectionTitle, { color: colors.black }]}>{t('editProfile.accountInfo')}</Text>
          </View>

          <View style={[st.sectionCard, { backgroundColor: colors.white, borderColor: colors.border }]}>
            <ProfileField
              label={t('editProfile.fullName')}
              value={name}
              onChangeText={setName}
              icon="user"
              colors={colors}
              placeholder={t('editProfile.enterName')}
            />

            <View style={[st.fieldDivider, { backgroundColor: colors.border }]} />

            <ProfileField
              label={t('editProfile.emailAddress')}
              value={email}
              onChangeText={setEmail}
              icon="envelope"
              keyboardType="email-address"
              colors={colors}
              placeholder={t('editProfile.enterEmail')}
            />

            <View style={[st.fieldDivider, { backgroundColor: colors.border }]} />

            <ProfileField
              label={t('editProfile.phoneNumber')}
              value={phone}
              icon="phone-alt"
              editable={false}
              colors={colors}
            />
          </View>
        </View>

        {/* App Language Selection */}
        <View style={st.sectionContainer}>
          <View style={st.sectionHeaderRow}>
            <View style={[st.sectionIcon, { backgroundColor: colors.bgTertiary }]}>
              <FontAwesome5 name="globe" size={14} color={colors.black} />
            </View>
            <Text style={[st.sectionTitle, { color: colors.black }]}>
              {t('common.language', 'App Language')}
            </Text>
          </View>

          <View style={[st.sectionCard, { backgroundColor: colors.white, borderColor: colors.border, padding: 6 }]}>
            {/* English Option */}
            <Pressable
              onPress={() => {
                if (isAmharic) {
                  toggleAmharic(false);
                  showNotification('Language Changed', 'App language set to English.', 'success');
                }
              }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingVertical: 12,
                paddingHorizontal: 14,
                borderRadius: Radius.md,
                backgroundColor: !isAmharic ? (colors.bgSecondary || '#f3f4f6') : 'transparent'
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Text style={{ fontSize: 22 }}>🇺🇸</Text>
                <View>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: colors.black }}>English</Text>
                  <Text style={{ fontSize: 11, color: colors.textMuted }}>Default Language</Text>
                </View>
              </View>
              {!isAmharic && (
                <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: colors.black, alignItems: 'center', justifyContent: 'center' }}>
                  <Feather name="check" size={13} color={colors.white} />
                </View>
              )}
            </Pressable>

            <View style={[st.fieldDivider, { backgroundColor: colors.border }]} />

            {/* Amharic Option */}
            <Pressable
              onPress={() => {
                if (!isAmharic) {
                  toggleAmharic(true);
                  showNotification('ቋንቋ ተቀይሯል', 'የመተግበሪያ ቋንቋ ወደ አማርኛ ተቀይሯል።', 'success');
                }
              }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingVertical: 12,
                paddingHorizontal: 14,
                borderRadius: Radius.md,
                backgroundColor: isAmharic ? (colors.bgSecondary || '#f3f4f6') : 'transparent'
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Text style={{ fontSize: 22 }}>🇪🇹</Text>
                <View>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: colors.black }}>አማርኛ (Amharic)</Text>
                  <Text style={{ fontSize: 11, color: colors.textMuted }}>የኢትዮጵያ ቋንቋ</Text>
                </View>
              </View>
              {isAmharic && (
                <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: colors.black, alignItems: 'center', justifyContent: 'center' }}>
                  <Feather name="check" size={13} color={colors.white} />
                </View>
              )}
            </Pressable>
          </View>
        </View>

        {/* Dietary & Fasting Preferences */}
        <View style={st.sectionContainer}>
          <View style={st.sectionHeaderRow}>
            <View style={[st.sectionIcon, { backgroundColor: colors.bgTertiary }]}>
              <FontAwesome5 name="utensils" size={14} color={colors.black} />
            </View>
            <Text style={[st.sectionTitle, { color: colors.black }]}>
              {isAmharic ? 'የአመጋገብ እና የጾም ደንቦች' : 'Dietary & Fasting Rules'}
            </Text>
          </View>

          <View style={[st.sectionCard, { backgroundColor: colors.white, borderColor: colors.border, padding: 6 }]}>
            {[
              {
                id: 'Halal',
                title: isAmharic ? 'ሀላል ምግብ (Halal)' : 'Halal Diet',
                sub: isAmharic ? 'በእስልምና የተፈቀዱ ምግቦች ብቻ' : 'Permissible food only (No pork, 100% Halal meat)',
                emoji: '🥩',
              },
              {
                id: 'Fasting (Tsom)',
                title: isAmharic ? 'የጾም ቀናት (ረቡዕ እና አርብ)' : 'Fasting / Tsom (Wed & Fri)',
                sub: isAmharic ? 'በጾም ቀናት ከእንስሳት ተዋጽኦ ነፃ (100% እፅዋት)' : 'Plant-based on Wed & Fri (Zero egg, meat, or dairy)',
                emoji: '⛪',
              },
              {
                id: 'Vegan',
                title: isAmharic ? 'ሁልጊዜ የጾም / ቪጋን' : 'Strict Vegetarian / Vegan',
                sub: isAmharic ? 'በሁሉም ቀናት ከእንስሳት ተዋጽኦ ሙሉ በሙሉ ነፃ' : '100% plant-based on all 7 days of the week',
                emoji: '🥗',
              },
            ].map((rule, idx, arr) => {
              const isActive = (Array.isArray(restrictions) ? restrictions : []).includes(rule.id);
              return (
                <React.Fragment key={rule.id}>
                  <Pressable
                    onPress={() => toggleRestriction(rule.id)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingVertical: 12,
                      paddingHorizontal: 14,
                      borderRadius: Radius.md,
                      backgroundColor: isActive ? (colors.bgSecondary || '#f3f4f6') : 'transparent',
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, paddingRight: 8 }}>
                      <Text style={{ fontSize: 22 }}>{rule.emoji}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 14, fontWeight: '700', color: colors.black }}>{rule.title}</Text>
                        <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 1 }}>{rule.sub}</Text>
                      </View>
                    </View>
                    <View
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 11,
                        backgroundColor: isActive ? colors.black : 'transparent',
                        borderWidth: isActive ? 0 : 1.5,
                        borderColor: colors.borderStrong || '#d1d5db',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {isActive && <Feather name="check" size={13} color={colors.white} />}
                    </View>
                  </Pressable>
                  {idx < arr.length - 1 && <View style={[st.fieldDivider, { backgroundColor: colors.border }]} />}
                </React.Fragment>
              );
            })}
          </View>
        </View>

        {/* Info Note */}
        <View style={[st.infoNote, { backgroundColor: colors.bgTertiary, borderColor: colors.border }]}>
          <Ionicons name="information-circle-outline" size={18} color={colors.textMuted} />
          <Text style={[st.infoNoteText, { color: colors.textMuted }]}>
            {t('editProfile.phoneNote')}
          </Text>
        </View>

        {/* Save Button */}
        <Pressable
          onPress={handleSave}
          disabled={!hasChanges || saving}
          style={({ pressed }) => [
            st.saveBtn,
            {
              backgroundColor: hasChanges ? colors.black : colors.bgTertiary,
              opacity: pressed && hasChanges ? 0.85 : 1,
              transform: [{ scale: pressed && hasChanges ? 0.98 : 1 }],
            },
          ]}
        >
          {saving ? (
            <ActivityIndicator color={colors.white} size="small" />
          ) : (
            <View style={st.saveBtnContent}>
              <Feather name="check" size={18} color={hasChanges ? '#FFFFFF' : colors.textMuted} />
              <Text style={[st.saveBtnText, { color: hasChanges ? '#FFFFFF' : colors.textMuted }]}>
                {t('common.saveChanges')}
              </Text>
            </View>
          )}
        </Pressable>

        {/* Cancel */}
        <Pressable onPress={() => navigation.goBack()} style={st.cancelBtn}>
          <Text style={[st.cancelBtnText, { color: colors.textSecondary }]}>{t('common.cancel')}</Text>
        </Pressable>
      </Animated.ScrollView>
    </SafeAreaView>
  );
};

const st = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md,
  },
  backBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  headerTitle: { fontSize: Typography.md, fontWeight: Typography.bold, letterSpacing: -0.3 },

  content: { padding: Spacing.xl, paddingBottom: 100 },

  // Avatar
  imageSection: { alignItems: 'center', marginBottom: Spacing.xxl },
  imageContainer: {
    width: 130, height: 130, borderRadius: 65, borderWidth: 3, position: 'relative',
    shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.15, shadowRadius: 16, elevation: 8,
  },
  imagePlaceholder: { flex: 1, borderRadius: 65, alignItems: 'center', justifyContent: 'center' },
  initialsText: { fontSize: 44, fontWeight: '900', color: '#FFFFFF', letterSpacing: 2 },
  image: { width: '100%', height: '100%', borderRadius: 65 },
  editIcon: {
    position: 'absolute', bottom: 2, right: 2,
    width: 36, height: 36, borderRadius: 18,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 3, borderColor: '#FFF',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 4, elevation: 4,
  },
  tapToChange: { fontSize: 13, fontWeight: '600', marginTop: 12 },

  // Sections
  sectionContainer: { marginBottom: Spacing.lg },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  sectionIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  sectionTitle: { fontSize: 15, fontWeight: '800', letterSpacing: -0.3 },
  sectionCard: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },

  // Fields
  fieldContainer: { padding: 16 },
  fieldLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: 8, textTransform: 'uppercase' },
  fieldInputWrap: {
    flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 14, overflow: 'hidden',
  },
  fieldIconWrap: { width: 44, height: 52, alignItems: 'center', justifyContent: 'center' },
  fieldInput: { flex: 1, height: 52, fontSize: 15, fontWeight: '500', paddingRight: 16, outlineStyle: 'none' },
  fieldDivider: { height: 1, marginHorizontal: 16 },
  lockBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, marginRight: 12 },

  // Info Note
  infoNote: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    padding: 14, borderRadius: 12, borderWidth: 1, marginBottom: Spacing.xl,
  },
  infoNoteText: { flex: 1, fontSize: 12, lineHeight: 18, fontWeight: '500' },

  // Save Button
  saveBtn: {
    height: 58, borderRadius: 29,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.15, shadowRadius: 12, elevation: 6,
  },
  saveBtnContent: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  saveBtnText: { fontSize: 16, fontWeight: '700' },

  // Cancel
  cancelBtn: { alignItems: 'center', paddingVertical: 16 },
  cancelBtnText: { fontSize: 15, fontWeight: '600' },
});
