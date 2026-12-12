# B1: health data read from the database

Shows how `Cat.allergies` and `Cat.health_notes` hold up when someone reads
the database directly. Module M2 closes this gap with AES-256-GCM
encryption at rest.

## Threat

Anyone who can read the `Cat` table can see each cat's allergies and health
notes. That includes someone holding a database dump or backup, someone with
read-only SQL access (a misconfigured replica, a leaked DB credential, a
curious administrator), or an attacker exploiting a SQL injection read. They
need no API access and no user account.

## Before (M0)

Both columns were plain `String?` columns, stored exactly as the user typed
them. A row looked like this (made-up example):

| id | name    | allergies | health_notes                                          |
|----|---------|-----------|-------------------------------------------------------|
| 42 | Biscuit | Salmon    | Early stage kidney disease, vet check every 3 months. |

## Defence (M2)

- **Algorithm:** AES-256-GCM via `node:crypto`, wrapped in
  `backend/src/lib/crypto.ts`. GCM gives confidentiality and an
  authentication tag, so a modified value is detected instead of decrypted
  into garbage.
- **Key:** `ENCRYPTION_KEY` in `backend/.env`, 64 hex characters (32 bytes).
  It is separate from `PEPPER`, so leaking one secret does not expose the
  other's data. The server refuses to start if the key is missing or
  malformed.
- **Nonce:** a new random 12 byte nonce for every encryption, so the same
  allergy text on two cats produces two different ciphertexts.
- **Stored format:** `v1:` + base64(nonce | ciphertext | tag). The `v1`
  prefix marks the format and key version, so key rotation can be added
  later. Rotation itself is not implemented.
- **Where it happens:** at the API boundary, in
  `backend/src/lib/cat-crypto.ts`. `encryptCatFields` runs before every cat
  create and update, `decryptCatFields` runs before every response that
  contains a cat and before the cat's data is put into the AI scan prompt.
  The schema is unchanged and the mobile app still sends and receives
  plaintext.
- **Fail closed:** if a stored value cannot be decrypted (tampered, wrong
  key, or legacy plaintext), the backend logs
  `cat_field_decrypt_failed` with only the cat id and field name, never the
  value, and returns a generic `500 Internal server error`. It never returns
  the ciphertext or silently returns `null`. On `GET /api/cats` one bad cat
  fails the whole list.
- **Cleared fields are stored as `null`:** GCM does not hide plaintext
  length, so an encrypted empty string would be recognisably short. Empty or
  whitespace-only values are therefore stored as `null`.
- **Migration of existing rows:** `backend/scripts/encrypt-existing-cats.ts`
  encrypts plaintext values that are already in the database. It refuses to
  run unless `DATABASE_URL` points at `purrlabel_security`, supports
  `--dry-run`, is idempotent (values that already start with `v1:` are not
  encrypted again), converts empty values (plaintext or encrypted) to
  `null`, and writes everything in a single transaction. It checks every
  new ciphertext by decrypting it before writing, and it aborts without
  writing anything if an existing `v1:` value cannot be decrypted.

## After (M2)

The same row as stored now (made-up, shortened ciphertext):

| id | name    | allergies              | health_notes              |
|----|---------|------------------------|---------------------------|
| 42 | Biscuit | `v1:9mQ2...Kx7d==`     | `v1:Hf0a...3LpQ==`        |

The app still shows `Salmon` and the health note in plain text, because the
backend decrypts them for the cat's owner.

## How to reproduce

Use `purrlabel_security` only. Set `ENCRYPTION_KEY` in `backend/.env`
first, for example with:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 1. Encrypt the existing rows (once)

Take a backup first, then do a dry run, then the real run. From `backend/`:

```sh
pg_dump -d purrlabel_security -F c -f purrlabel_security_before_m2.dump
npx ts-node --project scripts/tsconfig.json scripts/encrypt-existing-cats.ts --dry-run
npx ts-node --project scripts/tsconfig.json scripts/encrypt-existing-cats.ts
```

Running it a second time should report 0 fields to change.

### 2. Look at the table

Prisma Studio: from `backend/`, run `npx prisma studio`, open the `Cat`
table, and point out that `allergies` and `health_notes` now start with
`v1:` and are unreadable.

psql:

```sh
psql "$DATABASE_URL" -c 'SELECT id, name, allergies, health_notes FROM "Cat" ORDER BY id LIMIT 5;'
```

Then open the same cat in the app and show the plaintext values.

### 3. Tamper demo

Use a cat that belongs to the account you are logged in with in the app
(for example one you create in the app with made-up values), so you can
reload it.

1. Note the cat id and copy its current `allergies` value somewhere safe:
   ```sh
   psql "$DATABASE_URL" -c 'SELECT id, allergies FROM "Cat" WHERE id = <id>;'
   ```
2. In Prisma Studio, change **one character in the middle** of that value
   (not the last characters before `=`, which may only change padding
   bits) and save.
3. Reload the cat list in the app. The request fails, the app shows an
   error, and the backend console shows a line like:
   ```
   cat_field_decrypt_failed { catId: <id>, field: 'allergies' }
   ```
   The response is a generic 500 and contains neither the ciphertext nor
   the plaintext.
4. Restore the original value you copied in step 1 (paste it back in
   Prisma Studio) and reload the app. The cat shows up normally again.

## What M2 does not protect against

- An attacker who has `ENCRYPTION_KEY` or control of the running backend.
  The backend can decrypt everything by design.
- A logged-in user reading their own cats through the API. That is the
  intended behaviour.
- Swapping ciphertexts between rows or between the two fields. No
  associated data (AAD) binds a value to its cat id and field, so a swapped
  value still decrypts.
- The other cat columns (`name`, `breed`, `weight_kg`, `birth_date`, ...),
  which are still plaintext.
- The plaintext allergies and health notes sent to the AI provider as part
  of the scan prompt.
- The approximate length of non-empty values, which GCM does not hide.
  Whether a field is set at all is also visible (`null` or not).

## Tests

- `backend/src/lib/crypto.test.ts`: AES-256-GCM helpers, key validation,
  round trip, tampered nonce, ciphertext and tag, wrong key.
- `backend/src/lib/cat-crypto.test.ts`: field helpers, `null` and
  `undefined` handling, empty and whitespace-only values stored as `null`,
  no trimming, round trip, already-encrypted input, tampered ciphertext,
  legacy plaintext, wrong key, log content.
- `backend/src/controllers/cat.controller.test.ts`: ciphertext is written to
  the database, plaintext is returned, cleared fields become `null`, the
  list fails closed on one bad cat.
- `backend/scripts/encrypt-existing-cats.test.ts`: migration planning,
  idempotency, plaintext and encrypted empty values, abort on an
  undecryptable value.

Run them from `backend/` with `npm test`.
