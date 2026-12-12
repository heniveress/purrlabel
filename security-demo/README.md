# security-demo

Recorded, narrated demonstrations of the backend's current ("before", M0)
security posture, for the university course presentation. Every script
here only ever touches the local `purrlabel_security` database and its own
locally running API, nothing external, nothing destructive.

Each demo's folder also states which later module (M1, M2, ...) is meant to
close the gap it shows.

## Prerequisites

- PostgreSQL running locally on port 5432, with the `purrlabel_security`
  database (the cloned one, never the real `purrlabel` database).
- `psql` on your `PATH`. Both shell scripts call it.
- `DATABASE_URL` exported in the shell that runs the scripts, pointing at
  `purrlabel_security`. Both scripts refuse to run if the URL does not
  contain `_security`. From `security-demo/<demo folder>`:
  ```sh
  export $(grep -v '^#' ../../backend/.env | xargs)
  ```
- Python 3 with the `bcrypt` package, needed by `crack-check.py`:
  ```sh
  pip install bcrypt
  ```
- The wordlist `A1-password-exposure/10-million-password-list-top-10000.txt`
  in place. It is kept local only and is git-ignored, so it is never
  committed. The same goes for `users_dump.csv` and
  `.local-strong-password.txt`.
- Run `npm run seed:demo` (from `backend/`) once before the demos. It
  creates the demo users (`@demo.purrlabel.test`), cats and foods. It also
  creates one plain-text refresh token, but only for `demo01`, which is not
  the account A2 uses (see below).

## A1 - password exposure (`A1-password-exposure/`)

Shows that today's password storage (bcrypt, cost 10, **no pepper**, see
`backend/src/controllers/auth.controller.ts`) is exactly as strong as the
user's own password choice, nothing more.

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
   the full list would take for all accounts.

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

This is the baseline M1 (argon2 + a server-side pepper) is meant to improve.

## A2 - refresh-token replay (`A2-refresh-token-replay/`)

Shows that `RefreshToken.token` is stored in plain text
(`backend/prisma/schema.prisma`) and is the *only* thing checked by
`POST /api/auth/refresh` (`backend/src/controllers/auth.controller.ts`), no
device binding, no reuse detection.

Setup, once, with the backend running locally:

1. Register the account `victim@demo.purrlabel.test` manually (for example
   through the app or `POST /api/auth/register`). The seed does not create
   it.
2. Log in once as that account, so the backend stores a refresh token for it.

`replay.sh` then reads the `victim@demo.purrlabel.test` account's newest
unexpired refresh token straight out of the database and replays it against
the running local API (`POST /api/auth/refresh`) to obtain a fresh access
token, with no password and no prior request from the app involved. It then
replays the same token a second time, to show that the second use is not
detected or rejected by anything in the request itself. The API address
defaults to `http://localhost:3000` and can be overridden with the
`API_URL` environment variable.

This is the baseline M1/M2 (hashing the stored token, detecting reuse) is
meant to close.

Run (with the backend running locally and `DATABASE_URL` exported):
```sh
cd security-demo/A2-refresh-token-replay
./replay.sh
```

## B1 - health data at rest (`B1-health-data/README.md`)

Manual-steps write-up only (open Prisma Studio, read a demo cat's
`allergies`/`health_notes` in plain text). Shows the current absence of
encryption at rest for `Cat.allergies` / `Cat.health_notes`, the baseline a
later AES-GCM module is meant to close.

## C1 - AI analysis tampering (`C1-score-tampering/README.md`)

Manual-steps write-up only (edit a demo `Food.score` directly in the
database or via `PUT /api/foods/:id`). Shows the current absence of any
integrity check on the AI-generated analysis stored on `Food`, the
baseline a later signing/HMAC module is meant to close.

## Out of scope for this course project

TLS, rate limiting, `helmet`, general input validation, prompt injection,
and what data is sent to the Anthropic API are deliberately not addressed
here. They go on the "what we do not protect" slide.
