export type DigestSettings = { time: string; tz: string; per: number };
/** Returns an error message, or the cleaned settings. */
export function validateDigestSettings(i: DigestSettings): string | DigestSettings {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(i.time)) return 'Time must be HH:MM in 24-hour format.';
  try { new Intl.DateTimeFormat('en', { timeZone: i.tz }); } catch { return 'Unknown time zone.'; }
  if (!Number.isInteger(i.per) || i.per < 1 || i.per > 50) return 'Stories per category must be a whole number from 1 to 50.';
  return i;
}
