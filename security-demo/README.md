# security-demo

Recorded, narrated demonstrations of the backend's security posture, for the
university course presentation. A1 and A2 show both the "before" (M0) state
and the "after" state with module M1 implemented, B1 shows both states with
module M2 implemented, and C1 shows both states with module M3 implemented.
Every script here only ever touches the local `purrlabel_security` database and its
own locally running API, nothing external, nothing destructive.

Each demo's folder also states which later module (M2, ...) is meant to close
the gap that remains.

## Prerequisites

- PostgreSQL running locally on port 5432, with the `purrlabel_security`
  database (the cloned one, never the real `purrlabel` database).
- `psql` on your `PATH`. Both shell scripts call it.
- `DATABASE_URL` exported in the shell that runs the scripts, pointing at
  `purrlabel_security`. Both scripts refuse to run if the URL does not
  contain `_security`. From `security-demo/<demo folder>`:
  ```sh
   export DATABASE_URL="$(grep '^DATABASE_URL=' ../../backend/.env | cut -d= -f2- | tr -d '"\r' | sed 's/?schema=.*//')"
  ```
- Python 3 with the `bcrypt` and `argon2-cffi` packages, both needed by
  `crack-check.py`:
  ```sh
  pip install bcrypt argon2-cffi
  ```
- Node.js with the backend's dependencies installed (`npm install` in
  `backend/`). `crack-with-pepper.js` loads the backend's own `argon2`
  package, and `replay.sh` uses `node` and `curl`.
- `PEPPER` set in `backend/.env` (64 hex characters). The backend needs it to
  hash and verify passwords, and `crack-with-pepper.js` reads it from there.
- `ENCRYPTION_KEY` set in `backend/.env` (64 hex characters, different from
  `PEPPER`). The backend refuses to start without it, and B1 depends on it.
- `SIGNING_PRIVATE_KEY` set in `backend/.env` (base64 PKCS8 Ed25519 key,
  generated from `backend/` with
  `npx ts-node --project scripts/tsconfig.json scripts/generate-signing-key.ts`).
  The backend refuses to start without it, and C1 depends on it.
- The wordlist `A1-password-exposure/10-million-password-list-top-10000.txt`
  in place. It is kept local only and is git-ignored, so it is never
  committed. The same goes for `users_dump.csv` and
  `.local-strong-password.txt`.
- Run `npm run seed:demo` (from `backend/`) once before the demos. It
  creates the demo users (`@demo.purrlabel.test`), cats and foods. The demo
  users get Argon2id password hashes (with the pepper). It also creates one
  refresh token row for `demo01`, but only its SHA-256 hash is stored and the
  raw token is discarded, so nothing usable is left in the database. `demo01`
  is not the account A2 uses (see below).

## A1 - password exposure (`A1-password-exposure/`)

Shows how password storage holds up when the `User` table leaks.

**Before (M0):** bcrypt, cost 10, **no pepper**. The hash was exactly as
strong as the user's own password choice, nothing more. Anyone holding the
dump could test guesses offline.

**After (M1):** new passwords are hashed with Argon2id (`memoryCost` 65536
KiB, `timeCost` 3, `parallelism` 1) plus a server-side pepper read from
`PEPPER` in `backend/.env` and passed to Argon2 as its secret (see
`backend/src/lib/password.ts`). bcrypt is kept only to verify legacy hashes,
and a legacy hash is upgraded to Argon2id on that user's next successful
login. The pepper lives outside the database, so a leaked `User` table alone
is not enough to check a guess. The pepper does not make a weak password
strong: if both the pepper and the dump leak, guessable passwords still fall
(see `crack-with-pepper.js` below).

Scripts:

1. `export-users.sh` - dumps the `email` and `password_hash` columns of
   **every row** of the `User` table, with no filter, to a local
   `users_dump.csv` (git-ignored). This simulates what an attacker gets
   from read access to the `User` table.
2. `crack-check.py` - reads only that CSV (never the live database) and
   checks each hash against a real 10,000-entry common-password list
   (`10-million-password-list-top-10000.txt`), checking accounts in
   parallel (one worker per CPU core by default), and printing a
   per-account result and a summary: accounts cracked, elapsed time,
   guesses/second. With `--limit` it also prints an estimate of how long
   the full list would take for all accounts. It dispatches on the hash
   prefix: bcrypt hashes are checked with `bcrypt`, Argon2id hashes with
   `argon2-cffi`. The high-level `argon2-cffi` API cannot pass a pepper, so
   an attacker who has only the leaked dump cannot verify any guess against
   an Argon2id hash. Those accounts always report 0 cracked, whatever their
   password is. This is the "dump only" attacker, not a claim that the
   passwords are strong.
3. `crack-with-pepper.js` - the worst case, where the attacker also stole the
   pepper from `backend/.env`. It is a Node script that uses the backend's
   own `argon2` package with the pepper as the secret, reads the Argon2id
   hashes from `users_dump.csv`, needs no running server, and runs in a
   single process. Options: `--limit N` uses only the first N wordlist
   entries, `--accounts N` checks only the first N accounts. Even with the
   pepper, only weak, guessable passwords fall, and every guess still costs a
   full Argon2id computation. Strong random passwords do not fall. Hashes
   that are not Argon2id (legacy bcrypt rows) are skipped.

`backend/scripts/seed-demo.ts` assigns each of the 50 demo accounts a
password independently: about 30% get a genuinely random password that is
never in any wordlist, and the rest get a password drawn from the real
list, weighted heavily toward its most common entries. Because the roll is
random and not a fixed split, the exact cracked/not-cracked count is
different every time the database is reset and reseeded, it is not a
staged result.

Run `crack-check.py` with `python -u` so the per-account lines appear as
they are produced instead of all at once at the end, which matters for a
recording.

To show the "before" state, the dump must contain bcrypt hashes (for example
a dump taken before reseeding with Argon2id). The "after" state is any dump
of the current database.

Before recording, calibrate on your own machine:
```sh
cd security-demo/A1-password-exposure
./export-users.sh
python -u crack-check.py --limit 50 --workers 1
```
That prints a measured guesses/second. Pick a `--limit` for the full
recorded run from that number and your target run time, for example at
R guesses/second with W workers, checking the accounts that do not crack
costs roughly `limit / (R / W)` seconds per batch of W accounts.

Then run the full demo:
```sh
python -u crack-check.py --limit <your chosen limit>
```

For the worst-case run (Argon2id is slow by design, so keep the numbers
small):
```sh
node crack-with-pepper.js --limit 200 --accounts 10
```

What M1 does not stop: a user who picks a guessable password, if the attacker
gets both the dump and the pepper. It also does nothing about passwords
guessed online against the login endpoint (rate limiting is out of scope).

## A2 - refresh-token replay (`A2-refresh-token-replay/`)

Shows what a stolen refresh token is worth.

**Before (M0):** `RefreshToken.token` was stored in plain text, and it was the
*only* thing checked by `POST /api/auth/refresh`. Reading the table was
enough to mint new access tokens, and a token could be replayed any number of
times with nothing noticing.

**After (M1):** the table no longer stores the raw token. It stores a SHA-256
hash in `token_hash`, plus a `used_at` column
(`backend/prisma/schema.prisma`). Refresh tokens are 40 random bytes, so a
plain SHA-256 is enough, there is nothing to brute-force. On
`POST /api/auth/refresh` (`backend/src/controllers/auth.controller.ts`) the
token is rotated: the presented token's hash is looked up, the old row is
marked used, and a new token is issued. If an already-used token is presented
again (reuse, which suggests theft), every refresh token of that user is
deleted, a `refresh_token_reuse` line is logged on the backend console, and
the same generic 401 is returned as for any other invalid token.

Setup, once, with the backend running locally:

1. Register the account `victim@demo.purrlabel.test` manually (for example
   through the app or `POST /api/auth/register`). The seed does not create
   it.
2. Export the victim's password in your shell without putting it in a file or
   the command line:
   ```sh
   read -rs VICTIM_PASSWORD && export VICTIM_PASSWORD
   ```
   `replay.sh` never hard-codes the password and refuses to run without it.
   It performs the login itself, so you do not need to log in beforehand.

`replay.sh` then walks through these steps against the running local API
(the address defaults to `http://localhost:3000`, override with `API_URL`):

1. Logs in as `victim@demo.purrlabel.test` through the API and gets refresh
   token T1. This simulates a token stolen from the victim's device.
2. Reads the newest `RefreshToken` row for that account from the database.
   It holds only the SHA-256 hash, and replaying that hash as if it were a
   token is rejected with 401.
3. Refreshes with T1, as the victim's app would, and receives T2.
4. Replays the stolen T1. The server answers with the generic 401 and, because
   T1 was already used, revokes every refresh token of the user.
5. Tries T2. It now fails with 401 too, so the victim has to log in again.

It ends with a reminder that the backend console shows a
`refresh_token_reuse` log line for this user.

Run (with the backend running locally, `DATABASE_URL` and `VICTIM_PASSWORD`
exported):
```sh
cd security-demo/A2-refresh-token-replay
./replay.sh
```

What M1 does not stop: an attacker who steals the token and uses it *before*
the victim does gets a working session until the victim's next refresh or
login trips the reuse detection. Access tokens (15 minutes) already issued
stay valid until they expire, and nothing binds a token to a device.

## B1 - health data at rest ([`B1-health-data/README.md`](B1-health-data/README.md))

Shows what a direct read of the `Cat` table reveals about a cat's health.

**Before (M0):** `Cat.allergies` and `Cat.health_notes` were stored in plain
text. A database dump, a backup, read-only SQL access or a SQL injection read
was enough to see them.

**After (M2):** both fields are encrypted with AES-256-GCM
(`backend/src/lib/crypto.ts`) using a 32 byte key from `ENCRYPTION_KEY` in
`backend/.env`, separate from the pepper. Every encryption uses a new random
12 byte nonce, and the stored value is `v2:` + base64(nonce | ciphertext |
tag). Every value is encrypted with the AAD `cat:<id>:<field>`, so a value
copied to another cat or to the other field no longer decrypts. The runtime
rejects old `v1:` values (stored without AAD) on purpose, as downgrade
protection. New cats are inserted first and then get their encrypted fields
with the new id, inside one transaction. The backend encrypts before every
write and decrypts before every response and before the AI scan prompt
(`backend/src/lib/cat-crypto.ts`), so the app still works with plaintext. A
value that fails to decrypt is not returned: the backend logs
`cat_field_decrypt_failed` with the cat id and field name and answers with a
generic 500. Cleared fields are stored as `null`, because GCM does not hide
plaintext length. Existing rows are migrated once to `v2` with
`backend/scripts/encrypt-existing-cats.ts` (dry run, idempotent, single
transaction, counts for v1 to v2, plaintext to v2, emptied to null and
already v2). Stop the backend while it runs, because `v1:` rows fail until
they are migrated.

Manual steps, no demo script: look at the table in Prisma Studio or psql,
compare with the app, and run the tamper demo and the swap tamper demo
described in the B1 README.

What M2 does not stop: an attacker with `ENCRYPTION_KEY` or the running
backend, a logged-in user reading their own cats, rolling a field back to an
older value of the same cat and field (for example from an old dump),
setting a field to `null`, the other plaintext cat columns, the plaintext
sent to the AI provider, and the approximate length of non-empty values.

## C1 - AI analysis tampering ([`C1-score-tampering/README.md`](C1-score-tampering/README.md))

Shows what happens when the AI analysis stored on `Food` is changed after
the fact.

**Before (M0):** nothing protected `Food.score`, `Food.score_breakdown` or
the `FoodIngredient` ratings. A direct DB edit was served back with no
warning, and two endpoints (`POST /api/foods` and
`POST /api/scan/food/:foodId/analyze`) even stored an analysis sent by the
client.

**After (M3):** the analysis is signed with Ed25519
(`backend/src/lib/signing.ts`) using `SIGNING_PRIVATE_KEY`, separate from
the other secrets. The signed payload is `foodId`, `score`,
`score_breakdown` and the ingredients (name, position, percentage, rating,
note), built in `backend/src/lib/food-signing.ts`. `kcal_per_100g` is not
signed, because it comes from the label, not the AI. The message is
canonical JSON with the domain prefix `purrlabel:food-analysis:v1`, and
`foodId` binds it to its row. The signature is stored in
`Food.analysis_signature`, written in the same transaction as the
analysis and computed from the row as re-read from the database. Only
server-side AI output is signed: the two endpoints above no longer accept
an analysis from the client. A write signs only if it rewrote the whole
analysis or the stored signature verified first, otherwise a tampered
field could be re-signed (signature laundering). A rescan or analyze
checks the stored signature inside the transaction before writing. If it
is invalid, all ingredient rows are deleted and the whole analysis,
including the score, is replaced from the fresh AI result before signing.
`resignFood` takes `{ rewroteAll, verifiedBefore }` and, with neither,
writes nothing and logs `food_signature_resign_refused`. Every endpoint that returns foods from the
database verifies the signature and adds `signatureValid`. A failed check
does not hide the food: it is flagged, the backend logs
`food_signature_invalid` with the food id, and the app shows "Analysis
integrity check failed". Existing rows are signed once with
`backend/scripts/sign-existing-foods.ts` (dry run, single transaction,
idempotent, aborts on an invalid existing signature).

Manual steps in pgAdmin and the app, no demo script, described in the C1
README: Scene 1 (detection: a changed score is flagged), Scene 2 (no
laundering: a tampered score with deleted ingredients is replaced by
analyze instead of re-signed) and the copy-signature demo. Scene 2 needs
a product scanned in the app, because seeded foods have no OCR text to
re-analyze. The scan controller tests were checked with a mutation check:
with the pre-check forced to pass, the three tampering tests fail.

What M3 does not stop: an attacker with `SIGNING_PRIVATE_KEY` or the
running backend, rolling back to an older analysis with its older
signature, nulling a signature before the backfill runs again, the
unsigned fields (name, brand, kcal, prices, tags), a wrong or manipulated
AI answer, the flagged data still being shown and sorted by its changed
score, and tampering evidence beyond the log line once a rescan repairs
the row.

## Out of scope for this course project

TLS, rate limiting, `helmet`, general input validation, prompt injection,
and what data is sent to the Anthropic API are deliberately not addressed
here. They go on the "what we do not protect" slide.
