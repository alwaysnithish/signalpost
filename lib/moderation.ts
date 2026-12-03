/** Automatic holding of suspicious comments. `blocked` comes from the admin-editable `blocked_terms` setting. */
export function needsHold(body: string, blocked: string[] = []): boolean {
  const b = body.toLowerCase();
  if ((b.match(/https?:\/\//g) ?? []).length > 2) return true;
  if (/(.)\1{9,}/.test(b)) return true;
  if (body.length > 20 && body === body.toUpperCase() && /[A-Z]/.test(body)) return true;
  return blocked.some((t) => t && b.includes(t.toLowerCase()));
}
export const REPORTS_TO_HOLD = 3;
