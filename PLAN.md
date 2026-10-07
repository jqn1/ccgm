# Plan de implementación — Catálogo Digital Biblioteca CCVA

Proyecto: catálogo web para la biblioteca del Centro Cultural Villa Alemana.
Ejecución one-shot (sin sprints), app en la raíz del repo, deploy fuera de esta etapa.

## Objetivo

Implementar un catálogo digital que permita:

- **Comunidad**: buscar, filtrar y revisar fichas de la colección desde celular o PC, sin cuenta.
- **Equipo gestor** (3–5 personas): cargar, editar y dar de baja ejemplares con usuario y contraseña.
- Costo **$0/mes**, mobile-first, datos propios y exportables.

Cubre los 8 requisitos del sponsor (Anexo A de la Presentación 2) y el protocolo de
catalogación (Anexo B). Fuera de alcance: préstamos externos, cuentas de comunidad, reseñas.

## Stack

- Next.js (App Router, TypeScript) + Tailwind CSS v4 + shadcn/ui
- PostgreSQL + Drizzle ORM (migraciones + seed)
- Auth de cuenta compartida: scrypt (node:crypto) + cookie firmada HMAC
- Portadas: archivos en `data/uploads` (volumen en Docker), resize con sharp
- ISBN: Google Books (título, autores, año, descripción) con respaldo Open Library (portada)
- Escáner de código de barras: `barcode-detector` (ZXing-WASM, MIT), funciona en iOS Safari
  y Android Chrome; requiere HTTPS (Caddy) o localhost
- Deploy-ready: Docker multi-stage, Compose prod, Caddy (HTTPS) — sin desplegar en esta etapa

## Modelo de datos

- `items`: id, `location_code` único (CCVA-L-### libro / CCVA-Z-### fanzine), título,
  autores, tipo (`libro` | `fanzine`), categoría (FK), año, ISBN, portada, descripción,
  disponibilidad, timestamps
- `categories`: lista cerrada administrable (nombre, orden)
- `visits`: registros livianos para KPI 3 (≥30 visitas en 2 semanas)

Campos obligatorios según protocolo: código de ubicación, título, autores, tipo, categoría,
portada, disponibilidad. Opcionales: año, descripción. ISBN: si existe.

## Rutas

Público:

- `/` — galería con buscador (título/autor/categoría) y filtros (tipo, categoría)
- `/libro/[code]` — ficha con portada, datos y estado de disponibilidad

Panel (`/admin`, requiere sesión):

- `/admin/login`
- `/admin` — métricas (total, disponibles, visitas 14 días) y últimos ingresos
- `/admin/items`, `/admin/items/new`, `/admin/items/[id]` — listado y CRUD
- `/admin/categories` — lista cerrada

API:

- `GET /api/isbn/[isbn]` — lookup ISBN con validación de dígito verificador
- `POST /api/visits` — conteo de visitas
- `GET /api/export/csv|json` — respaldo (solo sesión)
- `POST /api/admin/cover` — subida de portada (resize)
- `GET /uploads/[...path]` — sirve las portadas

## Flujo destacado: escaneo y autocompletado

1. En el panel (celular), el gestor toca **Escanear ISBN** y apunta al código de barras.
2. Se valida el dígito verificador y se normaliza ISBN-10 ↔ 13.
3. Se consulta Google Books y, si falta portada/descripción, Open Library.
4. El formulario queda pre-llenado; el gestor revisa, completa lo que falte y guarda.
5. Fanzines sin ISBN: carga manual + foto con el celular.
6. Alternativa sin cámara: un lector USB de códigos escribe el ISBN en el campo (teclado).

## UI

No existe una plantilla gratuita confiable de catálogo de biblioteca; se usa:

- Bloques oficiales de shadcn/ui (MIT) para panel, login, tablas y formularios.
- El patrón de catálogo/grid/filtros del template MIT `shadcnspace/ecommerce-shadcn-nextjs-template`
  adaptado a libros.
- Componentes propios (ficha, disponibilidad, protocolo) construidos con shadcn.

Todo responsive, pensado primero para celular.

## Fases

| Fase | Contenido | Verificación (DoD) |
|---|---|---|
| F0 Scaffold | create-next-app, shadcn, Vitest + Playwright, Compose Postgres, Drizzle | dev server + DB corriendo |
| F1 Datos | Esquema, migraciones, seed, generador de `location_code` | migra + seed limpio |
| F2 Catálogo público | Galería, buscador, filtros, ficha, estados vacíos, responsive | e2e busca/filtra/navega |
| F3 Panel | Auth compartida, CRUD, upload + resize, validaciones del protocolo | e2e alta/edición/baja |
| F4 ISBN + Escáner | Cámara (ZXing-WASM self-hosted), lookup, pre-llenado, fanzines manual | tests con ISBNs reales + flujo |
| F5 Export | CSV/JSON + respaldo `pg_dump` documentado | descarga verificada |
| F6 Deploy-ready | Dockerfile, Compose prod, Caddy, script (sin desplegar) | build prod corre local |
| F7 QA + cierre | QA con chrome-devtools-axi (móvil, consola sin errores, lighthouse), Vitest, Playwright, manual | 8 requisitos ✓ |

QA interno: Playwright para flujos críticos y `chrome-devtools-axi` para QA visual
(viewport móvil, snapshots, consola, red, lighthouse). La verificación final la hace
el equipo levantando la app local.

## Riesgos

- Fanzines sin ISBN ni metadatos → el flujo nunca exige ISBN; plantilla manual + foto.
- Descripción no siempre disponible en APIs → campo editable, autocompletado best-effort.
- Escaneo depende de luz/enfoque → alternativa manual y lector USB siempre disponibles.
- Cambios del free tier del servidor → todo en Docker + datos exportables.

## Entregables

- `PLAN.md` (este documento), `README.md` (cómo levantar) y `MANUAL.md` (uso del panel)
- App local funcional con seed de ejemplo (~75 ejemplares)
- Migraciones, pruebas unitarias y e2e
- Setup de deploy listo (Dockerfile, Compose prod, Caddy)
