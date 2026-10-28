# Dipakai db.sh dan serve.sh. Kredensial MySQL dipinjam dari backend/.env; hanya nama database yang diganti ke kalbu_demo,
# jadi database dev (berisi data dosen asli) tidak pernah disentuh alat demo.
DEMO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(dirname "$DEMO_DIR")"
OUT_DIR="$DEMO_DIR/out"
DEMO_DB=kalbu_demo
BACKEND_PORT=4100
FRONTEND_PORT=5173

base_url=$(grep '^DATABASE_URL=' "$APP_DIR/backend/.env" | cut -d= -f2-)
[ -n "$base_url" ] || { echo "[DEMO] DATABASE_URL tidak ditemukan di backend/.env" >&2; exit 1; }
DEMO_DATABASE_URL=$(node -e 'const u = new URL(process.argv[1]); u.pathname = "/" + process.argv[2]; console.log(u.href)' "$base_url" "$DEMO_DB")
read -r MYSQL_USER MYSQL_HOST MYSQL_PORT < <(node -e 'const u = new URL(process.argv[1]); console.log(decodeURIComponent(u.username), u.hostname, u.port || 3306)' "$base_url")
MYSQL_PWD=$(node -e 'console.log(decodeURIComponent(new URL(process.argv[1]).password))' "$base_url")
export MYSQL_PWD
unset base_url

demo_mysql() { mysql -h "$MYSQL_HOST" -P "$MYSQL_PORT" -u "$MYSQL_USER" "$@"; }
