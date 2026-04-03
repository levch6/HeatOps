#!/bin/sh
set -e

echo "==> Running database migrations..."
npx prisma migrate deploy

echo "==> Seeding database..."
node dist/seed/seed.js || echo "Seed skipped (data may already exist)"

echo "==> Starting API server..."
exec node dist/src/main.js
