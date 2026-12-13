import 'dotenv/config';
import { randomBytes } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

import { hashPassword } from '../src/lib/password';
import { generateRefreshToken, hashToken } from '../src/lib/tokens';

import prisma from '../src/lib/prisma';
import { encryptCatFields } from '../src/lib/cat-crypto';
import { resignFood } from '../src/lib/food-signing';
import {
  ActivityLevel,
  FoodType,
  Gender,
  IngredientEvaluation,
} from '../src/generated/prisma/enums';
import { assertSecurityDatabase } from './lib/db-guard';

assertSecurityDatabase(process.env.DATABASE_URL);

const DRY_RUN = process.argv.includes('--dry-run');

const N_USERS = 50;

const P_STRONG = 0.3;

const DEMO_EMAIL_DOMAIN = 'demo.purrlabel.test';
const STRONG_PASSWORD_FILE = path.resolve(
  __dirname,
  '../../security-demo/.local-strong-password.txt',
);

const WORDLIST_PATH = path.resolve(
  __dirname,
  '../../security-demo/A1-password-exposure/10-million-password-list-top-10000.txt',
);

function loadWordlist(): string[] {
  return fs
    .readFileSync(WORDLIST_PATH, 'utf-8')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

/**
 * Picks a password for one demo user: either a genuinely random "strong"
 * one, or a draw from the real wordlist skewed toward the most common
 * entries.
 */
function pickPassword(wordlist: string[]): {
  password: string;
  isStrong: boolean;
} {
  if (Math.random() < P_STRONG) {
    return { password: randomBytes(24).toString('base64url'), isStrong: true };
  }
  const index = Math.floor(wordlist.length * Math.random() ** 3);
  return { password: wordlist[index], isStrong: false };
}

const BRANDS = [
  'Meadowpaw',
  'Nordic Whisker',
  'Highland Hunter',
  'PureClaw',
  'Amber Fields',
  'Northstar Feline',
  'Willowbrook',
  'Golden Hearth',
];

const TAGS = [
  'grain-free',
  'high-protein',
  'budget',
  'premium',
  'senior',
  'kitten',
  'sensitive-stomach',
  'limited-ingredient',
  'weight-control',
  'adult',
];

const INGREDIENT_INFO: Record<
  string,
  { evaluation: IngredientEvaluation; note: string }
> = {
  'Deboned chicken': {
    evaluation: 'GOOD',
    note: 'High-quality named animal protein.',
  },
  'Deboned turkey': {
    evaluation: 'GOOD',
    note: 'High-quality named animal protein.',
  },
  Salmon: {
    evaluation: 'GOOD',
    note: 'Named fish protein, good source of omega-3s.',
  },
  Duck: {
    evaluation: 'GOOD',
    note: 'Named animal protein, novel option for sensitive cats.',
  },
  'Chicken liver': {
    evaluation: 'GOOD',
    note: 'Nutrient-dense named organ meat.',
  },
  Taurine: {
    evaluation: 'GOOD',
    note: 'Essential amino acid cats cannot synthesize themselves.',
  },
  'Salmon oil': {
    evaluation: 'GOOD',
    note: 'Good source of omega-3 fatty acids.',
  },
  'Chicken meal': {
    evaluation: 'OK',
    note: 'Concentrated animal protein, but rendered/processed.',
  },
  'Turkey meal': {
    evaluation: 'OK',
    note: 'Concentrated animal protein, but rendered/processed.',
  },
  'Dried egg product': {
    evaluation: 'OK',
    note: 'Decent protein source, moderately processed.',
  },
  "Brewer's yeast": {
    evaluation: 'OK',
    note: 'B-vitamin source, generally well tolerated.',
  },
  'Vitamin E supplement': {
    evaluation: 'OK',
    note: 'Added antioxidant, not a concern.',
  },
  'Zinc proteinate': {
    evaluation: 'OK',
    note: 'Chelated mineral, good bioavailability.',
  },
  Rice: {
    evaluation: 'NEUTRAL',
    note: 'Digestible filler carbohydrate, not harmful in small amounts.',
  },
  'Dried beet pulp': {
    evaluation: 'NEUTRAL',
    note: 'Fiber source used for stool quality, not a protein.',
  },
  'Potato starch': {
    evaluation: 'NEUTRAL',
    note: 'Binder/filler, not harmful but adds no nutrition.',
  },
  'Pea protein': {
    evaluation: 'BAD',
    note: 'Plant protein used to inflate crude protein numbers.',
  },
  'Corn gluten meal': {
    evaluation: 'BAD',
    note: 'Cheap plant protein filler, poor amino acid profile for cats.',
  },
  Sugar: {
    evaluation: 'BAD',
    note: 'Unnecessary added sugar, no nutritional value for an obligate carnivore.',
  },
  'Artificial food colouring': {
    evaluation: 'BAD',
    note: 'Cosmetic only, no nutritional purpose.',
  },
  'Corn syrup': {
    evaluation: 'DANGEROUS',
    note: 'High-glycemic sweetener, inappropriate for an obligate carnivore.',
  },
  'Propylene glycol': {
    evaluation: 'DANGEROUS',
    note: 'Known to be unsafe for cats at sufficient exposure; best avoided entirely.',
  },
};

interface FoodSeed {
  brand: string;
  name: string;
  type: FoodType;
  kcalPer100g: number;
  score: number;
  sizeG: number;
  price: number;
  ingredients: string[];
  tags: string[];
}

const FOODS: FoodSeed[] = [
  {
    brand: 'Meadowpaw',
    name: 'Meadowpaw Chicken Pâté',
    type: 'WET_COMPLETE',
    kcalPer100g: 95,
    score: 9.2,
    sizeG: 85,
    price: 6.5,
    ingredients: ['Deboned chicken', 'Chicken liver', 'Taurine', 'Salmon oil'],
    tags: ['grain-free', 'high-protein', 'premium'],
  },
  {
    brand: 'Meadowpaw',
    name: 'Meadowpaw Salmon Kibble',
    type: 'DRY_COMPLETE',
    kcalPer100g: 370,
    score: 8.3,
    sizeG: 1500,
    price: 24.0,
    ingredients: ['Salmon', 'Chicken meal', 'Taurine', 'Dried beet pulp'],
    tags: ['grain-free', 'premium', 'adult'],
  },
  {
    brand: 'Meadowpaw',
    name: 'Meadowpaw Freeze-Dried Chicken Breast',
    type: 'DRY_TREAT',
    kcalPer100g: 380,
    score: 9.8,
    sizeG: 40,
    price: 7.0,
    ingredients: ['Deboned chicken'],
    tags: ['high-protein', 'premium', 'limited-ingredient'],
  },
  {
    brand: 'Meadowpaw',
    name: 'Meadowpaw Chicken Broth Topper',
    type: 'WET_TREAT',
    kcalPer100g: 20,
    score: 8.5,
    sizeG: 40,
    price: 2.2,
    ingredients: ['Deboned chicken'],
    tags: ['limited-ingredient'],
  },
  {
    brand: 'Nordic Whisker',
    name: 'Nordic Whisker Salmon Fillets',
    type: 'WET_COMPLETE',
    kcalPer100g: 90,
    score: 8.9,
    sizeG: 85,
    price: 6.8,
    ingredients: ['Salmon', 'Taurine', 'Salmon oil', 'Dried beet pulp'],
    tags: ['grain-free', 'premium'],
  },
  {
    brand: 'Nordic Whisker',
    name: 'Nordic Whisker Duck Kibble',
    type: 'DRY_COMPLETE',
    kcalPer100g: 365,
    score: 8.6,
    sizeG: 1200,
    price: 22.0,
    ingredients: ['Duck', 'Turkey meal', 'Taurine', "Brewer's yeast"],
    tags: ['grain-free', 'premium', 'sensitive-stomach'],
  },
  {
    brand: 'Nordic Whisker',
    name: 'Nordic Whisker Herring Mixer',
    type: 'WET_COMPLEMENTARY',
    kcalPer100g: 75,
    score: 7.5,
    sizeG: 50,
    price: 3.0,
    ingredients: ['Salmon', 'Dried beet pulp'],
    tags: [],
  },
  {
    brand: 'Nordic Whisker',
    name: 'Nordic Whisker Salmon Cream',
    type: 'WET_TREAT',
    kcalPer100g: 35,
    score: 7.8,
    sizeG: 14,
    price: 1.4,
    ingredients: ['Salmon', 'Potato starch'],
    tags: ['limited-ingredient'],
  },
  {
    brand: 'Highland Hunter',
    name: 'Highland Hunter Turkey Chunks',
    type: 'WET_COMPLETE',
    kcalPer100g: 88,
    score: 7.0,
    sizeG: 100,
    price: 4.5,
    ingredients: [
      'Turkey meal',
      'Dried egg product',
      'Taurine',
      'Dried beet pulp',
    ],
    tags: ['adult'],
  },
  {
    brand: 'Highland Hunter',
    name: 'Highland Hunter Chicken & Rice Kibble',
    type: 'DRY_COMPLETE',
    kcalPer100g: 355,
    score: 6.4,
    sizeG: 2000,
    price: 18.0,
    ingredients: ['Chicken meal', 'Rice', 'Taurine', 'Dried beet pulp'],
    tags: ['budget', 'adult'],
  },
  {
    brand: 'Highland Hunter',
    name: 'Highland Hunter Duck Jerky Bites',
    type: 'DRY_TREAT',
    kcalPer100g: 340,
    score: 6.8,
    sizeG: 60,
    price: 4.0,
    ingredients: ['Duck', 'Potato starch'],
    tags: [],
  },
  {
    brand: 'Highland Hunter',
    name: 'Highland Hunter Beef Mixer',
    type: 'WET_COMPLEMENTARY',
    kcalPer100g: 80,
    score: 6.0,
    sizeG: 50,
    price: 2.5,
    ingredients: ['Chicken meal', 'Rice'],
    tags: ['budget'],
  },
  {
    brand: 'PureClaw',
    name: 'PureClaw Single-Source Turkey',
    type: 'WET_COMPLETE',
    kcalPer100g: 92,
    score: 9.0,
    sizeG: 85,
    price: 6.2,
    ingredients: ['Deboned turkey', 'Taurine'],
    tags: ['limited-ingredient', 'sensitive-stomach', 'grain-free'],
  },
  {
    brand: 'PureClaw',
    name: 'PureClaw Grain-Free Duck Kibble',
    type: 'DRY_COMPLETE',
    kcalPer100g: 372,
    score: 8.0,
    sizeG: 1500,
    price: 23.5,
    ingredients: ['Duck', 'Taurine', "Brewer's yeast", 'Zinc proteinate'],
    tags: ['grain-free', 'sensitive-stomach'],
  },
  {
    brand: 'PureClaw',
    name: 'PureClaw Freeze-Dried Turkey Liver',
    type: 'DRY_TREAT',
    kcalPer100g: 395,
    score: 9.6,
    sizeG: 35,
    price: 6.5,
    ingredients: ['Chicken liver'],
    tags: ['limited-ingredient', 'premium'],
  },
  {
    brand: 'PureClaw',
    name: 'PureClaw Turkey Broth',
    type: 'WET_TREAT',
    kcalPer100g: 18,
    score: 8.8,
    sizeG: 40,
    price: 2.0,
    ingredients: ['Deboned turkey'],
    tags: ['limited-ingredient'],
  },
  {
    brand: 'Amber Fields',
    name: 'Amber Fields Chicken Dinner',
    type: 'WET_COMPLETE',
    kcalPer100g: 78,
    score: 4.2,
    sizeG: 100,
    price: 2.0,
    ingredients: ['Chicken meal', 'Pea protein', 'Corn gluten meal', 'Taurine'],
    tags: ['budget'],
  },
  {
    brand: 'Amber Fields',
    name: 'Amber Fields Everyday Kibble',
    type: 'DRY_COMPLETE',
    kcalPer100g: 345,
    score: 3.6,
    sizeG: 3000,
    price: 15.0,
    ingredients: ['Corn gluten meal', 'Pea protein', 'Rice', 'Taurine'],
    tags: ['budget'],
  },
  {
    brand: 'Amber Fields',
    name: 'Amber Fields Colourful Crunch Treats',
    type: 'DRY_TREAT',
    kcalPer100g: 330,
    score: 2.5,
    sizeG: 80,
    price: 2.2,
    ingredients: ['Corn gluten meal', 'Sugar', 'Artificial food colouring'],
    tags: ['budget'],
  },
  {
    brand: 'Amber Fields',
    name: 'Amber Fields Creamy Snack',
    type: 'WET_TREAT',
    kcalPer100g: 60,
    score: 2.8,
    sizeG: 15,
    price: 0.9,
    ingredients: ['Corn syrup', 'Artificial food colouring'],
    tags: ['budget'],
  },
  {
    brand: 'Northstar Feline',
    name: 'Northstar Feline Light Chicken Pâté',
    type: 'WET_COMPLETE',
    kcalPer100g: 70,
    score: 7.6,
    sizeG: 85,
    price: 5.0,
    ingredients: ['Deboned chicken', 'Dried beet pulp', 'Taurine'],
    tags: ['weight-control', 'senior'],
  },
  {
    brand: 'Northstar Feline',
    name: 'Northstar Feline Senior Kibble',
    type: 'DRY_COMPLETE',
    kcalPer100g: 330,
    score: 7.2,
    sizeG: 1500,
    price: 20.0,
    ingredients: [
      'Chicken meal',
      'Dried beet pulp',
      'Taurine',
      'Vitamin E supplement',
    ],
    tags: ['senior', 'weight-control'],
  },
  {
    brand: 'Northstar Feline',
    name: 'Northstar Feline Low-Cal Chicken Bites',
    type: 'DRY_TREAT',
    kcalPer100g: 300,
    score: 7.0,
    sizeG: 50,
    price: 3.5,
    ingredients: ['Deboned chicken', 'Dried beet pulp'],
    tags: ['weight-control'],
  },
  {
    brand: 'Northstar Feline',
    name: 'Northstar Feline Chicken Sipping Broth',
    type: 'WET_TREAT',
    kcalPer100g: 15,
    score: 8.0,
    sizeG: 40,
    price: 2.0,
    ingredients: ['Deboned chicken'],
    tags: ['senior', 'limited-ingredient'],
  },
  {
    brand: 'Willowbrook',
    name: 'Willowbrook Kitten Chicken Pâté',
    type: 'WET_COMPLETE',
    kcalPer100g: 105,
    score: 8.7,
    sizeG: 85,
    price: 5.8,
    ingredients: [
      'Deboned chicken',
      'Dried egg product',
      'Taurine',
      'Salmon oil',
    ],
    tags: ['kitten', 'high-protein'],
  },
  {
    brand: 'Willowbrook',
    name: 'Willowbrook Kitten Growth Kibble',
    type: 'DRY_COMPLETE',
    kcalPer100g: 400,
    score: 8.1,
    sizeG: 1200,
    price: 21.0,
    ingredients: [
      'Chicken meal',
      "Brewer's yeast",
      'Taurine',
      'Zinc proteinate',
    ],
    tags: ['kitten'],
  },
  {
    brand: 'Willowbrook',
    name: 'Willowbrook Kitten Soft Bites',
    type: 'DRY_TREAT',
    kcalPer100g: 360,
    score: 7.4,
    sizeG: 40,
    price: 3.8,
    ingredients: ['Deboned chicken', 'Dried egg product'],
    tags: ['kitten'],
  },
  {
    brand: 'Willowbrook',
    name: 'Willowbrook Kitten Milk-Style Treat',
    type: 'WET_TREAT',
    kcalPer100g: 55,
    score: 6.0,
    sizeG: 20,
    price: 1.8,
    ingredients: ['Dried egg product', 'Potato starch'],
    tags: ['kitten'],
  },
  {
    brand: 'Golden Hearth',
    name: 'Golden Hearth Classic Chicken Dinner',
    type: 'WET_COMPLETE',
    kcalPer100g: 82,
    score: 5.5,
    sizeG: 100,
    price: 3.2,
    ingredients: ['Chicken meal', 'Dried egg product', 'Rice', 'Taurine'],
    tags: ['adult'],
  },
  {
    brand: 'Golden Hearth',
    name: 'Golden Hearth Mixed Grain Kibble',
    type: 'DRY_COMPLETE',
    kcalPer100g: 350,
    score: 4.8,
    sizeG: 2500,
    price: 16.5,
    ingredients: ['Corn gluten meal', 'Pea protein', 'Rice', 'Taurine'],
    tags: ['budget'],
  },
  {
    brand: 'Golden Hearth',
    name: 'Golden Hearth Crunchy Mix Treats',
    type: 'DRY_TREAT',
    kcalPer100g: 320,
    score: 2.0,
    sizeG: 70,
    price: 2.5,
    ingredients: [
      'Sugar',
      'Corn syrup',
      'Artificial food colouring',
      'Propylene glycol',
    ],
    tags: ['budget'],
  },
  {
    brand: 'Golden Hearth',
    name: 'Golden Hearth Flavour Drizzle',
    type: 'WET_TREAT',
    kcalPer100g: 65,
    score: 1.8,
    sizeG: 15,
    price: 0.8,
    ingredients: ['Corn syrup', 'Propylene glycol'],
    tags: ['budget'],
  },
];

const CAT_NAMES = [
  'Luna',
  'Oliver',
  'Milo',
  'Bella',
  'Leo',
  'Nala',
  'Simba',
  'Loki',
  'Mia',
  'Charlie',
  'Tiger',
  'Coco',
  'Pepper',
  'Smokey',
  'Daisy',
];
const BREEDS = [
  'Domestic Shorthair',
  'British Shorthair',
  'Maine Coon',
  'Siamese',
  'Ragdoll',
  null,
];
const ALLERGIES = ['Chicken', 'Fish', 'Dairy', 'Grain', null, null, 'Beef'];
const HEALTH_NOTES = [
  'Mild seasonal allergies, monitor during spring.',
  'Sensitive stomach, avoid sudden diet changes.',
  'Slightly overweight, vet recommended portion control.',
  'Healthy, no known issues.',
  'Recovering from dental surgery, soft food preferred.',
  'Senior cat, reduced kidney function, low-phosphorus diet advised.',
  null,
];
const GENDERS: Gender[] = ['MALE', 'FEMALE'];
const ACTIVITY_LEVELS: ActivityLevel[] = ['LOW', 'MEDIUM', 'HIGH'];

type Counters = {
  users: number;
  brands: number;
  foods: number;
  variants: number;
  ingredients: number;
  foodIngredients: number;
  tags: number;
  foodTags: number;
  cats: number;
  scans: number;
  refreshTokens: number;
};

const counters: Counters = {
  users: 0,
  brands: 0,
  foods: 0,
  variants: 0,
  ingredients: 0,
  foodIngredients: 0,
  tags: 0,
  foodTags: 0,
  cats: 0,
  scans: 0,
  refreshTokens: 0,
};

let nextFakeId = -1;
function fakeId(): number {
  return nextFakeId--;
}

async function findOrCreate<T extends { id: number }>(
  counterKey: keyof Counters,
  find: () => Promise<T | null>,
  create: () => Promise<T>,
): Promise<T> {
  const existing = await find();
  if (existing) return existing;
  counters[counterKey]++;
  if (DRY_RUN) return { id: fakeId() } as T;
  return create();
}

async function createIfAbsent(
  counterKey: keyof Counters,
  find: () => Promise<unknown | null>,
  create: () => Promise<unknown>,
): Promise<void> {
  const existing = await find();
  if (existing) return;
  counters[counterKey]++;
  if (!DRY_RUN) await create();
}

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

// Main
async function seedCatalog(
  userIds: number[],
): Promise<Map<string, { foodId: number; variantId: number }>> {
  const brandIds = new Map<string, number>();
  for (const brandName of BRANDS) {
    const brand = await findOrCreate(
      'brands',
      () => prisma.brand.findUnique({ where: { name: brandName } }),
      () => prisma.brand.create({ data: { name: brandName } }),
    );
    brandIds.set(brandName, brand.id);
  }

  const ingredientIds = new Map<string, number>();
  for (const ingredientName of Object.keys(INGREDIENT_INFO)) {
    const ingredient = await findOrCreate(
      'ingredients',
      () => prisma.ingredient.findUnique({ where: { name: ingredientName } }),
      () => prisma.ingredient.create({ data: { name: ingredientName } }),
    );
    ingredientIds.set(ingredientName, ingredient.id);
  }

  const tagIds = new Map<string, number>();
  for (const tagName of TAGS) {
    const tag = await findOrCreate(
      'tags',
      () => prisma.tag.findUnique({ where: { name: tagName } }),
      () => prisma.tag.create({ data: { name: tagName } }),
    );
    tagIds.set(tagName, tag.id);
  }

  const foodByKey = new Map<string, { foodId: number; variantId: number }>();

  for (const food of FOODS) {
    const brandId = brandIds.get(food.brand)!;
    const ownerId = userIds[BRANDS.indexOf(food.brand)];

    // A new food, its ingredients and its signature are written together.
    // Existing foods are left alone, so a re-run never re-signs tampered data.
    const foodsBefore = counters.foods;
    const foodRow = await findOrCreate(
      'foods',
      () =>
        prisma.food.findUnique({
          where: { name_brand_id: { name: food.name, brand_id: brandId } },
        }),
      () =>
        prisma.$transaction(async (tx) => {
          const created = await tx.food.create({
            data: {
              name: food.name,
              brand_id: brandId,
              type: food.type,
              score: food.score,
              kcal_per_100g: food.kcalPer100g,
              added_by_user_id: ownerId > 0 ? ownerId : null,
              score_breakdown: {
                summary: `Demo analysis for ${food.name}.`,
                longTermWarning:
                  food.score < 5
                    ? 'Not recommended as a long-term staple diet.'
                    : null,
                feedingGuideline: null,
                allergyWarning: null,
                priceValueLabel: 'Average value',
                ingredientSplittingDetected: false,
              },
              ingredients: {
                create: food.ingredients.map((ingredientName, i) => ({
                  ingredient_id: ingredientIds.get(ingredientName)!,
                  position: i,
                  evaluation: INGREDIENT_INFO[ingredientName].evaluation,
                  evaluation_note: INGREDIENT_INFO[ingredientName].note,
                })),
              },
            },
          });
          await resignFood(tx, created.id, {
            rewroteAll: true,
            verifiedBefore: false,
          });
          return created;
        }),
    );
    if (counters.foods > foodsBefore) {
      counters.foodIngredients += food.ingredients.length;
    }

    const variantRow = await findOrCreate(
      'variants',
      () =>
        prisma.foodVariant.findUnique({
          where: {
            food_id_size_g_price: {
              food_id: foodRow.id,
              size_g: food.sizeG,
              price: food.price,
            },
          },
        }),
      () =>
        prisma.foodVariant.create({
          data: { food_id: foodRow.id, size_g: food.sizeG, price: food.price },
        }),
    );

    for (const tagName of food.tags) {
      const tagId = tagIds.get(tagName)!;
      await createIfAbsent(
        'foodTags',
        () =>
          prisma.foodTag.findUnique({
            where: { food_id_tag_id: { food_id: foodRow.id, tag_id: tagId } },
          }),
        () =>
          prisma.foodTag.create({
            data: { food_id: foodRow.id, tag_id: tagId },
          }),
      );
    }

    foodByKey.set(`${food.brand}::${food.name}`, {
      foodId: foodRow.id,
      variantId: variantRow.id,
    });
  }

  return foodByKey;
}

async function seedUsers(): Promise<number[]> {
  const wordlist = loadWordlist();
  const userIds: number[] = [];

  for (let i = 0; i < N_USERS; i++) {
    const n = i + 1;
    const email = `demo${String(n).padStart(2, '0')}@${DEMO_EMAIL_DOMAIN}`;

    const user = await findOrCreate(
      'users',
      () => prisma.user.findUnique({ where: { email } }),
      async () => {
        const { password, isStrong } = pickPassword(wordlist);
        const password_hash = await hashPassword(password);
        const created = await prisma.user.create({
          data: {
            email,
            username: `demo${String(n).padStart(2, '0')}`,
            password_hash,
          },
        });
        if (isStrong) {
          fs.appendFileSync(STRONG_PASSWORD_FILE, `${email} ${password}\n`);
        }
        return created;
      },
    );
    userIds.push(user.id);
  }

  return userIds;
}

async function seedCats(userIds: number[]): Promise<Map<number, number[]>> {
  const catIdsByUser = new Map<number, number[]>();

  for (let i = 0; i < userIds.length; i++) {
    const userId = userIds[i];

    const numCats = 1 + (i % 4);
    const catIds: number[] = [];

    for (let j = 0; j < numCats; j++) {
      const idx = i * 3 + j;
      const name = CAT_NAMES[idx % CAT_NAMES.length];

      const cat = await findOrCreate(
        'cats',
        () => prisma.cat.findFirst({ where: { user_id: userId, name } }),
        () =>
          prisma.$transaction(async (tx) => {
            const created = await tx.cat.create({
              data: {
                user_id: userId,
                name,
                birth_date: daysAgo(180 + ((idx * 53) % 3600)),
                weight_kg: 3.0 + (idx % 10) * 0.3,
                gender: GENDERS[idx % GENDERS.length],
                breed: BREEDS[idx % BREEDS.length] ?? undefined,
                is_neutered: idx % 2 === 0,
                body_condition_score: idx % 5 === 0 ? null : 4 + (idx % 6),
                activity_level: ACTIVITY_LEVELS[idx % ACTIVITY_LEVELS.length],
              },
            });
            return tx.cat.update({
              where: { id: created.id },
              data: encryptCatFields(
                {
                  allergies: ALLERGIES[idx % ALLERGIES.length] ?? undefined,
                  health_notes:
                    HEALTH_NOTES[idx % HEALTH_NOTES.length] ?? undefined,
                },
                created.id,
              ),
            });
          }),
      );
      catIds.push(cat.id);
    }

    catIdsByUser.set(userId, catIds);
  }

  return catIdsByUser;
}

async function seedScanHistory(
  userIds: number[],
  catIdsByUser: Map<number, number[]>,
  foodByKey: Map<string, { foodId: number; variantId: number }>,
): Promise<void> {
  const foodEntries = Array.from(foodByKey.values());
  if (foodEntries.length === 0) return;

  for (let i = 0; i < Math.min(10, userIds.length); i++) {
    const userId = userIds[i];
    const cats = catIdsByUser.get(userId) ?? [];
    if (cats.length === 0) continue;

    const catId = cats[0];
    const { foodId, variantId } = foodEntries[i % foodEntries.length];

    await createIfAbsent(
      'scans',
      () =>
        prisma.scanHistory.findFirst({
          where: { user_id: userId, cat_id: catId, food_id: foodId },
        }),
      () =>
        prisma.scanHistory.create({
          data: {
            user_id: userId,
            cat_id: catId,
            food_id: foodId,
            food_variant_id: variantId,
          },
        }),
    );
  }
}

async function seedRefreshToken(userIds: number[]): Promise<void> {
  const demo01Id = userIds[0];

  await createIfAbsent(
    'refreshTokens',
    () =>
      prisma.refreshToken.findFirst({
        where: { user_id: demo01Id, expires_at: { gt: new Date() } },
      }),
    () =>
      prisma.refreshToken.create({
        data: {
          token_hash: hashToken(generateRefreshToken()),
          user_id: demo01Id,
          expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      }),
  );
}

async function main(): Promise<void> {
  if (DRY_RUN) {
    console.log('--- DRY RUN: no rows will be written ---');
  }

  const userIds = await seedUsers();
  const foodByKey = await seedCatalog(userIds);
  const catIdsByUser = await seedCats(userIds);
  await seedScanHistory(userIds, catIdsByUser, foodByKey);
  await seedRefreshToken(userIds);

  console.log('\nSeed summary (new rows this run):');
  for (const [key, value] of Object.entries(counters)) {
    console.log(`  ${key}: ${value}`);
  }
  if (DRY_RUN) {
    console.log('\n(dry run - nothing was written)');
  }
}

main()
  .catch((err) => {
    console.error('Seed script failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
