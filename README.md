# DNC · Gestión de ventas y control de inventario de pantallas

Sistema web para la **tienda DNC, sucursal Sucre (Bolivia)**: catálogo de pantallas para
dispositivos móviles, ventas, compras, inventario por almacén y usuarios con roles.

- **Backend:** NestJS + TypeORM + PostgreSQL (API REST con Swagger, JWT).
- **Frontend:** Vue 3 + Vite + PrimeVue (tema neón).
- **App Android:** el mismo frontend empaquetado con Capacitor (`bo.dnc.sucre`).

## Módulos

| Módulo | Alcance |
| --- | --- |
| Catálogo | Pantallas por marca, modelo, calidad y categoría, con precio y foto. |
| Ventas | Registro de ventas por sucursal, con detalle y factura imprimible. |
| Compras | Ingreso de mercadería desde proveedores, con detalle y costo unitario. |
| Inventario | Stock por pantalla en la tienda DNC de Sucre. |
| Usuarios | Roles ADMIN, VENDEDOR y CLIENTE sobre la API. |

## Estructura

```
.
├── backend_dnc/                  API NestJS (puerto 3000)
├── frontend_dnc/                 Aplicación Vue (puerto 5173)
├── base_datos_dnc_pantallas.sql  Esquema + datos de la sucursal Sucre (PostgreSQL)
├── datos_nexus_display.sql       Datos de demostración antiguos (multi-sucursal, opcional)
├── COMANDOS.md                   Arranque, APK y apagado: comandos listos para copiar
├── README_APP_MOVIL.md           App Android: build, firma, instalación y problemas
└── GUIA_APP_MOVIL_DNC.md         Guía paso a paso para empaquetar el frontend como app
```

## Puesta en marcha

### 1. Base de datos

En DBeaver, conectado a `postgres` como superusuario:

```sql
CREATE ROLE usr_dnc_pantallas WITH LOGIN PASSWORD 'DncPantallas2026';
CREATE DATABASE dnc_pantallas OWNER usr_dnc_pantallas ENCODING 'UTF8';
```

Después, conectado a `dnc_pantallas`, ejecuta el archivo `base_datos_dnc_pantallas.sql` completo
(Alt + X). Crea las tablas y carga la tienda DNC de Sucre con catálogo, stock, usuarios y un par
de movimientos de ejemplo.

Usuarios creados (contraseña `123456`):

| Usuario | Rol | Uso |
| --- | --- | --- |
| `admin` | ADMIN | Catálogo, compras, inventario y usuarios |
| `vendedor` | VENDEDOR | Ventas de la sucursal Sucre |
| `cliente` | CLIENTE | Compra en el catálogo |

### 2. Backend

```bash
cd backend_dnc
npm install
```

`.env` (copiar de `.env.sample` y quitar la primera línea `[TEMPLATE]`):

```
PORT=3000
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=usr_dnc_pantallas
DB_PASSWORD=DncPantallas2026
DB_NAME=dnc_pantallas
JWT_TOKEN=cambia_esta_clave_por_una_larga_y_privada
JWT_TOKEN_EXPIRATION=30m
```

```bash
npm run start:dev      # desarrollo, con recarga
npm run build          # compilar a dist/
node dist/main         # ejecutar lo compilado
```

La API queda en `http://localhost:3000/api/v1/` y Swagger en `http://localhost:3000/api`.

### 3. Frontend

```bash
cd frontend_dnc
npm install
```

`.env`:

```
VITE_BASE_URL_ENDPOINT=http://127.0.0.1:3000/api/v1/
```

```bash
npm run dev
```

Aplicación en `http://localhost:5173`.

## Notas

- `synchronize: true` en TypeORM ajusta las tablas al arrancar; para producción conviene migraciones.
- El backend habilita CORS para todos los orígenes: al probar desde un teléfono o emulador, apunta
  `VITE_BASE_URL_ENDPOINT` a la IP de la computadora (por ejemplo `http://192.168.1.50:3000/api/v1/`).
- La app móvil se arma con Capacitor: ver **README_APP_MOVIL.md** (resumen práctico) y
  **GUIA_APP_MOVIL_DNC.md** (paso a paso desde cero).
- Comandos de arranque, compilación del APK y apagado: **COMANDOS.md**.
