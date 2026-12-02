#!/usr/bin/env bash
# ============================================================================
#  DNC · arranque completo en un solo comando
#
#  Hace, en orden:
#    1. Abre Docker Desktop si hace falta y levanta el contenedor dnc_postgres.
#    2. Arranca el backend NestJS en segundo plano con las variables correctas
#       (Postgres del contenedor en 127.0.0.1:5433, API en el puerto 3000).
#    3. Detecta sola la IPv4 de la Wi-Fi y reescribe
#       frontend_dnc/.env.production (no toca el .env normal).
#    4. Recompila el frontend, sincroniza Capacitor y genera el APK release
#       firmado con el JDK 21.
#    5. Si hay un teléfono conectado por USB, instala el APK.
#
#  Uso, desde la raíz del proyecto (Git Bash):
#      ./arrancar-dnc.sh
#      bash arrancar-dnc.sh        # si no tiene permiso de ejecución
#
#  Para detener el backend:  kill "$(cat logs/backend.pid)"
# ============================================================================

set -Eeuo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
FRONTEND="$RAIZ/frontend_dnc"
BACKEND="$RAIZ/backend_dnc"
LOGS="$RAIZ/logs"
PUERTO=3000
CONTENEDOR=dnc_postgres
JDK_21="${JDK_21:-$HOME/.jdks/jbr-21.0.11}"

mkdir -p "$LOGS"

paso()  { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }
ok()    { printf '\033[1;32m  OK  %s\033[0m\n' "$*"; }
aviso() { printf '\033[1;33m  !!  %s\033[0m\n' "$*"; }
error() { printf '\033[1;31m  XX  %s\033[0m\n' "$*" >&2; }

trap 'error "Falló la línea $LINENO. Revisa el mensaje de arriba."' ERR

# ---------------------------------------------------------------------------
# 1 · Docker + PostgreSQL
# ---------------------------------------------------------------------------
paso "1/5 · Docker y PostgreSQL"

if ! docker info >/dev/null 2>&1; then
  aviso "Docker no está corriendo; intento abrir Docker Desktop..."
  for ruta in \
    "/c/Program Files/Docker/Docker/Docker Desktop.exe" \
    "${LOCALAPPDATA:-}/Docker/Docker Desktop.exe"; do
    if [ -f "$ruta" ]; then
      "$ruta" >/dev/null 2>&1 &
      break
    fi
  done

  for _ in $(seq 1 60); do
    docker info >/dev/null 2>&1 && break
    sleep 2
  done
  if ! docker info >/dev/null 2>&1; then
    error "Docker no arrancó en 2 minutos. Ábrelo a mano y vuelve a correr el script."
    exit 1
  fi
fi
ok "Docker está corriendo"

cd "$RAIZ"
docker compose up -d db

printf '  Esperando a %s ' "$CONTENEDOR"
ESTADO=""
for _ in $(seq 1 60); do
  ESTADO="$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$CONTENEDOR" 2>/dev/null || echo desconocido)"
  [ "$ESTADO" = "healthy" ] && break
  printf '.'
  sleep 2
done
echo
if [ "$ESTADO" != "healthy" ]; then
  error "$CONTENEDOR quedó en estado '$ESTADO'. Últimas líneas del contenedor:"
  docker logs --tail 30 "$CONTENEDOR" || true
  exit 1
fi
ok "$CONTENEDOR healthy · Postgres en localhost:5433 (dnc_pantallas)"

# ---------------------------------------------------------------------------
# 2 · Backend NestJS
# ---------------------------------------------------------------------------
paso "2/5 · Backend NestJS en el puerto $PUERTO"

BACKEND_NUEVO=0
if curl -fsS --max-time 3 -o /dev/null "http://127.0.0.1:$PUERTO/api/v1/pantallas"; then
  ok "Ya hay un backend respondiendo en :$PUERTO; lo reutilizo"
else
  cd "$BACKEND"
  [ -d node_modules ] || npm install

  DB_HOST=127.0.0.1 \
  DB_PORT=5433 \
  DB_USERNAME=usr_dnc_pantallas \
  DB_PASSWORD=DncPantallas2026 \
  DB_NAME=dnc_pantallas \
  PORT="$PUERTO" \
  nohup npm run start:dev > "$LOGS/backend.log" 2>&1 &
  echo $! > "$LOGS/backend.pid"
  BACKEND_NUEVO=1

  LISTO=0
  printf '  Compilando y arrancando la API '
  for _ in $(seq 1 90); do
    if curl -fsS --max-time 2 -o /dev/null "http://127.0.0.1:$PUERTO/api/v1/pantallas"; then
      LISTO=1
      break
    fi
    printf '.'
    sleep 1
  done
  echo
  if [ "$LISTO" != "1" ]; then
    error "La API no respondió. Últimas líneas de $LOGS/backend.log:"
    tail -n 30 "$LOGS/backend.log" || true
    exit 1
  fi
  ok "API arriba · log en logs/backend.log · PID $(cat "$LOGS/backend.pid")"
fi

# ---------------------------------------------------------------------------
# 3 · IP de la Wi-Fi automática
# ---------------------------------------------------------------------------
paso "3/5 · Detectando la IP de la Wi-Fi"

detectar_ip_wifi() {
  local ip=""

  if command -v powershell.exe >/dev/null 2>&1; then
    ip="$(powershell.exe -NoProfile -Command 'Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceAlias -match "Wi-Fi|WiFi|WLAN|Inal[aá]mbrica" -and $_.IPAddress -match "^(192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.)" } | Select-Object -First 1 -ExpandProperty IPAddress' 2>/dev/null | tr -d '\r[:space:]')"
  fi

  if ! [[ "$ip" =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]]; then
    # Respaldo: parsear ipconfig (sirve con Windows en español o inglés).
    ip="$(ipconfig 2>/dev/null | tr -d '\r' | awk '
      /Wi-Fi|WiFi|WLAN|Inal[aá]mbrica/ { wifi = 1 }
      wifi && /IPv4/ {
        for (i = 1; i <= NF; i++)
          if ($i ~ /^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$/ && $i !~ /^127\./) { print $i; exit }
      }')"
  fi

  printf '%s' "$ip"
}

IP_WIFI="$(detectar_ip_wifi)"
if ! [[ "$IP_WIFI" =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]]; then
  error "No pude detectar la IPv4 de la Wi-Fi. Comprueba que estés conectado a la red y vuelve a intentar."
  exit 1
fi

URL_API="http://$IP_WIFI:$PUERTO/api/v1/"
ARCHIVO_ENV="$FRONTEND/.env.production"
touch "$ARCHIVO_ENV"
if grep -q '^VITE_BASE_URL_ENDPOINT=' "$ARCHIVO_ENV"; then
  sed -i.bak "s|^VITE_BASE_URL_ENDPOINT=.*|VITE_BASE_URL_ENDPOINT=$URL_API|" "$ARCHIVO_ENV"
  rm -f "$ARCHIVO_ENV.bak"
else
  printf 'VITE_BASE_URL_ENDPOINT=%s\n' "$URL_API" >> "$ARCHIVO_ENV"
fi

ok "IP Wi-Fi detectada: $IP_WIFI"
ok "Endpoint del APK:  $URL_API"

# ---------------------------------------------------------------------------
# 4 · Frontend + APK release
# ---------------------------------------------------------------------------
paso "4/5 · Compilando el frontend y el APK release"

cd "$FRONTEND"
[ -d node_modules ] || npm install
npm run build
npx cap sync android

if [ -x "$JDK_21/bin/java" ]; then
  export JAVA_HOME="$JDK_21"
  export PATH="$JAVA_HOME/bin:$PATH"
  ok "Usando JDK 21 ($JAVA_HOME)"
else
  aviso "No encontré $JDK_21; uso JAVA_HOME actual (Gradle necesita JDK 21)."
fi

cd "$FRONTEND/android"
./gradlew assembleRelease --no-daemon

APK="$FRONTEND/android/app/build/outputs/apk/release/app-release.apk"
if [ ! -f "$APK" ]; then
  error "Gradle terminó pero no encuentro $APK"
  exit 1
fi
ok "APK listo: $APK ($(du -h "$APK" | cut -f1))"

# ---------------------------------------------------------------------------
# 5 · Instalación opcional en el teléfono
# ---------------------------------------------------------------------------
paso "5/5 · Instalación en el teléfono"

ADB=""
if command -v adb >/dev/null 2>&1; then
  ADB="$(command -v adb)"
elif [ -x "${LOCALAPPDATA:-}/Android/Sdk/platform-tools/adb.exe" ]; then
  ADB="${LOCALAPPDATA}/Android/Sdk/platform-tools/adb.exe"
fi

if [ -z "$ADB" ]; then
  aviso "No encontré adb. Instala el APK a mano."
else
  DISPOSITIVOS="$("$ADB" devices | awk 'NR > 1 && $2 == "device" { print $1 }')"
  if [ -z "$DISPOSITIVOS" ]; then
    aviso "No hay ningún teléfono conectado por USB (adb devices vacío)."
  else
    "$ADB" install -r "$APK"
    ok "APK instalado en: $(echo "$DISPOSITIVOS" | tr '\n' ' ')"
  fi
fi

# ---------------------------------------------------------------------------
# Resumen
# ---------------------------------------------------------------------------
printf '\n\033[1;32mTodo listo.\033[0m\n'
printf '  API:      http://%s:%s/api/v1/   (Swagger: http://%s:%s/api)\n' "$IP_WIFI" "$PUERTO" "$IP_WIFI" "$PUERTO"
printf '  APK:      %s\n' "$APK"
printf '  Login:    admin / 123456\n'
if [ "$BACKEND_NUEVO" = "1" ]; then
  printf '  Backend:  logs/backend.log   (detener: kill "$(cat logs/backend.pid)")\n'
else
  printf '  Backend:  ya estaba encendido antes del script; no lo reinicié\n'
fi
printf '\n'
aviso "Si el teléfono no conecta, abre el puerto $PUERTO entrante en el Firewall de Windows:"
printf '      Win+R -> wf.msc -> Reglas de entrada -> Nueva regla -> Puerto -> TCP -> %s -> Permitir (los 3 perfiles)\n' "$PUERTO"
