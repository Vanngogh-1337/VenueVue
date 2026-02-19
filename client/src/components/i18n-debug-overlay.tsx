import { useTranslation } from 'react-i18next';
import { getActiveLocale, getActiveLang } from '@/i18n/locale';
import { formatNumber, formatCurrency, formatDate, formatTime } from '@/i18n/intl';
import { BRAND_APP_NAME, BRAND_IN_YOUR_VUE } from '@/brand/brand';

export function I18nDebugOverlay() {
  const { i18n } = useTranslation();
  const isVisible = new URLSearchParams(window.location.search).has('uiAudit');
  if (!isVisible) return null;

  const locale = getActiveLocale();
  const lang = getActiveLang();
  const now = new Date();
  const dir = document.documentElement.dir || 'ltr';

  return (
    <div style={{ position: 'fixed', bottom: 80, right: 8, zIndex: 99999, background: 'rgba(0,0,0,0.9)', color: '#0ff', padding: 12, borderRadius: 8, fontSize: 11, fontFamily: 'monospace', maxWidth: 280, border: '1px solid #0ff3' }}>
      <div style={{ fontWeight: 'bold', marginBottom: 6 }}>i18n Debug</div>
      <div>Lang: {lang}</div>
      <div>Locale: {locale}</div>
      <div>Dir: {dir}</div>
      <div>---</div>
      <div>Num: {formatNumber(12345.67)}</div>
      <div>Currency: {formatCurrency(9.99, 'EUR')}</div>
      <div>Date: {formatDate(now, 'medium')}</div>
      <div>Time: {formatTime(now)}</div>
      <div>---</div>
      <div>Brand: {BRAND_APP_NAME} ✓</div>
      <div>VUE: {BRAND_IN_YOUR_VUE} ✓</div>
    </div>
  );
}
