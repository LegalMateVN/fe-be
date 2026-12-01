# User guide screenshots

`capture.spec.ts` takes the screenshots of the web user guide (`/guide`,
`lib/guide.ts`) and saves them as `public/guide/web/<topic>-<step>.jpg`, each
with the places its step mentions boxed in red and numbered.

It runs against the local stack with the demo data (`npm run seed:demo` in
`backend`), as the demo client `client01@demo.legalmate.vn` and the demo lawyer
`nguyen.minh.tuan@demo.legalmate.vn` (password `Demo@123`):

```sh
npx playwright test -c playwright.guide.config.ts
```

The sign-in shots show the "Tiếp tục với Google" button, so Google sign-in
must be on (`npm run keycloak:google` in `backend`, or `-- --fake` locally).
The backend needs the PayOS pay-in keys (the top-up step shows PayOS as
available) and Agora (`AGORA_ENABLED=true` with its keys: the call step rings
the lawyer for real, then hangs up). The app's capture
(`mobile/tool/guide_capture.py`) uses the same stack and scenario.

`scenario.ts` first books four consultations between the two and moves them to
the states the guide shows (completed with an invoice, in progress, a new
request, accepted), tops the client's wallet up and adds a bank account to each
side. The scenario is kept in `.scenario.json` (git-ignored) so a rerun, or a
run of one topic (`-g booking`), reuses it; `GUIDE_NEW_SCENARIO=1` books a fresh
one (bookings an earlier run left open are cancelled or completed first).

Run it again whenever a page the guide shows changes, and look at the shots
before committing them: a box that lands on the wrong element still "passes".
When a step's sentence changes, keep its (1), (2)… in the same order as the
marks passed to `shoot()`.
