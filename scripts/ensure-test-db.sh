#!/usr/bin/env bash
set -euo pipefail

compose=(bash scripts/compose.sh)
exists="$("${compose[@]}" exec -T db psql -U hotel -d postgres -Atc "SELECT 1 FROM pg_database WHERE datname = 'hotel_reservations_test'")"
if [[ "$exists" != "1" ]]; then
  "${compose[@]}" exec -T db createdb -U hotel -O hotel hotel_reservations_test
fi
