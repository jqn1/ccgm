# Catálogo digital — Biblioteca Centro Cultural Villa Alemana

Aplicación web con **catálogo público** (búsqueda, filtros y fichas con
disponibilidad) y **panel de gestión** (alta, edición y baja de ejemplares) para
la biblioteca del Centro Cultural Villa Alemana. Proyecto Capstone UAI 2026.

- Stack: Next.js 16 (App Router) · TypeScript · Tailwind v4 · shadcn/ui ·
  PostgreSQL + Drizzle ORM · Docker · sharp
- Costo de operación: **$0/mes** (Oracle Cloud Always Free + Caddy para HTTPS)
- Escáner de ISBN por cámara en el navegador (ZXing-WASM), con alternativas
  manuales para fanzines y códigos dañados
- Autocompletado por ISBN con Google Books y Open Library
- Datos propios, exportables (CSV/JSON) y respaldo con `pg_dump`

Documentos relacionados: [`PLAN.md`](./PLAN.md) (plan de implementación) y
[`MANUAL.md`](./MANUAL.md) (manual de uso del panel para el equipo gestor).

## Requisitos

- Node.js 20.9+ (probado con 22)
- pnpm 9+ (probado con 11)
- Docker + Docker Compose (para PostgreSQL local)

## Puesta en marcha (desarrollo)

```bash
# 1. Dependencias
pnpm install

# 2. Variables de entorno (ya viene un .env.local de desarrollo)
cp .env.example .env.local   # solo si no existe

# 3. Base de datos
docker compose up -d         # levanta PostgreSQL en localhost:5432
pnpm db:migrate              # aplica migraciones
pnpm db:seed                 # carga 75 ejemplares de ejemplo con portadas

# 4. Aplicación
pnpm dev                     # http://localhost:3000
```

Credenciales de desarrollo del panel (`http://localhost:3000/admin`):

- Usuario: `admin`
- Contraseña: `ccva2026`

Para cambiar la contraseña:

```bash
pnpm tsx scripts/hash-password.ts "mi-nueva-clave"
# copiar el hash resultante en ADMIN_PASSWORD_HASH de .env.local
```

### Cargar la colección real

El seed carga datos de ejemplo (`pnpm db:reset` los regenera). Los 50 libros
traen su **portada real desde Open Library** (solo quedan con portada diseñada
los que no tienen imagen allí, como `Poema de Chile`, y todos los fanzines,
que son publicaciones ficticias). Para cargar la colección real: entra al
panel y usa **Nuevo ejemplar** (escaneando el ISBN), o importa los datos
directamente a PostgreSQL respetando el esquema de `src/lib/schema.ts`.

> Si regeneras el seed y sigues viendo portadas antiguas, haz un *hard
> refresh* en el navegador (`Cmd+Shift+R` / `Ctrl+Shift+R`): las imágenes se
> cachean por un año con `immutable` para que el catálogo cargue rápido.

## Scripts

| Comando | Qué hace |
|---|---|
| `pnpm dev` | Servidor de desarrollo |
| `pnpm build` / `pnpm start` | Build y arranque de producción (local) |
| `pnpm lint` / `pnpm typecheck` | ESLint y TypeScript |
| `pnpm test` | Tests unitarios (Vitest) |
| `pnpm e2e` | Tests end-to-end (Playwright, requiere `pnpm dev` y la BD) |
| `pnpm db:migrate` / `pnpm db:generate` | Migraciones Drizzle |
| `pnpm db:seed` / `pnpm db:reset` | Datos de ejemplo |
| `pnpm db:studio` | Explorador visual de la base |
| `pnpm wasm:copy` | Copia el WASM del escáner a `public/zxing` (postinstall) |
| `./scripts/backup.sh [--prod]` | Respaldo de la base (SQL) y de las portadas, con rotación |

## Estructura

```
src/
  app/
    (public)/            # catálogo público: / y /libro/[code]
    admin/               # panel: login + (panel) protegido
    api/                 # isbn, visits, export csv/json
    uploads/[...path]/   # sirve las portadas desde UPLOAD_DIR
  components/            # ui (shadcn), catalog, admin
  lib/                   # db, schema, auth, isbn, items, covers…
  tests/                 # unitarios (Vitest) y e2e (Playwright)
drizzle/                 # migraciones SQL
scripts/                 # seed, hash de contraseña, copia WASM, backup
data/uploads/            # portadas (ignoradas por git)
```

## Deploy (Docker + Caddy en Oracle Cloud)

Requisitos: una VM en Oracle Cloud Always Free (Ubuntu, 1 GB RAM sirve),
puertos 80 y 443 abiertos y un dominio o subdominio apuntando a la IP.

```bash
# En el servidor
git clone <repo> && cd ccgm
cp .env.production.example .env.production   # completar valores (ver abajo)

# 1. Levantar base de datos y aplicar migraciones (servicio "migrate")
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build db
docker compose -f docker-compose.prod.yml --env-file .env.production run --rm migrate

# 2. Levantar app + Caddy (HTTPS automático)
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build

# Opcional: cargar datos de ejemplo
docker compose -f docker-compose.prod.yml --env-file .env.production run --rm migrate pnpm db:seed
```

`.env.production` necesita:

- `DOMAIN` (ej. `catalogo.midominio.cl`; Caddy emite el certificado HTTPS solo)
- `POSTGRES_PASSWORD` (clave nueva)
- `ADMIN_USER` y `ADMIN_PASSWORD_HASH` (generado con `scripts/hash-password.ts`)
- `SESSION_SECRET` (`openssl rand -hex 32`)

Notas:

- Las portadas viven en el volumen `ccva-uploads`; la base en `ccva-db-data`.
- Respaldo: `./scripts/backup.sh --prod /var/backups/ccva` (base + portadas). Programarlo con cron
  y definir `BACKUP_COPY_CMD` para copiarlo fuera del servidor (ver el encabezado del script).
- La cámara del escáner requiere HTTPS, que Caddy entrega automáticamente.

## Privacidad y datos

- El catálogo público no pide cuentas ni datos personales.
- El panel usa una cuenta compartida del equipo gestor (cookie firmada).
- Se registra un conteo anónimo de visitas para medir adopción (KPI 3).
- Los datos son propios y exportables en todo momento (CSV/JSON/pg_dump).
