# Money Talk

A self-hosted personal finance dashboard for tracking net worth over time. Add your accounts, reconcile their values regularly, and watch your money go. Designed to be a high level view of where your money is over time.

![Dashboard Screenshot](https://github.com/cwebb612/money-talk/blob/main/screenshots/dashboard-dark.png)

## Features

- **Net worth dashboard** — line chart of total net worth over time, asset allocation breakdown, and a full account breakdown
- **Four account types** — Cash, Stock, Crypto, and Liability
- **Reconciliation workflow** — each account stores a link to its institution so you can open your bank or brokerage, check the current balance, and update it in one flow; every reconciliation is recorded
- **History** — browse, edit, or delete any past reconciliation entry, per account or across every account at once
- **Dark and light modes** — dark by default; switch from the settings menu, and the choice is saved in your browser
- **REST API** — read-only endpoints for net worth history, accounts, and account history; secured with API keys
- **API key management** — create and revoke keys from within the app; interactive API docs at `/api-doc`

---

## Quick Start

### Option 1 — Bundled PostgreSQL (recommended)

The default `docker-compose.yml` spins up both the app and a PostgreSQL 18 instance. This is the easiest way to get running.

```bash
cp .env.example .env
# Fill in the values in .env (see below)
docker compose up -d
```

Open `http://localhost:3033` and sign in with your `APP_USERNAME` / `APP_PASSWORD`.

### Option 2 — External PostgreSQL

If you already have a PostgreSQL server running elsewhere, use `docker-compose.external-db.yml` and point it at an empty database on that server.

```bash
cp .env.example.external-db .env
# Fill in DATABASE_URL and the rest of the values (see below)
docker compose -f docker-compose.external-db.yml up -d
```

The app creates its tables on the first start.

### Option 3 — Local Build

If you have the repo pulled down, and a PostgreSQL server running elsewhere, use `docker-compose.local.yml` to build the repo itself instead of pulling the image from docker hub.

```bash
cp .env.example.external-db .env
# Fill in DATABASE_URL and the rest of the values (see below)
docker compose -f docker-compose.local.yml up -d --build
```

---

## Environment Variables

### `.env` — default setup (bundled PostgreSQL)

Copy `.env.example` to `.env`.

| Variable | Description |
|---|---|
| `POSTGRES_USER` | PostgreSQL user — created on first run |
| `POSTGRES_PASSWORD` | PostgreSQL password — created on first run. Use letters and digits only |
| `POSTGRES_DB` | Database name |
| `JWT_SECRET` | Secret for signing session tokens — min 32 chars, see below. The app does not start without a real value |
| `APP_USERNAME` | App login username |
| `APP_PASSWORD` | First admin password — must meet the password policy (see **Users**); bcrypt-hashed, never stored plain |

```env
POSTGRES_USER=moneytalk
POSTGRES_PASSWORD=aLongRandomDbPassword123
POSTGRES_DB=moneytalk
JWT_SECRET=<output of: openssl rand -base64 48>
APP_USERNAME=admin
APP_PASSWORD=Pick-A-Strong-Passw0rd
```

### `.env` — external PostgreSQL setup

Copy `.env.example.external-db` to `.env`.

| Variable | Description |
|---|---|
| `DATABASE_URL` | Full connection string — `postgres://USERNAME:PASSWORD@HOST:5432/DATABASE`. Use the server address, not `localhost`. Add `?sslmode=require` for TLS |
| `JWT_SECRET` | Secret for signing session tokens — min 32 chars, see below. The app does not start without a real value |
| `APP_USERNAME` | App login username |
| `APP_PASSWORD` | First admin password — must meet the password policy (see **Users**); bcrypt-hashed, never stored plain |

```env
DATABASE_URL=postgres://USERNAME:PASSWORD@HOST:5432/moneytalk
JWT_SECRET=<output of: openssl rand -base64 48>
APP_USERNAME=admin
APP_PASSWORD=Pick-A-Strong-Passw0rd
```

### Generating a JWT_SECRET

```bash
# macOS / Linux
openssl rand -base64 48

# Node.js
node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"
```

Paste the output as your `JWT_SECRET`. Keep it private — anyone with this value can forge login sessions.

---

## Docker Compose Commands

```bash
# Default — bundled PostgreSQL
docker compose up -d
docker compose down
docker compose down -v          # also deletes the PostgreSQL data volume

# External PostgreSQL
docker compose -f docker-compose.external-db.yml up -d
docker compose -f docker-compose.external-db.yml down

# View logs
docker compose logs -f money-talk

# Rebuild after a code change
docker compose up -d --build
```

---

## Upgrading from v1 (MongoDB)

Version 2 uses PostgreSQL only. A one-time util, `scripts/migrate-mongo-to-postgres.ts`, creates the tables in an empty PostgreSQL database and copies all data from MongoDB. Run it from a checkout of the repo, not from the container. It never writes to MongoDB, and without `--confirm` it is a dry run.

```bash
# .env must have MONGO_URL, MONGO_DB_NAME and DATABASE_URL (a value set in the shell wins)
npm run migrate:from-mongo -- --verbose   # dry run
npm run migrate:from-mongo -- --confirm   # copy the data
```

Do not start the new app before the util: the app creates an admin user, and the util needs empty tables. The full runbook, including the rollback, is in `docs/postgres-migration.md`.

---

## Local Development

Requires Node.js 22+ and a running PostgreSQL server.

```bash
docker run -d --name mt-pg -p 127.0.0.1:5432:5432 \
  -e POSTGRES_USER=mt -e POSTGRES_PASSWORD=mt -e POSTGRES_DB=moneytalk postgres:18
cp .env.example.external-db .env
# Edit .env — set DATABASE_URL=postgres://mt:mt@127.0.0.1:5432/moneytalk

npm install
npm run dev        # http://localhost:3033
```

Other dev commands:

```bash
npm run build        # production build
npm run start        # start production build
npm run lint         # ESLint
npx tsc --noEmit     # type check without building
```

---

## The App

### Dashboard

The home screen shows:

- **Net worth card** — current total with a line chart of history
- **Asset allocation** — pie chart of assets broken down by account type
- **Account list** — all accounts with current values and quick-reconcile links

### Account Types

| Type | How value is tracked |
|---|---|
| **Cash** | Single balance field (e.g. checking, savings) |
| **Stock** | Holdings list of `ticker / quantity / price per unit` |
| **Crypto** | Holdings list of `ticker / quantity / price per unit` |
| **Liability** | Single balance field; subtracted from net worth (e.g. mortgage, loan) |

### Reconciliation

Each account stores an optional institution URL. The intended workflow is:

1. Open the account page in Money Talk
2. Click the institution link to open your bank or brokerage in a new tab
3. Check the current balance or prices
4. Update the value in Money Talk and save

Every save writes a new record to the history — this is what builds the net worth history graph over time. Past entries can be edited or deleted afterward; see [History](#history) below.

For investment accounts, there is also a **Refresh Prices** button that fetches current market prices automatically.

### History

Every reconciliation is recorded as a history entry, viewable two ways:

- **Per-account** — each account page has a History card showing that account's entries, starting with the last 3 months. **Show more** expands the window (3 → 6 → 12 months, then everything).
- **Database-wide** — the history page (the clock icon in the top nav) lists every entry across every account, newest first, with **Load more** pagination.

Click the pencil on any entry to open its edit drawer. From there you can update the recorded value (or holdings, for investment accounts) or delete the entry, which asks for confirmation first. Editing or deleting an account's most recent entry updates that account's current balance/holdings to match. An account's last remaining entry can't be deleted — every account always needs at least one snapshot.

### Users

There are two roles:

- **Admin** — adds, edits and deletes users, resets passwords and changes roles. The household always keeps at least one admin: the last admin can't be deleted or demoted.
- **Member** — uses the whole app and changes only their own username and password.

Manage users from the settings menu (top-right corner) → **Users**. On startup, if no admin exists, the app creates the first admin from `APP_USERNAME` / `APP_PASSWORD`.

**Password policy** (for every new or changed password): at least 10 characters, 3 of the 4 types (lowercase, uppercase, number, symbol), not a common or patterned password, and not containing the username. Existing passwords keep working until they change.

To change your own password, you must enter your current password. A password change or a role change signs that user out on every device.

Sign-in locks for 15 minutes after 10 failed attempts for one username, or 30 failed attempts from one IP address.

**Locked out of every admin account?** Delete the admin rows from the `users` table (`delete from users where role = 'admin';`) and restart. The app then creates a new admin from `APP_USERNAME` / `APP_PASSWORD`.

### Security notes for self-hosting

- Put the app behind a reverse proxy with HTTPS (Caddy, Traefik, nginx). The session cookie gets the `Secure` flag when the request arrives over HTTPS (the proxy must send `X-Forwarded-Proto`). Set `COOKIE_SECURE=true` to force it.
- Do not publish the PostgreSQL port. The bundled `docker-compose.yml` keeps PostgreSQL on the internal Docker network.
- The container runs as the non-root `node` user.
- The per-IP sign-in limit uses the address that your reverse proxy adds to `X-Forwarded-For`. Without a proxy, only the per-username limit applies.

---

## REST API

The API is read-only and secured with API keys. Create keys from the settings menu → **API Keys**.

Interactive documentation is available at `/api-doc`.

### Authentication

Pass your API key in the `X-API-Key` header:

```bash
curl -H "X-API-Key: mt_your_key_here" http://localhost:3033/api/v1/accounts
```

### Endpoints

#### Data endpoints — require `X-API-Key`

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/v1/health` | Health check — no auth required |
| `GET` | `/api/v1/accounts` | All accounts with current values |
| `GET` | `/api/v1/accounts/:id/history` | Reconciliation history for one account. The old `/activity` path still works |
| `GET` | `/api/v1/net-worth` | Daily net worth history. Optional `?from=YYYY-MM-DD` / `?to=YYYY-MM-DD` filters |

#### Key management — require browser session

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/keys` | List API keys (prefix and metadata only). Keys are stored as SHA-256 hashes, so the full key is shown only once, at creation |
| `POST` | `/api/keys` | Create a key. Body: `{ "name": "label" }`. Full key returned once. |
| `DELETE` | `/api/keys/:id` | Revoke a key immediately |

---

## Tests

Integration tests require the app and a database to be running.

```bash
npm run test:unit          # Jest unit tests
npm run test:integration   # Playwright e2e tests (requires running app)
```

---

## Tech Stack

- **Next.js 16** (App Router) + **React 19** + **TypeScript 5**
- **PostgreSQL 18** via **Drizzle ORM** and `pg`
- **Recharts** — net worth line chart and pie charts
- **Tailwind CSS v4** with CSS variables for theming
- **bcryptjs** + **jose** — authentication and session tokens
- **next-swagger-doc** + **Scalar** — API documentation
- **Playwright** (integration tests) + **Jest** (unit tests)

