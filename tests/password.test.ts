import { describe, it, expect } from 'vitest';
import { hashPassword, verifyPassword, validEmail, validPassword, sha256 } from '../lib/password';

describe('passwords and tokens', () => {
  it('verifies the right password and rejects the wrong one', async () => {
    const h = await hashPassword('correct horse battery');
    expect(await verifyPassword('correct horse battery', h)).toBe(true);
    expect(await verifyPassword('wrong password!!', h)).toBe(false);
    expect(await verifyPassword('x', 'garbage')).toBe(false);
  });
  it('salts every hash', async () => {
    expect(await hashPassword('same password 1')).not.toBe(await hashPassword('same password 1'));
  });
  it('validates input', () => {
    expect(validEmail('a@b.co')).toBe(true);
    expect(validEmail('not-an-email')).toBe(false);
    expect(validPassword('short')).toBe(false);
    expect(validPassword('long enough pw')).toBe(true);
    expect(sha256('a')).toHaveLength(64);
  });
});
