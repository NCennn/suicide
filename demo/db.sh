#!/usr/bin/env bash
# Database demo terpisah. Pemakaian:
#   ./db.sh reset          buat ulang kalbu_demo: migrate, seed terpilih, fixtures.sql, media kosong
#   ./db.sh save <nama>    simpan snapshot database + media (out/snapshots)
#   ./db.sh restore <nama> kembalikan snapshot; restart backend demo sesudahnya (batas login disimpan di memori)
#   ./db.sh check          pastikan tidak ada akun/kontak asli di database demo
set -euo pipefail
source "$(dirname "$0")/env.sh"

# Seeder Poltekkes/Baturaja sengaja dilewati: berisi nama, email, dan nomor WhatsApp dosen asli.
SEEDERS=(20261009000100-demo-users.cjs 20261009000200-dass21-draft.cjs 20261012000100-dass21-kalbu-v1.cjs 20261013000100-articles-kalbu-v1.cjs)
SNAPSHOTS="$OUT_DIR/snapshots"
MEDIA="$OUT_DIR/media"

recreate() {
  demo_mysql -e "DROP DATABASE IF EXISTS $DEMO_DB; CREATE DATABASE $DEMO_DB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
  rm -rf "$MEDIA" && mkdir -p "$MEDIA"
}

check() {
  local real
  real=$(demo_mysql -N "$DEMO_DB" -e "SELECT COUNT(*) FROM users WHERE email NOT LIKE '%@kalbu.test'")
  [ "$real" = 0 ] || { echo "[DEMO] GAGAL: ada $real akun di luar domain @kalbu.test" >&2; exit 1; }
  echo "[DEMO] OK: semua akun berdomain @kalbu.test (fiktif)."
}

case "${1:-}" in
  reset)
    recreate
    cd "$APP_DIR/backend"
    DATABASE_URL="$DEMO_DATABASE_URL" npx sequelize-cli db:migrate >/dev/null
    for seeder in "${SEEDERS[@]}"; do DATABASE_URL="$DEMO_DATABASE_URL" npx sequelize-cli db:seed --seed "$seeder" >/dev/null; done
    demo_mysql "$DEMO_DB" < "$DEMO_DIR/fixtures.sql"
    check
    ;;
  save)
    mkdir -p "$SNAPSHOTS"
    demo_mysql -N -e "SELECT 1" >/dev/null
    mysqldump -h "$MYSQL_HOST" -P "$MYSQL_PORT" -u "$MYSQL_USER" --no-tablespaces --single-transaction "$DEMO_DB" > "$SNAPSHOTS/${2:?nama snapshot}.sql"
    tar -C "$MEDIA" -cf "$SNAPSHOTS/$2.media.tar" .
    echo "[DEMO] snapshot $2 tersimpan."
    ;;
  restore)
    [ -f "$SNAPSHOTS/${2:?nama snapshot}.sql" ] || { echo "[DEMO] snapshot $2 tidak ada" >&2; exit 1; }
    recreate
    demo_mysql "$DEMO_DB" < "$SNAPSHOTS/$2.sql"
    tar -C "$MEDIA" -xf "$SNAPSHOTS/$2.media.tar"
    echo "[DEMO] snapshot $2 dipulihkan. Restart backend demo: ./serve.sh restart"
    ;;
  check) check ;;
  *) sed -n '2,6p' "$0"; exit 1 ;;
esac
