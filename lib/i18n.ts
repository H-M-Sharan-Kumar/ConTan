import AsyncStorage from '@react-native-async-storage/async-storage';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from '@/locales/en.json';
import kn from '@/locales/kn.json';
import te from '@/locales/te.json';

export const LANGUAGES = [
  { code: 'en', label: 'EN' },
  { code: 'kn', label: 'ಕನ್ನಡ' },
  { code: 'te', label: 'తెలుగు' },
] as const;
const KEY = 'cph.language';

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, kn: { translation: kn }, te: { translation: te } },
  lng: 'en',
  fallbackLng: 'en', // shortcut: kn/te cover navigation + common labels only, rest falls back to English
  interpolation: { escapeValue: false },
});

AsyncStorage.getItem(KEY).then((l) => { if (l) i18n.changeLanguage(l); }).catch(() => {});

export function setLanguage(code: string) {
  i18n.changeLanguage(code);
  AsyncStorage.setItem(KEY, code).catch(() => {});
}

export default i18n;
