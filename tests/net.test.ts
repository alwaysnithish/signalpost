import { describe, it, expect } from 'vitest';
import { maskIp, deviceOf, refHost } from '../lib/net';

describe('analytics helpers', () => {
  it('masks IPv4 and IPv6 addresses', () => {
    expect(maskIp('49.205.12.34')).toBe('49.205.x.x');
    expect(maskIp('2401:4900:1c:5::1')).toBe('2401:4900:1c:x:x');
    expect(maskIp('garbage')).toBeNull();
  });
  it('detects devices and referrer hosts', () => {
    expect(deviceOf('Mozilla/5.0 (iPhone; CPU iPhone OS 17) Mobile')).toBe('mobile');
    expect(deviceOf('Mozilla/5.0 (Windows NT 10.0)')).toBe('desktop');
    expect(refHost('https://www.google.com/search?q=x')).toBe('www.google.com');
    expect(refHost('not a url')).toBeNull();
  });
});
