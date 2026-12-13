# B1: health data read from the database

Shows how `Cat.allergies` and `Cat.health_notes` hold up when someone reads
the database directly. Module M2 closes this gap with AES-256-GCM
encryption at rest. The follow-up (stored format `v2`) binds every value
to its cat and field, so it cannot be moved to another row or column.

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
- **Stored format:** `v2:` + base64(nonce | ciphertext | tag). The prefix
  marks the format and key version, so key rotation can be added later.
  Rotation itself is not implemented.
- **Associated data (AAD):** every value is encrypted with the AAD
  `cat:<id>:<field>`, for example `cat:42:allergies`, built in one place
  (`catFieldAad` in `backend/src/lib/cat-crypto.ts`). The AAD is not stored,
  it is rebuilt from the row on every read and checked by the GCM tag. A
  value copied to another cat, or from `allergies` to `health_notes`, no
  longer decrypts and is treated like a tampered value.
- **Downgrade protection:** the first M2 version stored `v1:` values
  without AAD. The runtime `decrypt` accepts only `v2:`, because a copied
  `v1:` value has no AAD and accepting it would make swapping possible
  again. `v1:` values are read only by the migration script
  (`decryptLegacyV1`).
- **Where it happens:** at the API boundary, in
  `backend/src/lib/cat-crypto.ts`. `encryptCatFields` runs before every cat
  create and update, `decryptCatFields` runs before every response that
  contains a cat and before the cat's data is put into the AI scan prompt.
  The schema is unchanged and the mobile app still sends and receives
  plaintext.
- **Creating a cat:** the AAD needs the cat id, which only exists after the
  insert. `createCat` therefore inserts the cat without the two fields and
  then writes the encrypted fields with the new id, both inside one
  `prisma.$transaction`. If the second step fails, the insert is rolled
  back. The demo seed does the same.
- **Fail closed:** if a stored value cannot be decrypted (tampered, moved
  to another cat or field, wrong key, a `v1:` value, or legacy plaintext),
  the backend logs
  `cat_field_decrypt_failed` with only the cat id and field name, never the
  value, and returns a generic `500 Internal server error`. It never returns
  the ciphertext or silently returns `null`. On `GET /api/cats` one bad cat
  fails the whole list.
- **Cleared fields are stored as `null`:** GCM does not hide plaintext
  length, so an encrypted empty string would be recognisably short. Empty or
  whitespace-only values are therefore stored as `null`.
- **Migration of existing rows:** `backend/scripts/encrypt-existing-cats.ts`
  brings every row to `v2`. A `v1:` value is decrypted with
  `decryptLegacyV1` and encrypted again as `v2` with its AAD, a plaintext
  value (should not exist any more) goes straight to `v2`, and empty or
  whitespace-only values become `null`. Existing `v2:` values are checked
  against their own AAD and left unchanged, so the script is idempotent.
  It refuses to run unless `DATABASE_URL` points at `purrlabel_security`,
  checks the key before any query, supports `--dry-run`, checks every new
  `v2` value by decrypting it with its AAD before writing, and writes
  everything in a single transaction. It aborts without writing anything if
  an existing `v1:` or `v2:` value cannot be decrypted. The summary shows
  separate counts: v1 to v2, plaintext to v2, emptied to null, already v2.
  Logs contain ids and counts only.

## After (M2)

The same row as stored now (made-up, shortened ciphertext):

| id | name    | allergies              | health_notes              |
|----|---------|------------------------|---------------------------|
| 42 | Biscuit | `v2:9mQ2...Kx7d==`     | `v2:Hf0a...3LpQ==`        |

The app still shows `Salmon` and the health note in plain text, because the
backend decrypts them for the cat's owner.

## How to reproduce

Use `purrlabel_security` only. Set `ENCRYPTION_KEY` in `backend/.env`
first, for example with:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 1. Migrate the existing rows to v2 (once)

Once this version is running, every cat that still has a `v1:` value fails
with a 500 until it is migrated. Stop the backend first, take a backup, do a
dry run, then the real run, then start the backend again. From `backend/`:

```sh
pg_dump -Fc -d "$DATABASE_URL" -f "$HOME/purrlabel_security_before_m2_v2.dump"
npx ts-node --project scripts/tsconfig.json scripts/encrypt-existing-cats.ts --dry-run
npx ts-node --project scripts/tsconfig.json scripts/encrypt-existing-cats.ts
```

Running it a second time should report 0 rows to change and only
`Already v2` counts.

### 2. Look at the table

Prisma Studio: from `backend/`, run `npx prisma studio`, open the `Cat`
table, and point out that `allergies` and `health_notes` now start with
`v2:` and are unreadable.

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

### 4. Swap tamper demo

This shows that a valid ciphertext cannot be moved to another cat. You
need two cats that belong to the logged-in account and both have an
`allergies` value, for example cat A and cat B.

1. Note both ids and copy cat B's current `allergies` value somewhere safe:
   ```sh
   psql "$DATABASE_URL" -c 'SELECT id, allergies FROM "Cat" WHERE id IN (<A>, <B>);'
   ```
2. In Prisma Studio, copy cat A's whole `allergies` value into cat B's
   `allergies` field and save. The value itself is untouched and was
   produced by the backend with the real key.
3. Reload the cat list in the app. The request fails and the backend
   console shows:
   ```
   cat_field_decrypt_failed { catId: <B>, field: 'allergies' }
   ```
   The value was encrypted with the AAD `cat:<A>:allergies`, but the
   backend checks it against `cat:<B>:allergies`, so the GCM tag does not
   match. Copying a value from `allergies` to `health_notes` of the same cat
   fails the same way.
4. Paste cat B's original value back in Prisma Studio and reload the app.
   Both cats show up normally again.

## What M2 does not protect against

- An attacker who has `ENCRYPTION_KEY` or control of the running backend.
  The backend can decrypt everything by design.
- A logged-in user reading their own cats through the API. That is the
  intended behaviour.
- Rolling back a field to an older value of the same cat and field, for
  example from an old dump. That value was encrypted with the same AAD, so
  it still decrypts. Detecting this would need a version counter or a MAC
  over the whole row stored somewhere the attacker cannot write.
- Setting a field to `null`. A missing value is not encrypted, so deleting
  an allergy this way is not detected.
- The other cat columns (`name`, `breed`, `weight_kg`, `birth_date`, ...),
  which are still plaintext.
- The plaintext allergies and health notes sent to the AI provider as part
  of the scan prompt.
- The approximate length of non-empty values, which GCM does not hide.
  Whether a field is set at all is also visible (`null` or not).

## Tests

- `backend/src/lib/crypto.test.ts`: AES-256-GCM helpers, key validation,
  round trip, tampered nonce, ciphertext and tag, wrong key, wrong AAD (other
  cat, other field), empty AAD, `v1:` rejected by `decrypt`,
  `decryptLegacyV1`.
- `backend/src/lib/cat-crypto.test.ts`: AAD format, field helpers, `null`
  and `undefined` handling, empty and whitespace-only values stored as
  `null`, no trimming, round trip, already-encrypted input, tampered
  ciphertext, value moved to another cat, value moved to another field,
  `v1:` value at runtime, legacy plaintext, wrong key, log content.
- `backend/src/controllers/cat.controller.test.ts`: `createCat` inserts
  without the fields and then stores `v2` values bound to the new id inside
  one transaction, a failure in the second step reaches the error handler,
  plaintext is returned, cleared fields become `null`, the list fails
  closed on one bad cat.
- `backend/scripts/encrypt-existing-cats.test.ts`: v1 to v2, plaintext to
  v2, empty values to `null`, valid `v2` skipped, a second run changes
  nothing, abort on an undecryptable `v1:` value and on a `v2:` value
  moved to another cat or field.

Run them from `backend/` with `npm test`.
