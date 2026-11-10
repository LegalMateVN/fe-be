# App mobile (Flutter) — thiết kế và kế hoạch

Tài liệu giao việc cho phần mở rộng LegalMateVN sang app Android. Viết ngày
**2026-11-09**, sau khi `develop` đã có Keycloak (xem [`keycloak-auth.md`](./keycloak-auth.md)).

Đọc hết file này trước khi làm. Nó tự chứa đủ ngữ cảnh: quyết định đã chốt, lý
do, môi trường local của Hùng, và thứ tự việc. Nguồn sự thật về nghiệp vụ vẫn là
[`phase2-data-model.md`](./phase2-data-model.md).

## 1. Quyết định đã chốt (Hùng, 2026-11-09)

| Câu hỏi | Chốt | Vì sao |
|---|---|---|
| Framework | **Flutter**, build Android trước | Hùng chọn. iOS để sau, `flutter create --platforms=android` rồi thêm sau cũng được |
| Chỗ đặt code | **`fe-be/mobile/`**, ngang hàng `backend/` và `frontend/` | Một PR sửa được cả backend lẫn app trong cùng một lượt (ví dụ thêm `/auth/refresh` và app dùng nó); tài liệu thiết kế nằm cạnh code; repo không có CI workflow nào nên thêm thư mục không vỡ gì |
| Phục vụ vai nào | **Một app, điều hướng theo vai**: đăng nhập xong vào khu khách hàng hay khu luật sư tuỳ `role` | Rẻ hơn hai app, nhưng phải làm cả nghiệp vụ luật sư (dịch vụ, lịch rảnh, nộp kết quả, thu nhập, rút tiền). Admin **không** có trên mobile, tiếp tục dùng web |
| Thứ tự làm | **Refresh token trước**, rồi mới dựng app | Làm app trước thì sau phải sửa lại toàn bộ tầng auth của app. Chi tiết ở §5 |

Hai thứ này **không** chốt lại nữa, đừng hỏi lại Hùng: Flutter, và một app điều
hướng theo vai.

## 2. Hệ thống đang có gì

LegalMateVN là khoá luận IUH của Hùng (cùng Hoàng): mở rộng chatbot AI pháp luật
thành nền tảng kết nối người dùng với luật sư đã kiểm duyệt — đặt lịch / tư vấn
ngay, chat, gọi thoại-video, ví PayOS + MoMo, đánh giá, báo cáo, tranh chấp.

Hai repo, trong `~/Projects/legalmatevn/`:

- **`fe-be`** — `backend/` (NestJS + TypeORM + Postgres/Mongo/MinIO) và
  `frontend/` (Next.js App Router). Tài liệu ở gốc repo.
- **`ai`** — dịch vụ RAG (FastAPI + LangGraph + Elasticsearch) mà backend gọi qua HTTP.

Đọc trước khi thiết kế gì mới:

1. **`phase2-data-model.md`** — nguồn sự thật về dữ liệu và nghiệp vụ. Mục
   **"Tiến độ"** ở đầu file cho biết cái gì đã xong. Phase 2 đã xong toàn bộ.
2. `README.md` — kiến trúc, convention, lệnh chạy, bảng biến môi trường.
3. **`keycloak-auth.md`** — tầng xác thực hiện tại. **Bắt buộc đọc** trước khi
   làm §5.
4. `TESTING.md` — kịch bản kiểm thử tay và lệnh chạy test.
5. `../CLAUDE.md` — cách làm việc với Hùng.

Những điểm của hệ thống ảnh hưởng trực tiếp tới app:

- **Auth**: Keycloak 26 (realm `legalmate`) giữ mật khẩu và phát access token
  RS256. `POST /auth/login` trả `{ access_token, expires_in, refresh_token,
  refresh_expires_in, user }`, client gửi `Authorization: Bearer`. Access token
  sống **15 phút**; app gọi `POST /auth/refresh { refresh_token }` để lấy cặp
  mới (phiên sống 30 ngày không dùng, tối đa 90 ngày) và
  `POST /auth/logout { refresh_token }` khi đăng xuất. App **không** gửi header
  `Origin` nên nhận refresh token trong body (web nhận trong cookie). Xong ở
  §5.
  Tài khoản mới phải xác nhận email (link Keycloak gửi) mới đăng nhập được;
  chưa xác nhận thì login trả `403` với `data.reason = "emailNotVerified"`.
- **Realtime chat**: Agora Signaling (RTM 2.x) chỉ chở *hint* đã ký, không chở
  nội dung; tin nhắn luôn lấy qua REST. Chạy được khi `AGORA_ENABLED=false` —
  lúc đó client hỏi lại `GET /realtime/chat-sync` định kỳ. Đây là đường lui
  quan trọng cho app (xem §7).
- **Gọi điện**: Agora RTC, module `consultation-call`. Chuông đổ nhờ
  `GET /conversations/current-call` — endpoint trả cuộc gọi đang mở của *người*,
  không của *phòng*.
- **Envelope**: mọi endpoint JSON trả `{ data, statusCode, message }`.
- **Throttler toàn cục**: 100 request/phút/IP; endpoint tài khoản (register,
  login, quên/đặt lại mật khẩu) chỉ **5**; upload file **10**.
- **File tải lên** kiểm bằng magic bytes, phục vụ qua link ký ngắn hạn trên tên
  miền backend.

## 3. Môi trường local của Hùng

Port lệch để chạy song song các dự án khác trên máy (thường dùng 3000/3001/5433/8000/9000/9001/9200).
Đặt trong `backend/.env` (không commit).

| Dịch vụ | Địa chỉ |
|---|---|
| Frontend | http://localhost:23001 (admin `/admin/login`: `admin@gmail.com` / `admin`) |
| Backend | http://localhost:23000 (Swagger `/api/docs`) |
| AI service | 28000 |
| Postgres / Mongo | 25433 / 27018 |
| MinIO / console | 29000 / 29001 |
| Elasticsearch | 29200 |
| **Keycloak** | http://localhost:28080 (console `/admin`, `admin` / `admin`) |
| **Mailpit** (hộp thư local) | http://localhost:28025, SMTP 21025 |

```bash
cd fe-be/backend
docker compose up -d --build backend frontend    # build lại sau khi sửa code
docker compose run --rm --build migrate          # --build để image có migration mới
npm run seed:demo                                # dữ liệu demo, mật khẩu chung Demo@123
```

Tài khoản demo: khách `client01@demo.legalmate.vn` … `client24@…`, luật sư
`nguyen.minh.tuan@demo.legalmate.vn` và 11 người nữa. Mọi tài khoản tạo trước
Keycloak (gồm admin và demo) tự chuyển sang Keycloak ở lần đăng nhập đầu, coi
như đã xác nhận email.

Node cài qua nvm, shell không tự nạp thì
`export PATH=~/.nvm/versions/node/v22.23.3/bin:$PATH`.

Test:

```bash
cd fe-be/backend  && npx jest                                  # 34 suite / 326 test
cd fe-be/backend  && npx jest --config ./test/jest-e2e.json    # 23 suite / 204 test
cd fe-be/frontend && npx tsc --noEmit && npx eslint <files>
cd fe-be/frontend && E2E_BASE_URL=http://localhost:23001 E2E_API_URL=http://localhost:23000 \
  E2E_MAILPIT_URL=http://localhost:28025 npx playwright test   # 102 pass, 3 skip
```

3 spec skip là do cấu hình máy, không phải lỗi: 2 spec MoMo cần `E2E_MOMO=1`, và
spec "Agora tắt thì phòng báo chưa bật" skip vì máy Hùng đặt `AGORA_ENABLED=true`.

**Bẫy đã gặp, đọc kỹ:**

- Test chạy trên **host**, không trong container, nên `node_modules` ở host và
  trong image là hai bản cài khác nhau. Pull về mà `package.json` đổi thì phải
  `npm ci` ở host nữa — build lại image không chạm tới nó. Triệu chứng: một
  suite jest chết vì `Cannot find module` trong khi các suite khác vẫn xanh.
- **Không bao giờ xoá volume `backend_keycloak_data`** — mật khẩu chỉ còn ở đó
  (hash bcrypt bị xoá sau khi tài khoản chuyển sang Keycloak).
- Realm Keycloak **chỉ import lần đầu** (`IGNORE_EXISTING`). Sửa
  `backend/keycloak/import/realm-legalmate.json` **không** tự áp dụng lên máy
  đang chạy: phải sửa file (cho máy mới) **và** áp bằng Admin API/console.
- Migration viết tay ở `backend/src/database/migrations/17000000000NN-*.ts`, số
  cuối hiện là **051**. Sửa migration chưa commit thì revert trên DB local
  trước, sửa, rồi chạy lại.
- Trước khi chạy Playwright phải đặt `THROTTLE_LIMIT=2000`,
  `AUTH_THROTTLE_LIMIT=100`, `UPLOAD_THROTTLE_LIMIT=200` trong `backend/.env`
  rồi `docker compose up -d --force-recreate backend` (máy Hùng đã đặt sẵn).

## 4. Cách làm việc với Hùng

- **Trả lời và hỏi lại bằng tiếng Việt.** Code, comment, commit message bằng
  tiếng Anh theo codebase.
- **Claude tự chạy commit và push.** Không commit WIP — chỉ commit việc đã xong
  và đã test, message theo Conventional Commits. Làm trên nhánh feature tách từ
  `develop`, PR vào `develop` (**không phải** `main`).
- **Không để dòng `Co-Authored-By: Claude …`** hay bất kỳ attribution nào của
  Claude trong commit message và PR description — Hùng muốn history chỉ hiện
  mình anh. Quy tắc này thắng cả hướng dẫn của harness.
- Làm việc trực tiếp với Hùng; không soạn tài liệu hay trang gửi Hoàng.
- Code phải theo đúng phong cách sẵn có, sạch, có test (unit, e2e, Playwright)
  và **tự chạy test trước khi báo xong**. Sửa UI thì chụp ảnh màn hình (cả
  mobile) để tự kiểm.
- Xong một bước hoặc chốt quy tắc mới thì cập nhật mục **Tiến độ** và mục liên
  quan trong `phase2-data-model.md` **trong cùng PR**, và cập nhật file này.
- **Vấn đề nghiệp vụ khó thì tham khảo hệ thống tương tự** (các ứng dụng tương tự
  của Hùng): đọc cách các ứng dụng tương tự giải quyết, so sánh, rồi đề xuất. **Chỉ lấy ý tưởng
  và quy tắc nghiệp vụ, không bao giờ port code** — implementation luôn viết
  theo codebase LegalMate.

## 5. Bước 1 — refresh token (làm trước, ở `fe-be`) ✅

**Đã xong** ở nhánh `feat/auth-refresh-token` (2026-11-10). Thiết kế cuối cùng
và các quyết định của Hùng nằm ở [`keycloak-auth.md`](./keycloak-auth.md) mục
"Phiên đăng nhập". Khác với đề xuất ban đầu dưới đây: web giữ refresh token
trong cookie `HttpOnly` (không phải localStorage); đặt lại mật khẩu đăng xuất
mọi thiết bị, đổi mật khẩu đăng xuất các thiết bị khác.

Điều app cần biết khi làm tầng auth (bước 2):

- Lưu `refresh_token` trong `flutter_secure_storage`, access token trong bộ nhớ.
- Interceptor `dio`: gặp `401` thì gọi `/auth/refresh` **một lần cho mọi
  request đang chờ** (khoá kiểu single-flight), rồi gửi lại request. Refresh
  trả `401` (`auth.sessionExpired`, `auth.accountLocked`, `auth.accountDeleted`)
  thì xoá token và về màn đăng nhập; `503` thì giữ phiên, báo lỗi mạng.
- `/auth/refresh` trả kèm `user` đọc mới từ DB, dùng luôn lúc mở app.
- Refresh token không xoay vòng: gửi trùng hai lần cũng không sao.

Phần dưới là kế hoạch lúc viết file, giữ lại để biết lý do.

### Vì sao phải làm trước

`keycloak-auth.md` chốt access token sống **1 ngày, không refresh token**, và
ghi refresh token vào mục "Ngoài phạm vi" với lý do "làm khi cần token ngắn
hạn". App mobile chính là lúc cần: người dùng cài app trên máy mà **bị đăng
xuất mỗi 24 giờ** là không dùng được.

Các app Android thường làm đúng chuẩn này (một interceptor gắn token)
bắt `401` kèm mã JWT hết hạn → gọi refresh → thử lại request, và phát
`TokenRefreshEvent` để WebView bên trong app cũng nhận token mới.

### Tin tốt: gần như đã có sẵn

`KeycloakService.passwordGrant` **đã** trả về `refreshToken` và
`refreshExpiresIn` (`src/modules/keycloak/keycloak.service.ts`), chỉ là
`AuthService.login` bỏ đi, dùng nó duy nhất để `endSession` khi login bị từ
chối ở bước kiểm `portal`. `KeycloakService.logout(refreshToken)` cũng đã có.

### Việc phải làm

1. **`KeycloakService`**: thêm `refreshGrant(refreshToken)` (chưa có) —
   `grant_type=refresh_token` tới `${realmUrl}/protocol/openid-connect/token`,
   lỗi có kiểu như `passwordGrant` (refresh token hết hạn / bị thu hồi phải ra
   `401`, Keycloak sập phải ra `503 auth.identityUnavailable`).
2. **`AuthService.login`** trả thêm `refresh_token` và thời hạn của nó.
3. **`POST /auth/refresh`** (`auth.controller.ts`, hiện chỉ có `register`,
   `register-lawyer`, `login`, `resend-verification`, `forgot-password`,
   `reset-password`): nhận refresh token, trả cặp token mới. Vẫn phải kiểm
   `deletedAt` / `isActive` / `role` từ bảng `Users` như `JwtStrategy` làm —
   khoá tài khoản phải có tác dụng ngay, không chờ token hết hạn.
4. **`POST /auth/logout`**: gọi `AuthService.endSession` sẵn có để thu hồi phiên
   Keycloak. Hiện **chưa có endpoint logout nào** — frontend chỉ xoá token ở
   client (`frontend/store/auth-store.ts`: `logout: () => set({ token: null, user: null })`).
   Thêm xong thì cho web gọi luôn.
5. **Thời hạn phiên trên realm**: realm đang đặt `accessTokenLifespan`,
   `ssoSessionIdleTimeout`, `ssoSessionMaxLifespan` = **86400** (1 ngày). Nghĩa
   là dù có refresh token thì phiên vẫn chết sau 1 ngày. Muốn app giữ đăng nhập
   vài tuần thì phải nâng `ssoSessionIdleTimeout` / `ssoSessionMaxLifespan`
   (hoặc dùng offline token). **Nhớ cái bẫy ở §3**: sửa file realm JSON không
   tự áp dụng, phải áp bằng Admin API/console trên máy đang chạy và ghi lệnh vào
   README. Đề xuất: access token ngắn lại (15 phút) + refresh token dài (30
   ngày) — đúng tinh thần "token ngắn hạn" mà tài liệu đã hẹn.
6. **Test**: unit cho `refreshGrant` và `/auth/refresh` (gồm đường tài khoản bị
   khoá/xoá giữa hai lần gọi), e2e đi hết đăng nhập → refresh → logout → refresh
   lại phải thất bại.
7. **Tài liệu**: cập nhật `keycloak-auth.md` (bảng quyết định và mục "Ngoài phạm
   vi"), `README.md` (bảng biến môi trường và mục Decisions), và mục Tiến độ
   trong `phase2-data-model.md`.

Làm trên nhánh `feat/auth-refresh-token`, PR vào `develop`.

## 6. Bước 2 — dựng app Flutter

**Lớp 1 xong** ở nhánh `feat/mobile-app-shell` (2026-11-10): toolchain cài
trong thư mục người dùng (Flutter 3.47 ở `~/development/flutter`, JDK 21 cho
Gradle, Android SDK 36, emulator `legalmate_api35`; `source
~/development/env.sh` để có `PATH`), khung `fe-be/mobile/`, đăng nhập/đăng ký,
refresh token, điều hướng theo vai. Cách chạy, bố cục và chi tiết phiên đăng
nhập ở [`mobile/README.md`](./mobile/README.md). Đã chốt thêm khi làm:

- Khu khách **công khai** như web (xem được trang chủ, tab nào cần tài khoản
  thì hiện nút đăng nhập); khu luật sư chỉ cho luật sư.
- Thư viện: `dio`, `flutter_secure_storage`, `flutter_riverpod` 3,
  `go_router`, `intl` + `gen-l10n` (ARB vi/en, theo ngôn ngữ máy, mặc định vi).
- Gradle để heap 3 GB (`android/gradle.properties`): mặc định 8 GB của
  template cộng Docker của backend làm máy hết RAM.

**Lớp 2 xong** ở nhánh `feat/mobile-client-browse`: màn chỉ đọc của khách
(trang chủ, tìm luật sư, hồ sơ luật sư, trợ lý AI), chi tiết ở dòng app mobile
trong mục Tiến độ của `phase2-data-model.md`. Khu khách nay có 5 tab: Trang
chủ, Luật sư, Trợ lý AI, Lịch hẹn, Tài khoản. Lớp tiếp theo là đặt lịch + ví.

Phần dưới là kế hoạch lúc viết file.

### Chưa có toolchain trên máy

`flutter` **chưa cài**, chưa có Android SDK. Java trên máy là **OpenJDK 25**,
mới hơn mức Android Gradle Plugin thường chịu được — rất có thể phải cài thêm
JDK 17 hoặc 21 và trỏ `org.gradle.java.home` / `JAVA_HOME` cho Gradle. Bước đầu
tiên là cài Flutter SDK + Android SDK (hoặc Android Studio) rồi `flutter doctor`
cho sạch, trước khi `flutter create`.

### Bố cục

Tạo bằng `flutter create --org vn.legalmate --platforms=android mobile` trong
`fe-be/`. Đặt tên thư mục trong `lib/` **soi theo `frontend/`** để hai codebase
đọc giống nhau:

| `frontend/` (Next.js) | `mobile/lib/` (Flutter) |
|---|---|
| `services/*.service.ts` | `services/*_service.dart` |
| `store/*-store.ts` | `state/*_state.dart` |
| `types/*.ts` | `models/*.dart` |
| `components/` | `widgets/` |
| `app/<route>/page.tsx` | `screens/<feature>/` |
| `lib/i18n/translations.ts` | `l10n/` |

Đề xuất thư viện (không bắt buộc, nhưng chọn rồi thì nhất quán): `dio` cho HTTP
+ interceptor (đúng chỗ đặt logic refresh, tương đương `AuthInterceptor` của
Hệ thống tương tự), `flutter_secure_storage` cho token, `riverpod` cho state,
`go_router` cho điều hướng theo vai, `agora_rtc_engine` + `agora_rtm` cho gọi
và realtime, `firebase_messaging` cho push.

### Cấu hình theo môi trường

Cách thường gặp là `productFlavors` + `buildConfigField('String', 'API_BASE_URL', …)`
cho staging và production (`build.gradle`). Phía
Flutter làm tương đương bằng `--dart-define` (hoặc `--dart-define-from-file`):

```bash
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:23000
```

**Emulator Android không thấy `localhost` của máy** — backend là
`http://10.0.2.2:23000`. Máy thật trong cùng LAN thì dùng IP LAN. Và Android
**chặn HTTP thường** từ API 28: bản debug phải bật `usesCleartextTraffic` hoặc
có `network_security_config` cho host dev; bản release giữ HTTPS.

### Điều hướng theo vai

Web tách ba cổng rất chặt (`phase2-data-model.md` §2): khách ở trang công khai,
luật sư ở `/lawyer/*`, admin ở `/admin/*`, và PR #45 còn đẩy người đăng nhập sai
khu về đúng khu của mình. App phải giữ đúng tinh thần đó: đăng nhập xong đọc
`user.role` rồi vào một trong hai shell (khách / luật sư), **không trộn menu**.
Admin không có trên app — gặp `role = admin` thì báo "hãy dùng web" chứ không
cho vào.

### Phạm vi màn hình

Khách hàng: trang chủ, tìm luật sư (lọc lĩnh vực / khu vực / giá / đánh giá /
đang sẵn sàng tư vấn ngay), hồ sơ luật sư công khai, đặt lịch, tư vấn ngay,
"Lịch hẹn của tôi", phòng chat, cuộc gọi, ví (nạp / rút / lịch sử), đánh giá,
báo cáo và khiếu nại, trợ lý AI, tài khoản.

Luật sư: lịch hẹn, hộp thoại nhận yêu cầu tư vấn ngay, phòng chat, cuộc gọi,
dịch vụ, lịch rảnh, nộp kết quả tư vấn, thu nhập, rút tiền, bật/tắt "sẵn sàng
tư vấn ngay", tài khoản.

Nên làm theo lớp, mỗi lớp một PR: (1) khung app + đăng nhập/đăng ký + điều
hướng theo vai, (2) các màn chỉ đọc của khách (tìm, hồ sơ, trợ lý AI), (3) đặt
lịch + ví, (4) chat, (5) gọi, (6) khu luật sư, (7) push.

## 7. Những thứ phải xử lý riêng

- **Push notification (FCM) — việc lớn nhất sau auth.** Web đổ chuông "có yêu
  cầu tư vấn ngay" và cuộc gọi đến bằng hint Agora ở mọi trang. App bị tắt hoặc
  chạy nền thì **chỉ push mới gọi dậy được**; app thường có `google-services.json`
  chính vì vậy. Module `notification` của backend hiện chỉ in-app + email, nên
  phải thêm bảng thiết bị FCM (soi `RealtimeDevices` sẵn có) và đường gửi. Quyết
  định trước: tư vấn ngay có `instantResponseSeconds` để luật sư trả lời, mà
  push đi qua FCM có thể chậm — cân nhắc giữ app ở foreground service hay chấp
  nhận hết hạn và hoàn 100% như hiện tại.
- **Agora trên Flutter dùng được**: `agora_rtm` **2.2.6** (đúng dòng RTM 2.x mà
  backend đang dùng) và `agora_rtc_engine` **6.6.3**. Tài liệu Agora lưu ý ghép
  Signaling ≥ 2.2.1 với RTC ≥ 4.3.0 cần vài bước tích hợp thêm — đọc FAQ của họ
  trước khi gài cả hai. **Đường lui**: `AGORA_ENABLED=false` thì chat chạy bằng
  hỏi lại `GET /realtime/chat-sync`, nên làm chat trước, RTM sau.
- **Xác nhận email** mở trang của Keycloak rồi chuyển về `FRONTEND_URL`. Người
  đăng ký trong app sẽ bị đẩy sang web rồi phải tự quay lại app. Chấp nhận
  được; muốn mượt thì thêm Android App Links để link quay thẳng vào app.
- **Nạp tiền PayOS / MoMo** là trang web của cổng: mở in-app browser rồi quay về
  app bằng deep link. URL quay về hiện trỏ `FRONTEND_URL`, phải thêm đường cho
  app.
- **Throttler** 100 request/phút/IP: nếu app polling `chat-sync` thì phải canh
  nhịp, nhất là lúc chạy nhiều emulator trên cùng một IP.
- **Link file** là link ký ngắn hạn trên tên miền backend — app tải trực tiếp
  được, nhưng nhớ gắn `Authorization` đúng chỗ cần.

## 8. Ngoài phạm vi

- iOS (thêm platform sau khi Android chạy).
- App cho admin — admin dùng web.
- Đăng nhập Google/Facebook, SSO, 2FA.
- Đẩy app lên Play Store (khoá luận chỉ cần APK và demo).

## 9. Trạng thái repo lúc viết file này

> Cập nhật 2026-11-10: §5 xong ở nhánh `feat/auth-refresh-token`; mục Tiến độ
> của `phase2-data-model.md` đã có dòng cho app mobile.

- `fe-be` và `ai` đều đang ở `develop`, cây làm việc sạch: `fe-be` ở `b81a99d`
  (PR #47, Keycloak), `ai` ở `2068bc9` (PR #10).
- Migration đã chạy tới **051** (`Users.keycloakId`, bảng `WithdrawalCodes`).
- Toàn bộ test xanh trên máy Hùng (số liệu ở §3).
- Mục Tiến độ của `phase2-data-model.md` không còn ô trống nào; app mobile là
  việc mới, chưa có dòng nào trong bảng đó — **thêm dòng cho nó khi làm PR đầu**.
- Hai việc dọn dẹp còn treo chờ Hùng quyết, **không liên quan tới app, đừng tự
  sửa**: 913 tin nhắn mồ côi trong Mongo (`consultation_messages` của các cuộc
  trò chuyện đã xoá), và bất biến §6 ở `/admin/finance` lệch 100.000đ do 4
  `withdrawal_hold` + 2 `withdrawal_refund` mất nửa đối ứng từ các lượt e2e
  ngày 02–03/11. Số dư từng ví vẫn khớp sổ cái của chính nó.
- Bản sao DB trước lần dọn gần nhất:
  `~/Projects/legalmatevn/legalmate-db-20261109-before-cleanup.sql.gz`.
