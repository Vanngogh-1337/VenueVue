import i18n from './index';

const LOCALE_MAP: Record<string, string> = {
  en: 'en-US',
  de: 'de-DE',
  es: 'es-ES',
  fr: 'fr-FR',
  ar: 'ar',
};

export function getActiveLocale(): string {
  const lang = i18n.language?.substring(0, 2) || 'en';
  return LOCALE_MAP[lang] || 'en-US';
}

export function getActiveLang(): 'en' | 'de' | 'es' | 'fr' | 'ar' {
  const lang = i18n.language?.substring(0, 2) || 'en';
  if (['en', 'de', 'es', 'fr', 'ar'].includes(lang)) return lang as any;
  return 'en';
}
