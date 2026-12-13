# C1: AI analysis tampering

Shows how the AI-generated analysis stored on `Food` holds up when someone
changes it after the fact. Module M3 adds an Ed25519 signature over the
analysis, so a changed row is detected on every read and flagged in the API
and the app.

## Threat

The analysis of a product (its score, the summary and warnings in
`score_breakdown`, and the per-ingredient ratings) is what the app shows to
cat owners. Anyone who can write to the database (a leaked DB credential, a
misconfigured admin tool, a curious administrator, a SQL injection write)
can turn a 2.0 product into a 9.5 product, or mark a dangerous ingredient as
good. No API account is needed.

## Before (M0)

Nothing protected the analysis. A direct edit of `Food.score` in Prisma
Studio was served back by `GET /api/foods/:id` with no warning. In addition,
two endpoints accepted an analysis from the client: `POST /api/foods` stored
`score`, `scoreBreakdown` and ingredient evaluations from the request body,
and `POST /api/scan/food/:foodId/analyze` stored the body as the analysis
whenever it contained ingredients.

## Defence (M3)

- **Algorithm:** Ed25519 via `node:crypto`, wrapped in
  `backend/src/lib/signing.ts`. The stored value is `v1:` + base64 of the
  64 byte signature, in the new column `Food.analysis_signature`.
- **Key:** `SIGNING_PRIVATE_KEY` in `backend/.env`, a base64 PKCS8 Ed25519
  private key, separate from `PEPPER` and `ENCRYPTION_KEY`. Generate one
  from `backend/` with
  `npx ts-node --project scripts/tsconfig.json scripts/generate-signing-key.ts`
  and copy only the `SIGNING_PRIVATE_KEY=` line into `.env`. The server
  refuses to start if the key is missing or not an Ed25519 key.
- **What is signed:** built in one place, `buildFoodSignaturePayload` in
  `backend/src/lib/food-signing.ts`:
  ```
  { foodId, score, score_breakdown,
    ingredients: [{ name, position, percentage, rating, note }] }
  ```
  `kcal_per_100g` is not signed: it comes from the label or the user
  (`kcalPer100g` in the request body), not from the AI.
- **Domain separation:** every message is prefixed with
  `purrlabel:food-analysis:v1\n` before signing, so a signature made for
  this purpose can never be valid for another kind of message signed with
  the same key, and the format can be versioned.
- **Bound to the row:** `foodId` is part of the payload, the same idea as the
  AAD in B1. A valid analysis and signature copied to another food fails.
- **Determinism:** the payload is turned into bytes with `canonicalize`
  (sorted keys, no whitespace, throws on `Date`, `Decimal`, class instances
  and `NaN`). Decimal columns are converted to their database string form
  (`"8.5"`), ingredients are sorted by `position` and then by `name`.
  The signature is always computed from the row as re-read from the
  database after the write (`resignFood`), so jsonb key order and Decimal
  formatting are exactly what a later read sees.
- **Why a signature and not the GCM tag:** the analysis must stay readable
  plaintext (the app filters and sorts by score in SQL), so it is not
  encrypted, and the GCM tag in B1 only protects data that GCM encrypts. The
  analysis also spans two tables (`Food` and `FoodIngredient`). An Ed25519
  signature authenticates any plaintext, and it separates signing from
  verifying: a verifier could later get only the public key.
- **Where signing happens:** in the same `prisma.$transaction` as every
  write of analysis fields, as the last step:
  - `POST /api/scan` (new or existing food, analysis and score),
  - `POST /api/scan/food/:foodId/analyze` (now ignores the request body and
    always runs the AI),
  - `POST /api/foods` (no longer accepts score, score breakdown or
    ingredients, signs the empty analysis of a new food),
  - `POST /api/foods/manual` (signs the empty analysis of a new food, so a
    score injected later is detected),
  - the demo seed.
  If signing fails, the whole write is rolled back. `PUT /api/foods/:id`
  writes no signed field and does not re-sign.
- **No re-signing of tampered data:** `resignFood` signs whatever the row
  contains after the write. A write that changes only part of the analysis
  could therefore give a tampered field it did not touch a fresh, valid
  signature (signature laundering). Signing is only allowed if
  (a) the same transaction rewrote every signed field (score,
  `score_breakdown` and all `FoodIngredient` rows), or (b) the stored
  signature verified in the same transaction before the write. Every
  caller states which one holds with
  `resignFood(tx, foodId, { rewroteAll, verifiedBefore })`:
  - `POST /api/scan` on an existing food and
    `POST /api/scan/food/:foodId/analyze` first call
    `isStoredSignatureValid` inside the transaction, before any write.
    If it is valid, the partial write (a new score on rescan, the missing
    ingredients on analyze) is signed with `verifiedBefore: true`. If it is
    not, `replaceAnalysis` deletes all `FoodIngredient` rows of the food
    (`deleteMany`, so a row added by an attacker does not survive), writes
    the score, breakdown and ingredients from the fresh AI result, and
    signs with `rewroteAll: true`.
  - New foods (`POST /api/scan` for a new product, `POST /api/foods`,
    `POST /api/foods/manual`, the seed) write a new row and pass
    `rewroteAll: true`.
  - With neither flag set, `resignFood` writes nothing and logs
    `food_signature_resign_refused { foodId }`. No current caller reaches
    this, it is a guard against future code.
- **Where verification happens:** every endpoint that returns food data
  from the database: `GET /api/foods`, `GET /api/foods/:id`,
  `GET /api/scan/history`, `GET /api/scan/history/:id`,
  `GET` and `PUT /api/diet-plan/:catId`. Each food gets
  `signatureValid: true | false`. The signature itself is not returned.
  `POST /api/scan` returns the AI answer it just received, not a database
  read, so it has no flag.
- **Flag, do not hide:** a food that fails verification (changed, missing
  signature, signature from another food or another key) is still returned,
  with `signatureValid: false`. The backend logs
  `food_signature_invalid { foodId }` with the id only. The app shows
  "Analysis integrity check failed" on the product detail, the scan detail,
  the brands list and the recent scans on the home screen.
- **Backfill of existing rows:** `backend/scripts/sign-existing-foods.ts`
  signs every food that has no signature yet and verifies every existing
  one. It refuses to run unless `DATABASE_URL` points at
  `purrlabel_security`, checks the key before any query, supports
  `--dry-run`, and writes everything in one transaction. If any existing
  signature is invalid it aborts without writing and lists the ids, because
  re-signing would approve the tampering. A second run changes nothing.
- **Tests checked by a mutation check:** with `isStoredSignatureValid`
  forced to always return `true` (the pre-check always passes), the three
  tampering tests in `scan.controller.test.ts` fail: the tampered rating,
  the attacker-added ingredient row and the tampered score would all be
  re-signed. With the real pre-check they pass.

## After (M3)

A demo row as stored now (made-up, shortened signature):

| id | name                          | score | analysis_signature    |
|----|-------------------------------|-------|-----------------------|
| 31 | Golden Hearth Crunchy Mix ... | 2.0   | `v1:mQ2x...Kx7d==`    |

`GET /api/foods/31` returns the food with `"signatureValid": true`. After
`score` is changed to `9.9` in the database, the same request returns the
9.9 score with `"signatureValid": false`. A rescan or analyze of that food
replaces the analysis from the AI instead of signing the 9.9.

## How to reproduce

Use `purrlabel_security` only. Set `SIGNING_PRIVATE_KEY` in `backend/.env`
first (see Key above).

### 1. Migrate and sign the existing rows (once)

Stop the backend, take a backup, add the column, then sign the existing
foods. From `backend/`:

```sh
export DATABASE_URL="$(grep '^DATABASE_URL=' .env | cut -d= -f2- | tr -d '"\r' | sed 's/?schema=.*//')"
pg_dump -Fc -d "$DATABASE_URL" -f /c/HENI_2/Projects/backups/purrlabel/purrlabel_before_m3_signature.dump
npx prisma migrate dev --name add_food_analysis_signature
npx ts-node --project scripts/tsconfig.json scripts/sign-existing-foods.ts --dry-run
npx ts-node --project scripts/tsconfig.json scripts/sign-existing-foods.ts
```

Running the script a second time should report 0 foods to sign. Until the
backfill has run, every existing food shows the warning, because a missing
signature counts as invalid.

### 2. Pick a demo food

Use one product only for the demo, not one you use for other testing.
Scan it once in the app with the backend running. A scanned product has
`ingredients_raw` (the OCR text) and a scan history entry, which Scene 2
needs: analyze re-runs the AI on `ingredients_raw`, and seeded foods do
not have it. Note its id and current score:

```sh
psql "$DATABASE_URL" -c "SELECT id, name, score FROM \"Food\" WHERE name LIKE '<product name>%';"
```

Open the product in the app. No warning is shown.

### 3. Scene 1: detection

1. In pgAdmin (Query Tool on `purrlabel_security`), change the score:
   ```sql
   UPDATE "Food" SET score = 9.9 WHERE id = <id>;
   ```
2. Open the product in the app (product detail, or the scan from home or
   history). It shows the 9.9 score together with "Analysis integrity
   check failed", and the backend console shows:
   ```
   food_signature_invalid { foodId: <id> }
   ```
   The line is logged once per screen that loads the food (brands list,
   product detail, home recent scans, scan history, scan detail), so
   several identical lines are expected.
3. Restore, either way:
   - Set the original score back
     (`UPDATE "Food" SET score = <original> WHERE id = <id>;`). The signed
     data is the same again, so the signature is valid and the warning is
     gone.
   - Or rescan the product. The pre-check fails, the whole analysis is
     replaced from the fresh AI result and signed, and the warning is gone.

Changing an ingredient `evaluation` (for example `DANGEROUS` to `GOOD`) in
`FoodIngredient` is detected the same way.

### 4. Scene 2: no laundering

1. On the same demo food (or another scanned demo food), set the score and
   delete its ingredients in pgAdmin:
   ```sql
   UPDATE "Food" SET score = 9.9 WHERE id = <id>;
   DELETE FROM "FoodIngredient" WHERE food_id = <id>;
   ```
2. Open the scan from home or history (scan detail). The warning is shown
   first. Because the food has no ingredients, the app calls
   `POST /api/scan/food/<id>/analyze` by itself. The backend logs
   `food_signature_invalid { foodId: <id> }` from the pre-check, then the
   AI call runs (about 20 seconds) and the analysis is replaced from the
   fresh AI result.
3. The screen reloads itself when analyze is done. Reopen the scan to be
   sure: no warning, the ingredients are back, and the score is the AI
   score, not 9.9.
4. Verify in pgAdmin:
   ```sql
   SELECT id, score FROM "Food" WHERE id = <id>;
   SELECT count(*) FROM "FoodIngredient" WHERE food_id = <id>;
   ```
   The score is the AI score and the count is greater than 0.
   `food_signature_resign_refused` does not appear in the console.

Why this matters: before the fix, analyze wrote only the ingredients and
the breakdown, never `Food.score`, and then re-signed the whole row. The
tampered 9.9 would have been signed together with the fresh ingredients
and shown as valid from then on. Now the pre-check sees the invalid
signature first, so the score is overwritten from the AI before anything
is signed.

### 5. Copy-signature demo

1. Pick two foods A and B, and copy B's current `analysis_signature`
   somewhere safe.
2. In pgAdmin or Prisma Studio, copy A's `analysis_signature` into B and
   save. The
   signature itself is valid and was made by the backend with the real key.
3. Reload B in the app. It is flagged, because the payload contains
   `foodId`, and A's signature was made over A's id.
4. Paste B's original signature back. B is valid again.

## What M3 does not protect against

- An attacker who has `SIGNING_PRIVATE_KEY` or control of the running
  backend. They can sign anything.
- Rolling back a food to an older analysis together with its older
  signature, for example from an old dump. Both are valid for that food id.
- Setting `analysis_signature` to `null` and then letting the backfill
  script run again: it would sign the tampered row. The script is meant to
  run once, right after the migration.
- Keeping evidence of tampering: a rescan or analyze of a tampered food
  repairs it by overwriting the tampered values with a fresh AI result.
  The `food_signature_invalid` log line is the only trace left.
- Fields that are not signed: `name`, brand, `type`, `kcal_per_100g`,
  `ingredients_raw`, tags, variants and prices.
- An analysis that is wrong to begin with: a bad AI answer, or prompt
  injection through the OCR text, is signed like any other AI answer.
- Hiding the data: a flagged row is still shown, and it is still sorted and
  filtered by the changed score in `GET /api/foods`.
- Reading the analysis: it is plaintext by design.

## Tests

- `backend/src/lib/signing.test.ts`: key loading and validation,
  `canonicalize`, sign and verify, wrong key, malformed signatures, domain
  prefix.
- `backend/src/lib/food-signing.test.ts`: Decimal to string, a plain number
  instead of a Decimal is rejected, null score and percentage, sorting by
  position and name, independent of input order and of `score_breakdown`
  key order, `kcal_per_100g` ignored, null signature, tampered score,
  rating, note, breakdown and removed ingredient, signature copied to
  another food, other key, missing key, `resignFood` signs the re-read row
  with either rule and refuses (no write, `food_signature_resign_refused`)
  without one, `isStoredSignatureValid` for valid, null and tampered rows.
- `backend/src/controllers/food.controller.test.ts`: `getFoodById` returns
  `signatureValid` and flags but still returns a tampered row,
  `createFood` ignores client analysis fields and signs a new food inside
  the transaction, does not re-sign an existing food, and passes a signing
  failure to the error handler.
- `backend/src/controllers/scan.controller.test.ts` (AI mocked, in-memory
  food tables): a rescan of an existing food does not re-sign a tampered
  ingredient rating but replaces the whole analysis, removes an ingredient
  row added by an attacker, and signs a score-only update when the stored
  signature was valid. `analyzeFood` ignores a client analysis in the
  request body and signs only the AI result, and replaces a tampered score
  with the AI score instead of re-signing it.
- `backend/scripts/sign-existing-foods.test.ts`: signs missing signatures
  (including an empty analysis), leaves valid ones, a second run changes
  nothing, aborts on a tampered row and on a copied signature, missing key.

Run them from `backend/` with `npm test`.
