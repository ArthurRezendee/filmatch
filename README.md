# 🎬 Filmatch

Crie uma sala, mande o link pros amigos e deslizem filmes estilo Tinder.
Quando a **maioria** da sala curtir o mesmo filme, dá match e a sala é encerrada.

- `backend/`: API em Laravel (SQLite, sem login: cada participante recebe um token anônimo)
- `app/`: app em Expo (expo-router)

## Rodando

### 1. Backend (Docker 🐳)

```bash
# coloque sua chave do TMDB em backend/.env (TMDB_API_KEY=...)
# serve tanto a "API Key" quanto o "API Read Access Token"
make up      # sobe a API em http://localhost:8000
make help    # mostra todos os atalhos (logs, test, shell, fresh...)
```

O container cria o SQLite e roda as migrations sozinho ao subir. O banco fica no volume `db`,
então não some quando você faz `make down`. Em dev a pasta `backend/` é montada no container,
então qualquer mudança no código aparece na hora.

Chave grátis do TMDB: https://www.themoviedb.org/settings/api

<details>
<summary>Sem Docker</summary>

```bash
cd backend && php artisan migrate && php artisan serve --host=0.0.0.0 --port=8000
```
</details>

### 2. App

> O Expo SDK 58 exige **Node >= 22.13**.

```bash
make app   # ou: cd app && npx expo start
```

Abra no Expo Go (celular na mesma rede Wi-Fi). O app descobre sozinho o IP do backend
a partir do IP do Metro; para apontar para outro servidor use `EXPO_PUBLIC_API_URL`.

## Publicar no seu servidor (sem lojas)

Um container serve tudo: o **app web** em `/` e a **API** em `/api`. Quem abre o site pelo navegador
vê primeiro uma landing com as instruções de instalação; quem abre pelo ícone instalado vai direto pro app.
No iPhone, o app é instalado pelo Safari ("Adicionar à Tela de Início") e abre em tela cheia.
No Android, pelo Chrome ("Instalar app") ou baixando o APK.

No servidor (com Docker):

```bash
git clone <este repo> filmatch && cd filmatch
make prod-env          # cria o .env.prod com uma APP_KEY nova
nano .env.prod         # preencha DOMAIN, APP_URL e TMDB_API_KEY
make prod-https        # sobe tudo + HTTPS automático (Caddy, portas 80/443)
# ou, se o servidor já tem nginx/HTTPS:
make prod              # sobe em 127.0.0.1:8000 → aponte seu proxy pra lá
```

O domínio precisa apontar pro IP do servidor. O banco fica no volume `db`.
Pra atualizar: `git pull && make prod-https` (ou `make prod`).

### APK do Android (opcional)

1. No `app/eas.json`, troque `EXPO_PUBLIC_API_URL` pelo seu domínio.
2. `npx eas-cli login` (conta grátis do Expo) e depois `make apk`.
3. Baixe o `.apk` gerado e coloque em `downloads/filmatch.apk` no servidor.
   O botão de download aparece sozinho na landing (no Android).

## API

| Método | Rota | O que faz |
|---|---|---|
| GET | `/api/providers` | streamings disponíveis pra filtrar (lista curada em `config/services.php`) |
| POST | `/api/rooms` `{name, providers?}` | cria sala (quem cria é o host) e devolve o token |
| POST | `/api/rooms/{code}/join` `{name}` | entra na sala e devolve o token |
| GET | `/api/rooms/{code}` | estado da sala; com token, também mantém a pessoa ativa |
| POST | `/api/rooms/{code}/leave` | saiu da tela da sala: fica inativo até voltar |
| GET | `/api/rooms/{code}/movies` | o que falta votar do lote atual, embaralhado pra pessoa |
| POST | `/api/rooms/{code}/swipes` `{movie_id, liked}` | like/dislike |

Rotas com token usam o header `X-Participant-Token`.

### Regras

- **Match:** `likes × 2 > participantes ativos`, com no mínimo 2 ativos. Likes de quem está inativo não contam.
- **Presença:** o app consulta a sala a cada 3s. Quem sai da tela ou passa 15s sem dar sinal fica inativo; ao voltar, conta de novo.
- **Lotes:** os filmes vêm em lotes de 50 (os mais populares do filtro da sala). Cada pessoa vê o lote numa ordem embaralhada só pra ela; ao terminar, recebe o próximo lote de 50.
- **Streaming:** filtra por filmes disponíveis por assinatura (não aluguel) no Brasil, em qualquer um dos streamings escolhidos.

## Próximos passos (ideias)

- Tempo real com Laravel Reverb (hoje o app consulta a cada 3s)
- Mais filtros na criação da sala (gênero, ano)
- Universal links (`https://...`) para o convite abrir o app ou uma página web
- Host poder encerrar ou reiniciar a sala
