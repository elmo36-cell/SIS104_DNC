# ============================================================================
#  API DNC · NestJS + TypeORM
#  Imagen base node (Debian slim): bcrypt trae binarios precompilados para
#  glibc, así que no hace falta compilar módulos nativos.
# ============================================================================

# --- Etapa 1: compilo TypeScript a JavaScript -------------------------------
FROM node:22-bookworm-slim AS build
WORKDIR /app

# Copio primero los manifiestos para aprovechar la caché de capas: si no cambian
# las dependencias, Docker no vuelve a instalarlas.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build


# --- Etapa 2: imagen final, solo lo necesario para ejecutar -----------------
FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build /app/dist ./dist

EXPOSE 3000
CMD ["node", "dist/main.js"]
