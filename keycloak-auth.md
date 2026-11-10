# Keycloak và xác thực email khi đăng ký

Tài liệu thiết kế và kế hoạch cho việc chuyển đăng nhập sang **Keycloak**
(đặc tả mục 5 đề xuất Keycloak; trước đây hoãn, xem `spec-coverage.md`) và bắt
buộc **xác thực email** trước khi đăng nhập lần đầu. Nhánh `feat/keycloak-auth`
ở `fe-be` (và `ai` cho file hướng dẫn của trợ lý).

## Quyết định đã chốt (Hoàng + Hùng, 2026-11-09)

| Câu hỏi | Chốt | Vì sao |
|---|---|---|
| Màn đăng nhập/đăng ký ở đâu | **Giữ trang của LegalMate** (`/login`, `/lawyer/login`, `/admin/login`, `/register`, `/lawyer/register`) | Giữ ba cổng riêng, kiểm tra `portal`, giao diện song ngữ và bộ Playwright; không phải viết theme FreeMarker cho cả form đăng nhập |
| Ai giữ mật khẩu, ai phát token | **Keycloak** (realm `legalmate`) | Backend không còn băm/so mật khẩu; token ký RS256, backend kiểm qua JWKS |
| Token phía client | ~~Access token 1 ngày, không refresh token~~ (phương án B', 2026-11-09). **Thay bằng** (Hùng, 2026-11-10, nhánh `feat/auth-refresh-token`): access token **15 phút** + refresh token; phiên hết sau **30 ngày** không dùng, tối đa **90 ngày**. Web giữ refresh token trong cookie `HttpOnly`, access token chỉ trong bộ nhớ. Chi tiết ở mục "Phiên đăng nhập" | App mobile cần giữ đăng nhập nhiều tuần; access token ngắn để token lọt ra ngoài hay token còn lại sau khi đăng xuất chỉ dùng được tối đa 15 phút |
| Ai gửi email xác thực | **Keycloak** (`send-verify-email`, SMTP cấu hình trong realm) | Đúng việc của Keycloak; link trong mail là action token của Keycloak, hết hạn 12 giờ |
| Đổi email sau khi đăng ký | **Không cho đổi** — giữ như hiện tại | Email là định danh đăng nhập và là nơi đã xác thực; `UpdateProfileDto` không có trường email, không thêm |
| Nguồn sự thật của vai trò, khoá, xoá | **Vẫn là bảng `Users`** | Role guard, `isActive`, `deletedAt` giữ nguyên. **Không** tắt (`enabled=false`) user trên Keycloak khi khoá/xoá: Keycloak báo "Account disabled" *trước* khi xét mật khẩu, nên người gõ sai mật khẩu cũng biết tài khoản bị khoá — trái quy tắc "chỉ báo xoá/khoá sau khi mật khẩu đúng" |
| Tài khoản đã có (seed, admin, người dùng cũ) | **Chuyển dần lúc đăng nhập** (lazy migration), coi như đã xác thực email | Keycloak không đọc được hash bcrypt; tài khoản cũ đã dùng được trước khi có quy tắc này |
| Khi Keycloak không chạy | **Không có đường lui** về bcrypt | Một đường đăng nhập duy nhất; Keycloak nằm sẵn trong `docker compose` |

## Đã kiểm chứng trên Keycloak 26.4.2 (2026-11-09)

Chạy thử container thật trước khi viết kế hoạch:

- Tạo user qua Admin API bằng service account của client `legalmate-backend`
  (quyền `manage-users`, `view-users`, `query-users`): `201`, id nằm ở header
  `Location`. Trùng email: `409 "User exists with same email"`.
- Realm bật `verifyEmail`: đăng nhập bằng password grant khi **chưa** xác thực
  trả `400 invalid_grant "Account is not fully set up"`. Sai mật khẩu:
  `401 invalid_grant "Invalid user credentials"`. User bị tắt:
  `400 invalid_grant "Account disabled"`.
- `PUT /users/{id}/send-verify-email?client_id=&redirect_uri=` gửi mail "Verify
  email" (còn `execute-actions-email` gửi mail chung "Update Your Account" —
  không dùng). Link mở **trang xác nhận** có thêm một nút (chống trình quét
  link trong hộp thư tự xác thực hộ), bấm nút mới xác thực, rồi hiện trang
  "Your account has been updated" kèm link về `redirect_uri`. Bấm lại link cũ:
  "Your email address has been verified already".
- Required action **VERIFY_PROFILE** bật sẵn và đòi họ + tên tách đôi → phải tắt
  trong realm (tên người Việt lưu nguyên vào `firstName`).
- Token: `expires_in` 300 giây, refresh 1800 giây (mặc định; realm đặt lại 1 ngày), `iss` =
  URL công khai của realm, `aud = "account"`, `azp = "legalmate-backend"`,
  `sub` = UUID của Keycloak. Refresh chạy; logout bằng refresh token xong thì
  refresh đó hết dùng được.
- Admin API đặt mật khẩu không bị policy chặn khi realm không đặt policy (mật
  khẩu `admin` của tài khoản admin seed vẫn chuyển được).
- File realm import nhận biến môi trường dạng `${KC_SMTP_HOST}`.
- Theme có sẵn **không có tiếng Việt** (`messages_vi` không có trong jar) → phải
  viết theme `legalmate` cho email và cho vài trang Keycloak trong luồng xác thực.

## Luồng

**Đăng ký** (`POST /auth/register`, `POST /auth/register-lawyer`, admin
`POST /users`):

1. Kiểm tra DTO như cũ (mật khẩu mạnh vẫn kiểm ở DTO, không đặt policy trên Keycloak).
2. Trong một transaction: tạo hàng `Users` (`password` null) → tạo user Keycloak
   (`username = email`, `firstName = name`, `emailVerified = false`, `enabled`,
   `attributes.locale` = ngôn ngữ của request để mail đúng tiếng) → lưu
   `keycloakId`. Lỗi DB sau khi Keycloak đã tạo thì xoá user Keycloak (bù trừ).
3. Sau commit: `send-verify-email` với `redirect_uri = FRONTEND_URL + trang đăng
   nhập của cổng + ?verified=1`. Gửi mail lỗi không làm hỏng đăng ký — người dùng
   bấm "Gửi lại".
4. Response như cũ, thêm `emailVerificationSent`; giao diện hiện "Kiểm tra hộp
   thư" thay vì đưa sang trang đăng nhập.

**Đăng nhập** (`POST /auth/login`, bỏ `LocalStrategy`):

1. Tìm user theo email (`withDeleted`, như `validateUser` hiện tại).
2. Chưa có `keycloakId` mà còn hash bcrypt (tài khoản cũ): so bcrypt; đúng thì
   tạo user Keycloak với chính mật khẩu đó, `emailVerified = true`, lưu
   `keycloakId`, xoá hash. Keycloak đã có user cùng email (lần chuyển trước dở
   dang) thì gắn vào user đó và đặt lại mật khẩu.
3. Password grant. `Account is not fully set up` → `403` mã
   `auth.emailNotVerified`, `data.reason = "emailNotVerified"` để giao diện hiện
   nút gửi lại. Sai mật khẩu → `401 auth.invalidCredentials`.
4. Sau khi mật khẩu đúng mới báo xoá/khoá (`auth.accountDeleted`,
   `auth.accountLocked`) rồi kiểm tra `portal` — đúng thứ tự hiện tại.
5. Trả `{ access_token, user }` — đúng dạng cũ. Bị từ chối ở bước 4 thì kết
   thúc luôn phiên Keycloak vừa mở.

**Token**: `JwtStrategy` kiểm chữ ký RS256 bằng JWKS của realm (`jwks-rsa`),
`iss` = `KEYCLOAK_PUBLIC_URL/realms/legalmate`, `azp = legalmate-backend`; tìm
`Users` theo `keycloakId = sub` (gồm cả đã xoá để báo đúng lỗi), giữ nguyên kiểm
tra `deletedAt` / `isActive`; `role` lấy từ DB chứ không từ token. Token ký
bằng `JWT_SECRET` cũ không còn được nhận (đăng nhập lại một lần sau khi
deploy). `JWT_SECRET` chỉ còn ký link file ngắn hạn của MinIO. Access token
sống 15 phút, gia hạn bằng refresh token (mục "Phiên đăng nhập").

**Gửi lại email xác thực**: `POST /auth/resend-verification { email, portal? }`,
giới hạn như các endpoint auth + 60 giây mỗi email, luôn trả thành công chung
(không lộ email có tồn tại hay không), chỉ gửi khi user Keycloak còn
`emailVerified = false`.

**Quên / đặt lại mật khẩu**: giữ trang và mail của LegalMate (token của mình),
nhưng `resetPassword` đặt mật khẩu qua Admin API. Mở link trong mail đã chứng
minh sở hữu email nên đánh dấu luôn `emailVerified = true`. Tài khoản cũ chưa
chuyển thì tạo user Keycloak ở bước này.

**Đổi mật khẩu, tự xoá tài khoản** (cần nhập lại mật khẩu): kiểm mật khẩu cũ
bằng password grant (thu hồi ngay token vừa lấy), đặt mới bằng Admin API.

**Khoá / xoá / khôi phục / ẩn danh hoá**: chỉ DB quyết định, không đụng
Keycloak (lý do ở bảng quyết định). Ẩn danh hoá **xoá hẳn** user Keycloak (email
và mật khẩu là dữ liệu cá nhân, §7) **sau** transaction ẩn danh hoá, để một lần
khôi phục thắng cuộc đua vẫn giữ được user Keycloak của nó; cho tới khi xoá
xong, hàng vẫn giữ `keycloakId` và cron 3 giờ sáng quét lại các hàng đã ẩn danh
còn `keycloakId` (Keycloak sập chỉ làm chậm việc xoá). Hàng nào `keycloakId`
null (tài khoản chưa chuyển, user test chèn thẳng DB) thì bỏ qua Keycloak.

**User Keycloak "mồ côi"**: Keycloak đã tạo mà DB lỗi sau đó. Lỗi ngay lúc lưu
hàng `Users` thì xoá luôn; còn lại (vd giao dịch tạo hồ sơ luật sư lỗi) thì lần
đăng ký sau với cùng email thấy Keycloak báo trùng mà không hàng nào trỏ tới —
user đó tạo cách đây ít nhất 5 phút thì xoá và tạo lại, trẻ hơn thì coi như một
lượt đăng ký khác đang chạy và báo email đã dùng.

## Phiên đăng nhập (refresh token, đăng xuất)

Chốt ngày 2026-11-10 (Hùng), nhánh `feat/auth-refresh-token`, làm trước app
mobile ([`mobile-app.md`](./mobile-app.md) §5).

| Câu hỏi | Chốt | Vì sao |
|---|---|---|
| Thời hạn | Access token **15 phút** (`accessTokenLifespan` 900); phiên Keycloak hết sau **30 ngày** không dùng (`ssoSessionIdleTimeout` 2592000), tối đa **90 ngày** (`ssoSessionMaxLifespan` 7776000) rồi phải đăng nhập lại | Hệ thống tương tự dùng 30 phút / 90 ngày. `JwtStrategy` chỉ kiểm chữ ký, nên token ngắn là cách duy nhất để access token đã phát (lọt ra ngoài, hoặc còn lại sau đăng xuất) hết hiệu lực sớm |
| Web giữ token ở đâu | Refresh token trong cookie `legalmate_refresh`: `HttpOnly; Secure; SameSite=Strict; Path=/auth`, `Max-Age` = `refresh_expires_in`. Access token **chỉ trong bộ nhớ** của tab, localStorage chỉ còn `user` | Script (kể cả XSS) không đọc được refresh token; thứ duy nhất JS cầm là access token 15 phút |
| Web hay mobile | Request có `Origin` thuộc `CORS_ORIGINS` là web: refresh token vào cookie, **không** có trong body. Không có `Origin` (app mobile, script, Swagger) thì refresh token nằm trong body | Một API cho cả hai; app native không có cookie jar an toàn bằng secure storage |
| Chống CSRF | `SameSite=Strict` (trình duyệt không gửi cookie từ trang khác site) **và** backend chỉ đọc cookie khi `Origin` thuộc `CORS_ORIGINS` | Hai lớp độc lập; endpoint đọc cookie chỉ có `/auth/refresh` và `/auth/logout`, không cần token CSRF riêng |
| Xoay vòng refresh token | **Không** (`revokeRefreshToken` false, mặc định) | Bật thì hai tab hoặc app mạng chập chờn refresh cùng lúc sẽ tự đăng xuất nhau |
| Nhiều thiết bị | Mỗi lần đăng nhập là một phiên Keycloak riêng; đăng xuất chỉ kết thúc phiên đó | Đăng xuất trên web không đá app mobile và ngược lại |
| Đổi / đặt lại mật khẩu | Quên → đặt lại: kết thúc **mọi** phiên (`POST /users/{id}/logout`). Đổi khi đang đăng nhập: kết thúc mọi phiên **trừ** phiên hiện tại (claim `sid` của access token, `DELETE /sessions/{id}`) | Ai biết mật khẩu cũ mất quyền ngay ở lần refresh kế tiếp. Làm kiểu "cố gắng hết sức": Keycloak lỗi lúc này chỉ ghi log, vì mật khẩu đã đổi xong |
| Khoá / xoá tài khoản | `/auth/refresh` hỏi lại bảng `Users` như `JwtStrategy`: bị khoá/xoá thì `401` (`auth.accountLocked` / `auth.accountDeleted`) và kết thúc luôn phiên Keycloak | Khoá có tác dụng ngay, không chờ phiên hết hạn |
| Giới hạn tần suất | `/auth/refresh`, `/auth/logout` theo giới hạn chung (100/phút/IP), **không** theo giới hạn 5/phút của endpoint tài khoản | Mỗi tab, mỗi thiết bị tự refresh; không có mật khẩu nào để dò |

**API**

- `POST /auth/login` → `{ access_token, expires_in, refresh_token, refresh_expires_in, user }`
  (web: không có `refresh_token`, có `Set-Cookie`). Thời hạn tính bằng giây.
- `POST /auth/refresh { refresh_token? }` → cùng dạng với login, `user` đọc mới
  từ DB. Web không gửi body, cookie đi kèm. Phiên đã hết → `401 auth.sessionExpired`
  (web: xoá cookie). Keycloak không trả lời → `503 auth.identityUnavailable`.
- `POST /auth/logout { refresh_token? }` → kết thúc phiên Keycloak của refresh
  token đó, web xoá cookie. Luôn `200`, gọi lại lần nữa cũng được.

**Giới hạn đã biết**: access token đã phát vẫn qua được `JwtStrategy` tới khi
hết hạn (tối đa 15 phút sau khi đăng xuất hoặc đổi mật khẩu), vì backend kiểm
chữ ký offline chứ không hỏi phiên. Khoá/xoá thì không bị giới hạn này vì
`JwtStrategy` hỏi bảng `Users` mỗi request.

**Phía web** (`frontend/lib/auth-session.ts`):

- Mở tab / tải lại: còn `user` trong localStorage thì gọi `/auth/refresh` lấy
  access token rồi mới bật `hasHydrated` (các guard chờ cờ này như cũ). Khách
  chưa đăng nhập không tốn request nào.
- `apiClient` gắn token, tự refresh khi token còn dưới 30 giây; gặp `401` thì
  refresh rồi gửi lại request một lần; phiên đã hết thì xoá phiên và về trang
  đăng nhập của khu đang đứng như trước.
- Nhiều tab: `BroadcastChannel("legalmate-auth")` chuyển token mới, đăng nhập
  và đăng xuất sang các tab khác; Web Lock `legalmate-auth-refresh` cho các tab
  refresh lần lượt, tab chờ lấy luôn token tab kia vừa chia sẻ. Trong một tab,
  nhiều request cùng hỏng chỉ gây một lần refresh.
- Đăng xuất (menu khách, khu luật sư, khu admin, tự xoá tài khoản) gọi
  `/auth/logout` rồi mới xoá phiên ở mọi tab.
- Deploy: site và API phải chung tên miền gốc (vd `legalmate.vn` +
  `api.legalmate.vn`) và chạy HTTPS, không thì trình duyệt bỏ cookie.
  Localhost khác cổng vẫn là cùng site. Sau khi deploy mọi người đăng nhập lại
  một lần (localStorage cũ không có cookie đi kèm).

**Kiểm tra**: unit `keycloak.service.spec` (refresh, kết thúc phiên),
`auth.service.spec` (refresh, khoá/xoá giữa hai lần gọi, logout, đặt lại mật
khẩu), `auth-cookie.spec`, `user.service.keycloak.spec` (đổi mật khẩu giữ phiên
hiện tại); Playwright `auth-session.spec.ts` chạy trên Keycloak thật: đăng nhập
→ refresh → đăng xuất → refresh lại `401`, hai thiết bị độc lập, khoá tài
khoản, đổi và đặt lại mật khẩu, cookie `HttpOnly` và không có JWT trong
localStorage, tự refresh rồi gửi lại khi bị `401`, đăng xuất / đăng nhập lan
sang tab khác. Phiên dùng chung của bộ Playwright (`adminSession()`,
`userSession()`) tự refresh khi token sắp hết hạn.

## Hạ tầng

- `backend/docker-compose.yml` thêm:
  - `keycloak` (`quay.io/keycloak/keycloak:26.4.2`, `start-dev --import-realm`,
    dữ liệu ở volume `keycloak_data`, cổng `${KEYCLOAK_HOST_PORT:-8080}`).
  - `mailpit` (`axllent/mailpit:v1.27`, SMTP cho Keycloak lúc chạy local, web
    `${MAILPIT_HOST_PORT:-8025}`) để đọc mail xác thực; Playwright đọc link qua
    API của Mailpit.
- `backend/keycloak/realm-legalmate.json`: realm, client, service account,
  `verifyEmail`, `loginWithEmailAllowed`, chống dò mật khẩu, tắt
  `VERIFY_PROFILE`, `vi`/`en` (mặc định `vi`), thời hạn token, SMTP và URL
  frontend lấy từ biến môi trường.
- `backend/keycloak/themes/legalmate/`: theme email (`vi`, `en`, tên
  LegalMateVN) và theme login cho các trang trong luồng xác thực (tiếng Việt,
  trang "đã cập nhật" tự chuyển về site).
- Import chỉ chạy lần đầu (`IGNORE_EXISTING`): realm đã có thì sửa realm file
  không tự áp dụng. **Không xoá volume `keycloak_data`** để "import lại": mật
  khẩu chỉ còn ở Keycloak (hash bcrypt đã xoá lúc chuyển), mất volume là mọi
  tài khoản đã chuyển không đăng nhập được nữa. Đổi cấu hình realm về sau thì
  sửa realm file (cho máy mới) **và** áp dụng bằng Admin API/console trên máy
  đang chạy, ghi lệnh vào README. Deploy thật nên dùng `start` + Postgres.
- Biến môi trường mới của backend: `KEYCLOAK_URL` (backend gọi vào),
  `KEYCLOAK_PUBLIC_URL` (trình duyệt thấy, là `iss`), `KEYCLOAK_REALM`,
  `KEYCLOAK_CLIENT_ID`, `KEYCLOAK_CLIENT_SECRET`. Port Hùng: Keycloak 28080,
  Mailpit 28025.
- Migration `1700000000050`: `Users.keycloakId uuid NULL UNIQUE`, `Users.password`
  bỏ `NOT NULL` (giữ cột cho tài khoản chưa chuyển).

## Các bước làm (nhánh `feat/keycloak-auth`)

| # | Việc | Kiểm tra | Trạng thái |
|---|---|---|---|
| 1 | Hạ tầng: compose `keycloak` + `mailpit`, realm file, theme email + trang xác nhận (vi/en, tự chuyển về site), `.env.example` | realm import được, mail tiếng Việt tới Mailpit, ảnh chụp trang xác nhận desktop + mobile | ✅ |
| 2 | `KeycloakModule` / `KeycloakService` (REST bằng `fetch`, cache token service account): tạo/xoá/tìm user, gửi mail xác thực, password grant (lỗi có kiểu), kết thúc phiên, đặt mật khẩu, đánh dấu đã xác thực. Keycloak không phản hồi → 503 `auth.identityUnavailable` | `keycloak.service.spec.ts` | ✅ |
| 3 | Migration 050 + entity | chạy / revert / chạy lại | ✅ |
| 4 | Auth: register (2 cổng + admin tạo) gửi mail, login + chuyển tài khoản cũ, `resend-verification`, `JwtStrategy` qua JWKS, bỏ `LocalStrategy` / `passport-local` | `auth.service.spec.ts`; gọi API thật: đăng ký → 403 → mail → xác nhận → 200, token 24 giờ, token `JWT_SECRET` cũ bị từ chối, admin/demo cũ tự chuyển | ✅ |
| 5 | Mật khẩu và vòng đời: reset (kèm đánh dấu đã xác thực), đổi mật khẩu, tự xoá (kiểm mật khẩu qua Keycloak), ẩn danh hoá xoá user Keycloak, user mồ côi | `user.service.keycloak.spec.ts`; API thật: đổi mật khẩu, khoá chỉ báo khi mật khẩu đúng | ✅ |
| 6 | Frontend (xem bảng quyết định: store, interceptor, đăng xuất giữ nguyên): trang đăng ký "Kiểm tra email" + gửi lại, trang đăng nhập `emailNotVerified` + `?verified=1`, dịch vi/en | `tsc`, eslint, ảnh chụp desktop + mobile | ✅ |
| 7 | Test: `apiLogin` tự xác nhận qua Mailpit; spec mới `email-verification`, `lawyer-verification` đi qua email; chạy lại toàn bộ jest + Playwright | toàn bộ xanh (xem dưới) | ✅ |
| 8 | Tài liệu: mục Tiến độ, `spec-coverage.md`, README, `TESTING.md`; repo `ai`: `guide.md` thêm bước xác nhận email | đọc lại; `ai`: `test_ask_service_platform_guide.py` | ✅ |

Kết quả chạy ngày 2026-11-09 trên nhánh này (Keycloak + Mailpit thật):

| Bộ | Kết quả |
|---|---|
| `backend: npx jest` (unit) | 34 suite / 326 test pass (thêm `keycloak.service`, `auth.service`, `user.service.keycloak`) |
| `backend: npx jest --config ./test/jest-e2e.json` | 23 suite / 204 test pass (gồm `withdrawal-code` — mã rút tiền gửi email, làm cùng nhánh, xem `phase2-data-model.md` §3.3) |
| `frontend: npx tsc --noEmit`, eslint các file đổi | sạch |
| `frontend: npx playwright test` | lượt cuối (có cả mã rút tiền): 103 pass, 2 skip (MoMo sandbox chưa cấu hình trên máy này). Lượt đầu 98 pass; test gọi điện "offers the call button…" chập chờn do request bị `page.route` chặn còn bay khi trang đóng → thêm `afterEach` `unrouteAll({ behavior: "ignoreErrors" })`, chạy lại 3 vòng 18/18 pass |

`jwks-rsa` dùng nhánh 3.x (`jose` 4, CommonJS): bản 4 kéo `jose` 6 chỉ có ESM,
Node chạy được nhưng Jest không nạp được (`app.e2e-spec` hỏng như `marked`
trước đây).

## Ngoài phạm vi

- ~~Refresh token và đăng xuất thu hồi phiên phía server~~ — đã làm ở nhánh
  `feat/auth-refresh-token` (mục "Phiên đăng nhập").
- Thu hồi access token ngay khi đăng xuất (kiểm phiên ở mỗi request) — không
  làm: tốn một lượt hỏi Keycloak mỗi request, trong khi token chỉ sống 15 phút.
- Đăng nhập Google/Facebook, SSO, 2FA — Keycloak làm được nhưng không trong đặc tả.
- Chuyển quên mật khẩu sang trang của Keycloak — giữ trang của LegalMate.
- Bỏ hẳn cột `Users.password` — làm sau khi chắc mọi tài khoản đã chuyển.
