import { describe, expect, it } from 'vitest';
import { generateRefreshToken, hashToken, safeEqualHex } from './tokens';

describe('generateRefreshToken', () => {
  it('returns 80 hex characters', () => {
    expect(generateRefreshToken()).toMatch(/^[0-9a-f]{80}$/);
  });

  it('returns a different token each time', () => {
    expect(generateRefreshToken()).not.toBe(generateRefreshToken());
  });
});

describe('hashToken', () => {
  it('matches the known SHA-256 test vector', () => {
    expect(hashToken('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('is deterministic, 64 hex characters and differs from the input', () => {
    const token = generateRefreshToken();
    expect(hashToken(token)).toBe(hashToken(token));
    expect(hashToken(token)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(token)).not.toBe(token);
  });
});

describe('safeEqualHex', () => {
  const hash = hashToken('abc');

  it('returns true for equal hashes', () => {
    expect(safeEqualHex(hash, hashToken('abc'))).toBe(true);
  });

  it('returns false for different hashes', () => {
    expect(safeEqualHex(hash, hashToken('abd'))).toBe(false);
  });

  it.each([
    ['', ''],
    ['zz', 'yy'],
    [hash, hash.slice(0, 62)],
    [hash.toUpperCase(), hash],
  ])('returns false for invalid input %j %j', (a, b) => {
    expect(safeEqualHex(a, b)).toBe(false);
  });
});
