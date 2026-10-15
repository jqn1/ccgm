#!/usr/bin/env bash
# Crea un archivo de swap en la VM (una sola vez). Con 1 GB de RAM, la base,
# la app y Caddy caben justo; el swap evita que el kernel mate procesos en un
# pico (por ejemplo, al procesar varias fotos de portada a la vez).
#
# Uso (en el servidor, con sudo):  sudo ./scripts/setup-swap.sh [tamaño]
# Ejemplo:                          sudo ./scripts/setup-swap.sh 2G
set -euo pipefail

SIZE="${1:-2G}"
SWAPFILE=/swapfile

if [[ $EUID -ne 0 ]]; then
  echo "Ejecuta con sudo." >&2
  exit 1
fi

if swapon --show | grep -q "$SWAPFILE"; then
  echo "El swap ya está activo:"
  swapon --show
  exit 0
fi

fallocate -l "$SIZE" "$SWAPFILE" || dd if=/dev/zero of="$SWAPFILE" bs=1M count=$(( ${SIZE%G} * 1024 ))
chmod 600 "$SWAPFILE"
mkswap "$SWAPFILE"
swapon "$SWAPFILE"

# que sobreviva a reinicios
grep -q "^$SWAPFILE " /etc/fstab || echo "$SWAPFILE none swap sw 0 0" >> /etc/fstab

# usar swap solo cuando de verdad falta RAM
sysctl -w vm.swappiness=10 >/dev/null
grep -q "^vm.swappiness" /etc/sysctl.conf || echo "vm.swappiness=10" >> /etc/sysctl.conf

echo "Swap de $SIZE activo:"
swapon --show
free -h
