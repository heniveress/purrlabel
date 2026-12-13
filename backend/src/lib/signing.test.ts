import { generateKeyPairSync, sign } from 'crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  canonicalize,
  getSigningKey,
  getVerifyKey,
  signPayload,
  verifyPayload,
} from './signing';

function newKeyBase64(type: 'ed25519' | 'x25519' = 'ed25519'): string {
  const { privateKey } =
    type === 'x25519'
      ? generateKeyPairSync('x25519')
      : generateKeyPairSync('ed25519');
  return privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64');
}

const TEST_KEY = newKeyBase64();
const originalKey = process.env.SIGNING_PRIVATE_KEY;

function samplePayload() {
  return {
    foodId: 12,
    score: 72,
    score_breakdown: { protein: 30, fillers: -10 },
    ingredients: [
      {
        name: 'chicken',
        position: 1,
        percentage: '26.5',
        rating: 'good',
        note: 'named meat source',
      },
      {
        name: 'corn',
        position: 2,
        percentage: null,
        rating: 'bad',
        note: 'cheap filler',
      },
    ],
  };
}

beforeEach(() => {
  process.env.SIGNING_PRIVATE_KEY = TEST_KEY;
});

afterEach(() => {
  if (originalKey === undefined) {
    delete process.env.SIGNING_PRIVATE_KEY;
  } else {
    process.env.SIGNING_PRIVATE_KEY = originalKey;
  }
});

describe('getSigningKey', () => {
  it('loads a valid Ed25519 key', () => {
    expect(getSigningKey().asymmetricKeyType).toBe('ed25519');
  });

  it('throws when the key is missing', () => {
    delete process.env.SIGNING_PRIVATE_KEY;
    expect(() => getSigningKey()).toThrow('SIGNING_PRIVATE_KEY is not set');
  });

  it('throws when the key is not base64', () => {
    process.env.SIGNING_PRIVATE_KEY = 'not-base64!!';
    expect(() => getSigningKey()).toThrow('must be base64 encoded');
  });

  it('throws when the key is not a PKCS8 key', () => {
    process.env.SIGNING_PRIVATE_KEY =
      Buffer.from('hello world').toString('base64');
    expect(() => getSigningKey()).toThrow('not a valid PKCS8 private key');
  });

  it('throws when the key is not Ed25519', () => {
    process.env.SIGNING_PRIVATE_KEY = newKeyBase64('x25519');
    expect(() => getSigningKey()).toThrow('must be an Ed25519 key');
  });

  it('derives the public key from the private key', () => {
    const publicKey = getVerifyKey();
    expect(publicKey.type).toBe('public');
    expect(publicKey.asymmetricKeyType).toBe('ed25519');
  });
});

describe('canonicalize', () => {
  it('sorts object keys at every level', () => {
    expect(canonicalize({ b: 1, a: { d: 2, c: 3 } })).toBe(
      '{"a":{"c":3,"d":2},"b":1}',
    );
  });

  it('keeps array order', () => {
    expect(canonicalize([3, 1, 2])).toBe('[3,1,2]');
  });

  it('skips undefined object values', () => {
    expect(canonicalize({ a: 1, b: undefined })).toBe('{"a":1}');
  });

  it('escapes strings like JSON', () => {
    expect(canonicalize({ note: 'say "hi"\n' })).toBe(
      '{"note":"say \\"hi\\"\\n"}',
    );
  });

  it.each([
    ['Date', new Date()],
    ['NaN', NaN],
    ['Infinity', Infinity],
    [
      'class instance',
      new (class FakeDecimal {
        value = '1.5';
      })(),
    ],
    ['undefined in array', [1, undefined]],
    ['bigint', BigInt(1)],
  ])('throws on %s', (_label, value) => {
    expect(() => canonicalize({ value })).toThrow();
  });
});

describe('signPayload and verifyPayload', () => {
  it('accepts a valid signature', () => {
    const payload = samplePayload();
    expect(verifyPayload(payload, signPayload(payload))).toBe(true);
  });

  it('uses the v1 prefix and a 64 byte signature', () => {
    const signature = signPayload(samplePayload());
    expect(signature.startsWith('v1:')).toBe(true);
    expect(Buffer.from(signature.slice(3), 'base64')).toHaveLength(64);
  });

  it('is deterministic for the same payload', () => {
    expect(signPayload(samplePayload())).toBe(signPayload(samplePayload()));
  });

  it('accepts the same data with reordered keys', () => {
    const signature = signPayload(samplePayload());
    const p = samplePayload();
    const reordered = {
      ingredients: p.ingredients,
      score_breakdown: { fillers: -10, protein: 30 },
      score: p.score,
      foodId: p.foodId,
    };
    expect(verifyPayload(reordered, signature)).toBe(true);
  });

  it('rejects a modified score', () => {
    const signature = signPayload(samplePayload());
    expect(verifyPayload({ ...samplePayload(), score: 95 }, signature)).toBe(
      false,
    );
  });

  it('rejects a modified ingredient rating', () => {
    const signature = signPayload(samplePayload());
    const tampered = samplePayload();
    tampered.ingredients[1].rating = 'good';
    expect(verifyPayload(tampered, signature)).toBe(false);
  });

  it('rejects a signature copied to another food', () => {
    const signature = signPayload(samplePayload());
    expect(verifyPayload({ ...samplePayload(), foodId: 13 }, signature)).toBe(
      false,
    );
  });

  it('rejects a signature made with another key', () => {
    process.env.SIGNING_PRIVATE_KEY = newKeyBase64();
    const foreign = signPayload(samplePayload());
    process.env.SIGNING_PRIVATE_KEY = TEST_KEY;
    expect(verifyPayload(samplePayload(), foreign)).toBe(false);
  });

  it('rejects a signature without the domain prefix', () => {
    const message = Buffer.from(canonicalize(samplePayload()), 'utf8');
    const raw = sign(null, message, getSigningKey());
    expect(verifyPayload(samplePayload(), 'v1:' + raw.toString('base64'))).toBe(
      false,
    );
  });

  it('rejects a modified signature', () => {
    const raw = Buffer.from(signPayload(samplePayload()).slice(3), 'base64');
    raw[0] ^= 0x01;
    expect(verifyPayload(samplePayload(), 'v1:' + raw.toString('base64'))).toBe(
      false,
    );
  });

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['empty', ''],
    ['no prefix', 'AAAA'],
    ['wrong prefix', 'v2:' + Buffer.alloc(64).toString('base64')],
  ])('returns false for a %s signature', (_label, signature) => {
    expect(verifyPayload(samplePayload(), signature)).toBe(false);
  });

  it('returns false for a signature with the wrong length', () => {
    expect(
      verifyPayload(
        samplePayload(),
        'v1:' + Buffer.alloc(63).toString('base64'),
      ),
    ).toBe(false);
  });

  it('throws when the key is missing instead of returning false', () => {
    const signature = signPayload(samplePayload());
    delete process.env.SIGNING_PRIVATE_KEY;
    expect(() => verifyPayload(samplePayload(), signature)).toThrow(
      'SIGNING_PRIVATE_KEY is not set',
    );
  });
});
