#!/usr/bin/env bash
# Установка Nurai на чистый сервер Ubuntu. Запускать от root.
set -e
PB_VERSION="0.23.12"
APP_URL="${APP_URL:-https://github.com/Elvirakus/nurai-app/archive/refs/heads/main.tar.gz}"

echo "== Nurai: установка =="
read -r -p "Вставьте токен бота от BotFather и нажмите Enter: " TG_BOT_TOKEN
[ -z "$TG_BOT_TOKEN" ] && { echo "Токен пустой — запустите команду заново."; exit 1; }
read -r -p "Ваша почта для входа в админку: " ADMIN_EMAIL

apt-get update -qq && apt-get install -y -qq curl unzip ufw >/dev/null

IP=$(curl -s https://api.ipify.org || hostname -I | awk '{print $1}')
DOMAIN="$(echo "$IP" | tr '.' '-').sslip.io"

mkdir -p /opt/nurai && cd /opt/nurai
curl -sL -o pb.zip "https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_amd64.zip"
unzip -oq pb.zip pocketbase && rm pb.zip && chmod +x pocketbase
curl -sL -o app.tar.gz "$APP_URL"
tar -xzf app.tar.gz --strip-components=1 --wildcards '*/pb_hooks' '*/pb_migrations' '*/pb_public' && rm app.tar.gz

EXPORT_KEY=$(head -c 24 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 24)
ADMIN_PASS=$(head -c 24 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 16)
umask 077
cat > /opt/nurai/.env <<ENV
TG_BOT_TOKEN=$TG_BOT_TOKEN
EXPORT_KEY=$EXPORT_KEY
ENV

./pocketbase migrate up >/dev/null
./pocketbase superuser upsert "$ADMIN_EMAIL" "$ADMIN_PASS" >/dev/null

cat > /etc/systemd/system/nurai.service <<SVC
[Unit]
Description=Nurai
After=network.target
[Service]
WorkingDirectory=/opt/nurai
EnvironmentFile=/opt/nurai/.env
ExecStart=/opt/nurai/pocketbase serve $DOMAIN
Restart=always
[Install]
WantedBy=multi-user.target
SVC
systemctl daemon-reload && systemctl enable --now nurai >/dev/null

ufw allow 22/tcp >/dev/null; ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null; ufw --force enable >/dev/null

sleep 8
echo
echo "================ ГОТОВО ================"
echo "Адрес мини-аппа (вставить в BotFather):  https://$DOMAIN"
echo "Админка (таблицы):                       https://$DOMAIN/_/"
echo "   логин:  $ADMIN_EMAIL"
echo "   пароль: $ADMIN_PASS"
echo "Выгрузка в Excel:"
echo "   https://$DOMAIN/api/nurai/export/patients?key=$EXPORT_KEY"
echo "   https://$DOMAIN/api/nurai/export/diary?key=$EXPORT_KEY"
echo "   https://$DOMAIN/api/nurai/export/sos?key=$EXPORT_KEY"
echo "СОХРАНИТЕ ЭТО В НАДЁЖНОМ МЕСТЕ и никому не отправляйте."
echo "========================================"
