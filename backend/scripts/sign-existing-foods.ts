import 'dotenv/config';

import prisma from '../src/lib/prisma';
import { getSigningKey } from '../src/lib/signing';
import {
  attachSignatureStatus,
  FOOD_SIGNATURE_SELECT,
  SignableFood,
  signFood,
} from '../src/lib/food-signing';
import { assertSecurityDatabase, getDatabaseName } from './lib/db-guard';

const REQUIRED_DATABASE = 'purrlabel_security';

export type FoodSignatureUpdate = { id: number; analysis_signature: string };

export type FoodSignaturePlan = {
  updates: FoodSignatureUpdate[];
  signedMissing: number;
  alreadyValid: number;
  invalid: number[];
};

export class InvalidFoodSignatureError extends Error {
  constructor(foodIds: number[]) {
    super(
      `Existing signatures are invalid for food ids: ${foodIds.join(', ')}`,
    );
    this.name = 'InvalidFoodSignatureError';
  }
}

// Never re-signs an invalid signature, because that would approve the tampering.
export function planFoodSignatures(rows: SignableFood[]): FoodSignaturePlan {
  const plan: FoodSignaturePlan = {
    updates: [],
    signedMissing: 0,
    alreadyValid: 0,
    invalid: [],
  };

  for (const row of rows) {
    if (row.analysis_signature === null) {
      plan.updates.push({ id: row.id, analysis_signature: signFood(row) });
      plan.signedMissing++;
    } else if (attachSignatureStatus(row).signatureValid) {
      plan.alreadyValid++;
    } else {
      plan.invalid.push(row.id);
    }
  }

  if (plan.invalid.length > 0) {
    throw new InvalidFoodSignatureError(plan.invalid);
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
  getSigningKey();

  const dryRun = process.argv.includes('--dry-run');

  const rows = await prisma.food.findMany({
    select: FOOD_SIGNATURE_SELECT,
    orderBy: { id: 'asc' },
  });
  const plan = planFoodSignatures(rows);

  console.log(`Database: ${dbName}${dryRun ? ' (dry run)' : ''}`);
  console.log(`Foods scanned: ${rows.length}`);
  console.log(`Missing signature, to sign: ${plan.signedMissing}`);
  console.log(`Already valid: ${plan.alreadyValid}`);
  if (plan.updates.length > 0) {
    console.log(
      `Food ids to sign: ${plan.updates.map((u) => u.id).join(', ')}`,
    );
  }

  if (dryRun || plan.updates.length === 0) {
    console.log(dryRun ? 'Dry run, nothing written.' : 'Nothing to do.');
    return;
  }

  await prisma.$transaction(
    plan.updates.map((update) =>
      prisma.food.update({
        where: { id: update.id },
        data: { analysis_signature: update.analysis_signature },
      }),
    ),
  );

  console.log(`Done. Signed ${plan.updates.length} foods in one transaction.`);
}

if (require.main === module) {
  main()
    .catch((err: unknown) => {
      console.error(
        'Signing failed, nothing was written:',
        err instanceof Error ? err.message : 'unknown error',
      );
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
