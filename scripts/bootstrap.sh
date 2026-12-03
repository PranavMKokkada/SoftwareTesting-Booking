#!/usr/bin/env bash
set -euo pipefail

if [[ ! -f .env ]]; then
  cp .env.example .env
fi

pnpm install --frozen-lockfile
bash scripts/compose.sh up -d --wait db
bash scripts/ensure-test-db.sh
pnpm db:migrate
pnpm db:seed
