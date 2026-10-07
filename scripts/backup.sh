#!/usr/bin/env bash
# Respaldo de la base de datos del catálogo (formato SQL plano).
# Uso: ./scripts/backup.sh [directorio-destino]
set -euo pipefail

DEST="${1:-./backups}"
mkdir -p "$DEST"

STAMP="$(date +%Y%m%d-%H%M%S)"
FILE="$DEST/ccva-$STAMP.sql"

# Si la base corre en Docker Compose (nombre del contenedor: ccva-db):
docker exec ccva-db pg_dump -U ccva -d ccva > "$FILE"

echo "Respaldo creado: $FILE"
