# ============================================================================
#  FRONTEND DNC · Vue 3 + Vite
#  Etapa 1 compila con node; etapa 2 sirve los archivos estáticos con nginx.
# ============================================================================

# --- Etapa 1: build de la aplicación ---------------------------------------
FROM node:22-bookworm-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# La URL de la API se fija al compilar (Vite la incrusta en el bundle).
# Por defecto queda relativa: nginx hace de proxy hacia el contenedor backend.
ARG VITE_BASE_URL_ENDPOINT=/api/v1/
ENV VITE_BASE_URL_ENDPOINT=$VITE_BASE_URL_ENDPOINT

# Licencia de PrimeUI (opcional). Se pasa como build-arg o desde el .env raíz.
ARG VITE_PRIMEUI_LICENSE=
ENV VITE_PRIMEUI_LICENSE=$VITE_PRIMEUI_LICENSE

RUN npm run build


# --- Etapa 2: servidor web --------------------------------------------------
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
