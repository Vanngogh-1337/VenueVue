import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import en from './locales/en.json';
import de from './locales/de.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import ar from './locales/ar.json';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English', dir: 'ltr' as const },
  { code: 'de', label: 'Deutsch', dir: 'ltr' as const },
  { code: 'es', label: 'Español', dir: 'ltr' as const },
  { code: 'fr', label: 'Français', dir: 'ltr' as const },
  { code: 'ar', label: 'العربية', dir: 'rtl' as const },
] as const;

export type SupportedLang = typeof SUPPORTED_LANGUAGES[number]['code'];

const LANG_STORAGE_KEY = 'vv:lang';

function getSavedLanguage(): string | null {
  try {
    return localStorage.getItem(LANG_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveLanguage(lang: string) {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {}
}

export function clearLanguageOverride() {
  try {
    localStorage.removeItem(LANG_STORAGE_KEY);
  } catch {}
}

export function getLanguageDir(lang: string): 'ltr' | 'rtl' {
  const found = SUPPORTED_LANGUAGES.find(l => l.code === lang);
  return found?.dir ?? 'ltr';
}

export function applyLanguageDirection(lang: string) {
  const dir = getLanguageDir(lang);
  document.documentElement.dir = dir;
  document.documentElement.lang = lang;
  if (dir === 'rtl') {
    document.documentElement.classList.add('vv-rtl');
  } else {
    document.documentElement.classList.remove('vv-rtl');
  }
}

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      de: { translation: de },
      es: { translation: es },
      fr: { translation: fr },
      ar: { translation: ar },
    },
    supportedLngs: ['en', 'de', 'es', 'fr', 'ar'],
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
    detection: {
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: LANG_STORAGE_KEY,
      caches: [],
    },
    react: {
      useSuspense: false,
    },
    parseMissingKeyHandler: (key: string) => {
      if (import.meta.env.DEV) {
        console.warn(`[i18n] Missing key: "${key}"`);
      }
      return key;
    },
  });

const savedLang = getSavedLanguage();
if (savedLang && ['en', 'de', 'es', 'fr', 'ar'].includes(savedLang)) {
  i18n.changeLanguage(savedLang);
}

applyLanguageDirection(i18n.language?.substring(0, 2) || 'en');

i18n.on('languageChanged', (lng) => {
  applyLanguageDirection(lng.substring(0, 2));
});

export default i18n;
