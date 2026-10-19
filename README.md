# LegalMate — fe-be (Frontend + Backend)

Web app for LegalMate (currently the LegalMate AI chatbot): a Next.js frontend and a NestJS backend. A
sibling repository, [`ai`](../ai), runs the FastAPI/LangGraph RAG service
that answers legal questions — this repo calls it over HTTP, it does not
contain any AI/RAG logic itself.

For a deeper dive into how the pieces fit together, see
[`architecture.md`](architecture.md) (system overview),
[`backend-architecture.md`](backend-architecture.md), and
[`ai-service-architecture.md`](ai-service-architecture.md). This README only
covers **getting the system running** — setup, environment variables, and
day-to-day commands.

## Repository layout

```
fe-be/
├── backend/    NestJS API (auth, chat, documents, admin)
│   └── docker-compose.yml   # brings up db + mongo + minio + backend + frontend
└── frontend/   Next.js app (chat UI + admin dashboard)

../ai/          (sibling repo, not in this one) FastAPI RAG service
```

`backend/docker-compose.yml` is the single Compose file for the whole
`fe-be` stack (it builds `../frontend` too) — there's no separate
`frontend/docker-compose.yml`.

## Prerequisites

- Node.js 22+ and npm
- Docker Desktop (for the "run via Docker" path, and required either way for
  Postgres/MongoDB/MinIO unless you install those natively)
- The [`ai`](../ai) repo checked out as a **sibling directory** — Docker mode
  expects the layout `legalmatevn/fe-be` + `legalmatevn/ai` (see that repo's
  README for how to run it)
- LibreOffice, if you want DOCX→PDF preview to work outside Docker (already
  installed in the backend's Docker image) — see
  `backend/src/modules/document/document-conversion.service.ts`

## Quick start — Docker (recommended)

This brings up Postgres, MongoDB, MinIO, the backend, and the frontend
together. Run everything from `backend/`:

```bash
cd backend
cp .env.example .env          # edit values as needed, see "Environment variables" below

# Both this repo's compose file and the ai repo's compose file share one
# Docker network — create it once, before starting either stack:
docker network create legalai_net

docker compose up --build -d

# Run database migrations once the db container is healthy:
docker compose run --rm migrate
```

- Frontend: http://localhost:3001
- Backend: http://localhost:3000 (Swagger UI at http://localhost:3000/api/docs)
- MinIO console: http://localhost:9001 (`minioadmin` / `minioadmin123` by default)

Also start the [`ai`](../ai) service on the same `legalai_net` network — the
backend reaches it at `http://legalai_ai_service:8000` in Docker mode (see
`AI_SERVICE_URL` override in `docker-compose.yml`). Without it running, chat
requests will fail even though the frontend/backend come up fine.

To rebuild after pulling new code (this project isn't deployed via CI — see
note at the bottom):

```bash
cd backend
docker compose build backend frontend
docker compose up -d --no-deps backend frontend
```

## Local development (without Docker)

Useful for fast iteration (hot reload) on the backend or frontend while
still running Postgres/MongoDB/MinIO in Docker.

```bash
cd backend
docker network create legalai_net   # first time only
docker compose up -d db mongo minio  # infra only, no backend/frontend containers
```

**Backend:**

```bash
cd backend
cp .env.example .env   # defaults already point at localhost:5433/27018/9000, matching the ports above
npm install
npm run migration:run
npm run start:dev       # http://localhost:3000, hot reload
```

**Frontend:**

```bash
cd frontend
npm install
npm run dev              # http://localhost:3001, hot reload
```

The frontend reads `NEXT_PUBLIC_API_URL` from `frontend/.env.local`
(defaults to `http://localhost:3000`, matching the backend above). Unlike
most env vars, this one is **baked into the build** at compile time (Next.js
inlines `NEXT_PUBLIC_*` vars) — changing it requires restarting `next dev`,
and in Docker mode it must be set _before_ `docker compose up --build`
(passed as a build-arg, not a runtime env var — see the comment in
`frontend/Dockerfile`).

You'll also need the [`ai`](../ai) service running locally
(`AI_SERVICE_URL` in `backend/.env` defaults to `http://127.0.0.1:8000`) for
chat to actually produce answers.

## Environment variables

Full reference with explanatory comments: [`backend/.env.example`](backend/.env.example).
Summary:

| Variable | Purpose |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_NAME` | PostgreSQL connection (users, chat sessions, documents, pgvector chunks) |
| `DB_SYNCHRONIZE` | Dev-only escape hatch to auto-sync schema instead of running migrations — leave `false` |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Auth token signing |
| `MONGODB_URI` | MongoDB connection (chat messages) |
| `MINIO_BUCKET`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`, `MINIO_REGION`, `MINIO_ENDPOINT`, `MINIO_PORT`, `MINIO_USE_SSL` | Object storage for documents/avatars/chat attachments/exported files |
| `PORT` | Backend listen port (inside the container/process — not the host-mapped port) |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins |
| `BACKEND_HOST_PORT`, `FRONTEND_HOST_PORT` | Host-side ports Docker publishes on, only needed if 3000/3001 are already taken |
| `AI_SERVICE_URL` | Base URL of the sibling `ai` FastAPI service |
| `FRONTEND_URL` | Used to build password-reset email links |
| `BACKEND_PUBLIC_URL` | Backend URL reachable from the **browser/Google Docs Viewer** — used to sign short-lived file URLs (documents, avatars, chat attachments, exported `.docx` answers). Must be a real public domain in production, not `localhost` |
| `NEXT_PUBLIC_API_URL` | Backend URL the **browser** talks to — baked into the frontend bundle at build time, see note above |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE`, `MAIL_FROM` | Outgoing email (password reset). Leave `SMTP_HOST` empty in dev to log the reset link to the console instead of sending real email |

The frontend itself only needs `NEXT_PUBLIC_API_URL` (`frontend/.env.local`).

## Database migrations

Schema is migrations-only (no `synchronize`). Common commands (run from `backend/`):

```bash
npm run migration:run       # apply pending migrations
npm run migration:revert    # roll back the last one
npm run migration:generate -- src/database/migrations/SomeName   # after entity changes
```

In Docker mode, use `docker compose run --rm migrate` instead (a dedicated
one-off service — the production `backend` image has devDependencies pruned
and can't run `ts-node`, see comment in `docker-compose.yml`).

## Default admin account

A first migration seeds a bootstrap admin so a fresh database always has an
entry point into `/admin`:

- Email: `admin@gmail.com`
- Password: `admin`

**Change this password immediately in any real deployment** — it exists
purely so a new environment isn't locked out before anyone signs up.

## Tests

```bash
cd backend
npm run test        # unit
npm run test:e2e    # e2e
npm run test:cov    # coverage

cd frontend
npm run lint
```

## Deployment note

This project doesn't have CI/CD — the production server has no `git`
checkout of this repo, code is copied over and rebuilt manually via SSH
(`docker compose build backend frontend && docker compose up -d --no-deps
backend frontend`, same commands as "Quick start" above, run against the
files on the server rather than a git clone). Keep this in mind: merging a
PR does not deploy it.
