#!/usr/bin/env bash
# Produksi lengkap, berurutan. Pemakaian:
#   ./run.sh rehearse   database demo baru + data latar, latihan semua peran (narasi di-cache, tangkapan layar manual), snapshot s0..s6
#   ./run.sh record     rekam setiap peran dari snapshot latihannya, lalu sunting (compose)
#   ./run.sh manual     Buku Panduan Pengguna (PDF + DOCX) dari tangkapan layar latihan
# Satu peran saja: ./db.sh restore s<N-1> && ./serve.sh restart && node roles/<NN-peran>.mjs [--record] && node compose.mjs <NN-peran>
set -euo pipefail
cd "$(dirname "$0")"
ROLES=(01-pasien 02-dosen 03-psikolog-internal 04-psikolog 05-psikiater 06-admin)

case "${1:-}" in
  rehearse)
    ./db.sh reset
    ./serve.sh restart
    node seed-extra.mjs
    ./db.sh save s0
    for i in "${!ROLES[@]}"; do
      node "roles/${ROLES[$i]}.mjs"
      ./db.sh save "s$((i + 1))"
    done
    node roles/07-manual.mjs
    ;;
  record)
    for i in "${!ROLES[@]}"; do
      ./db.sh restore "s$i"
      ./serve.sh restart
      node "roles/${ROLES[$i]}.mjs" --record
    done
    node compose.mjs
    ;;
  manual) node manual/build.mjs ;;
  *) sed -n '2,6p' "$0"; exit 1 ;;
esac
