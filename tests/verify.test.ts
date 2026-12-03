import { describe, it, expect } from 'vitest';
import { parsePublicId } from '../lib/verify';
describe('verification id parsing', () => {
  it('accepts common forms', () => {
    expect(parsePublicId('SP-000123')).toBe('123');
    expect(parsePublicId(' sp123 ')).toBe('123');
    expect(parsePublicId('123')).toBe('123');
    expect(parsePublicId('SP-000000')).toBe('0');
  });
  it('rejects junk and over-long input', () => {
    expect(parsePublicId('abc')).toBeNull();
    expect(parsePublicId('SP-12; drop table')).toBeNull();
    expect(parsePublicId('1234567890123')).toBeNull();
  });
});
