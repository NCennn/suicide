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
RUN mkdir -p /media && chown node:node /media
USER node
WORKDIR /app/backend
EXPOSE 4000
CMD ["node", "dist/src/server.js"]

FROM caddy:2-alpine AS web
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/frontend/dist /srv
