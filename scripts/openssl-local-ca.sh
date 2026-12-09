#!/bin/sh
# Генерация локального корневого УЦ и сертификата сервера для https://localhost/
# Запускается внутри контейнера Alpine; выходные файлы в каталоге /out (монтируется как nginx/ssl).

set -e
cd /out

rm -f ca-key.pem ca-cert.pem ca-cert.srl server-key.pem server-cert.pem server.csr cert.pem key.pem vavenglish-local-ca.crt

openssl genrsa -out ca-key.pem 4096
openssl req -new -x509 -days 3650 -key ca-key.pem -out ca-cert.pem \
  -subj "/CN=VAVEnglish Local Development Root/O=VAVEnglish/OU=Dev"

openssl genrsa -out server-key.pem 2048
openssl req -new -key server-key.pem -out server.csr \
  -subj "/CN=localhost/O=VAVEnglish/OU=Dev"

cat > /tmp/san.cnf <<'EOF'
[v3_req]
basicConstraints = CA:FALSE
keyUsage = digitalSignature, keyEncipherment
extendedKeyUsage = serverAuth
subjectAltName = @alt_names

[alt_names]
DNS.1 = localhost
IP.1 = 127.0.0.1
EOF

openssl x509 -req -in server.csr -CA ca-cert.pem -CAkey ca-key.pem -CAcreateserial \
  -out server-cert.pem -days 825 \
  -extensions v3_req -extfile /tmp/san.cnf

# Цепочка для Nginx (сервер + корень — клиент с установленным CA доверяет цепочке)
cat server-cert.pem ca-cert.pem > cert.pem
cp server-key.pem key.pem
cp ca-cert.pem vavenglish-local-ca.crt

chmod 644 cert.pem server-cert.pem ca-cert.pem vavenglish-local-ca.crt
chmod 600 key.pem ca-key.pem server-key.pem

rm -f server.csr /tmp/san.cnf
echo "[gen-ssl] Готово: cert.pem, key.pem, vavenglish-local-ca.crt в /out"
