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
   nhập của cổng + ?verified=1` (thêm `&app=1` khi đăng ký từ app, xem mục
   "Xác nhận email từ app"). Gửi mail lỗi không làm hỏng đăng ký — người dùng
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

## Xác nhận email từ app

Hùng phát hiện lúc demo (7/12/2026): đăng ký trên app, mở link xác nhận trong
hộp mail của điện thoại thì Keycloak xác nhận xong lại chuyển sang trang đăng
nhập **web**, không về app. Link web không mở được app vì APK khai báo App
Links cho `legalmate.vn` (giá trị mặc định của `webLinkHost`), web chưa có
`/.well-known/assetlinks.json`, và trình duyệt chỉ chuyển sang app khi người
dùng bấm, không chuyển khi trang tự chuyển bằng JavaScript.

Hoàng chốt (fe-be PR #160, ai PR #71 — hướng dẫn của trợ lý AI):

- **Chỉ tài khoản đăng ký từ app** mới được dẫn về app. Đăng ký trên web thì
  trang xác nhận vẫn tự chuyển về trang đăng nhập web như cũ.
- Đăng ký từ app, mở mail trên **điện thoại Android hoặc iPhone/iPad**: chỉ
  hiện một nút **"Mở ứng dụng LegalMateVN"**, không có lựa chọn "Tiếp tục trên
  web". (iOS thêm sau khi Hùng cài app lên iPhone thật qua Xcode.)
- Đăng ký từ app, mở mail trên **máy tính**: không có nút mở app, chỉ hiện
  dòng "Hãy quay lại ứng dụng LegalMateVN trên điện thoại để đăng nhập."

Cách làm (không cần build lại APK):

- Backend: `POST /auth/register`, `/auth/register-lawyer` và
  `/auth/resend-verification` có header `X-Client: app` (app gửi kèm mọi
  request) thì `redirect_uri` là `…/login?verified=1&app=1` (hoặc
  `/lawyer/login`) — `verifiedRedirectUri` trong `user/sign-in-page.ts`,
  `isAppRequest` trong `auth/session-kind.ts`. Gửi lại mail xét theo nơi bấm
  "Gửi lại".
- Theme `login/info.ftl`: `pageRedirectUri` có `app=1` thì không tự chuyển
  trang. Trên Android, script đổi link thành
  `intent://login?verified=1&app=1#Intent;scheme=legalmate;package=vn.legalmate.legalmate;S.browser_fallback_url=<trang web>;end`:
  bấm vào thì app mở màn đăng nhập kèm "Email đã được xác nhận" (link
  `legalmate://` app đã nhận từ bước 10 của `mobile-app.md`, có trong APK
  v1.1.0); máy chưa cài app thì trình duyệt mở trang đăng nhập web. Trên
  iPhone/iPad (iPadOS nhận ra bằng `MacIntel` + màn cảm ứng) nút là
  `legalmate://login?verified=1&app=1` (scheme đã khai báo trong `Info.plist`);
  Safari hỏi "Mở trong LegalMateVN?" rồi mở app. iOS không có đường dự phòng
  như `intent://`: máy chưa cài app thì Safari báo địa chỉ không hợp lệ.
  Không thêm hẹn giờ chuyển sang web vì nó cắt ngang câu hỏi của Safari, và
  tài khoản đăng ký từ app thì máy thường đã có app. Universal Links (cách
  chuẩn) cần tài khoản Apple Developer trả phí, chưa làm. App đang đăng nhập
  sẵn thì vào trang chủ như web.
- Đã thử: Playwright (`email-verification.spec.ts`, giả lập Pixel 7, iPhone 15
  và máy tính) và emulator Android 14 với Chrome thật: app đã đăng nhập, app
  đã đăng xuất (màn đăng nhập có thông báo), máy chưa cài app (sang trang web).
  iPhone thật: Hùng thử.
- Keycloak production giữ cache theme: `deploy.sh` restart Keycloak khi file
  trong `keycloak/themes` đổi (so mã băm với `~/legalmate/.keycloak-theme.sha256`).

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
| Nhiều thiết bị | Mỗi lần đăng nhập là một phiên Keycloak riêng; đăng xuất chỉ kết thúc phiên đó. Từ 3/12/2026 mỗi tài khoản giữ **một phiên web và một phiên app** (mục "Một phiên cho mỗi loại thiết bị" bên dưới) | Đăng xuất trên web không đá app mobile và ngược lại |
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
`JwtStrategy` hỏi bảng `Users` mỗi request. Từ 3/12/2026 phiên của web và app
có dòng trong `UserSessions` mà `JwtStrategy` cũng hỏi, nên với hai loại đó
đăng xuất và đổi mật khẩu chặn token ngay; giới hạn này chỉ còn với phiên mở
bằng script / Swagger.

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

## Một phiên cho mỗi loại thiết bị

Hoàng yêu cầu 2026-11-27, làm 3/12/2026 (fe-be PR #151, ai PR #62, migration
066). Như Zalo:

| Đang đăng nhập ở | Đăng nhập thêm ở | Kết quả |
|---|---|---|
| App máy A | App máy B | App máy A bị đăng xuất, báo "Tài khoản vừa đăng nhập trên thiết bị khác…", hết nhận push |
| Web trình duyệt 1 | Web trình duyệt 2 (máy khác, hoặc trình duyệt khác cùng máy) | Mọi tab của trình duyệt 1 về trang đăng nhập của khu đang đứng, cùng thông báo |
| App | Web (hoặc ngược lại) | Cả hai giữ nguyên |
| Web, nhiều tab cùng trình duyệt | — | Một phiên (cùng cookie), không sao |

Mọi vai (khách, luật sư, admin), mọi cách đăng nhập (mật khẩu, Google).

| Câu hỏi | Chốt | Vì sao |
|---|---|---|
| Biết là web hay app | Web: `Origin` thuộc `CORS_ORIGINS` (như cookie). App: header `X-Client: app` (Dio gửi ở mọi request). Không có cả hai (script, Swagger, test API của Playwright) thì **không giới hạn**, không ghi dòng nào | Không phá script và bộ Playwright (đăng nhập API cùng tài khoản nhiều lần) |
| Ghi ở đâu | Bảng `UserSessions` (migration 066): `userId`, `sessionId` = claim `sid` của Keycloak (unique), `kind` web/app, `createdAt`, `endedAt`, `endedReason` replaced/logout/password. Partial unique index `(userId, kind) WHERE endedAt IS NULL` | Index giữ tối đa một phiên mở mỗi loại kể cả hai máy đăng nhập cùng lúc (máy thua cuộc đua thử lại và thay máy kia). Không dùng hai client Keycloak riêng: phải đổi realm, `azp`, refresh, script |
| Lúc đăng nhập | `login` / `googleSignIn` có token rồi: một transaction `UPDATE … SET endedAt, endedReason='replaced' WHERE userId, kind, endedAt IS NULL RETURNING sessionId` rồi `INSERT` phiên mới. Sau đó xoá `PushTokens` của phiên vừa đóng và `DELETE /sessions/{sid}` trên Keycloak (cố gắng hết sức). Ghi lỗi thì kết thúc phiên Keycloak mới và báo lỗi | Bảng quyết định; Keycloak lỗi lúc này vẫn chặn được nhờ bước dưới |
| Đá ngay | `JwtStrategy` hỏi `UserSessions` theo `sid` mỗi request (một truy vấn theo khoá unique); `/auth/refresh` cũng hỏi trước khi gọi Keycloak. Phiên `replaced` → `401` `data.reason = "signedInElsewhere"` (`auth.signedInElsewhere`); `logout` / `password` → `401 auth.sessionExpired`. Không có dòng (token cũ, script) thì cho qua | Không chờ access token 15 phút hết hạn |
| Đăng xuất, mật khẩu | `/auth/logout` đóng dòng theo `sid` của refresh token (`logout`); đổi / đặt lại mật khẩu đóng mọi dòng trừ phiên hiện tại (`password`). Khoá / xoá tài khoản đã có `JwtStrategy` hỏi `Users` | Bảng luôn khớp Keycloak; token đã phát hết hiệu lực ngay |
| Web | `lib/auth-session.ts`: refresh trả `signedInElsewhere` → xoá phiên mọi tab (`BroadcastChannel` mang lý do) và mỗi tab hiện **hộp thoại giữa màn hình** "Bạn đã bị đăng xuất" (`components/auth/signed-out-dialog.tsx`, như app), chỉ đóng bằng nút đỏ "Đăng nhập lại" → trang đăng nhập của khu đang đứng. Tab được nhìn lại (`visibilitychange`, tối đa 10 giây một lần) gọi `/auth/refresh` để biết ngay | Người dùng quay lại tab là thấy, như Zalo web |
| App | `AuthInterceptor` gửi `X-Client: app`; refresh `401` thì `AuthSession.ended` mang câu của backend. App tự đăng xuất kèm câu báo (bị đá, phiên hết hạn, bị khoá; cả khi mở app trên phiên đã lưu mà phiên đó đã kết thúc) thì hiện **hộp thoại giữa màn hình** "Bạn đã bị đăng xuất" với câu báo, nút "Đăng nhập lại" mới sang màn đăng nhập (`signedOutWithNotice` trong `router/redirect.dart`, gắn ở `routerProvider`) | Người dùng biết ngay vì sao, không bị chuyển màn bất ngờ; khu khách vẫn xem được khi chưa đăng nhập |
| Push | `PushTokens.sessionId` ghi phiên đã đăng ký token (`POST /push/tokens`); phiên bị thay thì xoá token đó | Máy cũ không nhận thông báo của tài khoản nữa. Không gửi push `signed_out`: máy cũ mở app là gặp `401` và thấy câu báo |
| Ngoài lề | Cuộc gọi đang diễn ra trên máy bị đá rớt khi máy đó gọi API / Agora token hết; `RealtimeDevices` của máy cũ tự hết hạn như hiện nay | Chấp nhận được |

**Kiểm tra**: unit `user-session.service.spec` (thay phiên, xoá push, Keycloak
lỗi, thua cuộc đua thì thử lại), `session-kind.spec`, `jwt.strategy.spec`,
`auth.service.spec` (ghi phiên, refresh báo `signedInElsewhere`, logout đóng
dòng), `user.service.keycloak.spec` (đổi mật khẩu), `push.service.spec`; app
`auth_interceptor_test` (`X-Client`), `redirect_test` (khi nào hiện hộp thoại); Playwright `auth-session.spec.ts` "signing
in on another browser…" (hai trình duyệt, hai tab cùng hiện hộp thoại, Esc
không đóng được, nút dẫn sang `/login`, phiên app vẫn refresh được). Chạy tay trên backend local: điện thoại A bị đá ngay sau khi
B đăng nhập, mất push; web không đá app; trình duyệt 2 đá trình duyệt 1; script
không giới hạn; ba app đăng nhập cùng lúc vẫn chỉ một phiên mở; đăng xuất chặn
access token ngay. Thử trên điện thoại thật (Realme) + emulator với APK trỏ
backend local: máy đăng nhập sau đá máy trước, máy cũ mất push token; máy cũ
đang mở app thì thao tác kế tiếp hiện hộp thoại, đang tắt app thì mở lên là
thấy hộp thoại; bấm "Đăng nhập lại" sang màn đăng nhập.

## Đăng nhập bằng Google

Chốt ngày 2026-11-27 (Hoàng), nhánh `feat/google-login`. Chạy được ngay trên
localhost với Google thật: chỉ cần một OAuth client (§ cuối mục này). Facebook đã cân nhắc
và bỏ (thủ tục app của Meta nhiều, phải duyệt mới cho người lạ dùng).

| Câu hỏi | Chốt | Vì sao |
|---|---|---|
| Cổng nào có nút Google | **Chỉ cổng khách hàng** (`/login`, `/register`) | Luật sư phải nộp hồ sơ, admin không cần. Tài khoản luật sư/admin đi qua nút Google bị từ chối (403 kèm `accountRole`, trang hiện link sang đúng cổng) và **liên kết bị gỡ lại** |
| Email Google đã có tài khoản LegalMate | **Hỏi rồi bắt nhập mật khẩu** của tài khoản đó (trang của Keycloak: "Email này đã có tài khoản" → "Liên kết Google" → "Nhập mật khẩu LegalMateVN"). Có nút "Huỷ, quay về LegalMateVN" | Không gộp lặng lẽ. Một email chỉ có một tài khoản (`Users.email` và Keycloak đều unique), nên chỉ có hai đường: liên kết hoặc không cho |
| Phân biệt loại tài khoản (đổi mật khẩu, tự xoá) | Không theo "đăng ký bằng gì" mà theo **có mật khẩu không** và **đã liên kết Google chưa**, hỏi thẳng Keycloak: `GET /users/me/sign-in-methods` → `{ password, google }` | Hệ thống tương tự đánh dấu tài khoản mạng xã hội (`FirebaseUID`) rồi chặn đổi mật khẩu; cách đó sai với tài khoản đã liên kết (có cả hai). Không lưu cờ trong `Users`: Keycloak là nơi giữ mật khẩu và liên kết |
| Đổi mật khẩu | Có mật khẩu → form như cũ. Không có → **ẩn form**, hiện nút "Gửi email đặt mật khẩu" (dùng lại luồng quên mật khẩu); đặt xong thì đăng nhập được cả hai cách | Không có "mật khẩu hiện tại" để nhập |
| Tự xoá tài khoản | Có mật khẩu → nhập mật khẩu như cũ. Không có → **mã 6 số gửi email** (`POST /users/me/deletion-code`, rồi `DELETE /users/me` với `code`) | Phiên bị lộ vẫn không xoá được tài khoản; quy tắc như mã rút tiền (10 phút, 5 lần, 60 giây mới gửi lại), bảng `AccountDeletionCodes` (migration 063). Cái nào được kiểm tra do tài khoản quyết định, không do client gửi gì |
| Lần đầu đăng nhập Google | **Tạo tài khoản khách hàng luôn**, chỉ với email và tên từ Google. Không hỏi SĐT, ngày sinh (thêm sau ở trang hồ sơ; `Users.phone` thành nullable, migration 064). Dưới nút Google có dòng "Tiếp tục với Google là bạn đồng ý với Điều khoản sử dụng và Chính sách bảo mật", backend ghi `termsAcceptedAt` / `termsVersion` | Hoàng muốn bấm Google, chọn tài khoản là vào. Hệ quả: tài khoản Google không qua bước kiểm tra ≥ 14 tuổi như form đăng ký |
| Huỷ liên kết Google | Được, ở trang hồ sơ, **chỉ khi đã có mật khẩu** | Không thì tài khoản mất đường đăng nhập |
| Khoá Google (client id/secret) để đâu | **Chỉ trong Keycloak** (identity provider `google`), đưa vào bằng `npm run keycloak:google`; backend và web không giữ | Realm file chỉ import một lần, khoá thường có sau lần chạy đầu |

**Luồng web**

```
/login  "Tiếp tục với Google"
  │  GET /auth/google → { enabled, authorizationEndpoint, clientId }
  │  tạo state + PKCE (S256), lưu localStorage, ui_locales = ngôn ngữ đang chọn
  ▼
Keycloak /auth (client legalmate-backend, browser flow chỉ có "chuyển sang Google")
  ▼
Google (prompt=select_account) ──► Keycloak broker endpoint
  │   tài khoản Google mới: tạo user Keycloak (emailVerified = true)
  │   email đã có user Keycloak: trang liên kết → nhập mật khẩu
  ▼
/auth/google/callback?code&state
     POST /auth/google { code, codeVerifier, redirectUri }
     đã có tài khoản → như /auth/login (cookie refresh, kiểm tra khoá/xoá/cổng)
     chưa có → tạo tài khoản khách hàng rồi đăng nhập luôn
```

- `state` và PKCE verifier nằm trong **localStorage**, không phải
  sessionStorage: khi Keycloak phải xác nhận email trước (xem dưới), luồng kết
  thúc ở tab mà link trong mail mở ra.
- Email Google trùng một tài khoản **chưa chuyển sang Keycloak** (tài khoản
  bcrypt cũ, chỉ còn admin/demo seed): `409`, "đăng nhập bằng mật khẩu một lần
  rồi dùng Google". Keycloak không có user để hỏi liên kết, và không lấy tài
  khoản đó mà không có mật khẩu. Email của tài khoản đang chờ xoá: `409`.
- App mobile dùng đúng các API này, mở Keycloak bằng trình duyệt hệ thống
  (Google chặn WebView nhúng) và nhận code ở `legalmate://auth/google` (redirect
  URI này do `npm run keycloak:google` thêm vào client). Máy thật chạy local thì
  `adb reverse tcp:8080 tcp:8080` để trình duyệt của điện thoại mở được Keycloak.

**Cấu hình Keycloak** (`backend/src/scripts/keycloak-google.ts`, chạy lại
được nhiều lần):

- Flow `legalmate first broker login`: Review Profile **tắt**, tạo user nếu
  email chưa có, nếu có thì "Confirm link" rồi "Username Password Form for
  identity provider reauthentication". Không có nhánh xác minh qua email.
- Flow `legalmate google sign-in` gắn làm browser flow của client
  `legalmate-backend`: chỉ có Identity Provider Redirector → `google`. Form mật
  khẩu của Keycloak không thành cửa đăng nhập thứ hai.
- Client `legalmate-backend`: bật standard flow, bắt PKCE `S256`.
- Identity provider `google`: `trustEmail`, `hideOnLogin`, scope `openid
  profile email`, `prompt=select_account`, first login flow ở trên.
- Service account thêm `view-identity-providers` để backend biết Google đang
  bật (`GET /auth/google` hỏi Keycloak, nhớ 1 phút; không hỏi được thì coi như
  tắt và ẩn nút).
- `-- --fake`: realm `fake-google` đóng vai Google (provider `oidc`), cho
  test local và Playwright. `-- --off`: tắt.
- Theme `legalmate` thêm `login-idp-link-confirm.ftl`, `login.ftl` (bản base
  thêm chế độ liên kết: email chỉ đọc, "Quên mật khẩu?" và "Huỷ" về
  LegalMateVN) và câu chữ vi/en cho trang lỗi khi huỷ ở Google.

**Đã kiểm chứng trên Keycloak 26.4.2 (2026-11-27)** — không cần thử lại:

- Tài khoản Google mới đi thẳng về callback, không trang trung gian nào; user
  Keycloak có `emailVerified = true`, token có `email`, `name`.
- Email đã có user: trang "Account already exists" (có nút "Review profile"
  — đã bỏ khỏi theme vì sẽ tạo trùng email) rồi form mật khẩu. Sai mật khẩu báo
  lỗi tại chỗ; đúng thì liên kết và trả code.
- Form mật khẩu đó do `IdpUsernamePasswordForm` dựng: Keycloak đặt
  `registrationDisabled`, **không** đặt `usernameHidden`, nên ô email vẫn sửa
  được nếu theme không khoá.
- Tài khoản cũ **chưa xác nhận email** được liên kết: Keycloak đòi
  `VERIFY_EMAIL` ngay sau đó (gửi mail). Mở link trong mail ở tab mới → tab đó
  nhận `code`; tab cũ bị trả về callback với
  `error=temporarily_unavailable&error_description=authentication_expired`.
- Huỷ ở Google (`error=access_denied`): Keycloak hiện trang lỗi của nó, không
  tự về app; trang có nút về `client.baseUrl` (trang đăng nhập).
- Trang của Keycloak theo ngôn ngữ trình duyệt nếu không gửi `ui_locales`.
- Realm import không đọc lại biến môi trường → phải cấu hình qua Admin API.

**Kiểm tra**: unit `keycloak.service.spec` (đổi code, mật khẩu, liên kết,
IdP bật/tắt), `auth.service.google.spec` (đăng nhập, tạo tài khoản mới, email
bị chiếm giữa chừng, tài khoản cũ/đang chờ xoá, khoá/xoá, luật sư bị gỡ liên
kết), `user.service.keycloak.spec` (tạo từ Google, không có tên thì lấy phần
trước @ của email,
phương thức đăng nhập, huỷ liên kết, xoá bằng mã); DB `account-deletion-code`
(e2e jest); Playwright `google-sign-in.spec.ts` chạy thật qua Keycloak với
`--fake`: người dùng mới (dòng điều khoản, vào thẳng, lưu hồ sơ không có
SĐT/ngày sinh, xoá tài khoản bằng mã rồi đăng nhập lại bị báo đã xoá), liên kết (huỷ, sai mật khẩu, đúng, huỷ liên
kết), luật sư bị từ chối và không bị liên kết, callback giả bị từ chối.

**Các bước**

| # | Việc | Trạng thái |
|---|---|---|
| G1 | Keycloak: script `keycloak:google` (flow, client, IdP, `--fake`), theme trang liên kết vi/en | ✅ |
| G2 | Backend: `GET/POST /auth/google`, `GET /users/me/sign-in-methods`, `DELETE /users/me/sign-in-methods/google`, xoá tài khoản bằng mã (migration 063), `Users.phone` nullable (migration 064) | ✅ |
| G3 | Web: nút Google + dòng điều khoản ở `/login`, `/register`, trang `/auth/google/callback`, trang hồ sơ (mục Google, đặt mật khẩu, xoá bằng mã, lưu được khi chưa có SĐT/ngày sinh) | ✅ |
| G4 | Deploy: `GOOGLE_CLIENT_ID/SECRET` trong `.env`, `deploy.sh` chạy script, hướng dẫn tạo OAuth client ở [`deploy.md`](./deploy.md) | ✅ |
| G5 | App mobile: nút Google (Chrome Auth Tab qua `flutter_web_auth_2`, về `legalmate://auth/google`), Đặt mật khẩu / Đăng nhập bằng Google ở menu Tài khoản, xoá bằng mã, hồ sơ lưu được khi chưa có SĐT / ngày sinh — chi tiết ở [`mobile-app.md`](./mobile-app.md) §10 | ✅ PR #126 |

**OAuth client của Google** (khoá để Google biết app nào đang xin đăng
nhập; một lần, miễn phí): làm theo [`deploy.md`](./deploy.md) §7.6 bước 6, với
redirect URI local `http://localhost:8080/realms/legalmate/broker/google/endpoint`
(đúng `KEYCLOAK_PUBLIC_URL`; máy dùng cổng khác thì đổi cổng). Chép khoá vào
`backend/.env` rồi `npm run keycloak:google` — thay realm giả bằng Google thật.

**Ngày demo**: OAuth consent screen của Google ở chế độ *Testing* chỉ cho tối
đa 100 test user tự thêm tay → bấm *Publish app* (chỉ xin `openid`, `email`,
`profile` nên Google không bắt duyệt).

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
  trang "đã cập nhật" tự chuyển về site, hoặc nút mở app với tài khoản đăng
  ký từ app). Bản production (`start`) cache theme; `deploy.sh` tự restart
  Keycloak khi theme đổi.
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
- ~~Đăng nhập Google~~ — đã làm (mục "Đăng nhập bằng Google"). Facebook, SSO,
  2FA — Keycloak làm được nhưng không làm.
- Chuyển quên mật khẩu sang trang của Keycloak — giữ trang của LegalMate.
- Bỏ hẳn cột `Users.password` — làm sau khi chắc mọi tài khoản đã chuyển.
