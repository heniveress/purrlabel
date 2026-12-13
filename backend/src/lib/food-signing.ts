import { Prisma } from '../generated/prisma/client';
import { signPayload, verifyPayload } from './signing';

export const FOOD_SIGNATURE_SELECT = {
  id: true,
  score: true,
  score_breakdown: true,
  analysis_signature: true,
  ingredients: {
    select: {
      position: true,
      percentage: true,
      evaluation: true,
      evaluation_note: true,
      ingredient: { select: { name: true } },
    },
  },
} as const satisfies Prisma.FoodSelect;

export type SignableFood = {
  id: number;
  score: Prisma.Decimal | null;
  score_breakdown: Prisma.JsonValue | null;
  analysis_signature: string | null;
  ingredients: {
    position: number;
    percentage: Prisma.Decimal | null;
    evaluation: string | null;
    evaluation_note: string | null;
    ingredient: { name: string };
  }[];
};

export type WithSignatureStatus<T> = Omit<T, 'analysis_signature'> & {
  signatureValid: boolean;
};

// Only values re-read from the database may be signed, so a plain number is rejected.
function decimalToString(value: unknown): string | null {
  if (value === null) return null;
  if (Prisma.Decimal.isDecimal(value)) return value.toString();
  throw new Error('Expected a Prisma Decimal or null');
}

export function buildFoodSignaturePayload(
  food: Omit<SignableFood, 'analysis_signature'>,
) {
  const ingredients = food.ingredients
    .map((fi) => ({
      name: fi.ingredient.name,
      position: fi.position,
      percentage: decimalToString(fi.percentage),
      rating: fi.evaluation,
      note: fi.evaluation_note,
    }))
    .sort((a, b) =>
      a.position !== b.position
        ? a.position - b.position
        : a.name < b.name
          ? -1
          : a.name > b.name
            ? 1
            : 0,
    );

  return {
    foodId: food.id,
    score: decimalToString(food.score),
    score_breakdown: food.score_breakdown,
    ingredients,
  };
}

export function signFood(food: Omit<SignableFood, 'analysis_signature'>) {
  return signPayload(buildFoodSignaturePayload(food));
}

export type ResignBasis = {
  // This transaction rewrote score, score_breakdown and every ingredient row.
  rewroteAll: boolean;
  // The stored signature verified in this transaction before the write.
  verifiedBefore: boolean;
};

export async function isStoredSignatureValid(
  tx: Prisma.TransactionClient,
  foodId: number,
): Promise<boolean> {
  const food = await tx.food.findUniqueOrThrow({
    where: { id: foodId },
    select: FOOD_SIGNATURE_SELECT,
  });
  return attachSignatureStatus(food).signatureValid;
}

// Signing after a partial write is only safe if the untouched fields were verified first,
// otherwise a tampered field would get a fresh valid signature.
export async function resignFood(
  tx: Prisma.TransactionClient,
  foodId: number,
  basis: ResignBasis,
): Promise<string | null> {
  if (!basis.rewroteAll && !basis.verifiedBefore) {
    console.warn('food_signature_resign_refused', { foodId });
    return null;
  }
  const food = await tx.food.findUniqueOrThrow({
    where: { id: foodId },
    select: FOOD_SIGNATURE_SELECT,
  });
  const signature = signFood(food);
  await tx.food.update({
    where: { id: foodId },
    data: { analysis_signature: signature },
  });
  return signature;
}

export function attachSignatureStatus<T extends SignableFood>(
  food: T,
): WithSignatureStatus<T> {
  const { analysis_signature, ...rest } = food;
  const signatureValid = verifyPayload(
    buildFoodSignaturePayload(food),
    analysis_signature,
  );
  if (!signatureValid) {
    console.warn('food_signature_invalid', { foodId: food.id });
  }
  return { ...rest, signatureValid };
}

// For list endpoints: verifies the full analysis but returns only the summary fields.
export function attachSummarySignatureStatus<T extends SignableFood>(
  food: T,
): Omit<WithSignatureStatus<T>, 'score_breakdown' | 'ingredients'> {
  const result: Partial<WithSignatureStatus<SignableFood>> =
    attachSignatureStatus(food);
  delete result.score_breakdown;
  delete result.ingredients;
  return result as Omit<
    WithSignatureStatus<T>,
    'score_breakdown' | 'ingredients'
  >;
}
