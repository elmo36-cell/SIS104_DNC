# DNC · Aplicación móvil (Android)

App Android de la tienda **DNC Sucre**, empaquetada con **Capacitor** sobre el mismo frontend
Vue 3 + Vite que se usa en el navegador. No es un proyecto aparte: la app carga los archivos
compilados de `frontend_dnc/dist` dentro de un WebView y consume la API NestJS por la red local.

| Dato | Valor |
|---|---|
| Nombre visible | **DNC** |
| `applicationId` / paquete | `bo.dnc.sucre` |
| Versión | `versionCode 1` · `versionName 1.0` |
| Nombre en `capacitor.config.ts` | `appName: 'DNC'` |
| API que consume | `http://<IP-de-la-PC>:3000/api/v1/` |
| Firma de release | `CN=DNC Sucre, OU=TI, O=DNC, L=Sucre, ST=Chuquisaca, C=BO` |
| APK generado | `frontend_dnc/android/app/build/outputs/apk/release/app-release.apk` |

La app **no funciona sola**: necesita la API y PostgreSQL encendidos en la computadora y que el
teléfono esté en la misma red (Wi-Fi o punto de acceso de la PC).

---

## 1. Requisitos

- Node.js y npm (el proyecto usa npm, no requiere bun ni Docker).
- Android Studio o, como mínimo, el SDK de Android con `platform-tools` y `build-tools`.
- JDK: usar el de Android Studio (`...\Android Studio\jbr`). El JDK 27 del sistema falla al
  compilar (`jlink` / `core-for-system-modules.jar`).
- PostgreSQL 18 nativo corriendo en `localhost:5432` (base `dnc_pantallas`, usuario
  `usr_dnc_pantallas`). Docker es opcional: `docker-compose.yml` es una ruta alternativa que
  publica la base en `5433`.

---

## 2. Encender el backend antes de abrir la app

```bash
# base de datos (servicio de Windows, requiere administrador)
net start postgresql-x64-18

# API
cd /d/sis257/nest_Dnc/backend_dnc && PORT=3000 NODE_OPTIONS= node dist/main
```

Verificar que responde en la IP de la PC (no solo en localhost):

```bash
curl -s -o /dev/null -w "%{http_code}\n" http://<IP-de-la-PC>:3000/api/v1/
# 200 = accesible · 000 = la API está apagada o atada a loopback
```

Si se inicia la API desde una terminal de Freebuff, `NODE_OPTIONS=` y `PORT=3000` son
obligatorios: ese entorno inyecta un preload que deja el servidor solo en `127.0.0.1`.

---

## 3. Apuntar la app a la IP correcta

La URL de la API queda **compilada dentro del APK** (variable `VITE_BASE_URL_ENDPOINT`).
Se toma de `frontend_dnc/.env.production`:

```
VITE_BASE_URL_ENDPOINT=http://10.86.76.161:3000/api/v1/
```

Si cambia la red, la IP o el router entrega otra dirección por DHCP, hay que editar ese archivo
y **recompilar**. Para evitarlo, reservar la IP en el router o usar el punto de acceso de la PC
(`192.168.137.1`, fija).

---

## 4. Compilar el APK firmado

```bash
cd /d/sis257/nest_Dnc/frontend_dnc
npm run build
npx cap copy android
cd android
JAVA_HOME="/c/Program Files/Android/Android Studio/jbr" ./gradlew assembleRelease
```

Salida: `frontend_dnc/android/app/build/outputs/apk/release/app-release.apk`.

La firma se toma de `~/.dnc/keystore.properties` (fuera del repositorio) y del keystore
`frontend_dnc/android/dnc-release.keystore`, ambos excluidos por `.gitignore`. Si se pierde el
keystore, las actualizaciones no se podrán instalar encima de la app ya instalada.

Comprobar el paquete antes de distribuir:

```bash
"$LOCALAPPDATA/Android/Sdk/build-tools/36.0.0/aapt2.exe" dump badging \
  android/app/build/outputs/apk/release/app-release.apk | grep -E "package:|application-label:"
# application-label:'DNC'  ·  package: name='bo.dnc.sucre' versionCode='1'
```

---

## 5. Instalar en el teléfono

Con depuración USB activa:

```bash
"$LOCALAPPDATA/Android/Sdk/platform-tools/adb.exe" install -r \
  "/d/sis257/nest_Dnc/frontend_dnc/android/app/build/outputs/apk/release/app-release.apk"

"$LOCALAPPDATA/Android/Sdk/platform-tools/adb.exe" shell monkey \
  -p bo.dnc.sucre -c android.intent.category.LAUNCHER 1
```

Alternativa: copiar el `.apk` al teléfono e instalarlo desde Archivos, habilitando
"Instalar apps desconocidas" para esa aplicación.

---

## 6. Problemas frecuentes

| Síntoma | Causa y solución |
|---|---|
| "La app puede contener un virus" al instalar | Aviso normal de Google Play Protect para apps firmadas fuera de Play Store. Tocar **Más detalles → Instalar de todas formas**, o instalar por `adb`. Solo desaparece publicando en Play Store. |
| La app abre pero no carga datos | La API está apagada, atada a `127.0.0.1`, o la URL del APK apunta a otra IP. Verificar con el `curl` del punto 2. |
| El teléfono no conecta aunque el `curl` local dé 200 | Firewall de Windows: la regla `DNC API 3000` cubre solo perfiles Dominio/Privado y la Wi-Fi suele estar como Pública. Ejecutar como administrador: `netsh advfirewall firewall set rule name="DNC API 3000" new profile=any`. |
| Red compartida (universidad, hotel) y nada conecta | Esa red puede aislar clientes entre sí. Usar el punto de acceso móvil de la PC. |
| Error de Gradle con `jlink` | Se está usando el JDK 27 del sistema. Compilar con `JAVA_HOME` apuntando al JBR de Android Studio. |
| Gradle falla con "SigningConfig release is missing required property storeFile" | Falta `~/.dnc/keystore.properties` con `storeFile`, `storePassword`, `keyAlias` y `keyPassword`. |

---

## 7. Qué se versiona y qué no

Se sube: `frontend_dnc/src`, `android/app/src/main` (manifiesto, `res/values/strings.xml`,
íconos), `capacitor.config.ts`, `package.json`, `.env.sample`, los `.sql` y la documentación.

No se sube: `node_modules`, `dist`, `android/app/build`, `android/.gradle`, assets generados
(`android/app/src/main/assets/public`), `.env` / `.env.production`, keystores y credenciales.
Después de clonar hay que correr `npm install` y `npx cap copy android` antes de compilar.

Guía extensa, paso a paso, desde cero: **[GUIA_APP_MOVIL_DNC.md](GUIA_APP_MOVIL_DNC.md)**.
