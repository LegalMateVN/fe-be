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
| iOS | needs macOS + Xcode; not buildable on the Linux dev machine (built and run on the MacBook, see `../mobile-app.md` §3) |

The system Java (OpenJDK 25) is too new for the Android Gradle Plugin, which
is why Flutter points at JDK 21. To get the tools on the `PATH`:

```bash
source ~/development/env.sh   # or add that line to ~/.bashrc
flutter doctor
```

`android/gradle.properties` keeps Gradle at 3 GB and lets its daemons go
after 10 idle minutes: the template's 8 GB, idle daemons and the backend's
Docker stack ran the machine out of memory.

## Run

The Android emulator reaches the host's `localhost` as `10.0.2.2` and the iOS
Simulator as `localhost`; those are the defaults of `API_BASE_URL`
(`config/env.dart`). A phone on the same Wi-Fi needs the machine's LAN
address. Debug builds allow plain HTTP (Android: `android/app/src/debug`; iOS:
`NSAllowsLocalNetworking` in `Info.plist`), release builds HTTPS only.

```bash
emulator -avd legalmate_api35 &
flutter run                                              # emulator
flutter run --dart-define=API_BASE_URL=http://192.168.1.10:23000   # phone
```

`WEB_BASE_URL` (default `http://localhost:23001`) is only shown to admins,
who are told to sign in on the web.

## Release APK

Signed with the upload key named in `android/key.properties` (not in git;
without it the release is signed with the debug key). Keep the keystore and
its password backed up: an installed app only takes updates signed with the
same key.

```properties
storePassword=...
keyPassword=...
keyAlias=upload
storeFile=/home/<you>/development/keys/legalmate-upload.jks
```

```bash
flutter build apk --release --split-per-abi --target-platform android-arm64,android-x64
# A demo build against a backend on plain HTTP (the LAN address of the machine):
flutter build apk --release --split-per-abi --target-platform android-arm64,android-x64 \
  -P allowCleartext=true --dart-define=API_BASE_URL=http://192.168.1.10:23000
```

The APKs land in `build/app/outputs/flutter-apk/` (`app-arm64-v8a-release.apk`
for phones, `app-x86_64-release.apk` for the emulator).

## Icon and splash

Drawn from the app's mark by `tool/brand_assets.py` into `assets/branding/`,
then cut for every platform size (settings in `pubspec.yaml`):

```bash
python3 tool/brand_assets.py
dart run flutter_launcher_icons && dart run flutter_native_splash:create
```

Review the diff afterwards: both tools also rewrite project files (see
`../mobile-app.md` §6).

## Layout and design

The rules (Viettel Tammi look, folder structure, shared components, Android +
iOS) are in [`../mobile-app.md`](../mobile-app.md) §4–§6; read them before
adding a screen. In short, `lib/` mirrors `../frontend`:

| `frontend/` | `lib/` |
|---|---|
| `types/*.ts` | `models/` |
| `services/*.service.ts`, `lib/auth-session.ts` | `services/`, `services/core/` (Dio, session, SSE) |
| `store/*-store.ts` | `state/` (Riverpod) |
| `lib/` | `utils/`, `l10n/` (vi/en ARB) |
| `components/ui/` | `widgets/ui/` (buttons, fields, cards, chips, states...) |
| `components/site/` | `widgets/layout/` (hero / list / detail / form scaffolds, floating tab bar, shells) |
| `components/<feature>/` | `widgets/<feature>/` |
| `app/<route>/page.tsx` | `screens/<area>/` (thin: state + widgets), paths in `router/routes.dart` |

Colors, spacing, radii and type are tokens in `theme/tokens/`; the font is Be
Vietnam Pro, bundled in `assets/fonts/` (OFL).

## Screens

Client tabs: Home, Lawyers (search, filters, profile at `/lawyers/:slug`),
AI (signed in: answers streamed over SSE, attachments, voice, thinking
level, conversation management, source PDFs at `/documents/:id`), Bookings,
Account. Lawyer tabs: Overview, Bookings, Messages, Earnings, Account. Both
roles' own pages live under `/me/*` (profile, password, delete, settings,
notifications). Tabs not built yet say so
(see the roadmap in `../mobile-app.md` §9).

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
flutter drive --driver=test_driver/integration_test.dart \
  --target=integration_test/account_test.dart
flutter drive --driver=test_driver/integration_test.dart \
  --target=integration_test/messaging_test.dart   # as client02
```

Voice input and the file pickers need a real phone (the emulator has no
microphone or files); their logic is covered by widget tests with fakes.

Screenshots of each step are written to `build/screenshots/`.

### User guide screenshots

The in-app guide (Account → Hướng dẫn sử dụng) shows screenshots taken by
`integration_test/guide_capture_test.dart`: Android shows `assets/guide/`,
iOS `assets/guide/ios/` (same names). Run the web guide's capture first
(`frontend/guide-capture/README.md`, it books the consultations shown), then,
with Pillow installed:

```bash
python3 tool/guide_capture.py -d <android serial>          # assets/guide/
API_BASE_URL=http://localhost:23000 \
  python3 tool/guide_capture.py --ios -d <simulator id>    # assets/guide/ios/
```

`API_BASE_URL` is the backend the device reaches (default
`http://localhost:3000`; the Docker stack publishes it on `23000`).
The sign-up and sign-in shots mark "Tiếp tục với Google", which shows only
once Google is set up in Keycloak (locally: `npm run keycloak:google -- --fake`
in `../backend`, `-- --off` afterwards).
`--dart-define=GUIDE_ONLY=wallet,booking` retakes some sections only. Look at
every shot before committing: a box on the wrong element still passes.
