#!/usr/bin/env bash
# Exports ONLY the demo accounts' auth columns to a local CSV, to show what
# read access to the users table hands an attacker. 

set -euo pipefail
cd "$(dirname "$0")"

if [ -z "${DATABASE_URL:-}" ]; then
  echo "DATABASE_URL is not set. Export it from backend/.env first, e.g.:" >&2
  echo "  export \$(grep -v '^#' ../../backend/.env | xargs)" >&2
  exit 1
fi

case "$DATABASE_URL" in
  *_security*) ;;
  *)
    echo "Refusing to run: DATABASE_URL does not look like a *_security database." >&2
    exit 1
    ;;
esac

OUT="users_dump.csv"

psql "$DATABASE_URL" -c "\copy (SELECT id, email, username, password_hash FROM \"User\" WHERE email LIKE '%@demo.purrlabel.test' ORDER BY id) TO '$OUT' CSV HEADER"

echo "Wrote $(wc -l < "$OUT") line(s) to $OUT (demo accounts only)."
