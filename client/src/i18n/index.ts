import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English', nativeName: 'English', dir: 'ltr' as const },
  { code: 'de', label: 'German', nativeName: 'Deutsch', dir: 'ltr' as const },
  { code: 'es', label: 'Spanish', nativeName: 'Español', dir: 'ltr' as const },
  { code: 'fr', label: 'French', nativeName: 'Français', dir: 'ltr' as const },
  { code: 'ar', label: 'Arabic', nativeName: 'العربية', dir: 'rtl' as const },
  { code: 'it', label: 'Italian', nativeName: 'Italiano', dir: 'ltr' as const },
  { code: 'pt', label: 'Portuguese', nativeName: 'Português', dir: 'ltr' as const },
  { code: 'nl', label: 'Dutch', nativeName: 'Nederlands', dir: 'ltr' as const },
  { code: 'sv', label: 'Swedish', nativeName: 'Svenska', dir: 'ltr' as const },
  { code: 'no', label: 'Norwegian', nativeName: 'Norsk', dir: 'ltr' as const },
  { code: 'da', label: 'Danish', nativeName: 'Dansk', dir: 'ltr' as const },
  { code: 'fi', label: 'Finnish', nativeName: 'Suomi', dir: 'ltr' as const },
  { code: 'pl', label: 'Polish', nativeName: 'Polski', dir: 'ltr' as const },
  { code: 'cs', label: 'Czech', nativeName: 'Čeština', dir: 'ltr' as const },
  { code: 'tr', label: 'Turkish', nativeName: 'Türkçe', dir: 'ltr' as const },
  { code: 'el', label: 'Greek', nativeName: 'Ελληνικά', dir: 'ltr' as const },
  { code: 'he', label: 'Hebrew', nativeName: 'עברית', dir: 'rtl' as const },
  { code: 'hi', label: 'Hindi', nativeName: 'हिन्दी', dir: 'ltr' as const },
  { code: 'ja', label: 'Japanese', nativeName: '日本語', dir: 'ltr' as const },
  { code: 'ko', label: 'Korean', nativeName: '한국어', dir: 'ltr' as const },
] as const;

const ALL_LANG_CODES = SUPPORTED_LANGUAGES.map(l => l.code) as unknown as string[];

export type SupportedLang = typeof SUPPORTED_LANGUAGES[number]['code'];

const LANG_STORAGE_KEY = 'vv:lang';
const LANG_PREF_KEY = 'vv.languagePreference';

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
    localStorage.setItem(LANG_PREF_KEY, 'manual');
  } catch {}
}

export function clearLanguageOverride() {
  try {
    localStorage.removeItem(LANG_STORAGE_KEY);
    localStorage.setItem(LANG_PREF_KEY, 'auto');
  } catch {}
}

export function isAutoMode(): boolean {
  try {
    return localStorage.getItem(LANG_PREF_KEY) !== 'manual';
  } catch {
    return true;
  }
}

export function getSystemLanguage(): string {
  const langs = navigator.languages || [navigator.language];
  for (const lang of langs) {
    const code = lang.substring(0, 2).toLowerCase();
    if (ALL_LANG_CODES.includes(code)) return code;
  }
  return 'en';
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

const LOCALE_LOADERS: Record<string, () => Promise<Record<string, any>>> = {
  de: () => import('./locales/de.json').then(m => m.default),
  es: () => import('./locales/es.json').then(m => m.default),
  fr: () => import('./locales/fr.json').then(m => m.default),
  ar: () => import('./locales/ar.json').then(m => m.default),
  it: () => import('./locales/it.json').then(m => m.default),
  pt: () => import('./locales/pt.json').then(m => m.default),
  nl: () => import('./locales/nl.json').then(m => m.default),
  sv: () => import('./locales/sv.json').then(m => m.default),
  no: () => import('./locales/no.json').then(m => m.default),
  da: () => import('./locales/da.json').then(m => m.default),
  fi: () => import('./locales/fi.json').then(m => m.default),
  pl: () => import('./locales/pl.json').then(m => m.default),
  cs: () => import('./locales/cs.json').then(m => m.default),
  tr: () => import('./locales/tr.json').then(m => m.default),
  el: () => import('./locales/el.json').then(m => m.default),
  he: () => import('./locales/he.json').then(m => m.default),
  hi: () => import('./locales/hi.json').then(m => m.default),
  ja: () => import('./locales/ja.json').then(m => m.default),
  ko: () => import('./locales/ko.json').then(m => m.default),
};

export async function loadLocale(lang: string): Promise<void> {
  if (lang === 'en' || i18n.hasResourceBundle(lang, 'translation')) return;
  const loader = LOCALE_LOADERS[lang];
  if (!loader) return;
  try {
    const data = await loader();
    i18n.addResourceBundle(lang, 'translation', data, true, true);
  } catch (err) {
    console.warn(`[i18n] Failed to load locale "${lang}":`, err);
  }
}

const savedLang = getSavedLanguage();
const initialLang = savedLang && ALL_LANG_CODES.includes(savedLang)
  ? savedLang
  : (isAutoMode() ? getSystemLanguage() : 'en');

i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
    },
    lng: initialLang,
    supportedLngs: ALL_LANG_CODES,
    fallbackLng: 'en',
    load: 'languageOnly',
    interpolation: {
      escapeValue: false,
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

loadLocale(initialLang);
applyLanguageDirection(initialLang);

export async function changeLanguage(lang: string): Promise<void> {
  await loadLocale(lang);
  await i18n.changeLanguage(lang);
  applyLanguageDirection(lang.substring(0, 2));
}

i18n.on('languageChanged', (lng) => {
  const code = lng.substring(0, 2);
  applyLanguageDirection(code);
});

export default i18n;
