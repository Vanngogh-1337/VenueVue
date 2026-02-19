import i18n from './index';

export function formatTimeAgo(msAgo: number): string {
  const t = i18n.t.bind(i18n);
  if (msAgo < 60_000) return t('time.justNow');
  const mins = Math.floor(msAgo / 60_000);
  if (mins < 60) return t('time.minutesAgo', { count: mins });
  const hours = Math.floor(mins / 60);
  if (hours < 24) return t('time.hoursAgo', { count: hours });
  const days = Math.floor(hours / 24);
  return t('time.daysAgo', { count: days });
}

export function formatTimeRemaining(msRemaining: number): string {
  const t = i18n.t.bind(i18n);
  if (msRemaining <= 0) return t('time.ended');
  const totalMins = Math.floor(msRemaining / 60_000);
  if (totalMins < 60) return t('time.minutesLeft', { count: totalMins || 1 });
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return t('time.hoursMinutesLeft', { hours, minutes: mins });
}
