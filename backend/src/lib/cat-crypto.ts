import { decrypt, encrypt } from './crypto';

const CAT_FIELDS = ['allergies', 'health_notes'] as const;

type CatField = (typeof CAT_FIELDS)[number];
type CatFieldsShape = Partial<Record<CatField, string | null>>;

export class CatFieldDecryptError extends Error {
  constructor() {
    super('Failed to decrypt cat data');
    this.name = 'CatFieldDecryptError';
  }
}

export function encryptCatFields<T extends CatFieldsShape>(data: T): T {
  const result = { ...data };
  for (const field of CAT_FIELDS) {
    const value = result[field];
    if (typeof value === 'string') {
      (result as CatFieldsShape)[field] =
        value.trim() === '' ? null : encrypt(value);
    }
  }
  return result;
}

export function decryptCatFields<T extends CatFieldsShape & { id?: number }>(
  cat: T,
): T {
  const result = { ...cat };
  for (const field of CAT_FIELDS) {
    const value = result[field];
    if (typeof value !== 'string') continue;
    try {
      (result as CatFieldsShape)[field] = decrypt(value);
    } catch {
      console.warn('cat_field_decrypt_failed', { catId: cat.id, field });
      throw new CatFieldDecryptError();
    }
  }
  return result;
}
