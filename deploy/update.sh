#!/usr/bin/env bash
# Обновление Nurai на сервере: забирает свежий код с GitHub и перезапускает.
set -e
cd /opt/nurai
curl -sL -o /tmp/app.tar.gz "https://github.com/Elvirakus/nurai-app/archive/refs/heads/main.tar.gz"
rm -rf /tmp/nurai-new && mkdir -p /tmp/nurai-new
tar -xzf /tmp/app.tar.gz -C /tmp/nurai-new --strip-components=1
rm -rf pb_hooks pb_public
cp -r /tmp/nurai-new/pb_hooks /tmp/nurai-new/pb_public .
cp -r /tmp/nurai-new/pb_migrations/. pb_migrations/
systemctl restart nurai
sleep 2
systemctl is-active nurai >/dev/null && echo "ОБНОВЛЕНО" || echo "ОШИБКА: пришлите скрин"
