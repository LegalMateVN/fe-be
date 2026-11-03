# LegalMateVN — Frontend (Next.js)

Web UI for LegalMateVN: the AI legal assistant chat, the admin dashboard, and in
Phase 2 the lawyer search/hire flow, consultations (chat + call), wallet and
the lawyer portal.

Setup, environment variables and **coding conventions** live in the repo root
README — read it before changing code here:
[`../README.md`](../README.md) (see "Development conventions → Frontend").
Also read [`AGENTS.md`](AGENTS.md): this is Next.js 16, whose APIs differ from
older versions.

Quick commands (from this folder):

```bash
npm install
npm run dev      # http://localhost:3001 (needs the backend on NEXT_PUBLIC_API_URL, default http://localhost:3000)
npm run lint
npm run build
```
