# LegalMateVN — fe-be (Frontend + Backend)

**LegalMateVN** is an online platform that connects people who need legal advice
with verified lawyers, plus an **AI Legal Assistant** that answers questions
from an admin-managed corpus of Vietnamese legal documents (laws, codes,
decrees, circulars) with Điều/Khoản/Điểm citations.

This repo holds the **Next.js frontend** and the **NestJS backend** — every
user-facing feature, all business logic and all money flows. The sibling repo
[`ai`](../ai) is a FastAPI/LangGraph RAG service that this backend calls over
HTTP; this repo contains no RAG logic itself.

> **Project status.** Phase 1 (AI chatbot + admin document/AI management) is
> done and running. Phase 2 extends it into the full platform described in the
> project spec (`IUH_LegalMateVN_TaiLieuMoTaDuAn_v1.0.pdf`): lawyer
> onboarding/verification, hiring, realtime chat & calls, wallet, payments and
> withdrawals. **Both phases are done**: every row of the feature map below is
> ✅, and the only thing waiting is registering the PayOS top-up webhook once
> the backend has a public URL (see [Deployment note](#deployment-note)). A ❌ marks
> something from the spec that was deliberately dropped, with the reasoning in
> [Decisions](#decisions). Anything added from here follows
> [Development conventions](#development-conventions) and updates this README
> in the same PR.

## Table of contents

- [Roles](#roles)
- [Feature map](#feature-map)
- [Architecture & tech stack](#architecture--tech-stack)
- [Decisions](#decisions)
- [Repository layout](#repository-layout)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Database migrations](#database-migrations)
- [Default admin account](#default-admin-account)
- [Development conventions](#development-conventions)
- [Git workflow & commits](#git-workflow--commits)
- [Tests](#tests)
- [Deployment note](#deployment-note)
- [Further reading](#further-reading)

## Roles

| Role | Who | Main capabilities |
|---|---|---|
| **User** (`user`) | Individuals/organisations needing legal help | AI assistant, search & hire lawyers, chat/call in a consultation, wallet (top-up, pay, withdraw), review/report lawyers |
| **Lawyer** (`lawyer`) | Licensed legal professionals | Register + submit credentials for verification, manage profile & service offerings, accept/reject requests, chat/call clients, track earnings, withdraw |
| **Admin** (`admin`) | Platform operators | Manage users & lawyers, verify lawyer profiles, manage the legal corpus + AI settings, monitor consultations/disputes, view (not move) all financial transactions |
| **Accountant** (`accountant`) | The one person handling money, made with `npm run accountant:create` | Signs in on `/admin/login`, sees only finance, invoices and withdrawals; the only role that adjusts wallets and pays or refuses withdrawals — `phase2-data-model.md` §11 |

## Feature map

### User

| Feature | Status | Notes |
|---|---|---|
| Register (email confirmed through a Keycloak link) / login / forgot & reset password / profile + avatar | ✅ | `auth`, `user`, `keycloak` modules — see [`keycloak-auth.md`](./keycloak-auth.md) |
| Terms of use, privacy policy, rules for lawyers; agreeing to them at sign-up | ✅ | `legal` module: the documents are versioned markdown in `backend/src/modules/legal/content/` (vi + en, Vietnamese prevails), served by the public `GET /legal/:slug` with the fee, deadlines and limits filled live from `PlatformSettings`. Web `/legal/[slug]` (outside every portal's shell so lawyers and admins can read it too) and the app's `/legal/:slug`; links in the site footer, and `/legal` (the documents with the account's agreement on record) as an item of its own in the client's and the lawyer's account menus — not the admin's, who owns the platform rather than agreeing to it. The sign-up forms (web and app) have an unticked "I agree" box — the lawyer one adds the rules for lawyers — and the backend refuses a sign-up without `acceptTerms: true` (Luật Bảo vệ dữ liệu cá nhân 91/2025, Điều 9: silence is not consent); `Users.termsAcceptedAt` / `termsVersion` record it (migration 058). Bump `LEGAL_DOCUMENTS_VERSION` when a document changes in substance |
| Delete own account (re-enter password, pick a reason) | ✅ | Soft delete: blocked at once, an admin can restore it for `ACCOUNT_DELETION_GRACE_DAYS` (14), then `AccountPurgeService` anonymizes it — see `phase2-data-model.md` §7 |
| Public home page (banner + 3 entry points, top-rated lawyers filterable by practice area, AI assistant, how it works, FAQ) | ✅ | `app/(site)`, shared red header/footer in `components/site/`. Lawyers come from the public `GET /lawyers` (filterable by area via `/?area=<slug>`; the header's "Lĩnh vực" menu goes to the search page instead). "Đặt lịch hẹn" opens the lawyer search (booking starts from a lawyer's page); "Tư vấn ngay" opens the search filtered to lawyers available now (`/lawyers?now=1`). Stock photos in `frontend/public/images` (sources in `SOURCES.md`) |
| AI assistant chat (streaming, citations, attachments, history, rename/pin, export to DOCX) | ✅ | Full page at `/assistant`, plus a floating widget on public pages (`components/chat-widget.tsx`) sharing the same state. Suggested questions come from articles actually in the corpus (public `GET /legal-topics`, built from `document_chunks.metadata`), so they're always answerable; picking one sends it. `chat-session` (Postgres), `chat-messages` (Mongo), `ai` client. The Word export: "Download" saves the `.docx` from a signed link, "View" opens that link in the Office Online viewer (needs `BACKEND_PUBLIC_URL` to be public); the mobile app downloads it through `GET /chats/sessions/:id/messages/:id/export` instead and opens it in the share sheet, and "View" shows `…/export/pdf` (the same file as a PDF) in the app's own PDF viewer, since many Android phones have no app that opens .docx |
| "Not found" fallback → suggest hiring a lawyer | ✅ | The backend sends the active practice areas with each question; the AI's intent guard tags the question with one (`practice_area`). Under a `no_context` answer the chat shows the 3 best-rated lawyers in that area (or overall) and a link to the lawyer search (`components/lawyer-suggestions.tsx`). `status` and `practiceArea` are saved on the chat message so a reloaded session still shows them |
| AI answers questions about lawyers ("who practises land law in Hà Nội", "who is available now", "is LS X free on Thursday") | ✅ | The AI service labels them `LAWYER` and answers with Gemini function calling over the public lawyer endpoints, read live; status `lawyer_info` plus the named lawyers' slugs, saved on the chat message as `lawyers`. The chat shows a card per lawyer, fetched fresh with `GET /lawyers?slugs=` (`AnswerLawyers` in `components/lawyer-suggestions.tsx`) |
| AI pre-fills a booking ("book LS X on Thursday at 9") | ✅ | The AI's `prepare_booking` tool checks the service, the free time (or that the lawyer is available now) and the problem description it wrote from the conversation, and returns a draft saved as `bookingDraft`. The chat's "Form đặt lịch đã điền sẵn" card (`components/booking-draft-card.tsx`) links to `/lawyers/[slug]?mode=&service=&start=&problem=#booking` (`lib/booking-prefill.ts`), which opens the booking panel filled in; the user books it themselves — nothing is booked or charged by the AI |
| AI explains how to use LegalMateVN ("how do I top up", "how do I become a lawyer") | ✅ | The AI service labels them `GUIDE` and answers from its hand-written guide (`ai/src/prompts/platform_guide/guide.md` — keep it in step with screen labels and flows); status `guide`. The guide's numbers come live from the public `GET /platform-settings` (the rules users and lawyers are told about, field by field — `PlatformSettingsService.getPublicRules`), not from the guide text. Links to pages of the site in an answer (`[Ví của tôi](/wallet)`) open in place, other links in a new tab (`markdownComponents.a` in `components/chat-interface.tsx`) |
| View a lawyer's profile (bio, practice details, practice areas, services & fees, work/education, reviews, similar lawyers) | ✅ | `/lawyers/[slug]`, opened from any lawyer card. Public `GET /lawyers/:slug`, `GET /lawyers/:slug/reviews`, `GET /lawyers/:slug/availability`; only `APPROVED` + active lawyers (others are a 404). Reviewer names are masked ("Nguyễn V. A.") or anonymous |
| Search/filter lawyers | ✅ | `/lawyers`: name, practice area, province, price range, minimum rating, sort; filters live in the URL so the header's "Lĩnh vực" menu links to `/lawyers?area=<slug>`. `GET /lawyers` + `GET /lawyers/provinces`. The home page lists them 8 at a time with left/right arrows (next page fetched on demand) |
| Pick a service offering and send a hire request | ✅ | The profile's sticky booking panel works on real data (services, open times = `LawyerAvailabilities` minus live `Consultations`, rules from `PlatformSettings`). A scheduled booking is confirmed in a dialog against the wallet balance and sent to `POST /consultations` (`ConsultationBookingService`): the price is held in `ESCROW` and the lawyer is notified. Guests sign in first (`/login?next=…`). An instant request (`POST /consultations/instant`, only while the lawyer is available now and free) goes through the same dialog to a waiting page with a countdown; the lawyer answers in a dialog that appears anywhere in their portal, and accepting starts the consultation at once |
| My bookings: upcoming and past, details, cancel, the lawyer's outcome | ✅ | `/consultations`, `/consultations/[slug]` (also in the account menu). Cancelling up to `cancelCutoffMinutes` before the start refunds in full; declined, expired and cancelled bookings show the refund. Reminders in the app and by email before the start — `phase2-data-model.md` §4, §7 |
| Book the same lawyer again from a consultation that is over | ✅ | A card on `/consultations/[slug]` once it has ended (`rebook` in `GET /consultations/:slug`): it reopens that lawyer's booking panel with the package and the channel of the finished consultation preselected (`lib/booking-prefill.ts`), so only a new time is left to pick. It opens the instant half only when an instant request would be taken right now (same mode as before, the package on instant, the lawyer available and not busy), otherwise scheduling. A lawyer who can no longer be hired, or who has no package on offer, gets the reason instead of a button. Nothing is booked from the card: `POST /consultations` checks everything again, overlapping times included — `phase2-data-model.md` §4 |
| Realtime chat within a consultation | ✅ | A three-column messenger for both sides (`/messages`, `/lawyer/messages`): threads, the room, and what the conversation is about. The thread column loads 20 at a time as it scrolls and searches names on the server (`GET /conversations/threads`, the mobile app's inbox too) — `phase2-data-model.md` §4. The consultation page links to the thread rather than carrying the room itself, and a floating dock (`components/messenger/chat-dock.tsx`) puts the same list and room in the corner of every other page. Sending is only possible while the consultation is in progress; the history stays readable afterwards as dispute evidence |
| 1-1 audio/video call within a consultation | ✅ | The call gets a window of its own (`/call/[slug]`, 960×640, no site frame) so the conversation stays on screen behind it, and closing the window hangs up. Only that window touches a microphone: the room keeps the call buttons and a strip that opens it or hangs up. An incoming call rings on **any** page (`components/consultation/call-ringer.tsx`, from `GET /conversations/current-call`), not only in the room. Agora RTC; a refused camera leaves the call running on sound, and with `AGORA_ENABLED=false` the room says so instead of offering the button — `phase2-data-model.md` §4, "Gọi điện trong phiên" |
| Review / report a lawyer after a completed consultation | ✅ | On `/consultations/[slug]` once completed: 1–5 stars, optional comment, anonymous on the public page; editable. Updates the lawyer's rating and notifies them. Report the lawyer, or dispute a completed consultation while the earning is on hold (it stays frozen until an admin decides) — `phase2-data-model.md` §3.2, §6 |
| Wallet: balance and transaction history | ✅ | `/wallet` for users, `/lawyer/wallet` in the lawyer portal, `wallet` module: double-entry ledger (`Wallets`, `WalletTransactions`), see `phase2-data-model.md` §3.3 / §6 |
| Wallet top-up: PayOS (VietQR, real money) and MoMo (sandbox) | ✅ | `/wallet/topup` → gateway page → `/wallet/topups/:orderCode`; `topup` module, one class per gateway. Set the keys in `backend/.env` (see `.env.example`), check PayOS with `npm run payos:check`. Works on localhost without a webhook: the order is confirmed by asking the gateway — **the webhook is a deployment step, see below** |
| Wallet: withdrawal request | ✅ | `/wallet/withdraw` (`/lawyer/withdraw` in the portal): save a bank account, ask to be paid out. The money moves to `ESCROW` at once and comes back if the request is refused or cancelled; an admin transfers it by hand — see `phase2-data-model.md` §3.3 / §6 |

### Lawyer

| Feature | Status | Notes |
|---|---|---|
| Own portal: sign-in/sign-up pages, sidebar layout, account page, preview of the public page (no links into the client site) | ✅ | `/lawyer/login`, `/lawyer/register`, `/lawyer/{profile,services,schedule,account}`, `/lawyer/preview`. `POST /auth/login` takes `portal` and refuses another role's account (403 + `accountRole`) — `phase2-data-model.md` §2 |
| Register with role Lawyer → fill profile → upload credentials → submit (`PENDING`) | ✅ | `/lawyer/profile`. A current workplace needs its address, which the admin checks (and may call to confirm). Admin approves/rejects with a reason; rejected lawyers can edit and resubmit. Uploads are checked by content (magic bytes), not the client's MIME type |
| Account status vs verification status are **separate** | ✅ | Account: active/locked (`User.isActive`). Verification: `draft` / `pending` / `approved` / `rejected` on the lawyer profile |
| Edit profile after approval; license number, bar association, education/work entries and documents change through a credential update request | ✅ | The admin approves the request; replaced documents and removed entries are kept as `superseded` and shown as old vs new; the public profile only shows approved entries |
| Service configuration: practice area, fee, duration, open hours | ✅ | `/lawyer/services` and `/lawyer/schedule` (`LawyerScheduleController`, `lawyers/me/services` + `lawyers/me/availabilities`). Fees within the platform min/max, durations on the slot step; booked services are switched off rather than deleted, a window with bookings is removed by taking them back (`force-delete`, full refunds, reason required) — rules in `phase2-data-model.md` §3.1 |
| Receive / view / accept / reject consultation requests | ✅ | `/lawyer/consultations` (tabs: new requests, upcoming, past) and `/lawyer/consultations/[slug]`; `ConsultationLawyerController`. Unanswered requests expire at `respondBy` (refund); accepted bookings start by themselves (cron) |
| Chat the user inside a consultation | ✅ | Only while the consultation is in progress; opening the room records `lawyer_joined`, which is what the no-show check looks for |
| Call the user inside a consultation | ✅ | Same strip in the lawyer portal's room; either side may call, and a missed call rings the bell (`call_missed`) |
| Consultation list & history with per-session payment info | ✅ | Price, platform fee and earning on every consultation; sending the outcome (summary, legal basis, recommendations) completes it and moves the earning to the pending balance until `earningHoldHours` have passed |
| Earnings: total, per consultation, transaction history, pending vs withdrawable, withdrawal request | ✅ | `/lawyer/earnings`: withdrawable vs waiting out the dispute window (with the date the next one lands), earned and fee paid over all time, and a row per consultation filtered by where its money sits. The wallet and withdrawals are next to it (`/lawyer/wallet`, `/lawyer/withdraw`) |

### Admin

| Feature | Status | Notes |
|---|---|---|
| Dashboard (users, sessions, token usage stats) | ✅ | `dashboard` module |
| User management (list, lock/unlock, delete, restore within the grace period with the deletion reason) | ✅ | `user` module, "Đã xoá" filter. An account holding money can't be deleted; the admin may force it, which writes the balance out of the wallet against a note (`phase2-data-model.md` §7) |
| Legal document management (upload/update/delete, ingestion progress, preview) | ✅ | `document` module → `ai` ingestion |
| AI settings (thinking levels, Gemini provider/model) | ✅ | `thinking-level`, `gemini-provider`, `gemini-model` |
| Popular-question statistics for the AI assistant | ✅ | `/admin/questions`, `question-stats` module (read-only): questions and conversations in a date range, the answers by status, the practice areas asked about with how many of each went unanswered, the phrases two or more conversations used, the questions asked more than once, and the newest questions the documents could not answer. Counted from the stored chat messages in Mongo — no Gemini call, so the same range always gives the same table |
| Lawyer management + verification queue (view credentials, approve/reject with reason, credential update requests, lock/unlock) | ✅ | `/admin/lawyers`, notifications to admins and lawyers |
| Review moderation (every review with its real reviewer, hide/show) | ✅ | `/admin/reviews`: filter by visibility, stars, anonymity, with a comment; search by client or lawyer name or email; a hidden review leaves the public profile and the rating |
| Reports and disputes queue: decide a dispute with a partial or full refund (90/10 from the lawyer's pending earning and the fee) or dismiss it | ✅ | `/admin/reports`, `/admin/reports/[id]`; `ReportService`, `WalletService.refundDisputedConsultation` |
| Consultation monitoring, history | ✅ | `/admin/consultations`: every consultation filtered by status, money, booking type, start date, names/emails or id, and an overdue tab for the ones past their time with no outcome (the same rule as the warning on `/admin/finance`, which links to it); `/admin/consultations/[slug]` shows the money, the event log with who acted, the outcome, the review and the reports. An overdue consultation whose lawyer joined the room can be cancelled with a full refund and a required reason, after reading its messages (shown only for an overdue, disputed or reported consultation); one whose lawyer never joined is refunded by the no-show run |
| Manual wallet adjustment (credit/debit with a reason shown to the user) | ✅ | Wallet button on the user list; for demos before top-ups exist |
| Finance: top-ups, payments, refunds, lawyer earnings, user & lawyer withdrawal requests | ✅ | `/admin/finance`: where the money sits, what has flowed through, the whole ledger with a type filter, and §6's invariant checked on screen. The payout queue is `/admin/withdrawals` |

## Architecture & tech stack

```
Browser (Next.js) ──REST (axios)──▶ NestJS API ──HTTP──▶ ai (FastAPI RAG)
        │                             │  │  │
        │                             │  │  └─▶ MinIO (files, shared with ai)
        │                             │  └────▶ MongoDB (messages, logs)
        └──Agora Signaling (hints) ───┤
        └──Agora RTC (voice/video)    │
                                       └───────▶ PostgreSQL (accounts, profiles, money)
```

| Area | Tech (spec) | Status in code |
|---|---|---|
| Frontend | Next.js (App Router), Tailwind CSS, shadcn/ui, Axios, Zustand | ✅ Next.js 16 / React 19 / Tailwind 4, shadcn `base-nova` style on `@base-ui/react` |
| Backend | NestJS, Docker | ✅ NestJS 11 |
| Structured DB | PostgreSQL | ✅ (pgvector image) via TypeORM — accounts, sessions, documents, settings, lawyer profiles/services/open hours, consultations and reviews (read-only so far), wallet ledger |
| Unstructured DB | MongoDB | ✅ via Mongoose — AI chat messages and consultation chat messages (`consultation_messages`, which carry their own hint-delivery state) |
| File storage | MinIO | ✅ documents, avatars, chat attachments, exports, lawyer credentials |
| Auth | Keycloak | ✅ Keycloak 26 (realm `legalmate`) holds the passwords, issues the RS256 access tokens and sends the sign-up confirmation email; the backend checks tokens against the realm's JWKS (`passport-jwt` + `jwks-rsa`). LegalMate keeps its own sign-in pages — see [Decisions](#decisions) and [`keycloak-auth.md`](./keycloak-auth.md) |
| OTP for sensitive actions | Firebase Phone OTP | ✅ by email instead of SMS: withdrawals need a code mailed to the verified address — see [Decisions](#decisions) |
| Realtime chat | Agora Signaling (RTM 2.x) carrying signed, content-free hints; messages always fetched over REST | ✅ `realtime` + `consultation-messages` modules. Replaces the Socket.IO plan: no WebSocket to hold open, and chat still works with `AGORA_ENABLED=false` (the browser reconciles on a timer). See `phase2-data-model.md` §4, realtime |
| 1-1 audio/video call | Agora RTC, on the same Agora project as the chat | ✅ `consultation-call` module: `ConsultationCallSessions`, RTC tokens for one call's channel, and a sweep cron for calls nobody closed. Unlike chat there is no fallback — media needs the server — so the button is off when Agora is |
| Background jobs | RabbitMQ | ❌ not used — see [Decisions](#decisions). Everything that runs by itself is a `@nestjs/schedule` cron: the consultation lifecycle and reminders (every minute), instant requests (every 10 seconds), stale calls, top-up reconciliation (every 5 minutes), payout reconciliation, message retention and the daily account purge |
| Payments | PayOS (QR bank transfer + webhook) | ✅ PayOS (`@payos/node`) + MoMo sandbox, one gateway class each; webhook/IPN plus reconciliation by querying the gateway |
| Logging | NestJS Logger | ✅ `LoggingInterceptor`, `AllExceptionsFilter` |
| AI assistant | Gemini + Elasticsearch (hybrid BM25 + vector search) | ✅ in the `ai` repo. The spec's Qdrant is dropped — see [Decisions](#decisions) |

## Running it by hand

[`TESTING.md`](./TESTING.md) walks the whole product through by hand: the
business loop on MoMo's sandbox (free), one small real-money loop on PayOS
including an automatic payout, the side branches worth checking (cancel,
no-show, dispute, instant consultation) and what the books must say
afterwards. Read its first section before paying anything: a wallet funded by
the MoMo sandbox must never be paid out through PayOS.

## Decisions

Where the spec and the code differ, these are the agreed choices. Don't
change them as a side effect of another task.

**Decided**

| Topic | Decision | Notes |
|---|---|---|
| Vector DB (in `ai`) | **Keep Elasticsearch**, Qdrant from the spec is dropped | Elasticsearch already provides vector (KNN) + BM25 hybrid search with RRF fusion; a second vector store adds nothing |
| Identity provider | **Keycloak, behind LegalMate's own pages.** The backend signs in with Keycloak's password grant and creates users through its Admin API; Keycloak holds the passwords, issues the tokens (RS256 access token for 15 minutes, renewed with a refresh token; a session lasts 30 days idle, 90 at most) and mails the sign-up confirmation link. The `Users` table still decides role, lock and deletion. An email can't be changed after sign-up | New features keep using `JwtAuthGuard` / `RolesGuard` / `@Roles` — nothing changes for them. Accounts from before Keycloak move over at their first sign-in. Full design: [`keycloak-auth.md`](./keycloak-auth.md) |
| Background jobs | **No RabbitMQ.** Everything that runs by itself is a `@nestjs/schedule` cron in the module that owns it | The work is periodic (expire, start, remind, settle, reconcile, purge), not a queue of messages between services: one process, one database, and a cron that can be read next to the code it drives. A broker would add a service to run and keep alive for no behaviour this platform needs |
| Sign-in sessions | **Short access token, refresh token kept out of JavaScript.** `POST /auth/login` and `POST /auth/refresh` hand out a 15-minute access token and the Keycloak refresh token; `POST /auth/logout` ends the session. The web app (requests whose `Origin` is in `CORS_ORIGINS`) gets the refresh token as an `HttpOnly; Secure; SameSite=Strict; Path=/auth` cookie and keeps the access token in memory only; the mobile app sends no `Origin` and gets it in the body. One session per device, no rotation. A password reset signs every device out, a password change every device but the current one | XSS can't steal a 30-day credential, and logout means something. CSRF: `SameSite=Strict` plus the `Origin` check. The frontend and backend must share a registrable domain (e.g. `legalmate.vn` + `api.legalmate.vn`) or browsers drop the cookie. An access token already handed out still passes for up to 15 minutes after logout. Full design: [`keycloak-auth.md`](./keycloak-auth.md) |
| OTP on withdrawals | **By email, not SMS.** A withdrawal needs a 6-digit code mailed to the address Keycloak verified at sign-up (`POST /wallets/me/withdrawals/code`, then the code with the request) | Firebase Phone Auth has needed the Blaze plan (a billing card) since Sept 2024 and bills every SMS sent, including codes nobody types. The code is tied to one account and amount, lives 10 minutes, allows 5 tries and is used once — `phase2-data-model.md` §3.3 |

Both of the questions the spec left open have been answered and are now
admin-editable rows in `PlatformSettings`, written up in
`phase2-data-model.md` §1: the platform fee (10% by default, frozen onto each
consultation when it is booked), the refund and release rules (the cancel
cutoff, the dispute window the earning waits out), and the minimum and maximum
a lawyer may charge for a service.

## Repository layout

```
fe-be/
├── backend/                       NestJS API
│   ├── docker-compose.yml         whole fe-be stack: db + mongo + minio + backend + frontend (+ migrate)
│   └── src/
│       ├── main.ts                CORS, global ValidationPipe, filters, interceptors, Swagger
│       ├── app.module.ts          registers every feature module
│       ├── common/                pagination, validators, multer helpers
│       ├── database/migrations/   hand-written TypeORM migrations (only source of schema)
│       ├── decorators/            @CurrentUser, @Roles
│       ├── filters/ interceptors/ error envelope + i18n of messages, request logging
│       ├── global/                ResponseData envelope, HttpMessage keys, Role enum
│       ├── guards/                JwtAuthGuard, RolesGuard, throttler
│       ├── i18n/                  locale middleware + vi/en message dictionary
│       ├── passports/             jwt strategy (Keycloak tokens via JWKS)
│       └── modules/<feature>/     one folder per domain (see conventions)
└── frontend/                      Next.js app
    ├── app/                       App Router: (chat) = AI chat, admin/ = admin dashboard
    ├── components/ (ui/)          feature components; shadcn primitives in ui/
    ├── hooks/                     useTranslation, usePaginatedQuery, ...
    ├── lib/                       i18n dictionary, api-error helpers, utils
    ├── services/                  one file per backend resource, all calls go through api-client.ts
    ├── store/                     Zustand stores
    └── types/                     shared TS types mirroring backend payloads
└── mobile/                        Flutter app (Android) for clients and lawyers, see mobile/README.md
    ├── lib/services/              Dio client, auth_session.dart (refresh token), one file per resource
    ├── lib/state/ router/         Riverpod state; go_router keeps each role in its own area
    └── lib/screens/ widgets/ l10n/  screens per area, shared widgets, vi/en ARB files

../ai/                             sibling repo — FastAPI RAG service
```

Existing backend modules: `auth`, `user`, `keycloak` (REST client for the realm), `chat-session`, `chat-messages`,
`ai` (HTTP client to the `ai` service), `document`, `document_chunk`,
`dashboard`, `thinking-level`, `gemini-provider`, `gemini-model`, `minio`,
`mail`, `health`, `practice-area`, `platform-settings`, `notification`,
`lawyer` (also owns `LawyerServices` / `LawyerAvailabilities`), `wallet`,
`consultation` (booking, the lifecycle after it and its every-minute cron;
instant consultations come next) and the read-only beginnings
of `review` (entity + the queries the public profile needs).

## Getting started

### Prerequisites

- Node.js 22+ and npm
- Docker Desktop (for the Docker path, and for Postgres/MongoDB/MinIO either way)
- The [`ai`](../ai) repo checked out as a **sibling directory** (`<parent>/fe-be` + `<parent>/ai`)
- LibreOffice, if you want DOCX→PDF preview outside Docker (already in the
  backend image, the x86_64 or aarch64 build to match the machine — the image
  build stops if `soffice --version` does not run) — see
  `backend/src/modules/document/document-conversion.service.ts`. Without it,
  DOCX/TXT previews, DOCX attachments and Word exports answer 503

### Quick start — Docker (recommended)

Run everything from `backend/`:

```bash
cd backend
cp .env.example .env              # edit values, see "Environment variables"

# Shared network for this stack and the ai stack — create once:
docker network create legalai_net

docker compose up --build -d
docker compose run --rm migrate   # run DB migrations once db is healthy
```

- Frontend: http://localhost:3001
- Backend: http://localhost:3000 (Swagger UI: http://localhost:3000/api/docs)
- MinIO console: http://localhost:9001 (`minioadmin` / `minioadmin123` by default)
- Keycloak admin console: http://localhost:8080/admin (`admin` / `admin` by default, realm `legalmate`)
- Mailpit (the mail Keycloak sends locally, e.g. confirmation links): http://localhost:8025

Set `KEYCLOAK_CLIENT_SECRET` before the first `up`: Keycloak reads it when it
imports the realm, once. **Never delete the `backend_keycloak_data` volume** —
the passwords live nowhere else.

The realm file is only imported into an empty Keycloak, so a change to
`backend/keycloak/import/realm-legalmate.json` also has to be applied to a
running one. Token lifetimes (`feat/auth-refresh-token`: access token 15
minutes, session 30 days idle / 90 days at most):

```bash
KC=http://localhost:8080   # KEYCLOAK_HOST_PORT
ADMIN_TOKEN=$(curl -s -X POST "$KC/realms/master/protocol/openid-connect/token" \
  -d client_id=admin-cli -d grant_type=password \
  -d username=admin -d password=admin | jq -r .access_token)
curl -s -X PUT "$KC/admin/realms/legalmate" \
  -H "Authorization: Bearer $ADMIN_TOKEN" -H 'Content-Type: application/json' \
  -d '{"accessTokenLifespan":900,"ssoSessionIdleTimeout":2592000,"ssoSessionMaxLifespan":7776000}'
```

Sign in with Google is set up the same way, on the running Keycloak
(`keycloak-auth.md`, "Đăng nhập bằng Google"): with `GOOGLE_CLIENT_ID` /
`GOOGLE_CLIENT_SECRET` in `.env`, or — locally and for Playwright — with a
stand-in realm instead of Google:

```bash
npm run keycloak:google              # Google itself (keys from .env)
npm run keycloak:google -- --fake    # realm "fake-google" plays Google
npm run keycloak:google -- --off     # hide the Google buttons again
```

Also start the [`ai`](../ai) service on the same `legalai_net` network — the
backend reaches it at `http://legalai_ai_service:8000` in Docker mode. Without
it the app comes up but AI chat and document ingestion fail.

Rebuild after pulling new code:

```bash
cd backend
docker compose build backend frontend
docker compose up -d --no-deps backend frontend
```

### Local development (hot reload)

Infra in Docker, apps natively:

```bash
cd backend
docker network create legalai_net    # first time only
docker compose up -d db mongo minio keycloak mailpit
```

Backend:

```bash
cd backend
cp .env.example .env    # defaults point at localhost:5433 / 27018 / 9000
npm install
npm run migration:run
npm run start:dev       # http://localhost:3000
```

Frontend:

```bash
cd frontend
npm install
npm run dev             # http://localhost:3001
```

The frontend reads `NEXT_PUBLIC_API_URL` from `frontend/.env.local` (default
`http://localhost:3000`). `NEXT_PUBLIC_*` vars are **inlined at build time** —
restart `next dev` after changing it; in Docker it is a build-arg and must be
set before `docker compose up --build` (see `frontend/Dockerfile`).

The `ai` service must also run locally (`AI_SERVICE_URL`, default
`http://127.0.0.1:8000`) for chat answers.

## Environment variables

Full reference with comments: [`backend/.env.example`](backend/.env.example).

| Variable | Purpose |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_NAME` | PostgreSQL connection (also used by the `ai` service — same DB) |
| `DB_SYNCHRONIZE` | Dev-only escape hatch to auto-sync schema — leave `false` |
| `JWT_SECRET` | Signs the short-lived file links (sign-in tokens come from Keycloak) |
| `KEYCLOAK_URL`, `KEYCLOAK_PUBLIC_URL`, `KEYCLOAK_REALM`, `KEYCLOAK_CLIENT_ID`, `KEYCLOAK_CLIENT_SECRET` | Keycloak as the backend reaches it / as browsers see it (the token issuer), and the backend's client |
| `KEYCLOAK_ADMIN_USERNAME`, `KEYCLOAK_ADMIN_PASSWORD`, `KEYCLOAK_SMTP_*` | Keycloak's own admin console, and the SMTP server it mails confirmation links with (Mailpit when unset) |
| `MONGODB_URI` | MongoDB connection (chat messages) |
| `MINIO_BUCKET`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`, `MINIO_REGION`, `MINIO_ENDPOINT`, `MINIO_PORT`, `MINIO_USE_SSL` | Object storage (shared bucket with `ai`) |
| `PORT` | Backend listen port inside the process/container |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins. Also decides who gets the refresh token as a cookie: a request from one of these origins is the web app |
| `AUTH_COOKIE_SECURE` | `false` drops `Secure` from the refresh cookie — only for a dev backend reached over plain HTTP on a host other than `localhost` (a LAN IP). Leave unset otherwise |
| `BACKEND_HOST_PORT`, `FRONTEND_HOST_PORT` | Host-side Docker ports, only if 3000/3001 are taken |
| `AI_SERVICE_URL` | Base URL of the `ai` service |
| `TOKEN_QUOTA_MAX_TOKENS`, `TOKEN_QUOTA_WINDOW_HOURS` | Per-user AI token quota (anti-abuse) |
| `FRONTEND_URL` | Builds password-reset email links |
| `BACKEND_PUBLIC_URL` | Browser-reachable backend URL used for signed file URLs — must be a public domain in production |
| `NEXT_PUBLIC_API_URL` | Backend URL the browser calls — baked into the FE bundle at build time |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE`, `MAIL_FROM` | The backend's own mail (password reset, reminders, withdrawal codes). Locally Mailpit: `localhost:1025` (native) or `mailpit:1025` (Docker), no user/password; empty `SMTP_HOST` only logs the link or code to the console |
| `PAYOS_PAYOUT_ENABLED`, `PAYOS_PAYOUT_CLIENT_ID/API_KEY/CHECKSUM_KEY` | Step 5.10, PayOS Chi hộ: an admin sends the transfer from the payout queue instead of making it by hand. Off by default; the keys come from "Kênh chuyển tiền" at my.payos.vn and fall back to the collecting channel's. The money comes from the payOS wallet balance |
| `AGORA_ENABLED` | `false` by default — chat then runs entirely over REST (the browser polls `/realtime/chat-sync`) and no Agora account is needed |
| `AGORA_APP_ID`, `AGORA_APP_CERTIFICATE` | From the Agora Console project (App Certificate must be enabled); both are 32 hex characters. Needed to issue Signaling tokens, and the RTC tokens calls join with |
| `AGORA_CUSTOMER_ID`, `AGORA_CUSTOMER_SECRET` | Agora Console → RESTful API key. Only the backend uses them, to push hints |
| `AGORA_HINT_SIGNING_KEY` | **Ours, not Agora's**: base64 PKCS8 RSA (≥2048-bit) key that signs the hints. Generate with `openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 \| openssl pkcs8 -topk8 -nocrypt -outform DER \| base64 -w0`. The `pkcs8` step matters: `-outform DER` on its own writes PKCS#1 on some OpenSSL builds and the backend logs `wrong tag` and signs nothing. A good key starts with `MIIEv` |
| `REALTIME_THROTTLE_LIMIT` | Signaling-token requests per minute per account (default 20); raised for the e2e suite |
| `LEGAL_CONTACT_EMAIL` | The contact address the terms of use and privacy policy give (default `support@legalmate.vn`) |

New integrations (PayOS, Redis, RabbitMQ, TURN, Firebase, ...) must add their
variables to `backend/.env.example` **with placeholder values and a comment**
and to this table, in the same PR. Never commit real secrets.

## Database migrations

Schema is **migrations-only** (`synchronize` stays off). From `backend/`:

```bash
npm run migration:run       # apply pending
npm run migration:revert    # roll back the last one
npm run migration:generate -- src/database/migrations/SomeName   # draft from entity changes, then review by hand
```

Docker mode: `docker compose run --rm migrate` (the production `backend` image
has no `ts-node`).

Naming: `src/database/migrations/<timestamp>-<PascalCaseDescription>.ts`, class
`<PascalCaseDescription><timestamp>`. The project uses a sequential fake
timestamp — use the next number after the highest existing one (currently
`1700000000044`, so the next is `1700000000045`). Every migration needs a
working `down()`, and a header comment explaining **why** the change exists.

### Demo data

The home page needs approved lawyers to look like anything. From `backend/`:

```bash
npm run seed:demo             # (re)create the demo data
npm run seed:demo -- --clean  # remove it
```

It creates 12 approved demo lawyers (each with services and open hours for
the next `scheduleHorizonDays`), 24 demo clients, past consultations with
reviews, and a few upcoming bookings. Every consultation that ever held
money goes through the real wallet ledger: each demo client gets an admin
adjustment covering their consultations, each one holds its price in
`ESCROW`, and a completed one is released to the lawyer and settled. So a
demo lawyer's wallet balance equals their earnings, `/lawyer/earnings` and
`/admin/finance` agree, and §6's invariant on a freshly migrated database is
exactly 0. A rerun or `--clean` undoes all of it, including the demo
transfers' side of `ESCROW` and `PLATFORM_REVENUE`, which outlive the
accounts. The lawyers' `avgRating` /
`reviewCount` / `completedCount` are recomputed from those rows. Every demo
account has an email ending in `@demo.legalmate.vn` (password `Demo@123`) and a
rerun replaces them (consultations and reviews included), so it never touches
real accounts. It also writes ~21 AI chats into MongoDB — questions over the
last 45 days, a few of them repeated and a few the documents cannot answer —
so `/admin/questions` has something to show; a rerun or `--clean` deletes the
chats of the accounts it removes. Rerun it now and then: open hours start from the day it runs.
Local and demo use only, never production.

## Default admin account

A migration seeds a bootstrap admin: `admin@gmail.com` / `admin`. **Change it
immediately in any real deployment.** Like every account from before Keycloak
it moves to Keycloak, already confirmed, the first time it signs in.

## Development conventions

Read this before adding code. When in doubt, copy the closest existing module
(`thinking-level` is a small, complete example; `document` is a large one).

### General

- Code, identifiers, code comments, commit messages and docs are in **English**.
  User-facing strings are **never hard-coded** — they go through the i18n
  dictionaries (Vietnamese `vi` is the default locale, `en` is the second).
- Comments explain *why* (constraints, past bugs, cross-repo coupling), not
  *what*. Keep the existing comment density.
- Keep PRs scoped to one feature/fix. No drive-by refactors or tech migrations
  (see [Decisions](#decisions)).

### Backend (NestJS)

**Module layout** — `backend/src/modules/<feature>/` (kebab-case folder):

```
<feature>/
├── <feature>.module.ts
├── <feature>.controller.ts          user-facing routes   → @Controller('<feature>s')
├── <feature>-admin.controller.ts    admin-only routes    → @Controller('admin/<feature>s')
├── <feature>-public.controller.ts   (only if needed) unauthenticated routes secured another way (signed token)
├── <feature>.service.ts             all business logic; controllers stay thin
├── dto/                             class-validator DTOs (create-*, update-*, query-*)
├── entities/                        TypeORM entities (Postgres)
├── schemas/                         Mongoose schemas (Mongo), if any
└── enums/                           enums owned by this feature
```

Register the module in `app.module.ts`. Lawyer-only routes go in a
`<feature>-lawyer.controller.ts` under `@Controller('lawyer/<feature>s')`,
mirroring the admin pattern.

**Auth & roles** — class-level guards, not per-route:

```ts
@ApiTags('Thinking Level Admin')
@Controller('admin/thinking-levels')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@ApiBearerAuth()
export class ThinkingLevelAdminController { ... }
```

Get the caller with `@CurrentUser()` (`{ id, email, role, sessionId }`,
`sessionId` being the Keycloak session of the device). `JwtStrategy`
checks the Keycloak token's signature, then looks the account up by
`keycloakId` on every request — role, `isActive` and `deletedAt` come from the
database, so locking an account takes effect immediately. Ownership checks ("this consultation belongs to this user/lawyer")
live in the service, not the controller.

**Response envelope** — every JSON endpoint returns `ResponseData`
(`src/global/globalClass.ts`), and `message` is an **i18n key**, not text:

```ts
return new ResponseData<ThinkingLevel>(level, HttpStatus.OK, HttpMessage.OK);
```

`LocalizationInterceptor` (success) and `AllExceptionsFilter` (errors)
translate the key using the request's `Accept-Language`. Paginated lists also
set `meta` (`PageMetaDto`).

**Errors & i18n** — throw Nest HTTP exceptions with a translated key:

```ts
throw new NotFoundException(t('thinkingLevel.notFound'));
```

Add every new key to **both** `vi` and `en` in `src/i18n/messages.ts`,
namespaced by feature (`lawyer.*`, `consultation.*`, `wallet.*`, ...). DTO
validation messages use the lazy form: `@IsNotEmpty({ message: () => t('validation.nameRequired') })`.

**DTOs** — the global `ValidationPipe` uses `whitelist` + `forbidNonWhitelisted`
+ `transform`, so every accepted field must be declared and decorated. Add
`@ApiProperty` for Swagger. List-query DTOs `extends PageOptionsDto` and the
service uses `paginate(queryBuilder, dto)` from `src/common/pagination`.
Beware: on PATCH, class-transformer creates unset fields as `undefined` — merge
only fields actually present (see `ThinkingLevelService.update`).

**Persistence** — choose the store by data shape:

- **PostgreSQL (TypeORM)**: anything relational or transactional — accounts,
  lawyer profiles, verification, service offerings, consultations, reviews,
  reports, wallets, ledger, withdrawals, settings. Table names are PascalCase
  plural (`'Users'`, `'ThinkingLevels'`); columns camelCase. Prefer soft-disable
  (`isActive`) over hard delete for anything referenced by history.
- **MongoDB (Mongoose)**: high-volume append-only logs — AI chat messages,
  consultation chat messages, AI conversation logs. Reference Postgres rows by
  numeric id (no real FK).
- **MinIO**: file bytes only; Postgres stores the `objectKey`. Use a key prefix
  per kind (existing: `documents/`, `avatars/`, `chat-exports/`; new e.g.
  `lawyer-documents/`). Browser
  access goes through a backend route with a short-lived signed token
  (`MinioService.signFileAccessToken`), never a direct MinIO URL.

**Calling the AI service** — only through `modules/ai/ai.service.ts`. Its TS
interfaces mirror the Pydantic schemas in `ai/src/schemas/`; a contract change
must update both repos (separate PRs, linked to each other).

### Backend modules of phase 2

All of these exist; the table says what each one owns. Keep the two chat
domains strictly apart: `chat-session` / `chat-messages` are the **AI
assistant**; user ↔ lawyer messaging is its own domain.

| Module | Responsibility |
|---|---|
| `practice-area` | ✅ Catalog of legal fields, shared by lawyer profiles, services and search filters (admin CRUD) |
| `lawyer` | ✅ `LawyerProfile` (1-1 with `User`, role `lawyer`): bio, experience, practice areas, credentials (MinIO), `verificationStatus` `PENDING`/`APPROVED`/`REJECTED`, `rejectionReason`; lawyer service offerings (area, fee, duration); public search; admin verification queue |
| `consultation` | ✅ Hire request → session lifecycle (e.g. `PENDING` → `ACCEPTED`/`REJECTED`/`CANCELLED` → `IN_PROGRESS` → `COMPLETED`, plus `DISPUTED`/`REFUNDED`); state transitions validated in the service |
| `conversation` + `consultation-messages` | ✅ A thread per (client, lawyer) pair in Postgres, its messages in Mongo, and the worker that announces them over Agora Signaling. Sending needs a consultation in progress; the history stays readable afterwards |
| `realtime` | ✅ Agora Signaling: per-tab identities (`RealtimeDevices`), token issuing, hint signing and publishing |
| `consultation-call` | ✅ Agora RTC: one open call per consultation (partial unique index), ringing TTL, the end reason derived on the server, and tokens whose channel and uid the backend decides (uid = the side, never an account id) |
| `review`, `report` | ✅ Rating + comment once per completed consultation; reports about lawyers for admin handling |
| `wallet` | ✅ `Wallet` per user/lawyer + immutable `WalletTransaction` ledger; balances: available / pending (held) |
| `topup` | ✅ Wallet top-up (the spec's `payment`): PayOS and MoMo sandbox, one gateway class each, the `/payments/payos/webhook` + MoMo IPN routes, and a cron that reconciles by asking the gateway |
| `withdrawal` | ✅ Bank accounts + withdrawal requests (users and lawyers), admin approve/reject |
| `finance` | ✅ Read-only views over the ledger for the admin finance screen |
| `earnings` | ✅ Read-only view of a lawyer's own money: withdrawable, waiting out the dispute window, earned and fee paid |
| `question-stats` | ✅ Read-only statistics over the AI chat messages for the admin's popular-question screen |
| `notification` | ✅ In-app notifications (request received, profile approved/rejected, payment done...) |

### Money & wallet rules (how the finance code works, and what to keep)

- Amounts are **integer VND**. Never use JS floating point for money. If a
  column is `bigint`, note that TypeORM returns it as a **string** — use a
  column transformer, or `integer` if the range is enough.
- A balance never changes without a matching ledger row; the balance update and
  the ledger insert happen in **one DB transaction** with a row lock on the
  wallet (`SELECT ... FOR UPDATE` / pessimistic lock).
- Ledger rows are append-only; corrections are new compensating rows (refund,
  reversal), never edits.
- PayOS webhooks: verify the signature, and make processing **idempotent** on
  the PayOS order code — a webhook can arrive more than once.

**The webhook is deliberately left for deployment.** It only makes a paid
top-up land sooner; the money arrives either way, because the result page
asks the gateway the moment the payer comes back and `TopupService` has an
every-five-minutes reconcile pass. On a laptop the gateway cannot reach the
backend at all, so a webhook needs a tunnel whose URL changes on every run
and has to be re-registered with PayOS each time — more to go wrong during a
demo than it is worth. Once the backend has a public URL:

```bash
PAYMENT_WEBHOOK_BASE_URL=https://<the backend's public URL>   # backend/.env
npm run payos:webhook -- https://<the backend's public URL>/payments/payos/webhook
```

That is the whole job: the route (`POST /payments/payos/webhook`), the
signature check and the idempotency are already in place and covered by
`topup.e2e-spec.ts`. The same URL also gives MoMo its IPN, which otherwise
falls back to the same reconcile pass. PayOS has **no** webhook for payouts
(Chi hộ) at all — that side always polls (§3.3).
- Paying for a consultation moves money into a held/pending state; it becomes
  withdrawable for the lawyer only after completion and after the earning has
  waited out `earningHoldHours` (72 by default, the window a client has to open
  a dispute). Those numbers, the cancel cutoff and the fee are
  admin-editable rows in `PlatformSettings` — `phase2-data-model.md` §1 lists
  them.
- Sensitive actions (withdrawals, bank-account changes) require OTP — **deferred**, see [Decisions](#decisions).

### Realtime (chat and calls: ✅)

Agora Signaling replaced the Socket.IO plan. The full design is in
`phase2-data-model.md` §4 ("Realtime: Agora Signaling chở hint"); the rules that
matter when touching this code:

- **Agora never carries content.** The backend publishes a signed, content-free
  hint (`realtime.sync_required`) to the recipient's Agora user channel; the
  client verifies it and then fetches the real data from our REST API
  (`GET /realtime/chat-sync`). Messages are only ever read from the backend.
- **Files go in one request.** A file sent in the room uploads and becomes the
  message in a single call (`POST /conversations/:slug/messages/file`), unlike
  the AI chat's attachments, which stage first and commit on send. Both sides of
  the thread can open it, so permission comes from the conversation, never from
  a userId baked into the object key — see `ConsultationAttachmentService`.
- **The message and the intent to announce it commit together.** Mongo runs as a
  single node here (no multi-document transactions), so the hint's state lives
  on the message document itself (`notify`) and goes in with one `insertOne` —
  do not add a separate outbox collection.
- **Verify every hint.** Anyone in the same Agora app can publish to a user
  channel. The signature covers the recipient's identity, so a client must check
  it (and the expiry, and the event id for duplicates) before syncing, with the
  public key fetched from `GET /realtime/hint-verification-key` over HTTPS —
  never a key that arrived with a hint.
- **Identity is per browser tab** (`RealtimeDevices`), because Agora allows one
  connection per identity; a tab registers itself and heartbeats, which is also
  what keeps a lawyer `online`.
- **It has to work with Agora off.** `AGORA_ENABLED=false` is the default: no
  token is issued, no hint is sent, and the frontend reconciles on a timer
  instead. Never make chat depend on the hint arriving — treat it as a nudge
  that may be lost, which is why the client also reconciles on login, on
  reconnect and periodically.
- **Ringing somebody is not messaging them.** A module that only wants to nudge
  a user (an instant request) imports `RealtimeHintModule`, not `RealtimeModule`
  — the latter also carries the routes a tab calls, which need `LawyerModule`
  and would close a circle back through `ConsultationModule`. Publish the hint
  **after** the transaction commits (a hint means "ask the backend again") and
  treat a failure as nothing: the portal polls anyway.
- **Calls (step 8) reuse all of the above** and add Agora RTC tokens per call
  session — but audio has no fallback the way chat does, so `AGORA_ENABLED=false`
  turns calling off rather than degrading it. A call runs in its own window
  (`/call/[slug]`), which is the only place that touches a microphone; an
  incoming one rings on any page from `GET /conversations/current-call`, and the
  window tells the tabs behind it to resync over a `BroadcastChannel` — nobody
  gets a hint about their own call.

### Frontend (Next.js)

- **Read `frontend/AGENTS.md` first**: this is Next.js 16 with breaking changes
  vs older versions — check `node_modules/next/dist/docs/` before using an API
  you aren't sure about.
- **Layering**: page/component → Zustand store (`store/`) → service function
  (`services/<resource>.service.ts`) → `apiClient` (`services/api-client.ts`).
  Components never call axios directly. Service functions unwrap the
  `ApiEnvelope<T>` and return `response.data.data`.
- `apiClient` already attaches `Authorization` and `Accept-Language` and
  handles 401 → logout + redirect. Show backend errors with
  `getApiErrorMessage(err)` (already translated by the backend).
- **Types** in `types/<domain>.ts`, mirroring backend payloads by hand.
- **i18n**: every UI string goes through `useTranslation()`; add keys to both
  `vi` and `en` in `lib/i18n/translations.ts`, namespaced (`lawyer.*`,
  `wallet.*`...).
- **UI**: shadcn primitives in `components/ui/` (style `base-nova`, built on
  `@base-ui/react`, icons from `lucide-react`). Add new primitives with the
  shadcn CLI rather than hand-writing them; feature components live directly
  in `components/`. Support light/dark theme and mobile widths.
- **Logo**: the red LM logo is `components/brand-mark.tsx` (a white tile on
  the red header, footer and sign-in pages, and beside "LegalMateVN" in the
  sidebars and the AI chat), never a lucide icon. Its images, the favicon and
  `app/icon.png` / `app/apple-icon.png` come from the app's
  `mobile/assets/branding/logo_mark.png` via `mobile/tool/brand_assets.py`.
- Admin list pages use `usePaginatedQuery` + `components/ui/pagination.tsx` +
  `sortable-table-head.tsx`, like `app/admin/(protected)/users/page.tsx`.
- **Route guards** are done in `(protected)` layouts using `useAuthStore`
  (`hasHydrated` + role check), like `app/admin/(protected)/layout.tsx`.

Current routes — the client site sits under the shared site header (`app/(site)`, `components/site/site-shell.tsx`): `/` (public home page), `/assistant` and `/assistant/sessions/[slug]`
(AI chat under the site header; old `/sessions/[slug]` links redirect there),
`/profile`, `/consultations` and `/consultations/[slug]` (the client's bookings), `/documents/[slug]/view`,
`/lawyers` (search), `/lawyers/[slug]` (public lawyer profile),
`/messages` and `/messages/[slug]` (the messenger — an app screen one viewport
tall, like `/assistant`); `/call/[slug]` stands outside every shell (`app/call`,
no header, no footer, no dock): it is the window a call opens in, not a page of
the site;
the sign-in pages `app/(auth)`: `/login`, `/register` (clients only),
`/forgot-password`, `/reset-password` — like `/lawyer/login`, `/lawyer/register` and
`/admin/login` they use `components/auth/auth-shell.tsx` (a pitch panel beside
the form, no site header or footer); the lawyer portal `app/lawyer`: `/lawyer/login`, `/lawyer/register`, `/lawyer/preview`
(full-screen preview of the public page, opened from the services page) and `/lawyer/(protected)/{consultations,messages,profile,services,schedule,earnings,wallet,withdraw,account}`
(sidebar layout), `/admin/login`, `/admin/(protected)/{dashboard,users,lawyers,reports,reviews,finance,withdrawals,documents,ai-management,practice-areas,settings,account}`.
Each role signs in on its own page and gets its own interface (`lib/portal.ts`);
`/profile` is the clients' account page and sends lawyers/admins to theirs.

A new page goes in the area whose sign-in guards it: the client site under
`app/(site)` (it gets the site header, the AI widget and the messages dock), the
lawyer portal under `app/lawyer/(protected)` (add it to `NAV_GROUPS` in its
`layout.tsx`), the admin area under `app/admin/(protected)`. Only something that
is not a page of the site — the call window — sits outside them all.

## Git workflow & commits

- Remote: `origin` = `LegalMateVN/fe-be`.
- Branches: `main` = stable/release, `develop` = integration. Work on
  `feat/<topic>`, `fix/<topic>`, `docs/<topic>`, `perf/<topic>`,
  `refactor/<topic>` branched from `develop`; open a PR into `develop`; merge
  `develop` → `main` for a release.
- Commits follow **Conventional Commits** in English, imperative mood:
  `feat(lawyer): add verification queue for admins`,
  `fix(chat): ...`, `docs: ...`. Scope = module/area name.
- A PR that changes the BE ↔ AI contract links the matching PR in `ai`.

## Tests

```bash
cd backend
npm run lint
npm run test        # unit (*.spec.ts next to the code)
npm run test:e2e
npm run test:cov

cd frontend
npm run lint
npm run build       # type-checks the whole app
npm run test:e2e    # Playwright, browser flows against the running stack
```

The backend E2E suites all talk to the **same database** and to shared rows
(the `ESCROW` and `PLATFORM_REVENUE` wallets), so `test/jest-e2e.json` pins
`maxWorkers: 1`. Running them in parallel makes any test that measures a
balance before and after flaky.

The same config maps `marked` to the package's UMD build. `marked` is
ESM-only, Jest does not transform `node_modules`, and `app.e2e-spec.ts` is the
one suite that imports the whole `AppModule` — so without the mapping it dies
on `Unexpected token 'export'` inside `marked.esm.js`, reached through
`chat-messages` → `chat-message-export.service.ts`.

The frontend E2E tests (`frontend/e2e/`) drive a real browser against a
running stack (`docker compose up -d` in `backend/`, migrations applied) and
clean up the accounts they create. First run `npx playwright install
chromium` once. Keycloak and Mailpit must be up: a new account confirms its
email before it can sign in, and `apiLogin` (`e2e/helpers.ts`) does that by
opening the link from Mailpit (`E2E_MAILPIT_URL`, default
`http://localhost:8025`). Specs that need a consultation further in its life than the
clock allows (e.g. a completed one to review) move it in time through
`e2e/db.ts`, which connects with `backend/.env`'s database settings — so the
database must be reachable from the machine running the tests. They default to ports 3001/3000; when the stack runs on other
host ports, point them there:

```bash
E2E_BASE_URL=http://localhost:23001 E2E_API_URL=http://localhost:23000 npm run test:e2e
```

Three rate limits a minute stand in the suite's way: 100 requests per IP for
any endpoint, 5 for the account ones (`register`, `register-lawyer`, `login`,
forgot/reset password) and 10 for file uploads. One run makes far more of each,
so set `THROTTLE_LIMIT=2000`, `AUTH_THROTTLE_LIMIT=100` and
`UPLOAD_THROTTLE_LIMIT=200` in `backend/.env` and recreate the backend
(`docker compose up -d --force-recreate backend`) before running the suite.
Leave all three unset in production. Without them the suite fails with HTTP 429
in whichever spec happens to cross a limit, which is rarely the one at fault. A new test should still avoid logging in where
it can: the admin signs in once in `e2e/global-setup.ts`, and `userSession()`
is a client account the whole suite shares.

The backend E2E suites move money through the shared `ESCROW` and
`PLATFORM_REVENUE` wallets. Each suite that does takes a snapshot of those
wallets and puts them back when it finishes (`test/system-wallets.ts`), so a
run leaves §6's invariant exactly as it found it instead of drifting a little
further every time.

Business rules with money or state transitions (wallet, consultation) must
ship with unit tests for their service.

## Deployment note

The thesis deployment (a rented VPS until 2026-12-23) is written up step by
step in [`deploy.md`](./deploy.md): `backend/docker-compose.prod.yml` layered
over the dev compose file, Caddy for HTTPS, and three scripts in
`backend/deploy/` (`server-setup.sh` once, `make-env.sh` once, `deploy.sh`
for every deploy). There is no CI/CD: merging a PR does not deploy it; run
`deploy.sh` on the server. Behind a proxy set `TRUST_PROXY=1`, or the rate
limits see every visitor as the proxy's IP.

The refresh cookie needs the site and the API on the same registrable domain
(`legalmate.vn` and `api.legalmate.vn`), served over HTTPS, with the site's
origin in `CORS_ORIGINS`. After deploying `feat/auth-refresh-token`, apply the
token lifetimes to the running Keycloak (command under
[Quick start](#quick-start--docker-recommended)); everyone signs in once more.

One step waits for that server: registering the PayOS top-up webhook, which
needs a public URL. Money arrives without it — see
[Money & wallet rules](#money--wallet-rules-how-the-finance-code-works-and-what-to-keep)
for the command and why it is left until then.

## Further reading

- [`architecture.md`](architecture.md), [`backend-architecture.md`](backend-architecture.md),
  [`ai-service-architecture.md`](ai-service-architecture.md) — diagrams of the
  **Phase 1** (chatbot) system; Phase 2 components aren't in them yet.
- [`phase2-data-model.md`](phase2-data-model.md) — Phase 2 data model and
  business rules: lawyers, scheduling and instant consultations, wallet, disputes.
- [`spec-coverage.md`](spec-coverage.md) — what the project spec asks for,
  where each of those features lives, and what was deliberately dropped (in
  Vietnamese, written to be read side by side with the spec PDF).
- [`../ai/README.md`](../ai/README.md) — AI service setup, RAG pipeline, API contract.
