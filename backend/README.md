# LegalMateVN — Backend (NestJS)

REST API (and, in Phase 2, Socket.IO gateways) for LegalMateVN: auth, users,
AI chat sessions/messages, legal documents, admin AI settings, and the planned
lawyer / consultation / wallet / payment modules.

Setup, environment variables, migrations and **coding conventions** live in the
repo root README — read it before changing code here:
[`../README.md`](../README.md) (see "Development conventions → Backend").

Quick commands (from this folder):

```bash
cp .env.example .env
docker compose up -d db mongo minio   # infra only
npm install
npm run migration:run
npm run start:dev                     # http://localhost:3000, Swagger at /api/docs

npm run lint
npm run test
```
