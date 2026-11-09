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
| Token phía client | **Giữ như cũ**: `POST /auth/login` trả `{ access_token, user }`, frontend gửi `Authorization: Bearer`, token sống **1 ngày** như `JWT_EXPIRES_IN` cũ, **không có refresh token** | Chốt ngày 2026-11-09 (phương án B'): đúng tinh thần đặc tả mà frontend gần như không đổi; refresh token để sau nếu cần |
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
deploy). `JWT_SECRET` chỉ còn ký link file ngắn hạn của MinIO. Access token và
phiên Keycloak cùng sống 1 ngày.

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

- Refresh token và đăng xuất thu hồi phiên phía server — làm khi cần token ngắn hạn.
- Đăng nhập Google/Facebook, SSO, 2FA — Keycloak làm được nhưng không trong đặc tả.
- Chuyển quên mật khẩu sang trang của Keycloak — giữ trang của LegalMate.
- Bỏ hẳn cột `Users.password` — làm sau khi chắc mọi tài khoản đã chuyển.
