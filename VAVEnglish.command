#!/bin/bash
set -euo pipefail
trap 'status=$?; if (( status != 0 )); then read -r -p "Запуск остановлен. Нажмите Enter, чтобы закрыть окно. " || true; fi' EXIT

cd "$(dirname "$0")"
export PATH="/usr/local/bin:/opt/homebrew/bin:$HOME/.docker/bin:/Applications/Docker.app/Contents/Resources/bin:$PATH"
if [ ! -f .env ]; then
  cp .env.example .env
fi
sh scripts/prepare-macos-https.sh

if ! docker info >/dev/null 2>&1; then
  if [ -d "/Applications/Docker.app/Contents/MacOS/Docker Desktop.app" ]; then
    open -a "/Applications/Docker.app/Contents/MacOS/Docker Desktop.app"
  else
    open -a /Applications/Docker.app
  fi
  echo "Ожидаю запуска Docker Desktop…"
  for ((attempt = 0; attempt < 60; attempt++)); do
    if docker info >/dev/null 2>&1; then break; fi
    sleep 2
  done
  docker info >/dev/null
fi

docker compose up -d --build --wait --wait-timeout 240
/usr/bin/curl --noproxy vavenglish --cacert nginx/ssl/local/vavenglish/ca.crt \
  --fail --silent --show-error --retry 5 \
  https://vavenglish/api/health
printf '\n'
open https://vavenglish
