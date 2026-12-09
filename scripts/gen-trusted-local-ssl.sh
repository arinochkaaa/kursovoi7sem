#!/bin/sh
# Linux/macOS: генерация тех же файлов в nginx/ssl (нужен Docker).
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SSL="$ROOT/nginx/ssl"
mkdir -p "$SSL"
docker run --rm \
  -v "$SSL:/out" \
  -v "$ROOT/scripts/openssl-local-ca.sh:/gen.sh:ro" \
  alpine:3.19 sh -c "apk add -q openssl && sh /gen.sh"
echo ""
echo "Доверие к CA (Linux, пример):"
echo "  sudo cp \"$SSL/vavenglish-local-ca.crt\" /usr/local/share/ca-certificates/vavenglish-local.crt"
echo "  sudo update-ca-certificates"
echo "Затем: docker compose restart nginx"
