#!/usr/bin/env sh
# Создаёт файл .env со случайными локальными секретами (пароль базы и JWT-ключи).
# Запустите один раз перед `docker compose up`.

set -eu

OUT=".env"
if [ -f "$OUT" ]; then
  echo "$OUT уже существует — оставляю как есть."
  exit 0
fi

if ! command -v openssl >/dev/null 2>&1; then
  echo "Нужен openssl в PATH." >&2
  exit 1
fi

b64url() { openssl base64 -A | tr '+/' '-_' | tr -d '='; }

POSTGRES_PASSWORD=$(openssl rand -hex 16)
JWT_SECRET=$(openssl rand -hex 32)

make_jwt() {
  role="$1"
  now=$(date +%s)
  exp=$((now + 315360000))
  header=$(printf '%s' '{"alg":"HS256","typ":"JWT"}' | b64url)
  payload=$(printf '{"role":"%s","iss":"supabase-local","iat":%s,"exp":%s}' "$role" "$now" "$exp" | b64url)
  sig=$(printf '%s.%s' "$header" "$payload" | openssl dgst -sha256 -hmac "$JWT_SECRET" -binary | b64url)
  printf '%s.%s.%s' "$header" "$payload" "$sig"
}

ANON_KEY=$(make_jwt anon)
SERVICE_KEY=$(make_jwt service_role)

cat > "$OUT" <<EOF
POSTGRES_PASSWORD=$POSTGRES_PASSWORD
JWT_SECRET=$JWT_SECRET
ANON_KEY=$ANON_KEY
SERVICE_KEY=$SERVICE_KEY
EOF

echo "Готово: создан $OUT со случайными ключами."
echo "Дальше: docker compose up --build"
