# LegalMateVN mobile (Flutter, Android)

One app for clients and lawyers, routed by the account's role. Admins keep
using the web. Design, decisions and the plan of the next PRs:
[`../mobile-app.md`](../mobile-app.md).

## Toolchain

Installed in the user's home, no sudo:

| Tool | Where |
|---|---|
| Flutter 3.47 (Dart 3.13) | `~/development/flutter` |
| JDK 21 (Temurin) for Gradle | `~/development/jdk-21.0.13+9` (`flutter config --jdk-dir`) |
| Android SDK 36, build-tools 36.1, emulator | `~/Android/Sdk` |
| Emulator `legalmate_api35` (Pixel 6, API 35) | `~/.android/avd` |

The system Java (OpenJDK 25) is too new for the Android Gradle Plugin, which
is why Flutter points at JDK 21. To get the tools on the `PATH`:

```bash
source ~/development/env.sh   # or add that line to ~/.bashrc
flutter doctor
```

`android/gradle.properties` keeps Gradle at 3 GB: the template's 8 GB plus
the backend's Docker stack ran the machine out of memory.

## Run

The emulator reaches the host's `localhost` as `10.0.2.2`, which is the
default `API_BASE_URL`. A phone on the same Wi-Fi needs the machine's LAN
address. Debug builds allow plain HTTP (`android/app/src/debug`), release
builds HTTPS only.

```bash
emulator -avd legalmate_api35 &
flutter run                                              # emulator
flutter run --dart-define=API_BASE_URL=http://192.168.1.10:23000   # phone
```

`WEB_BASE_URL` (default `http://localhost:23001`) is only shown to admins,
who are told to sign in on the web.

## Layout

Named after `../frontend` so both read alike:

| `frontend/` | `lib/` |
|---|---|
| `services/*.service.ts` | `services/*_service.dart`, `api_client.dart` |
| `lib/auth-session.ts` | `services/auth_session.dart` |
| `store/*-store.ts` | `state/*_state.dart` (Riverpod) |
| `types/*.ts` | `models/*.dart` |
| `components/` | `widgets/` |
| `app/<route>/page.tsx` | `screens/<area>/`, routes in `router/app_router.dart` |
| `lib/i18n/translations.ts` | `l10n/app_vi.arb`, `app_en.arb` (`flutter gen-l10n`) |

The app follows the phone's language (English, else Vietnamese) and sends it
as `Accept-Language`, so the backend's messages match.

## Screens

Client area (public, sign-in where an account is needed): Home, Lawyers
(search, filters, profile at `/lawyers/:slug`), AI assistant (signed in,
answers streamed over SSE by `services/sse.dart`), Appointments, Account.
Lawyer area: Appointments, Messages, Earnings, Account. Tabs not built yet
show "coming in a later update".

## Sign-in session

See `../keycloak-auth.md`, "Phiên đăng nhập". The app sends no `Origin`
header, so `/auth/login` and `/auth/refresh` return the refresh token in the
body.

- The refresh token (and the last user) live in `flutter_secure_storage`; the
  access token (15 minutes) only in memory.
- `AuthInterceptor` (Dio) adds the token, refreshes it 30 seconds before it
  expires, and on a `401` refreshes once and sends the request again. Requests
  failing together share one `/auth/refresh`.
- Refresh answering `401` (`auth.sessionExpired`, `accountLocked`,
  `accountDeleted`) clears the session and shows the reason on the sign-in
  screen. Network errors and `503` keep the session; at start-up the app then
  opens on the saved user.
- Log out calls `/auth/logout`, which ends this device's session only.
- An admin who signs in gets the "use the web" message; the Keycloak session
  the backend just opened is ended right away.

## Test

```bash
flutter analyze
flutter test                     # unit + widget, on a fake backend
```

On the emulator, against the real local backend and the demo data
(`npm run seed:demo` in `../backend`). It signs in several times, so keep
`AUTH_THROTTLE_LIMIT` raised in `backend/.env` (see `../CLAUDE.md`):

```bash
flutter drive --driver=test_driver/integration_test.dart \
  --target=integration_test/auth_flow_test.dart
flutter drive --driver=test_driver/integration_test.dart \
  --target=integration_test/client_browse_test.dart   # asks the real AI
```

Screenshots of each step are written to `build/screenshots/`.
