import React, { createContext, useState, useContext, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors as StaticColors } from '../theme';
import i18n from '../i18n';

const GlobalContext = createContext({});

export const LightColors = { ...StaticColors };
export const DarkColors = {
  ...StaticColors,
  bg: '#000000',
  bgSecondary: '#1C1C1E',
  bgTertiary: '#2C2C2E',
  textPrimary: '#FFFFFF',
  textSecondary: '#EBEBF5',
  textTertiary: '#EBEBF599',
  textMuted: '#8E8E93',
  border: '#38383A',
  borderStrong: '#48484A',
  white: '#000000', // Inverting pure white backgrounds
  black: '#FFFFFF', // Inverting pure black foregrounds
};

export const GlobalProvider = ({ children }) => {
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isAmharic, setIsAmharic] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [userContact, setUserContact] = useState('');
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const dark = await AsyncStorage.getItem('@settings_dark_mode');
        const amharic = await AsyncStorage.getItem('@settings_amharic');
        const muted = await AsyncStorage.getItem('@settings_muted');
        const contact = await AsyncStorage.getItem('@haiil_user_contact');
        
        if (dark !== null) setIsDarkMode(dark === 'true');
        if (amharic !== null) setIsAmharic(amharic === 'true');
        if (muted !== null) setIsMuted(muted === 'true');
        if (contact !== null) setUserContact(contact);
      } catch (e) {
        console.warn('Failed to load settings', e);
      } finally {
        setIsReady(true);
      }
    };
    loadSettings();
  }, []);

  const toggleDarkMode = async (value) => {
    setIsDarkMode(value);
    await AsyncStorage.setItem('@settings_dark_mode', String(value));
  };

  const toggleAmharic = async (value) => {
    setIsAmharic(value);
    await AsyncStorage.setItem('@settings_amharic', String(value));
    i18n.changeLanguage(value ? 'am' : 'en');
  };

  const toggleMute = async (value) => {
    setIsMuted(value);
    await AsyncStorage.setItem('@settings_muted', String(value));
  };

  const saveUserContact = async (contact) => {
    setUserContact(contact);
    if (contact) {
      await AsyncStorage.setItem('@haiil_user_contact', contact);
    } else {
      await AsyncStorage.removeItem('@haiil_user_contact');
    }
  };

  const colors = isDarkMode ? DarkColors : LightColors;

  return (
    <GlobalContext.Provider
      value={{
        isDarkMode,
        toggleDarkMode,
        isAmharic,
        toggleAmharic,
        isMuted,
        toggleMute,
        userContact,
        saveUserContact,
        colors,
      }}
    >
      {isReady ? children : null}
    </GlobalContext.Provider>
  );
};

export const useGlobalContext = () => useContext(GlobalContext);
