#!/bin/sh
set -eu

ssl_dir=/etc/nginx/ssl
cert_dir=/certificates/local/vavenglish

if [ ! -s "$cert_dir/VAVEnglish.crt" ] || [ ! -s "$cert_dir/VAVEnglish.key" ]; then
  echo "Сначала запустите VAVEnglish.command или scripts/prepare-macos-https.sh." >&2
  exit 1
fi

mkdir -p "$ssl_dir"
cp "$cert_dir/VAVEnglish.crt" "$ssl_dir/VAVEnglish.crt"
cp "$cert_dir/VAVEnglish.key" "$ssl_dir/VAVEnglish.key"
chmod 600 "$ssl_dir/VAVEnglish.key"
exec nginx -g 'daemon off;'
