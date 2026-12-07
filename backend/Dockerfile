# 🎬 Filmatch: app web + API num container só (nginx + php-fpm)
# Contexto de build: a raiz do repositório (precisa de app/ e backend/).

# 1) Compila o app Expo para web
FROM node:22-alpine AS web
WORKDIR /app
COPY app/package.json app/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY app/ .
RUN npx expo export --platform web --output-dir /web

# 2) API Laravel
FROM serversideup/php:8.4-fpm-nginx AS api

ENV PHP_OPCACHE_ENABLE=1 \
    DB_CONNECTION=sqlite \
    DB_DATABASE=/var/www/html/database/data/database.sqlite

WORKDIR /var/www/html

# Dependências primeiro, pra aproveitar o cache das camadas
COPY --chown=www-data:www-data backend/composer.json backend/composer.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --no-interaction --prefer-dist

COPY --chown=www-data:www-data backend/ .
RUN composer dump-autoload --optimize --no-dev \
    && mkdir -p database/data public/downloads

# Roda ao subir o container: cria o SQLite e aplica as migrations
COPY --chmod=755 backend/docker/entrypoint.d/ /etc/entrypoint.d/

VOLUME /var/www/html/database/data

# 3) Produção: API + app web em public/
FROM api AS production
COPY --from=web --chown=www-data:www-data /web/ public/
