# Nurai — мини-апп для Telegram

Дневник самочувствия в пери- и менопаузе. Сервер: PocketBase (база, вход, админка).

- `pb_public/index.html` — мини-апп
- `pb_hooks/` — проверка входа через Telegram, сохранение дневника, выгрузка в Excel
- `pb_migrations/` — таблицы: patients, diary, sos
- `deploy/install.sh` — установка на сервер Ubuntu одной командой
