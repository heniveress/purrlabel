import { createHash, randomBytes, timingSafeEqual } from 'crypto';

const SHA256_HEX = /^[0-9a-f]{64}$/;

export function generateRefreshToken(): string {
  return randomBytes(40).toString('hex');
}

export function hashToken(raw: string): string {
  return createHash('sha256').update(raw, 'utf8').digest('hex');
}

export function safeEqualHex(a: string, b: string): boolean {
  if (!SHA256_HEX.test(a) || !SHA256_HEX.test(b)) return false;
  return timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}
