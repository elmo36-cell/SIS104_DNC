# DNC · Comandos para dejar todo funcionando

Guía de referencia rápida. Todos los comandos van en **Git Bash** desde `D:\sis257\nest_Dnc`
salvo los que se indiquen como administrador (cmd/PowerShell elevado).

---

## 0. Primera vez en una PC nueva

```bash
# dependencias
cd /d/sis257/nest_Dnc/frontend_dnc && npm install
cd /d/sis257/nest_Dnc/backend_dnc  && npm install

# variables de entorno (borrar la primera línea "[TEMPLATE]" del sample)
cd /d/sis257/nest_Dnc/backend_dnc  && cp .env.sample .env
cd /d/sis257/nest_Dnc/frontend_dnc && cp .env.sample .env
# para el APK, crear .env.production con la IP de la PC:
#   VITE_BASE_URL_ENDPOINT=http://<IP>:3000/api/v1/
```

Base de datos (una sola vez, en DBeaver conectado a `postgres` como superusuario):

```sql
CREATE ROLE usr_dnc_pantallas WITH LOGIN PASSWORD 'DncPantallas2026';
CREATE DATABASE dnc_pantallas OWNER usr_dnc_pantallas ENCODING 'UTF8';
```

Después, conectado a `dnc_pantallas`, ejecutar completo `base_datos_dnc_pantallas.sql`
(crea tablas, catálogo, stock y los usuarios `admin` / `vendedor` / `cliente`, clave `123456`).

---

## 1. Arranque diario

```bash
# base de datos (servicio de Windows)
net start postgresql-x64-18

# API: tiene que quedar escuchando en 0.0.0.0:3000
cd /d/sis257/nest_Dnc/backend_dnc && PORT=3000 NODE_OPTIONS= node dist/main
```

Si cambiaste el código del backend, compilar antes:

```bash
cd /d/sis257/nest_Dnc/backend_dnc && npm run build
```

Comprobar que quedó bien (desde la propia PC):

```bash
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3000/api/v1/
curl -s -o /dev/null -w "%{http_code}\n" http://<IP-de-la-PC>:3000/api/v1/pantallas
```

Ambos deben dar `200`. Swagger: `http://<IP-de-la-PC>:3000/api`.

---

## 2. Armar e instalar el APK

```bash
# 1) IP actual de la PC (debe coincidir con .env.production)
ipconfig | grep -A2 "Wi-Fi"

# 2) compilar
cd /d/sis257/nest_Dnc/frontend_dnc
npm run build
npx cap copy android
cd android
JAVA_HOME="/c/Program Files/Android/Android Studio/jbr" ./gradlew assembleRelease

# 3) verificar el paquete
"$LOCALAPPDATA/Android/Sdk/build-tools/36.0.0/aapt2.exe" dump badging \
  app/build/outputs/apk/release/app-release.apk | grep -E "package:|application-label:"

# 4) instalar y abrir en el teléfono (depuración USB activa)
"$LOCALAPPDATA/Android/Sdk/platform-tools/adb.exe" install -r \
  "/d/sis257/nest_Dnc/frontend_dnc/android/app/build/outputs/apk/release/app-release.apk"

"$LOCALAPPDATA/Android/Sdk/platform-tools/adb.exe" shell monkey \
  -p bo.dnc.sucre -c android.intent.category.LAUNCHER 1
```

Usuario de prueba: `admin` / `123456`.

---

## 3. Apagar todo

```bash
taskkill //PID $(netstat -ano | grep LISTENING | grep ":3000[[:space:]]" | awk '{print $NF}' | head -1) //F
net stop postgresql-x64-18
```

---

## 4. Diagnóstico rápido

```bash
# ¿la API está escuchando y en qué dirección?
netstat -ano | grep LISTENING | grep ":3000[[:space:]]"

# ¿responde por la IP de la red (no solo localhost)?
curl -s -o /dev/null -w "%{http_code}\n" http://<IP-de-la-PC>:3000/api/v1/
```

| Síntoma | Causa | Solución |
|---|---|---|
| `EADDRINUSE 0.0.0.0:3000` | ya hay una instancia corriendo | usar la existente o cerrarla con el comando de apagado |
| Responde en `127.0.0.1` pero no por la IP | falta `NODE_OPTIONS=` (preload de Freebuff que ata Node a loopback) | arrancar con `PORT=3000 NODE_OPTIONS= node dist/main` |
| El teléfono no conecta y el `curl` local da 200 | firewall en perfil Público | (admin) `netsh advfirewall firewall set rule name="DNC API 3000" new profile=any` |
| El teléfono conectó ayer y hoy no | cambió la IP por DHCP | ver IP nueva, actualizar `.env.production` y recompilar el APK |
| La app abre sin productos | API apagada o base sin catálogo | encender la API; cargar el catálogo con `base_datos_dnc_pantallas.sql` |
| Login devuelve 400 "La clave debe ser texto" | campo incorrecto | el body usa `{"nombreUsuario":"admin","clave":"123456"}` |
| Gradle falla con `jlink` | está usando el JDK 27 del sistema | compilar con `JAVA_HOME` apuntando al JBR de Android Studio |

---

## 5. Datos y accesos

| Recurso | Valor |
|---|---|
| API | `http://<IP-de-la-PC>:3000/api/v1/` |
| Swagger | `http://<IP-de-la-PC>:3000/api` |
| Base | `dnc_pantallas` en `localhost:5432`, usuario `usr_dnc_pantallas` |
| Usuarios | `admin` / `vendedor` / `cliente` — clave `123456` |
| Paquete Android | `bo.dnc.sucre` |
| APK | `frontend_dnc/android/app/build/outputs/apk/release/app-release.apk` |
