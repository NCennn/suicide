# Runbook deployment VPS (Hostinger, Docker)

Target: satu VPS Ubuntu 26.04 LTS dengan Docker. `docker-compose.yml` menjalankan tiga container:

- `db`: MariaDB, data di volume `kalbu_db`.
- `api`: backend Express, media pasien di volume `kalbu_media`.
- `web`: Caddy, menyajikan frontend, meneruskan `/api/` ke `api`, dan mengurus sertifikat HTTPS otomatis.

Setiap push ke `main` dideploy oleh `.github/workflows/ci-cd.yml`: lint/test/build + build image Docker, lalu SSH ke VPS dan menjalankan `deploy.sh` (build image, migration, `up`).

Ganti `kalbu.example.com` dengan domain Anda. Langkah 1–6 hanya dilakukan sekali. Domain diasumsikan sudah mengarah (record `A`) ke IP VPS; cek dengan `dig +short kalbu.example.com`.

## 1. User deploy dan firewall

Login sebagai root: `ssh root@IP_VPS`.

```bash
adduser deploy
usermod -aG sudo,docker deploy
mkdir -p /home/deploy/.ssh && cp ~/.ssh/authorized_keys /home/deploy/.ssh/ 2>/dev/null
chown -R deploy:deploy /home/deploy/.ssh
ufw allow OpenSSH && ufw allow 80/tcp && ufw allow 443 && ufw enable
```

Jika firewall hPanel (VPS → Security → Firewall) aktif, buka juga port 22, 80, 443. Port database sengaja tidak dipublikasikan oleh compose.

Mulai dari langkah berikutnya, login sebagai `deploy` (`ssh deploy@IP_VPS`).

## 2. Docker

Cek dulu karena template Docker Hostinger sudah memasangnya:

```bash
docker compose version
```

Jika belum ada: `curl -fsSL https://get.docker.com | sudo sh`, lalu logout-login agar grup `docker` berlaku.

## 3. Clone repo

Jika repo private, buat deploy key agar VPS bisa `git fetch`:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/github_deploy -N ""
cat ~/.ssh/github_deploy.pub   # tempel di GitHub → repo → Settings → Deploy keys (read-only)
printf 'Host github.com\n  IdentityFile ~/.ssh/github_deploy\n' >> ~/.ssh/config
```

```bash
sudo mkdir -p /var/www/kalbu && sudo chown deploy:deploy /var/www/kalbu
git clone git@github.com:NCennn/kalbu.git /var/www/kalbu   # atau https:// bila repo publik
cd /var/www/kalbu && git checkout main
```

## 4. Environment

Satu file `/var/www/kalbu/.env` (di-gitignore; `git reset` saat deploy tidak menyentuhnya). Pakai nilai heksadesimal untuk rahasia: karakter seperti `$` atau `@` merusak interpolasi compose dan `DATABASE_URL`.

```bash
DOMAIN=kalbu.example.com
DB_PASSWORD=            # openssl rand -hex 24
JWT_SECRET=             # openssl rand -hex 32
JWT_EXPIRES_IN=1h
MEDIA_MAX_UPLOAD_BYTES=104857600
GOOGLE_CLIENT_ID=       # kosong = login Google nonaktif
WHATSAPP_WORKER_TOKEN=  # kosong = antrean WhatsApp nonaktif; isi openssl rand -hex 32 bila worker dipakai
```

`NODE_ENV`, `PORT`, `DATABASE_URL`, `MEDIA_STORAGE_PATH`, dan `CORS_ORIGIN` diisi oleh `docker-compose.yml`. Jika login Google dipakai, tambahkan `https://kalbu.example.com` ke *Authorized JavaScript origins* di Google Cloud Console.

```bash
chmod 600 .env
```

## 5. Jalankan pertama kali

```bash
cd /var/www/kalbu
bash deploy.sh
# Hanya seeder data produksi. JANGAN db:seed:all (berisi akun demo dengan password publik).
docker compose run --rm api npx sequelize-cli db:seed --seed 20261012000100-dass21-kalbu-v1.cjs
docker compose run --rm api npx sequelize-cli db:seed --seed 20261013000100-articles-kalbu-v1.cjs
docker compose ps
curl https://kalbu.example.com/health
```

Build pertama makan beberapa menit. Caddy mengambil sertifikat Let's Encrypt saat request HTTPS pertama; jika gagal, lihat `docker compose logs web` (biasanya DNS belum mengarah atau port 80/443 tertutup).

Admin pertama: daftar lewat halaman registrasi, lalu:

```bash
docker compose exec db sh -c 'mariadb -ukalbu -p"$MARIADB_PASSWORD" kalbu -e "UPDATE users SET role=\"admin\" WHERE email=\"EMAIL_ANDA\";"'
```

## 6. Hubungkan GitHub Actions

Di laptop, buat kunci khusus CI (tanpa passphrase):

```bash
ssh-keygen -t ed25519 -f ~/.ssh/kalbu_ci -N ""
ssh-copy-id -i ~/.ssh/kalbu_ci.pub deploy@IP_VPS
ssh-keyscan -p 22 IP_VPS            # keluaran ini = VPS_KNOWN_HOSTS
```

GitHub → repo → Settings → Secrets and variables → Actions → *New repository secret*:

| Secret | Isi |
| --- | --- |
| `VPS_HOST` | IP VPS |
| `VPS_USER` | `deploy` |
| `VPS_PORT` | `22` (opsional) |
| `VPS_SSH_KEY` | isi `~/.ssh/kalbu_ci` (kunci privat) |
| `VPS_KNOWN_HOSTS` | keluaran `ssh-keyscan` |

Push ke `main` → tab **Actions** → job `check` lalu `deploy` harus hijau. PR hanya menjalankan `check`.

## Operasional

```bash
docker compose ps                 # status container
docker compose logs -f api        # log backend
docker compose restart api        # setelah mengubah .env
```

Setelah mengubah `DOMAIN` atau `GOOGLE_CLIENT_ID`, jalankan `bash deploy.sh` karena nilainya ditanam ke frontend saat build.

## Worker WhatsApp

Worker belum dibuat container (butuh Chromium dan scan QR). Worker hanya butuh akses HTTPS ke API, jadi bisa tetap berjalan di laptop atau mesin lain: isi `whatsapp-worker/.env` dengan `KALBU_API_URL=https://kalbu.example.com/api/v1`, `KALBU_APP_URL=https://kalbu.example.com`, dan `WHATSAPP_WORKER_TOKEN` yang sama dengan `.env` VPS (lalu `docker compose up -d` di VPS agar api membaca token).

## Backup harian

```bash
mkdir -p ~/backup && crontab -e
# 0 2 * * * cd /var/www/kalbu && docker compose exec -T db sh -c 'mariadb-dump -ukalbu -p"$MARIADB_PASSWORD" kalbu' | gzip > ~/backup/db-$(date +\%a).sql.gz
# 30 2 * * * docker run --rm -v kalbu_media:/m -v ~/backup:/b alpine tar czf /b/media-$(date +\%a).tgz -C /m .
```

Salin `~/backup` ke luar VPS secara berkala; snapshot Hostinger tidak cukup sebagai satu-satunya backup. **Jangan** `docker compose down -v`: flag `-v` menghapus database dan media.

## Rollback

Revert commit bermasalah lalu push ke `main`; pipeline akan mendeploy ulang. Migration yang sudah jalan tidak ikut di-revert: lakukan `docker compose run --rm api npx sequelize-cli db:migrate:undo` manual setelah backup.
