#!/usr/bin/env bash
# Dijalankan di VPS oleh GitHub Actions setelah kode di-reset ke origin/main. Lihat Docs/deployment-vps.md.
set -euo pipefail
cd "$(dirname "$0")"

docker compose build
docker compose run --rm api npx sequelize-cli db:migrate
docker compose up -d --wait
docker image prune -f
