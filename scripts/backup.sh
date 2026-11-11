#!/usr/bin/env bash
# Respaldo completo del catálogo: base de datos (SQL plano) + portadas.
#
# Uso:
#   ./scripts/backup.sh [directorio-destino]              # desarrollo (docker-compose.yml)
#   ./scripts/backup.sh --prod [directorio-destino]       # servidor (docker-compose.prod.yml)
#
# En el servidor, programarlo con cron (todos los días a las 03:00):
#   0 3 * * * cd /ruta/al/proyecto && ./scripts/backup.sh --prod /var/backups/ccan >> /var/log/ccan-backup.log 2>&1
#
# Variables opcionales:
#   KEEP_DAYS=30            días que se conservan los respaldos locales
#   BACKUP_COPY_CMD="..."   comando para copiar el respaldo fuera del servidor;
#                           recibe la carpeta del respaldo como $1. Ejemplo con rclone:
#                           BACKUP_COPY_CMD='rclone copy "$1" oci:ccan-backups/'
set -euo pipefail

PROD=0
if [[ "${1:-}" == "--prod" ]]; then
  PROD=1
  shift
fi

DEST="${1:-./backups}"
KEEP_DAYS="${KEEP_DAYS:-30}"
STAMP="$(date +%Y%m%d-%H%M%S)"
TARGET="$DEST/ccan-$STAMP"
mkdir -p "$TARGET"

if [[ "$PROD" == 1 ]]; then
  # Lee POSTGRES_USER / POSTGRES_DB de .env.production si existen.
  if [[ -f .env.production ]]; then
    set -a
    # shellcheck disable=SC1091
    source .env.production
    set +a
  fi
  COMPOSE=(docker compose -f docker-compose.prod.yml --env-file .env.production)
  PG_USER="${POSTGRES_USER:-ccan}"
  PG_DB="${POSTGRES_DB:-ccan}"

  "${COMPOSE[@]}" exec -T db pg_dump -U "$PG_USER" -d "$PG_DB" > "$TARGET/base.sql"
  # las portadas viven en el volumen ccan-uploads, montado en el contenedor app
  "${COMPOSE[@]}" exec -T app tar -C /app/data -czf - uploads > "$TARGET/portadas.tar.gz"
else
  docker exec ccan-db pg_dump -U ccan -d ccan > "$TARGET/base.sql"
  tar -C ./data -czf "$TARGET/portadas.tar.gz" uploads
fi

# Un respaldo vacío es peor que ninguno: falla en vez de dar por bueno.
if [[ ! -s "$TARGET/base.sql" ]] || ! grep -q "CREATE TABLE" "$TARGET/base.sql"; then
  echo "ERROR: el respaldo de la base quedó vacío o incompleto: $TARGET/base.sql" >&2
  exit 1
fi

echo "Respaldo creado: $TARGET"
du -sh "$TARGET"/* | sed 's/^/  /'

if [[ -n "${BACKUP_COPY_CMD:-}" ]]; then
  bash -c "$BACKUP_COPY_CMD" _ "$TARGET"
  echo "Copia externa realizada."
else
  echo "AVISO: sin BACKUP_COPY_CMD el respaldo queda solo en este equipo." >&2
fi

# Rotación: borra respaldos locales más antiguos que KEEP_DAYS.
find "$DEST" -maxdepth 1 -type d -name 'ccan-*' -mtime +"$KEEP_DAYS" -exec rm -rf {} +
