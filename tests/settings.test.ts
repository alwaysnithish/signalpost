import { describe, it, expect } from 'vitest';
import { validateDigestSettings } from '../lib/settings';
describe('digest settings', () => {
  it('accepts valid settings', () => {
    expect(validateDigestSettings({ time: '21:00', tz: 'Asia/Kolkata', per: 5 })).toEqual({ time: '21:00', tz: 'Asia/Kolkata', per: 5 });
  });
  it('rejects bad time, zone and counts', () => {
    expect(typeof validateDigestSettings({ time: '25:00', tz: 'Asia/Kolkata', per: 5 })).toBe('string');
    expect(typeof validateDigestSettings({ time: '21:00', tz: 'Mars/Base', per: 5 })).toBe('string');
    expect(typeof validateDigestSettings({ time: '21:00', tz: 'Asia/Kolkata', per: 0 })).toBe('string');
    expect(typeof validateDigestSettings({ time: '21:00', tz: 'Asia/Kolkata', per: 2.5 })).toBe('string');
  });
});
