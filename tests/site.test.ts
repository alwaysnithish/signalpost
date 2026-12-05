import { describe, it, expect, afterEach } from 'vitest';
import { originOf } from '../lib/site';
const h = (o: Record<string, string>) => new Headers(o);
afterEach(() => { delete process.env.SITE_URL; delete process.env.ALLOWED_HOSTS; });
describe('originOf (works on any domain)', () => {
  it('uses the request host and https for real domains, http for localhost', () => {
    expect(originOf(h({ host: 'news.example.org' }))).toBe('https://news.example.org');
    expect(originOf(h({ host: 'localhost:3000' }))).toBe('http://localhost:3000');
    expect(originOf(h({ 'x-forwarded-host': 'a.test', 'x-forwarded-proto': 'https', host: 'internal:3000' }))).toBe('https://a.test');
  });
  it('prefers SITE_URL and respects ALLOWED_HOSTS', () => {
    process.env.ALLOWED_HOSTS = 'good.test';
    expect(originOf(h({ host: 'evil.test' }))).toBe('https://good.test');
    process.env.SITE_URL = 'https://fixed.test/';
    expect(originOf(h({ host: 'evil.test' }))).toBe('https://fixed.test');
  });
});
