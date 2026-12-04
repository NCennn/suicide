#!/usr/bin/env bash
# Dijalankan di VPS oleh GitHub Actions setelah kode di-reset ke origin/main. Lihat Docs/deployment-vps.md.
set -euo pipefail
cd "$(dirname "$0")"

docker compose build
docker compose run --rm api npm run db:migrate
docker compose run --rm api npm run db:seed:accounts:deploy
docker compose up -d --wait
docker image prune -f
