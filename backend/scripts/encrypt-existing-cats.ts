import 'dotenv/config';

import prisma from '../src/lib/prisma';
import {
  decrypt,
  decryptLegacyV1,
  encrypt,
  getEncryptionKey,
} from '../src/lib/crypto';
import { CAT_FIELDS, CatField, catFieldAad } from '../src/lib/cat-crypto';
import { assertSecurityDatabase, getDatabaseName } from './lib/db-guard';

const REQUIRED_DATABASE = 'purrlabel_security';
const LEGACY_PREFIX = 'v1:';
const CURRENT_PREFIX = 'v2:';

export type CatRow = {
  id: number;
  allergies: string | null;
  health_notes: string | null;
};

export type CatUpdate = {
  id: number;
  data: Partial<Record<CatField, string | null>>;
};

export type CatPlan = {
  updates: CatUpdate[];
  v1ToV2: number;
  plaintextToV2: number;
  emptiedToNull: number;
  alreadyV2: number;
};

export class ExistingValueDecryptError extends Error {
  constructor(catId: number, field: CatField) {
    super(`Cannot decrypt existing value for cat ${catId} field ${field}`);
    this.name = 'ExistingValueDecryptError';
  }
}

const isBlank = (value: string) => value.trim() === '';

function encryptVerified(plaintext: string, catId: number, field: CatField) {
  const aad = catFieldAad(catId, field);
  const ciphertext = encrypt(plaintext, aad);
  if (decrypt(ciphertext, aad) !== plaintext) {
    throw new Error(`Round trip check failed for cat ${catId} field ${field}`);
  }
  return ciphertext;
}

function openExisting(fn: () => string, catId: number, field: CatField) {
  try {
    return fn();
  } catch {
    throw new ExistingValueDecryptError(catId, field);
  }
}

export function planCatMigration(rows: CatRow[]): CatPlan {
  const plan: CatPlan = {
    updates: [],
    v1ToV2: 0,
    plaintextToV2: 0,
    emptiedToNull: 0,
    alreadyV2: 0,
  };

  for (const row of rows) {
    const data: CatUpdate['data'] = {};
    for (const field of CAT_FIELDS) {
      const value = row[field];
      if (typeof value !== 'string') continue;

      if (value.startsWith(CURRENT_PREFIX)) {
        openExisting(
          () => decrypt(value, catFieldAad(row.id, field)),
          row.id,
          field,
        );
        plan.alreadyV2++;
        continue;
      }

      const isLegacy = value.startsWith(LEGACY_PREFIX);
      const plaintext = isLegacy
        ? openExisting(() => decryptLegacyV1(value), row.id, field)
        : value;

      if (isBlank(plaintext)) {
        data[field] = null;
        plan.emptiedToNull++;
      } else {
        data[field] = encryptVerified(plaintext, row.id, field);
        if (isLegacy) plan.v1ToV2++;
        else plan.plaintextToV2++;
      }
    }
    if (Object.keys(data).length > 0) {
      plan.updates.push({ id: row.id, data });
    }
  }
  return plan;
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
  const plan = planCatMigration(rows);

  console.log(`Database: ${dbName}${dryRun ? ' (dry run)' : ''}`);
  console.log(`Cats scanned: ${rows.length}`);
  console.log(`Rows to change: ${plan.updates.length}`);
  console.log(`v1 to v2: ${plan.v1ToV2}`);
  console.log(`Plaintext to v2: ${plan.plaintextToV2}`);
  console.log(`Emptied to null: ${plan.emptiedToNull}`);
  console.log(`Already v2: ${plan.alreadyV2}`);

  if (dryRun || plan.updates.length === 0) {
    console.log(dryRun ? 'Dry run, nothing written.' : 'Nothing to do.');
    return;
  }

  await prisma.$transaction(
    plan.updates.map((update) =>
      prisma.cat.update({ where: { id: update.id }, data: update.data }),
    ),
  );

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
