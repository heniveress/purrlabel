import {
  createPrivateKey,
  createPublicKey,
  sign,
  verify,
  KeyObject,
} from 'crypto';

const SIGNATURE_PREFIX = 'v1:';
const SIGNATURE_BYTES = 64;
const DOMAIN_PREFIX = 'purrlabel:food-analysis:v1\n';

export function getSigningKey(): KeyObject {
  const raw = process.env.SIGNING_PRIVATE_KEY?.trim();
  if (!raw) {
    throw new Error('SIGNING_PRIVATE_KEY is not set');
  }

  const der = Buffer.from(raw, 'base64');
  if (der.length === 0 || der.toString('base64') !== raw) {
    throw new Error('SIGNING_PRIVATE_KEY must be base64 encoded');
  }

  let key: KeyObject;
  try {
    key = createPrivateKey({ key: der, format: 'der', type: 'pkcs8' });
  } catch {
    throw new Error('SIGNING_PRIVATE_KEY is not a valid PKCS8 private key');
  }

  if (key.asymmetricKeyType !== 'ed25519') {
    throw new Error('SIGNING_PRIVATE_KEY must be an Ed25519 key');
  }
  return key;
}

export function getVerifyKey(): KeyObject {
  return createPublicKey(getSigningKey());
}

function isPlainObject(value: object): value is Record<string, unknown> {
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function canonicalize(value: unknown): string {
  if (value === null) {
    return 'null';
  }
  if (typeof value === 'string' || typeof value === 'boolean') {
    return JSON.stringify(value);
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new Error('Cannot canonicalize a non-finite number');
    }
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalize(item)).join(',')}]`;
  }
  if (typeof value === 'object' && isPlainObject(value)) {
    const entries = Object.keys(value)
      .sort()
      .filter((key) => value[key] !== undefined)
      .map((key) => `${JSON.stringify(key)}:${canonicalize(value[key])}`);
    return `{${entries.join(',')}}`;
  }
  throw new Error(`Cannot canonicalize value of type ${typeof value}`);
}

function buildMessage(payload: unknown): Buffer {
  return Buffer.from(DOMAIN_PREFIX + canonicalize(payload), 'utf8');
}

export function signPayload(payload: unknown): string {
  const signature = sign(null, buildMessage(payload), getSigningKey());
  return SIGNATURE_PREFIX + signature.toString('base64');
}

export function verifyPayload(
  payload: unknown,
  signature: string | null | undefined,
): boolean {
  const publicKey = getVerifyKey();

  if (
    typeof signature !== 'string' ||
    !signature.startsWith(SIGNATURE_PREFIX)
  ) {
    return false;
  }

  const encoded = signature.slice(SIGNATURE_PREFIX.length);
  const raw = Buffer.from(encoded, 'base64');
  if (raw.length !== SIGNATURE_BYTES || raw.toString('base64') !== encoded) {
    return false;
  }

  return verify(null, buildMessage(payload), publicKey, raw);
}
