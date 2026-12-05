import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';

// Callback-style scrypt wrapped in a Promise, with explicit types (no casts).
function scryptKey(pw: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(pw, salt as unknown as Uint8Array, 64, (err, key) => (err ? reject(err) : resolve(key)));  });
}

export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await scryptKey(pw, salt)).toString('hex')}`;
}

export async function verifyPassword(pw: string, stored: string): Promise<boolean> {
  const [s, h] = stored.split(':');
  if (!s || !h) return false;
  const a = await scryptKey(pw, Buffer.from(s, 'hex'));
  const b = Buffer.from(h, 'hex');
return a.length === b.length &&
  timingSafeEqual(
    new Uint8Array(a),
    new Uint8Array(b)
  );
}

export const sha256 = (t: string) => createHash('sha256').update(t).digest('hex');
export const newToken = () => randomBytes(32).toString('hex');
export const validPassword = (p: string) => p.length >= 10 && p.length <= 200;
export const validEmail = (e: string) => e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
