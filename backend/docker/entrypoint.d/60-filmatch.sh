#!/bin/sh
set -e
cd /var/www/html

db="${DB_DATABASE:-database/database.sqlite}"
if [ ! -f "$db" ]; then
    echo "🎬 Criando banco SQLite em $db"
    mkdir -p "$(dirname "$db")"
    touch "$db"
fi

if [ -z "$APP_KEY" ] && ! grep -qs '^APP_KEY=base64' .env; then
    echo "⚠️  APP_KEY não definida. Gere uma com: php artisan key:generate --show"
fi

echo "🎬 Aplicando migrations"
php artisan migrate --force --no-interaction
