import { describe, it, expect } from 'vitest';
import { needsHold } from '../lib/moderation';
describe('auto-hold', () => {
  it('holds link spam, repeated characters, shouting and blocked terms', () => {
    expect(needsHold('see http://a.co http://b.co http://c.co')).toBe(true);
    expect(needsHold('aaaaaaaaaaaaaaa')).toBe(true);
    expect(needsHold('THIS IS ALL CAPITAL LETTERS NOW')).toBe(true);
    expect(needsHold('buy cheap pills', ['cheap pills'])).toBe(true);
  });
  it('lets normal comments through', () => {
    expect(needsHold('Good report, thanks. https://example.com')).toBe(false);
    expect(needsHold('ఈ నిర్ణయం మంచిదే')).toBe(false);
  });
});
