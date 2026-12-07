.DEFAULT_GOAL := help
DC := docker compose
API := $(DC) exec api

help: ## 🍿 Mostra os comandos
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN{FS=":.*## "}{printf "  \033[35m%-10s\033[0m %s\n", $$1, $$2}'

up: ## 🚀 Sobe a API (http://localhost:8000)
	$(DC) up -d --build
	@echo "\n  🎬 API no ar: http://localhost:8000/api\n"

down: ## 💤 Derruba os containers
	$(DC) down

logs: ## 📜 Acompanha os logs da API
	$(DC) logs -f api

shell: ## 🐚 Abre um terminal dentro do container
	$(API) bash

test: ## 🧪 Roda os testes
	$(API) php artisan test --compact

migrate: ## 🗄️  Roda as migrations
	$(API) php artisan migrate

fresh: ## 🧹 Zera o banco e recria tudo
	$(API) php artisan migrate:fresh --force

artisan: ## 🔧 Roda um comando artisan: make artisan c="route:list"
	$(API) php artisan $(c)

app: ## 📱 Sobe o app Expo
	cd app && npx expo start

# ── Produção (rode no servidor) ─────────────────────────────

PROD := docker compose --env-file .env.prod -f compose.prod.yaml

prod-env: ## 🔑 Cria o .env.prod com uma APP_KEY nova
	@test -f .env.prod && echo ".env.prod já existe" || \
	  (sed "s|^APP_KEY=.*|APP_KEY=base64:$$(openssl rand -base64 32)|" .env.prod.example > .env.prod && \
	   echo "✅ .env.prod criado: preencha DOMAIN, APP_URL e TMDB_API_KEY")

prod: ## 🌍 Sobe app + API em 127.0.0.1:8000 (atrás do seu proxy)
	$(PROD) up -d --build

prod-https: ## 🔒 Sobe app + API + Caddy com HTTPS automático
	$(PROD) --profile https up -d --build

prod-logs: ## 📜 Logs de produção
	$(PROD) logs -f

prod-down: ## 💤 Derruba produção
	$(PROD) --profile https down

# ── Android ─────────────────────────────────────────────────

apk: ## 🤖 Gera o APK na nuvem do Expo (EAS)
	cd app && npx eas-cli@latest build --platform android --profile apk

.PHONY: help up down logs shell test migrate fresh artisan app prod-env prod prod-https prod-logs prod-down apk
