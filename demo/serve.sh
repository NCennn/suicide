#!/usr/bin/env bash
# Aplikasi versi demo: backend port 4100 (database kalbu_demo, media out/media) dan frontend build demo port 5173
# (origin yang terdaftar untuk tombol Google). Worker WhatsApp tidak dijalankan: antrean WhatsApp hanya tersimpan, tidak terkirim.
#   ./serve.sh build | start | stop | restart
set -euo pipefail
source "$(dirname "$0")/env.sh"
LOGS="$OUT_DIR/logs"
WEB="$OUT_DIR/web"
mkdir -p "$LOGS"

# npx menjalankan node sebagai proses anak, jadi yang dihentikan adalah pemilik port, bukan hanya pid pembungkusnya.
stop() {
  for name in backend frontend; do
    if [ -f "$LOGS/$name.pid" ]; then kill "$(cat "$LOGS/$name.pid")" 2>/dev/null || true; rm -f "$LOGS/$name.pid"; fi
  done
  for port in $BACKEND_PORT $FRONTEND_PORT; do
    for pid in $(ss -ltnpH "sport = :$port" | grep -o 'pid=[0-9]*' | cut -d= -f2 | sort -u); do kill "$pid" 2>/dev/null || true; done
    for _ in $(seq 40); do [ -z "$(ss -ltnH "sport = :$port")" ] && break; sleep 0.25; done
  done
}

wait_for() {
  for _ in $(seq 60); do curl -fsS -o /dev/null "$1" 2>/dev/null && return 0; sleep 0.5; done
  echo "[DEMO] $1 tidak merespons; lihat $LOGS" >&2; exit 1
}

start() {
  stop
  [ -f "$WEB/index.html" ] || "$0" build
  # DOTENV_CONFIG_PATH=/dev/null: backend/.env (database dev, token worker asli, dataset model) tidak dibaca sama sekali.
  # Rahasia dibuat acak setiap start; token login lama ikut tidak berlaku.
  # Redirect di subshell (bukan hanya di perintahnya): proses latar tidak boleh memegang stdout pemanggil, mis. `./serve.sh restart | tail`.
  (cd "$APP_DIR/backend" && DOTENV_CONFIG_PATH=/dev/null NODE_ENV=development PORT=$BACKEND_PORT DATABASE_URL="$DEMO_DATABASE_URL" \
    MEDIA_STORAGE_PATH="$OUT_DIR/media" JWT_SECRET="$(openssl rand -hex 32)" JWT_EXPIRES_IN=8h CORS_ORIGIN="http://localhost:$FRONTEND_PORT" \
    WHATSAPP_WORKER_TOKEN="$(openssl rand -hex 32)" exec nohup npx tsx src/server.ts) >"$LOGS/backend.log" 2>&1 </dev/null &
  echo $! >"$LOGS/backend.pid"
  (cd "$APP_DIR/frontend" && exec nohup npx vite preview --outDir "$WEB" --port $FRONTEND_PORT --strictPort) >"$LOGS/frontend.log" 2>&1 </dev/null &
  echo $! >"$LOGS/frontend.pid"
  wait_for "http://localhost:$BACKEND_PORT/health"
  wait_for "http://localhost:$FRONTEND_PORT/"
  echo "[DEMO] aplikasi demo: http://localhost:$FRONTEND_PORT (API :$BACKEND_PORT)"
}

case "${1:-start}" in
  # VITE_* dari env menimpa frontend/.env: model skrining eksperimen dimatikan, API mengarah ke backend demo.
  build) (cd "$APP_DIR/frontend" && VITE_API_BASE_URL="http://localhost:$BACKEND_PORT/api/v1" VITE_SCREENING_ENABLED=false npx vite build --outDir "$WEB" --emptyOutDir) ;;
  start) start ;;
  stop) stop ;;
  restart) start ;;
  *) sed -n '2,4p' "$0"; exit 1 ;;
esac
