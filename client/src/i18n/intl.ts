import { getActiveLocale } from './locale';

const formatterCache = new Map<string, Intl.NumberFormat | Intl.DateTimeFormat>();

function getCachedNumberFormat(locale: string, options?: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = `num:${locale}:${JSON.stringify(options || {})}`;
  let fmt = formatterCache.get(key) as Intl.NumberFormat | undefined;
  if (!fmt) {
    fmt = new Intl.NumberFormat(locale, options);
    formatterCache.set(key, fmt);
  }
  return fmt;
}

function getCachedDateFormat(locale: string, options?: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `date:${locale}:${JSON.stringify(options || {})}`;
  let fmt = formatterCache.get(key) as Intl.DateTimeFormat | undefined;
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(locale, options);
    formatterCache.set(key, fmt);
  }
  return fmt;
}

export function formatNumber(value: number, opts?: Intl.NumberFormatOptions): string {
  try {
    return getCachedNumberFormat(getActiveLocale(), opts).format(value);
  } catch {
    return String(value);
  }
}

export function formatCompactNumber(value: number): string {
  try {
    return getCachedNumberFormat(getActiveLocale(), { notation: 'compact', maximumFractionDigits: 1 }).format(value);
  } catch {
    return String(value);
  }
}

export function formatCurrency(value: number, currency: string = 'USD', opts?: Intl.NumberFormatOptions): string {
  try {
    return getCachedNumberFormat(getActiveLocale(), { style: 'currency', currency, ...opts }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

export function formatDate(date: Date | string | number, style: 'short' | 'medium' | 'long' = 'short'): string {
  try {
    const d = date instanceof Date ? date : new Date(date);
    const opts: Intl.DateTimeFormatOptions = style === 'short'
      ? { month: 'numeric', day: 'numeric', year: '2-digit' }
      : style === 'medium'
      ? { month: 'short', day: 'numeric', year: 'numeric' }
      : { month: 'long', day: 'numeric', year: 'numeric' };
    return getCachedDateFormat(getActiveLocale(), opts).format(d);
  } catch {
    return String(date);
  }
}

export function formatTime(date: Date | string | number, style: 'short' | 'medium' = 'short'): string {
  try {
    const d = date instanceof Date ? date : new Date(date);
    const opts: Intl.DateTimeFormatOptions = style === 'short'
      ? { hour: 'numeric', minute: '2-digit' }
      : { hour: 'numeric', minute: '2-digit', second: '2-digit' };
    return getCachedDateFormat(getActiveLocale(), opts).format(d);
  } catch {
    return String(date);
  }
}

export function formatDateTime(date: Date | string | number, style: 'short' | 'medium' = 'short'): string {
  try {
    const d = date instanceof Date ? date : new Date(date);
    const opts: Intl.DateTimeFormatOptions = style === 'short'
      ? { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' }
      : { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' };
    return getCachedDateFormat(getActiveLocale(), opts).format(d);
  } catch {
    return String(date);
  }
}
