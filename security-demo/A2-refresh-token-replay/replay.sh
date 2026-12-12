#!/usr/bin/env bash
# M1 after: the database only stores SHA-256 hashes of refresh tokens, and a
# rotated token that is presented again revokes every session of the user.
set -euo pipefail

API_URL="${API_URL:-http://localhost:3000}"
DEMO_EMAIL="victim@demo.purrlabel.test"

if [ -z "${DATABASE_URL:-}" ]; then
  echo "DATABASE_URL is not set. Export it from backend/.env first." >&2
  exit 1
fi

case "$DATABASE_URL" in
  *_security*) ;;
  *)
    echo "Refusing to run: DATABASE_URL does not look like a *_security database." >&2
    exit 1
    ;;
esac

if [ -z "${VICTIM_PASSWORD:-}" ]; then
  echo "VICTIM_PASSWORD is not set. Run: read -rs VICTIM_PASSWORD && export VICTIM_PASSWORD" >&2
  exit 1
fi

call() {
  local response
  response=$(curl -sS -X POST "$API_URL$1" \
    -H "Content-Type: application/json" \
    -d "$2" \
    -w $'\n%{http_code}')
  STATUS="${response##*$'\n'}"
  BODY="${response%$'\n'*}"
}

json_field() {
  node -e 'const d = JSON.parse(process.argv[1]); process.stdout.write(d[process.argv[2]] ?? "")' "$1" "$2"
}

refresh_body() {
  printf '{"refreshToken": "%s"}' "$1"
}

LOGIN_BODY=$(node -e 'process.stdout.write(JSON.stringify({ email: process.argv[1], password: process.env.VICTIM_PASSWORD }))' "$DEMO_EMAIL")

echo "1. The victim logs in. The attacker steals refresh token T1 from the device."
call /api/auth/login "$LOGIN_BODY"
if [ "$STATUS" != "200" ]; then
  echo "   Login failed (HTTP $STATUS). Register $DEMO_EMAIL and check VICTIM_PASSWORD." >&2
  exit 1
fi
T1=$(json_field "$BODY" refreshToken)
echo "   T1 = ${T1:0:16}..."
echo

STORED=$(psql "$DATABASE_URL" -t -A -c "
  SELECT rt.token_hash FROM \"RefreshToken\" rt
  JOIN \"User\" u ON u.id = rt.user_id
  WHERE u.email = '$DEMO_EMAIL'
  ORDER BY rt.created_at DESC
  LIMIT 1;
")
echo "2. A database leak no longer gives a usable token. The table only holds its SHA-256 hash:"
echo "   $STORED"
echo "   Replaying the leaked hash as if it were a token:"
call /api/auth/refresh "$(refresh_body "$STORED")"
echo "   -> HTTP $STATUS $BODY"
echo

echo "3. The victim's app refreshes with T1 and receives T2:"
call /api/auth/refresh "$(refresh_body "$T1")"
echo "   -> HTTP $STATUS"
T2=$(json_field "$BODY" refreshToken)
echo "   T2 = ${T2:0:16}..."
echo

echo "4. The attacker replays the stolen T1:"
call /api/auth/refresh "$(refresh_body "$T1")"
echo "   -> HTTP $STATUS $BODY"
echo

echo "5. The victim tries T2. Every session was revoked, so the victim must log in again:"
call /api/auth/refresh "$(refresh_body "$T2")"
echo "   -> HTTP $STATUS $BODY"
echo

echo "The backend console now shows a refresh_token_reuse line for this user."