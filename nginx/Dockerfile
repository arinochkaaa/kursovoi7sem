# Образ reverse-proxy: Nginx + OpenSSL для выдачи HTTPS в среде без внешних сертификатов.
# Конфиг монтируется с хоста (docker-compose), каталог /etc/nginx/ssl — именованный volume.

FROM nginx:alpine
RUN apk add --no-cache openssl
COPY docker-entrypoint.sh /docker-entrypoint.sh
# Убираем CRLF, если файл сохранён в Windows — иначе в Linux: «exec …: no such file or directory»
RUN sed -i 's/\r$//' /docker-entrypoint.sh && chmod +x /docker-entrypoint.sh
EXPOSE 80 443
ENTRYPOINT ["/docker-entrypoint.sh"]
