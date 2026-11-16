FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci
COPY backend backend
COPY frontend frontend
# Vite menanam nilai ini ke bundle saat build.
ARG VITE_API_BASE_URL
ARG VITE_GOOGLE_CLIENT_ID
RUN npm run build

# shortcut: image api memuat devDependencies (dibutuhkan sequelize-cli untuk migration), pisahkan bila ukuran image jadi masalah.
FROM build AS api
# Worker skrining (Whisper + SVM): Python, ffmpeg (decode webm), libgomp (onnxruntime). Model SVM/ONNX di-mount ke /Model.
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-venv ffmpeg libgomp1 \
  && rm -rf /var/lib/apt/lists/*
COPY screening /app/screening

RUN python3 -m venv /app/screening/.venv \
    && /app/screening/.venv/bin/python -m pip install \
       --no-cache-dir --upgrade pip \
    && /app/screening/.venv/bin/python -m pip install \
       --no-cache-dir \
       --index-url https://pypi.org/simple \
       --extra-index-url https://download.pytorch.org/whl/cpu \
       "torch==2.11.0+cpu" \
       "torchvision==0.26.0+cpu" \
    && /app/screening/.venv/bin/python -m pip install \
       --no-cache-dir \
       -r /app/screening/requirements.txt \
    && /app/screening/.venv/bin/python -m pip check \
    && /app/screening/.venv/bin/python -c \
       "import torch; import torchvision; assert torch.version.cuda is None; print(torch.__version__, torchvision.__version__)"

# Cache model Whisper (diunduh sekali saat pertama dipakai) harus bisa ditulis user node.
ENV HF_HOME=/hf-cache
RUN mkdir -p /media /hf-cache && chown node:node /media /hf-cache
USER node
WORKDIR /app/backend
EXPOSE 4000
CMD ["node", "dist/src/server.js"]

FROM caddy:2-alpine AS web
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/frontend/dist /srv

# Chromium dari Debian, bukan unduhan Puppeteer, agar library sistem yang dibutuhkannya ikut terpasang.
FROM node:22-bookworm-slim AS whatsapp
RUN apt-get update && apt-get install -y --no-install-recommends chromium fonts-liberation && rm -rf /var/lib/apt/lists/*
ENV PUPPETEER_SKIP_DOWNLOAD=true PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium
WORKDIR /app
COPY whatsapp-worker/package.json whatsapp-worker/package-lock.json whatsapp-worker/patch-whatsapp-web.mjs ./
RUN npm ci --omit=dev
COPY whatsapp-worker/*.mjs ./
# whatsapp-web.js menulis .wwebjs_cache di folder kerja.
RUN mkdir -p /session && chown node:node /session /app
USER node
CMD ["node", "worker.mjs"]
