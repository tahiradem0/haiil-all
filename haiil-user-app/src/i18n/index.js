import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as Localization from 'expo-localization';
import AsyncStorage from '@react-native-async-storage/async-storage';

import en from './translations/en.json';
import am from './translations/am.json';

const STORE_LANGUAGE_KEY = 'settings.lang';
const AMHARIC_FLAG_KEY = '@settings_amharic';

const languageDetectorPlugin = {
  type: 'languageDetector',
  async: true,
  init: () => {},
  detect: async function(callback) {
    try {
      const amFlag = await AsyncStorage.getItem(AMHARIC_FLAG_KEY);
      if (amFlag === 'true') return callback('am');
      if (amFlag === 'false') return callback('en');

      const language = await AsyncStorage.getItem(STORE_LANGUAGE_KEY);
      if (language && ['en', 'am'].includes(language)) {
        return callback(language);
      }

      const localeStr = Localization.locale || (Localization.getLocales && Localization.getLocales()[0] ? Localization.getLocales()[0].languageTag : 'en');
      const deviceLang = String(localeStr || 'en').split('-')[0];
      const lang = ['en', 'am'].includes(deviceLang) ? deviceLang : 'en';
      return callback(lang);
    } catch (error) {
      console.log('Error reading language', error);
      callback('en');
    }
  },
  cacheUserLanguage: async function(language) {
    try {
      const normalized = language === 'am' ? 'am' : 'en';
      await AsyncStorage.setItem(STORE_LANGUAGE_KEY, normalized);
      await AsyncStorage.setItem(AMHARIC_FLAG_KEY, String(normalized === 'am'));
    } catch (error) {
      console.log('Error saving language', error);
    }
  }
};

const resources = {
  en: { translation: en },
  am: { translation: am },
};

i18n
  .use(initReactI18next)
  .use(languageDetectorPlugin)
  .init({
    resources,
    compatibilityJSON: 'v3',
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false, // react already safes from xss
    },
  });

export default i18n;
