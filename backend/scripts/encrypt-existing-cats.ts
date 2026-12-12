import 'dotenv/config';

import prisma from '../src/lib/prisma';
import { decrypt, encrypt, getEncryptionKey } from '../src/lib/crypto';
import { assertSecurityDatabase, getDatabaseName } from './lib/db-guard';

const REQUIRED_DATABASE = 'purrlabel_security';
const VERSION_PREFIX = 'v1:';
const FIELDS = ['allergies', 'health_notes'] as const;

type Field = (typeof FIELDS)[number];

export type CatRow = {
  id: number;
  allergies: string | null;
  health_notes: string | null;
};

export type CatUpdate = {
  id: number;
  encrypt: Field[];
  nullify: Field[];
};

export type CatPlan = {
  updates: CatUpdate[];
  fieldsToEncrypt: number;
  plaintextEmptyToNull: number;
  encryptedEmptyToNull: number;
};

export class ExistingValueDecryptError extends Error {
  constructor(catId: number, field: Field) {
    super(`Cannot decrypt existing value for cat ${catId} field ${field}`);
    this.name = 'ExistingValueDecryptError';
  }
}

const isBlank = (value: string) => value.trim() === '';

export function planCatEncryption(
  rows: CatRow[],
  decryptFn: (payload: string) => string,
): CatPlan {
  const plan: CatPlan = {
    updates: [],
    fieldsToEncrypt: 0,
    plaintextEmptyToNull: 0,
    encryptedEmptyToNull: 0,
  };

  for (const row of rows) {
    const update: CatUpdate = { id: row.id, encrypt: [], nullify: [] };
    for (const field of FIELDS) {
      const value = row[field];
      if (typeof value !== 'string') continue;

      if (!value.startsWith(VERSION_PREFIX)) {
        if (isBlank(value)) {
          update.nullify.push(field);
          plan.plaintextEmptyToNull++;
        } else {
          update.encrypt.push(field);
          plan.fieldsToEncrypt++;
        }
        continue;
      }

      let plaintext: string;
      try {
        plaintext = decryptFn(value);
      } catch {
        throw new ExistingValueDecryptError(row.id, field);
      }
      if (isBlank(plaintext)) {
        update.nullify.push(field);
        plan.encryptedEmptyToNull++;
      }
    }
    if (update.encrypt.length > 0 || update.nullify.length > 0) {
      plan.updates.push(update);
    }
  }
  return plan;
}

function encryptVerified(plaintext: string, catId: number, field: Field) {
  const ciphertext = encrypt(plaintext);
  if (decrypt(ciphertext) !== plaintext) {
    throw new Error(`Round trip check failed for cat ${catId} field ${field}`);
  }
  return ciphertext;
}

async function main(): Promise<void> {
  assertSecurityDatabase(process.env.DATABASE_URL);
  const dbName = getDatabaseName(process.env.DATABASE_URL);
  if (dbName !== REQUIRED_DATABASE) {
    console.error(
      `Refusing to run: DATABASE_URL points at "${dbName}", expected "${REQUIRED_DATABASE}".`,
    );
    process.exit(1);
  }
  getEncryptionKey();

  const dryRun = process.argv.includes('--dry-run');

  const rows = await prisma.cat.findMany({
    select: { id: true, allergies: true, health_notes: true },
    orderBy: { id: 'asc' },
  });
  const plan = planCatEncryption(rows, decrypt);

  console.log(`Database: ${dbName}${dryRun ? ' (dry run)' : ''}`);
  console.log(`Cats scanned: ${rows.length}`);
  console.log(`Rows to change: ${plan.updates.length}`);
  console.log(`Fields to encrypt: ${plan.fieldsToEncrypt}`);
  console.log(`Plaintext empty fields to null: ${plan.plaintextEmptyToNull}`);
  console.log(`Encrypted empty fields to null: ${plan.encryptedEmptyToNull}`);

  if (dryRun || plan.updates.length === 0) {
    console.log(dryRun ? 'Dry run, nothing written.' : 'Nothing to do.');
    return;
  }

  const byId = new Map(rows.map((row) => [row.id, row]));
  const operations = plan.updates.map((update) => {
    const row = byId.get(update.id) as CatRow;
    const data: Partial<Record<Field, string | null>> = {};
    for (const field of update.encrypt) {
      data[field] = encryptVerified(row[field] as string, update.id, field);
    }
    for (const field of update.nullify) {
      data[field] = null;
    }
    return prisma.cat.update({ where: { id: update.id }, data });
  });

  await prisma.$transaction(operations);

  console.log(`Done. Changed ${plan.updates.length} rows in one transaction.`);
}

if (require.main === module) {
  main()
    .catch((err: unknown) => {
      console.error(
        'Migration failed, nothing was written:',
        err instanceof Error ? err.message : 'unknown error',
      );
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
