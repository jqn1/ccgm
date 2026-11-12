# Catálogo digital — Biblioteca Centro Cultural Antu Newen

Aplicación web con **catálogo público** (búsqueda, filtros y fichas con
disponibilidad) y **panel de gestión** (alta, edición y baja de ejemplares) para
la biblioteca del Centro Cultural Antu Newen. Proyecto Capstone UAI 2026.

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
- Contraseña: `ccan2026`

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
| `pnpm migrate:bundle` | Empaqueta el migrador en `dist/migrate.mjs` (lo usa la imagen Docker) |
| `sudo ./scripts/setup-swap.sh 2G` | Crea swap en la VM (una sola vez) |
| `node scripts/brand-assets.mjs` | Regenera logo e íconos desde `public/brand/antu-newen-original.jpg` |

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

## Deploy en Netlify + Neon (costo $0)

Opción sin servidor propio: Netlify (plan gratuito) corre la app y Neon
(plan gratuito, 1 GB) guarda la base y las portadas. Al compilar en Netlify
la app se configura sola para ese entorno (`src/lib/runtime.ts`): portadas
en la tabla `covers`, caché en memoria apagada y límites de intentos en la
tabla `rate_limits`.

**1. Base de datos en Neon**

1. Crear una cuenta en [neon.com](https://neon.com) y un proyecto con
   PostgreSQL 16 o superior, región **AWS US East 2 (Ohio)** (la misma que
   las funciones de Netlify por defecto).
2. En *Connect*, copiar dos cadenas de conexión:
   - con **Connection pooling** activado (el host termina en `-pooler`) → `DATABASE_URL`
   - sin pooling (directa) → `DATABASE_URL_UNPOOLED`

**2. Sitio en Netlify**

1. En [app.netlify.com](https://app.netlify.com): *Add new project → Import an
   existing project* → GitHub → este repositorio, rama a publicar.
2. Netlify detecta Next.js y lee `netlify.toml` (no hay que tocar el comando
   de build).
3. En *Site configuration → Environment variables* agregar, con alcance
   **Builds** y **Functions**:

   | Variable | Valor |
   |---|---|
   | `DATABASE_URL` | cadena de Neon con pooler |
   | `DATABASE_URL_UNPOOLED` | cadena directa de Neon |
   | `ADMIN_USER` | usuario del panel |
   | `ADMIN_PASSWORD_HASH` | `pnpm tsx scripts/hash-password.ts "clave-nueva"` |
   | `SESSION_SECRET` | `openssl rand -hex 32` |
   | `SITE_URL` (opcional) | `https://<sitio>.netlify.app` o el dominio propio |

4. *Deploy*. El build aplica las migraciones en Neon y publica el sitio en
   `https://<sitio>.netlify.app`.

**3. Datos de ejemplo (opcional)**, desde este PC, contra Neon:

```bash
COVER_STORAGE=db DATABASE_URL="<cadena directa de Neon>" pnpm db:seed
```

Notas:

- Las portadas se guardan en la base (~40 KB cada una) y la CDN de Netlify
  las cachea: la base casi no se consulta por imágenes.
- Las fotos se reducen en el navegador antes de subirlas; Netlify acepta
  hasta ~6 MB por petición.
- Respaldo: los botones *Exportar CSV/JSON* del panel, o un `pg_dump` con la
  cadena directa de Neon (incluye las portadas). Neon además permite
  restaurar la base a un momento anterior reciente.
- El plan gratuito de Netlify tiene 300 créditos al mes; si se agotan, el
  sitio se pausa hasta el mes siguiente. Para un catálogo de biblioteca
  sobra, pero conviene revisar el uso en *Usage & billing* las primeras semanas.

## Deploy (Docker + Caddy en Oracle Cloud)

Requisitos: una VM en Oracle Cloud Always Free (Ubuntu), puertos 80 y 443
abiertos y un dominio o subdominio apuntando a la IP. Sirve la VM de 1 GB
(`VM.Standard.E2.1.Micro`); si hay cupo, la **Ampere A1** (también gratis,
hasta 4 OCPU y 24 GB) da mucho más margen.

**La imagen no se construye en la VM.** `next build` necesita más de 1 GB de
RAM, así que GitHub Actions (`.github/workflows/docker.yml`) la construye en
cada push a `main` y la publica en `ghcr.io/jqn1/ccgm` (amd64 y arm64).

```bash
# En el servidor (una sola vez)
git clone <repo> && cd ccgm
sudo ./scripts/setup-swap.sh 2G                # colchón de memoria para picos
cp .env.production.example .env.production     # completar valores (ver abajo)

# Si el paquete de GHCR es privado: token con permiso read:packages
echo <TOKEN> | docker login ghcr.io -u <usuario-github> --password-stdin

# Descargar la imagen, migrar la base y levantar todo
docker compose -f docker-compose.prod.yml --env-file .env.production pull
docker compose -f docker-compose.prod.yml --env-file .env.production run --rm migrate
docker compose -f docker-compose.prod.yml --env-file .env.production up -d
```

Para actualizar después de un push a `main`: los mismos `pull`, `run --rm migrate`
y `up -d` (las migraciones ya aplicadas se saltan solas).

`.env.production` necesita:

- `DOMAIN` (ej. `catalogo.midominio.cl`; Caddy emite el certificado HTTPS solo)
- `POSTGRES_PASSWORD` (clave nueva)
- `ADMIN_USER` y `ADMIN_PASSWORD_HASH` (generado con `scripts/hash-password.ts`)
- `SESSION_SECRET` (`openssl rand -hex 32`)
- Opcional: `APP_IMAGE` para fijar una versión (ej. `ghcr.io/jqn1/ccgm:a1b2c3d`)

Notas:

- Memoria: la base tiene un tope de 384 MB, la app de 448 MB y Caddy de 96 MB
  (`deploy.resources.limits`); PostgreSQL viene ajustado para ese tamaño.
- Caddy comprime las respuestas y sirve las portadas directo del volumen
  `ccan-uploads`, sin pasar por Node. La base vive en `ccan-db-data`.
- Salud: `GET /api/health` responde 200 si la app está arriba (no consulta la
  base); `GET /api/health?db=1` revisa además la base. Docker usa el primero
  para reiniciar la app, y conviene apuntar un monitor externo gratuito
  (UptimeRobot o similar) a `https://<dominio>/api/health` para recibir avisos.
  En Netlify + Neon, no apuntar el monitor a `?db=1`: llamarlo cada pocos
  minutos mantendría la base despierta y agotaría el cupo gratuito.
- Logs: rotan solos (3 archivos de 10 MB por servicio). Ver con
  `docker compose -f docker-compose.prod.yml logs -f app`.
- Respaldo: `./scripts/backup.sh --prod /var/backups/ccan` (base + portadas). Programarlo con cron
  y definir `BACKUP_COPY_CMD` para copiarlo fuera del servidor (ver el encabezado del script).
- Construir la imagen en la propia máquina (necesita ~2 GB entre RAM y swap):
  `docker compose -f docker-compose.prod.yml --env-file .env.production build`.
- Datos de ejemplo (opcional, también compila): `... run --rm seed`.
- La cámara del escáner requiere HTTPS, que Caddy entrega automáticamente.

## Probar con una URL pública (túnel de Cloudflare)

Para pruebas de uso o desde celulares sin desplegar: el stack de producción
corre en este PC y un túnel gratuito de Cloudflare le da una URL con HTTPS
(`https://…trycloudflare.com`; cambia cada vez que se abre el túnel).
No sirve para pruebas de carga ni escáneres de seguridad: medirían este PC.

```bash
# 1. .env.tunnel con contraseña propia del panel (no usar la de desarrollo)
#    (mismas variables que .env.production; ADMIN_PASSWORD_HASH nuevo)

# 2. Stack de producción con Caddy solo en 127.0.0.1:8080
docker compose -p ccantunnel -f docker-compose.prod.yml -f docker-compose.tunnel.yml --env-file .env.tunnel build app
docker compose -p ccantunnel -f docker-compose.prod.yml -f docker-compose.tunnel.yml --env-file .env.tunnel run --rm migrate
docker compose -p ccantunnel -f docker-compose.prod.yml -f docker-compose.tunnel.yml --env-file .env.tunnel up -d

# 3. Túnel (imprime la URL pública)
cloudflared tunnel --url http://localhost:8080

# Apagar: Ctrl+C en el túnel y luego
docker compose -p ccantunnel -f docker-compose.prod.yml -f docker-compose.tunnel.yml --env-file .env.tunnel down
```

`Caddyfile.tunnel` confía en el `X-Forwarded-For` de cloudflared para que la
app vea la IP real de cada visitante (los límites de login y visitas son por IP).

## Privacidad y datos

- El catálogo público no pide cuentas ni datos personales.
- El panel usa una cuenta compartida del equipo gestor (sesiones en la base, 12 h).
- Se registra un conteo anónimo de visitas para medir adopción (KPI 3).
- Los datos son propios y exportables en todo momento (CSV/JSON/pg_dump).
