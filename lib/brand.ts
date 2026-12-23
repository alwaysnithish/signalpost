// The site is called RawSignal. Older installs stored "SignalPost" or "Raw Signal" in settings; show the right name whatever the database holds.
export const brandText = (v: unknown, fallback = 'RawSignal') => {
  const s = String(v ?? '').trim();
  return !s || /^(signal\s?post|raw\s?signal)$/i.test(s) ? fallback : s;
};
