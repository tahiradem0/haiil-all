import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, Pressable, Animated,
  Platform, useWindowDimensions, LogBox
} from 'react-native';
import { StatusBar } from 'expo-status-bar';

LogBox.ignoreLogs([
  'Received `true` for a non-boolean attribute `accessible`',
  'Unknown event handler property',
]);
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContainer } from '@react-navigation/native';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { FontAwesome5, Feather, Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Radius, Shadow, Spacing } from './src/theme';
import { NotificationProvider } from './src/components/NotificationProvider';
import { DeliveryProvider } from './src/components/DeliveryProvider';
import { GlobalProvider, useGlobalContext } from './src/context/GlobalContext';
import './src/i18n';
import { useTranslation } from 'react-i18next';
import {
  SplashScreen, AuthScreen, OTPScreen,
  PinSetupScreen, OnboardingScreen, PinLoginScreen
} from './src/screens/AuthScreens';
import { HomeScreen } from './src/screens/HomeScreen';
import { WorkoutScreen } from './src/screens/WorkoutScreen';
import { NutritionScreen } from './src/screens/NutritionScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { ScannerScreen } from './src/screens/ScannerScreen';
import { AnalyticsScreen } from './src/screens/AnalyticsScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { EditProfileScreen } from './src/screens/EditProfileScreen';
import { GroupProgramsScreen } from './src/screens/GroupProgramsScreen';
import { MyProgramsScreen } from './src/screens/MyProgramsScreen';
import { ProgramDetailScreen } from './src/screens/ProgramDetailScreen';
import { WeeklyScheduleScreen } from './src/screens/WeeklyScheduleScreen';
import { setUnauthorizedHandler, fetchWithFailover } from './src/utils/apiFailover';
import { refreshExerciseGifManifest, backfillExerciseGifCache } from './src/utils/exerciseGifCache';

const Tab = createMaterialTopTabNavigator();
const Stack = createNativeStackNavigator();

// ─── Tab Icon ─────────────────────────────────────────────────────────────
const TabIcon = ({ iconName, label, focused }) => {
  const { colors } = useGlobalContext();
  return (
    <View style={styles.tabIcon}>
      <Ionicons
        name={focused ? iconName.replace('-outline', '') : iconName}
        size={24}
        color={focused ? colors.black : colors.textMuted}
        style={{ marginBottom: 4 }}
      />
      <Text style={[styles.tabLabel, focused && { color: colors.black, fontWeight: Typography.bold }]}>{label}</Text>
    </View>
  );
};

// ─── Custom Tab Bar Item ───────────────────────────────────────────────────
const TabBarItem = ({ route, index, state, descriptors, navigation, position }) => {
  const { options } = descriptors[route.key];
  const isFocused = state.index === index;

  const onPress = () => {
    const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (!isFocused && !event.defaultPrevented) {
      navigation.navigate(route.name);
    }
  };

  const scale = position.interpolate({
    inputRange: [index - 1, index, index + 1],
    outputRange: [1, 1.1, 1],
    extrapolate: 'clamp',
  });

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable onPress={onPress} style={styles.tabPressable}>
        {options.tabBarIcon({ focused: isFocused })}
      </Pressable>
    </Animated.View>
  );
};

// ─── Custom Tab Bar ────────────────────────────────────────────────────────
const CustomTabBar = ({ state, descriptors, navigation, position }) => {
  const insets = useSafeAreaInsets();
  const { colors } = useGlobalContext();

  return (
    <View style={[styles.tabBar, { paddingBottom: insets.bottom + 8, backgroundColor: colors.white }]}>
      {state.routes.map((route, index) => (
        <View key={route.key} style={styles.tabItem}>
          <TabBarItem
            route={route}
            index={index}
            state={state}
            descriptors={descriptors}
            navigation={navigation}
            position={position}
          />
        </View>
      ))}
    </View>
  );
};

// ─── Main Tab Navigator ────────────────────────────────────────────────────
const MainTabs = ({ onLogout }) => {
  const { t } = useTranslation();
  const tabs = [
    { name: 'Home', label: t('tabs.home'), iconName: 'home-outline', component: HomeScreen },
    { name: 'Workout', label: t('tabs.workout'), iconName: 'barbell-outline', component: WorkoutScreen },
    { name: 'Nutrition', label: t('tabs.nutrition'), iconName: 'restaurant-outline', component: NutritionScreen },
    { name: 'Profile', label: t('tabs.profile'), iconName: 'person-outline', component: ProfileScreen },
  ];

  return (
    <Tab.Navigator
      tabBarPosition="bottom"
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{ headerShown: false, swipeEnabled: true }}
    >
      {tabs.map(({ name, label, iconName, component: Screen }) => (
        <Tab.Screen
          key={name}
          name={name}
          options={{
            tabBarIcon: ({ focused }) => (
              <TabIcon iconName={iconName} label={label} focused={focused} />
            ),
          }}
        >
          {(props) => <Screen {...props} onLogout={onLogout} />}
        </Tab.Screen>
      ))}
    </Tab.Navigator>
  );
};

const MainStack = ({ onLogout }) => {
  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Tabs">
          {(props) => <MainTabs {...props} onLogout={onLogout} />}
        </Stack.Screen>
        <Stack.Screen name="Scanner" component={ScannerScreen} />
        <Stack.Screen name="Analytics" component={AnalyticsScreen} />
        <Stack.Screen name="EditProfile" component={EditProfileScreen} />
        <Stack.Screen name="Settings">
          {(props) => <SettingsScreen {...props} onLogout={onLogout} />}
        </Stack.Screen>
        <Stack.Screen name="GroupPrograms" component={GroupProgramsScreen} />
        <Stack.Screen name="MyPrograms" component={MyProgramsScreen} />
        <Stack.Screen name="ProgramDetail" component={ProgramDetailScreen} />
        <Stack.Screen name="WeeklySchedule" component={WeeklyScheduleScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

// ─── ROOT APP CONTENT (runs inside GlobalProvider so userContact syncs live) ─
function AppContent() {
  const { saveUserContact, colors } = useGlobalContext();
  const [appState, setAppState] = useState('loading');
  const [contact, setContact] = useState('');
  const [authInitialMode, setAuthInitialMode] = useState('otp');
  const [pendingHasProfile, setPendingHasProfile] = useState(false);

  // Refresh the versioned exercise GIF manifest at boot and backfill any new
  // remote animations into the persistent, hash-verified cache.
  useEffect(() => {
    let cancelled = false;
    refreshExerciseGifManifest()
      .then(() => {
        if (!cancelled) return backfillExerciseGifCache({ limit: 8 });
        return null;
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  // Load persisted state on boot (require valid member JWT alongside auth state)
  useEffect(() => {
    setUnauthorizedHandler(async () => {
      try {
        const contactStored = await AsyncStorage.getItem('@haiil_user_contact');
        if (contactStored) {
          setContact(contactStored);
          await saveUserContact(contactStored);
          setAppState('pinLogin');
        } else {
          setAppState('auth');
        }
      } catch {
        setAppState('auth');
      }
    });

    const loadState = async () => {
      try {
        const stored = await AsyncStorage.getItem('@haiil_auth_state');
        const contactStored = await AsyncStorage.getItem('@haiil_user_contact');
        const jwtStored = await AsyncStorage.getItem('haiil_member_jwt');
        if (contactStored) {
          setContact(contactStored);
          await saveUserContact(contactStored);
        }

        if (stored === 'main' && jwtStored) {
          setAppState('main');
        } else if (contactStored) {
          if (stored === 'main' && !jwtStored) {
            await AsyncStorage.removeItem('@haiil_auth_state').catch(() => {});
          }
          setAppState('pinLogin');
        } else {
          setAppState('splash');
        }
      } catch (e) {
        setAppState('splash');
      }
    };
    loadState();

    return () => setUnauthorizedHandler(null);
  }, []);

  const handleSplashDone = () => {
    if (contact) {
      setAppState('pinLogin');
    } else {
      setAuthInitialMode('otp');
      setAppState('auth');
    }
  };

  const handleOTPSent = (c) => {
    setContact(c);
    setAppState('otp');
  };

  const handleOTPVerified = async (data) => {
    const resolvedContact = data?.member?.contact || contact;
    const hasProfile = Boolean(data?.hasProfile);
    setContact(resolvedContact);
    setPendingHasProfile(hasProfile);
    await saveUserContact(resolvedContact);

    if (data?.hasPin && hasProfile) {
      await AsyncStorage.setItem('@haiil_auth_state', 'main');
      setAppState('main');
    } else if (data?.hasPin) {
      setAppState('onboarding');
    } else {
      setAppState('pinSetup');
    }
  };

  const handlePinSet = async (pin) => {
    const otpSession = await AsyncStorage.getItem('haiil_otp_session');
    const res = await fetchWithFailover('/members/set-pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contact, pin, otpSession }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || 'Failed to set PIN');
    }
    if (data?.access_token) {
      await AsyncStorage.setItem('haiil_member_jwt', data.access_token);
    }
    const resolvedContact = data?.contact || contact;
    setContact(resolvedContact);
    await saveUserContact(resolvedContact);
    await AsyncStorage.removeItem('haiil_otp_session').catch(() => {});

    const alreadyOnboarded = data?.hasProfile !== undefined ? Boolean(data.hasProfile) : pendingHasProfile;
    if (alreadyOnboarded) {
      await AsyncStorage.setItem('@haiil_auth_state', 'main');
      setAppState('main');
    } else {
      setAppState('onboarding');
    }
  };

  const handlePinLoginSuccess = async (resolvedContact, data) => {
    const finalContact = data?.contact || resolvedContact || contact;
    setContact(finalContact);
    await saveUserContact(finalContact);
    if (data?.hasProfile === false) {
      setAppState('onboarding');
      return;
    }
    await AsyncStorage.setItem('@haiil_auth_state', 'main');
    setAppState('main');
  };

  const handleOnboarded = async (data) => {
    const res = await fetchWithFailover('/members/onboard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contact, profile: data }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(body.message || 'Failed to save profile');
    }
    await saveUserContact(contact);
    await AsyncStorage.setItem('@haiil_auth_state', 'main');
    setAppState('main');
  };

  const handleLogout = async () => {
    try {
      await AsyncStorage.removeItem('@haiil_auth_state');
      // Preserve contact for quick PIN re-entry on the same device.
    } catch (e) { }
    setAppState('pinLogin');
  };

  const handleForgotPin = async (c) => {
    await AsyncStorage.removeItem('@haiil_auth_state').catch(() => {});
    setContact(c || contact || '');
    setAuthInitialMode('otp');
    setAppState('auth');
  };

  const handleSwitchAccount = async () => {
    await AsyncStorage.multiRemove([
      '@haiil_user_contact',
      '@haiil_auth_state',
      'haiil_member_jwt',
      'haiil_otp_session',
    ]).catch(() => {});
    setContact('');
    await saveUserContact('');
    setAuthInitialMode('otp');
    setAppState('auth');
  };

  if (appState === 'loading') return null;

  const renderAuth = () => {
    switch (appState) {
      case 'splash': return <SplashScreen onFinish={handleSplashDone} />;
      case 'auth': return (
        <AuthScreen
          initialContact={contact}
          initialMode={authInitialMode}
          onOTPSent={handleOTPSent}
          onPinLogin={handlePinLoginSuccess}
        />
      );
      case 'pinLogin': return (
        <PinLoginScreen
          contact={contact}
          onLogin={(data) => handlePinLoginSuccess(contact, data)}
          onForgotPin={handleForgotPin}
          onSwitchAccount={handleSwitchAccount}
        />
      );
      case 'otp': return (
        <OTPScreen
          contact={contact}
          onVerified={handleOTPVerified}
          onBack={() => {
            setAuthInitialMode('otp');
            setAppState('auth');
          }}
        />
      );
      case 'pinSetup': return (
        <PinSetupScreen
          onPinSet={handlePinSet}
          onBack={() => setAppState('otp')}
        />
      );
      case 'onboarding': return <OnboardingScreen onComplete={handleOnboarded} />;
      default: return null;
    }
  };

  return (
    <SafeAreaProvider>
      <NotificationProvider>
        <DeliveryProvider>
          <StatusBar style="auto" />
          {appState !== 'main' ? (
            <View style={[styles.root, { backgroundColor: colors.white }]}>{renderAuth()}</View>
          ) : (
            <MainStack onLogout={handleLogout} />
          )}
        </DeliveryProvider>
      </NotificationProvider>
    </SafeAreaProvider>
  );
}

export default function App() {
  return (
    <GlobalProvider>
      <AppContent />
    </GlobalProvider>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.white },

  // Tab Bar
  tabBar: {
    flexDirection: 'row',
    paddingTop: 6,
    paddingBottom: 4,
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    ...Shadow.md,
  },
  tabIndicator: {
    display: 'none',
  },
  tabItem: { flex: 1 },
  tabPressable: { alignItems: 'center', justifyContent: 'center', flex: 1 },
  tabIcon: { alignItems: 'center', justifyContent: 'center', paddingTop: 2 },
  tabLabel: { fontSize: 10, color: Colors.textMuted, fontWeight: Typography.medium, marginTop: 2 },
});
