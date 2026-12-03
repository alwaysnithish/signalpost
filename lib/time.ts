export function timeAgo(iso: string, lang: 'en' | 'te'): string {
  const mins = Math.round((new Date(iso).getTime() - Date.now()) / 60000);
  const f = new Intl.RelativeTimeFormat(lang === 'te' ? 'te' : 'en', { numeric: 'auto' });
  if (Math.abs(mins) < 60) return f.format(mins, 'minute');
  if (Math.abs(mins) < 1440) return f.format(Math.round(mins / 60), 'hour');
  return f.format(Math.round(mins / 1440), 'day');
}
