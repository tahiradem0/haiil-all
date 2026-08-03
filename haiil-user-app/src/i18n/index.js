import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as Localization from 'expo-localization';
import AsyncStorage from '@react-native-async-storage/async-storage';

import en from './translations/en.json';
import am from './translations/am.json';

const STORE_LANGUAGE_KEY = 'settings.lang';

const languageDetectorPlugin = {
  type: 'languageDetector',
  async: true,
  init: () => {},
  detect: async function(callback) {
    try {
      // Get saved language from storage
      await AsyncStorage.getItem(STORE_LANGUAGE_KEY).then((language) => {
        if (language) {
          // Found saved language
          return callback(language);
        } else {
          // If no language saved, use device locale
          const localeStr = Localization.locale || (Localization.getLocales && Localization.getLocales()[0] ? Localization.getLocales()[0].languageTag : 'en');
          const deviceLang = localeStr.split('-')[0];
          // We only support 'en' and 'am', fallback to 'en'
          const lang = ['en', 'am'].includes(deviceLang) ? deviceLang : 'en';
          return callback(lang);
        }
      });
    } catch (error) {
      console.log('Error reading language', error);
      callback('en');
    }
  },
  cacheUserLanguage: async function(language) {
    try {
      await AsyncStorage.setItem(STORE_LANGUAGE_KEY, language);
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
