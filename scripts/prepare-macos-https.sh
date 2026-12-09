#!/bin/sh
set -eu

project_dir="$(cd "$(dirname "$0")/.." && pwd)"
cert_dir="$project_dir/nginx/ssl/local/vavenglish"
domain=vavenglish

if [ ! -s "$cert_dir/ca.crt" ] || [ ! -s "$cert_dir/VAVEnglish.key" ] ||
   ! openssl x509 -in "$cert_dir/VAVEnglish.crt" -checkend 86400 -noout >/dev/null 2>&1; then
  umask 077
  temporary_dir="$(mktemp -d)"
  trap 'rm -rf "$temporary_dir"' EXIT
  cd "$temporary_dir"

  cat > tls.cnf <<'CONFIG'
[ req ]
distinguished_name = subject
[ subject ]
[ root ]
basicConstraints = critical,CA:TRUE,pathlen:0
keyUsage = critical,keyCertSign
[ server ]
basicConstraints = critical,CA:FALSE
keyUsage = critical,digitalSignature,keyEncipherment
extendedKeyUsage = serverAuth
subjectAltName = DNS:vavenglish
CONFIG

  openssl req -x509 -newkey rsa:2048 -nodes -sha256 -days 3650 \
    -config tls.cnf -extensions root -subj '/CN=VAVEnglish Local CA' \
    -keyout ca.key -out ca.crt
  openssl req -new -newkey rsa:2048 -nodes -subj "/CN=$domain" \
    -keyout VAVEnglish.key -out server.csr
  openssl x509 -req -in server.csr -CA ca.crt -CAkey ca.key -CAcreateserial \
    -sha256 -days 365 -extfile tls.cnf -extensions server -out VAVEnglish.crt

  mkdir -p "$cert_dir"
  mv ca.crt VAVEnglish.crt VAVEnglish.key "$cert_dir/"
fi

if [ "${1:-}" = "--certificates-only" ]; then
  exit 0
fi

host_ip="$(awk -v name="$domain" '{ sub(/#.*/, ""); for (i=2; i<=NF; i++) if ($i == name) print $1 }' /etc/hosts)"
case "$host_ip" in
  '')
    old_entry='^127\.0\.0\.1[[:blank:]][[:blank:]]*vavenglish\.test[[:blank:]]*$'
    if /usr/bin/grep -q "$old_entry" /etc/hosts; then
      sudo /usr/bin/sed -i '' "s/$old_entry/127.0.0.1 $domain/" /etc/hosts
    else
      printf '\n127.0.0.1\t%s\n' "$domain" | sudo /usr/bin/tee -a /etc/hosts >/dev/null
    fi
    ;;
  127.0.0.1) ;;
  *) printf 'Адрес %s уже задан в /etc/hosts: %s\n' "$domain" "$host_ip" >&2; exit 1 ;;
esac

if ! security verify-cert -c "$cert_dir/VAVEnglish.crt" -p ssl -s "$domain" >/dev/null 2>&1; then
  security add-trusted-cert -r trustRoot -p ssl -s "$domain" \
    -k "$HOME/Library/Keychains/login.keychain-db" "$cert_dir/ca.crt"
fi

security verify-cert -q -c "$cert_dir/VAVEnglish.crt" -p ssl -s "$domain"
