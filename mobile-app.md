# App mobile LegalMateVN (Flutter, Android + iOS): yêu cầu, quy tắc và kế hoạch

**Đọc hết file này trước khi đụng vào `fe-be/mobile/`.** Đây là nguồn sự thật
duy nhất cho app: các quyết định đã chốt, quy tắc thiết kế và code bắt buộc,
và lộ trình làm cho tới khi app có đủ mọi việc của web cho hai vai. Phiên nào
làm xong một bước thì đánh dấu ở §10 và ghi vào mục Tiến độ của
[`phase2-data-model.md`](./phase2-data-model.md) trong cùng PR.

Nguồn sự thật về nghiệp vụ vẫn là `phase2-data-model.md`. Auth đọc
[`keycloak-auth.md`](./keycloak-auth.md) mục "Phiên đăng nhập". Cách chạy app
ở [`mobile/README.md`](./mobile/README.md).

Lịch sử: viết 2026-11-09; viết lại 2026-11-10 theo yêu cầu của Hùng (giao
diện theo Viettel Tammi, chia component như frontend, đủ chức năng như web,
chạy ổn định trên cả Android và iOS).

---

## 1. Quyết định đã chốt (không hỏi lại)

| Câu hỏi | Chốt |
|---|---|
| Framework | **Flutter**, một codebase cho **Android và iOS** |
| Chỗ đặt code | `fe-be/mobile/`, cạnh `backend/` và `frontend/` |
| Vai trò | **Một app, điều hướng theo vai**: khu khách và khu luật sư tách hẳn, không trộn menu. **Admin không có trên app**: đăng nhập admin thì kết thúc phiên ngay và báo dùng web |
| Phạm vi | **100% chức năng web cho khách và luật sư** (danh mục ở §8). Hùng nhắc 2026-11-10: **mỗi màn làm xong phải có đủ mọi thứ màn web tương ứng có** (ví dụ trợ lý AI: chọn mức suy nghĩ, gửi tệp/ảnh, nhập bằng giọng nói, ghim/đổi tên/xoá cuộc trò chuyện, tải Word, xem tài liệu nguồn). Không để "bản nâng cao" cho sau. Trước khi làm một màn, mở file web tương ứng (`frontend/app/...`, `components/...`) và liệt kê từng nút, từng trạng thái để làm đủ |
| Giao diện | **Theo Viettel Tammi** (cấu trúc, bố cục, cách dùng màu, thanh tab, nút, thẻ). Màu thương hiệu vẫn là đỏ LegalMateVN. Chi tiết ở §4 |
| Cấu trúc code | **Soi theo `frontend/`**: component UI dùng chung tách riêng, component theo tính năng, màn hình chỉ ghép component. Không viết "một trang một file". Chi tiết ở §5 |
| Auth | Refresh token (đã có ở backend, PR #48). App không gửi `Origin`, nhận refresh token trong body, lưu ở secure storage |
| Thư viện | `dio`, `flutter_secure_storage`, `flutter_riverpod` 3, `go_router`, `intl` + `gen-l10n`, `flutter_markdown_plus`, `url_launcher`; bước 3 thêm `file_picker`, `image_picker` (tệp/ảnh/chụp ảnh), `speech_to_text` (giọng nói), `flutter_pdfview` + `path_provider` (PDF nguồn; `pdfrx` cần trình biên dịch C nên bỏ), `shared_preferences` (cài đặt, mức suy nghĩ). Thêm thư viện mới phải ghi lý do ở đây |
| Ngôn ngữ | Tiếng Việt (mặc định) và tiếng Anh, theo ngôn ngữ máy; gửi `Accept-Language` để backend trả thông báo cùng ngôn ngữ |

## 2. Cách làm việc (từ `../CLAUDE.md`, nhắc lại vì hay quên)

- Trả lời Hùng bằng tiếng Việt; code, comment, commit bằng tiếng Anh.
- Nhánh feature tách từ `develop`, PR vào `develop`. Commit theo Conventional
  Commits, chỉ commit việc đã xong và đã test. **Không** có `Co-Authored-By`
  hay ghi công Claude trong commit/PR.
- Tạo PR: tài khoản `gh` mặc định không thấy repo, dùng
  `GH_TOKEN=$(gh auth token --user nguyenduchung-ss)`.
- Nghiệp vụ khó (ví, đặt lịch, rút tiền, tranh chấp, push, gọi): tham khảo
  `~/Projects/amaz` (có app Android `amazcare-android`), chỉ lấy ý tưởng.
- Mỗi PR: chạy `flutter analyze`, `flutter test`, và `flutter drive` trên
  emulator với backend thật; chụp ảnh màn hình để tự soát giao diện (cả màn
  hẹp). Gửi ảnh cho Hùng khi báo xong.

## 3. Môi trường (máy Hùng)

| Thứ | Ở đâu |
|---|---|
| Flutter 3.47.9 (Dart 3.13) | `~/development/flutter` |
| JDK 21 cho Gradle (Java hệ thống là 25, quá mới cho AGP) | `~/development/jdk-21.0.13+9` |
| Android SDK 36, emulator `legalmate_api35` | `~/Android/Sdk`, `~/.android/avd` |
| Nạp `PATH` | `source ~/development/env.sh` (đã có trong `~/.bashrc`) |
| Backend / web / AI | `http://localhost:23000` / `23001` / `28000` |
| Keycloak / Mailpit | `28080` / `28025` |

- **RAM chỉ ~15 GB** và Docker của backend chiếm phần lớn. Gradle để heap 3 GB
  (`android/gradle.properties`); bản mặc định 8 GB đã làm treo máy hai lần.
  Build và `flutter drive` chạy nền với `timeout`; emulator chạy
  `-no-window -memory 2048`; xong thì `adb emu kill`.
- Emulator Android thấy máy host là `10.0.2.2`; iOS Simulator thấy
  `localhost`. Máy thật dùng IP LAN qua `--dart-define=API_BASE_URL=...`.
- **iOS không build được trên máy Hùng (Linux).** Muốn chạy iOS cần macOS +
  Xcode (máy Mac, hoặc runner macOS của GitHub Actions). Xem §7.
- Tài khoản demo: khách `client01@demo.legalmate.vn`, luật sư
  `nguyen.minh.tuan@demo.legalmate.vn`, mật khẩu `Demo@123`. Admin
  `admin@gmail.com` / `admin`.
- Không xoá volume `backend_keycloak_data`. Throttle khi test: đặt
  `THROTTLE_LIMIT=2000`, `AUTH_THROTTLE_LIMIT=100`, `UPLOAD_THROTTLE_LIMIT=200`
  trong `backend/.env` (máy Hùng đã đặt).

## 4. Thiết kế giao diện: phong cách Viettel Tammi

Ảnh tham khảo Hùng gửi 2026-11-10 (trang chủ dịch vụ, tin nhắn, cuộc gọi, hồ sơ
cá nhân, đăng nhập, thiết lập mật khẩu). Học **cấu trúc và cách dùng**, không
chép logo, mascot hay hình minh hoạ của Viettel.

### 4.1 Đặc trưng phải có

1. **Header gradient đỏ** ở các màn "mặt tiền": đăng nhập/đăng ký, trang chủ
   khách, trang chủ luật sư, tài khoản. Gradient đỏ đậm phía trên, nhạt dần
   xuống nền xám nhạt; nội dung đặt trên **thẻ trắng bo góc lớn** nổi lên khỏi
   gradient (như thẻ "Xin chào Quý khách" và thẻ hồ sơ).
2. **Thanh tab nổi**: một khối bo tròn (radius ~32) cách mép màn hình, nền
   trắng mờ có bóng nhẹ, mỗi mục là icon + nhãn; mục đang chọn tô đỏ (icon đặc
   + chữ đỏ); có **badge đỏ** đếm số (tin nhắn chưa đọc, lịch hẹn chờ).
3. **Tiêu đề lớn bên trái** cho các tab danh sách ("Cuộc gọi"): chữ đậm cỡ
   ~28, bên phải là các **nút tròn nền xám** (thêm, lọc...). Ngay dưới là **ô
   tìm kiếm bo tròn hoàn toàn** (viền mảnh, icon kính lúp).
4. **Chip lọc dạng viên thuốc** chạy ngang: chip chọn có viền đỏ + chữ đỏ, có
   thể kèm badge số ("Chưa đọc 20").
5. **Màn chi tiết / form**: nút back là **hình tròn đen icon trắng**, tiêu đề
   đậm bên cạnh; nền xám nhạt; tiêu đề nội dung cỡ lớn ("Thiết lập mật khẩu
   mới").
6. **Nút chính màu đen, bo tròn hoàn toàn, rộng hết** ("Hoàn thành", "Đăng
   nhập với OTP"), ghim đáy màn ở form. Nút nhấn mạnh thương hiệu (CTA quảng bá,
   nút tròn phụ) màu đỏ. Nút phụ là viền mảnh bo tròn.
7. **Ô nhập**: khối bo lớn (radius ~20), nền trắng/xám rất nhạt, nhãn nhỏ phía
   trên trong khối, dấu `*` đỏ cho trường bắt buộc, nút xoá (x trong vòng tròn
   xám) và nút ẩn/hiện mật khẩu ở cuối.
8. **Danh sách kiểm tra mật khẩu** từng điều kiện với vòng tròn xanh có dấu
   tích khi đạt (xám khi chưa đạt).
9. **Thẻ trắng bo góc lớn** (radius ~20) trên nền xám nhạt; mục menu là từng
   thẻ riêng: icon trái, tiêu đề, dòng phụ (màu xanh/đỏ cho trạng thái), mũi
   tên phải.
10. **Thẻ chỉ số 2 cột** (như "Điểm Viettel++ / Xu của tôi"): icon màu lớn,
    nhãn, con số to đậm có màu, nút tròn mũi tên chéo ở góc.
11. **Hàng danh sách kiểu tin nhắn**: avatar tròn lớn, tên đậm + huy hiệu xác
    minh xanh, dòng xem trước một dòng, giờ bên phải, badge đỏ số chưa đọc,
    đường kẻ mảnh thụt vào.
12. **Lưới / băng chuyền dịch vụ** dạng icon + nhãn, kèm "Xem tất cả >" chữ đỏ.
13. **Empty state**: hình minh hoạ (dùng icon lớn hoặc ảnh minh hoạ tự vẽ, có
    bản quyền rõ ràng), tiêu đề đậm, dòng phụ xám.
14. **Nút nổi tròn đỏ** cho hành động chính của tab (ví dụ hỏi Trợ lý AI).
15. **Avatar chữ cái** hình tròn màu khi không có ảnh.

### 4.2 Token (đặt ở `lib/theme/tokens/`, không viết số lẻ trong màn hình)

| Nhóm | Giá trị |
|---|---|
| Màu thương hiệu | `brand` #DC2626 (đỏ LegalMateVN, như `--primary` của web), `brandDark` #B91C1C, `brandSoft` #FDECEC |
| Gradient header | #C8102E → #E5383B → #F7A1A6 → nền |
| Nền / bề mặt | `background` #F4F4F6, `surface` #FFFFFF, `surfaceMuted` #F0F0F3 |
| Chữ | `textPrimary` #1C1C1E, `textSecondary` #6B6B70, `textOnBrand` #FFFFFF |
| Viền | `border` #E6E6EA |
| Trạng thái | `success` #1E9E50, `warning` #D97706, `info` #2563EB, `danger` = brand |
| Nút chính | `ink` #1C1C1E (nền), chữ trắng |
| Bo góc | `xs` 8, `sm` 12, `md` 16, `lg` 20, `xl` 28, `pill` 999 |
| Khoảng cách | bậc 4: 4, 8, 12, 16, 20, 24, 32 |
| Chiều cao | nút 52, ô nhập 60, ô tìm kiếm 48, thanh tab 68 |
| Chữ | **Be Vietnam Pro** (OFL, đóng gói trong `assets/fonts/`, không tải lúc chạy): tiêu đề lớn 28/700, tiêu đề 22/700, tiêu đề mục 17/700, thân 15/400, phụ 13/400, nhãn 12/500 |
| Dark mode | Có token tối tương ứng; gradient header đổi sang đỏ sẫm |

### 4.3 Khuôn màn hình (dùng đúng một trong các khuôn)

- **HeroScaffold**: header gradient + nội dung là các thẻ trắng nổi. Dùng cho
  đăng nhập, trang chủ, tài khoản.
- **ListPageScaffold**: tiêu đề lớn trái + nút tròn phải + ô tìm kiếm + chip
  lọc + danh sách. Dùng cho tab luật sư, lịch hẹn, tin nhắn, ví/lịch sử.
- **DetailScaffold**: nút back tròn đen + tiêu đề, nền xám, nội dung là thẻ;
  có thể ghim thanh hành động ở đáy. Dùng cho hồ sơ luật sư, chi tiết lịch
  hẹn, form.
- **FormScaffold**: DetailScaffold + tiêu đề lớn trong nội dung + nút đen ghim
  đáy, tự né bàn phím.
- **ChatScaffold**: thanh trên kiểu chat, danh sách tin, ô nhập ghim đáy.

## 5. Cấu trúc code (bắt buộc)

### 5.1 Cây thư mục `lib/` (soi theo `frontend/`)

```
lib/
├── main.dart, app.dart
├── config/                 env.dart (API_BASE_URL theo nền tảng)
├── l10n/                   app_vi.arb, app_en.arb, generated/
├── models/                 = frontend/types       (một file mỗi miền)
├── services/               = frontend/services    (một file mỗi tài nguyên backend)
│   └── core/               api_client, api_exception, auth_session, session_store, sse
├── state/                  = frontend/store       (Riverpod: provider + Notifier)
├── router/                 routes.dart, redirect.dart, app_router.dart
├── utils/                  = frontend/lib         (format, validation, không có widget)
├── theme/
│   ├── tokens/             colors, spacing, radii, typography, shadows, gradients
│   └── app_theme.dart      ThemeData sáng/tối dựng từ token
├── widgets/
│   ├── ui/                 = frontend/components/ui: nguyên liệu dùng chung
│   │                         (AppButton, AppTextField, PasswordField,
│   │                         PasswordRules, AppSearchBar, AppChip, AppCard,
│   │                         MenuTile, CircleIconButton, AppAvatar, CountBadge,
│   │                         StatCard, StatusPill, RatingStars, SectionHeader,
│   │                         EmptyState, ErrorState, LoadingView, AppSheet,
│   │                         ConfirmDialog, AppToast, VerifiedBadge...)
│   ├── layout/             = frontend/components/site: các Scaffold ở §4.3,
│   │                         GradientHeader, LargeTitleHeader, BackCircleButton,
│   │                         FloatingNavBar, ClientShell, LawyerShell
│   └── <tính năng>/        = frontend/components/<feature>: auth/, home/,
│                             lawyer_page/, lawyers/, assistant/, consultation/,
│                             messenger/, call/, wallet/, account/, lawyer/ (khu
│                             luật sư), notifications/
└── screens/                = frontend/app/<route>: màn hình mỏng
    ├── auth/  client/  lawyers/  assistant/  consultations/  messages/
    ├── wallet/  account/  notifications/
    └── lawyer/             (khu luật sư: consultations, messages, services,
                             schedule, earnings, withdraw, profile, account)
```

### 5.2 Quy tắc

1. **Màn hình mỏng**: một file trong `screens/` chỉ đọc state, ghép widget và
   điều hướng. Mục tiêu dưới ~150 dòng. Phần giao diện có tên gọi được (thẻ dịch
   vụ, hàng đánh giá, bảng lọc...) phải là widget public trong `widgets/<tính
   năng>/`, **một widget chính mỗi file**, không viết class private dài trong
   file màn hình.
2. **Không style lẻ**: màu, cỡ chữ, bo góc, khoảng cách lấy từ token / theme.
   Không `Color(0x...)` hay `TextStyle(fontSize: ...)` trong `screens/` và
   `widgets/<tính năng>/`.
3. **Dùng lại trước khi viết mới**: cần nút, ô nhập, thẻ, trạng thái
   rỗng/lỗi/đang tải thì dùng `widgets/ui/`. Thiếu thì thêm vào `ui/` cho mọi
   nơi dùng, không viết bản riêng trong tính năng.
4. **Dữ liệu**: gọi API chỉ trong `services/`; màn hình và widget đọc qua
   provider ở `state/`. Model parse JSON ở `models/`. Lỗi là `ApiException`,
   hiển thị bằng `ErrorState` (thông báo đã dịch của backend, hoặc "không kết
   nối được").
5. **Điều hướng** khai báo ở `router/routes.dart`; quy tắc theo vai ở
   `router/redirect.dart` (có unit test). Không gọi đường dẫn bằng chuỗi rời.
6. **Chữ** chỉ qua `AppLocalizations` (vi + en). Thêm khoá vào cả hai ARB.
7. **Test**: mỗi service/state có unit test với backend giả (`test/support/`);
   mỗi màn có widget test chạy luồng chính; mỗi lớp có `integration_test/` chạy
   emulator với backend thật và chụp ảnh. Widget mới trong `ui/` có widget test.
8. **Khoá test** (`Key('...')`) đặt cho mọi nút và ô nhập mà test bấm vào.

## 6. Chạy ổn định trên Android và iOS

| Việc | Cách làm |
|---|---|
| Có thư mục `ios/` | `flutter create --platforms=ios,android .`, bundle id `vn.legalmate.legalmate`, iOS tối thiểu 15 (mặc định của Flutter 3.47) |
| Địa chỉ backend mặc định | Android emulator `10.0.2.2`, iOS Simulator `localhost` (`config/env.dart` chọn theo `Platform`), ghi đè bằng `--dart-define` |
| HTTP local | Android: `usesCleartextTraffic` chỉ ở bản debug. iOS: `NSAppTransportSecurity` chỉ cho mạng local (`NSAllowsLocalNetworking`); bản release giữ HTTPS |
| Lưu token | `flutter_secure_storage`: Android Keystore (`encryptedSharedPreferences`), iOS Keychain `first_unlock`. Keychain còn sau khi gỡ app: lần mở đầu sau khi cài lại thì xoá token cũ (cờ trong `shared_preferences` nếu cần) |
| Font | Đóng gói Be Vietnam Pro, không dùng font hệ thống để hai nền tảng giống nhau |
| Tai thỏ / thanh home | Mọi khuôn dùng `SafeArea`; thanh tab nổi cộng `MediaQuery.padding.bottom` |
| Cử chỉ | Back vuốt của iOS và nút back Android đều đi qua `go_router` (`context.pop`); không chặn `PopScope` trừ form chưa lưu |
| Bàn phím | Form dùng `FormScaffold` (cuộn được, nút đáy né bàn phím); `TextInputAction` đúng thứ tự |
| Quyền | Camera/micro (gọi), thông báo (push), ảnh/tệp (đính kèm): khai báo `Info.plist` (`NS...UsageDescription`) và `AndroidManifest`, xin quyền lúc cần, xử lý từ chối |
| Mở link ngoài, cổng nạp tiền | `url_launcher` / in-app browser; quay về app bằng deep link (Android App Links, iOS Universal Links hoặc custom scheme `legalmate://`) |
| Push | FCM cho cả hai; iOS cần APNs key trong Firebase và quyền Push Notifications |
| Kiểm tra iOS | Máy Linux không build được iOS. Mỗi PR: (1) code không dùng API riêng Android; (2) widget test chạy với `TargetPlatform.iOS` cho các khuôn chính; (3) trước khi demo/bàn giao, build trên macOS (`flutter build ios --no-codesign` và chạy Simulator). Đề xuất workflow GitHub Actions `macos-latest` chạy việc (3) khi Hùng đồng ý (tốn phút macOS) |

## 7. Những thứ phải xử lý riêng (giữ từ bản cũ)

- **Push (FCM) là việc lớn nhất sau auth.** App ở nền chỉ push mới gọi dậy
  được (yêu cầu tư vấn ngay, cuộc gọi đến, tin nhắn). Backend phải thêm bảng
  thiết bị FCM (soi `RealtimeDevices`) và đường gửi. **Cần Hùng chốt**: tư vấn
  ngay có hạn `instantResponseSeconds`, push có thể đến chậm; chọn giữ nguyên
  "hết hạn thì hoàn 100%" hay thêm cách khác.
- **Agora**: `agora_rtm` 2.2.x (cùng dòng RTM 2.x của backend) và
  `agora_rtc_engine` 6.x, đọc FAQ ghép Signaling + RTC trước khi gài. Đường lui
  khi `AGORA_ENABLED=false`: chat hỏi lại `GET /realtime/chat-sync`, nên làm chat
  bằng polling trước, RTM sau. Throttle 100 request/phút/IP: canh nhịp polling.
- **Xác nhận email** mở trang Keycloak rồi về `FRONTEND_URL`. Muốn quay thẳng
  vào app thì thêm App Links / Universal Links.
- **Nạp tiền PayOS/MoMo** là trang của cổng: mở in-app browser, URL quay về
  hiện trỏ `FRONTEND_URL`, phải thêm đường quay về cho app (sửa backend).
- **File** phục vụ qua link ký ngắn hạn trên tên miền backend.

## 8. Danh mục chức năng web → app

Cột "API" là endpoint backend app dùng (đã có, trừ chỗ ghi **mới**).

### 8.1 Chung

| Chức năng | Màn app | API |
|---|---|---|
| Đăng nhập (khách + luật sư), chặn admin | Đăng nhập (HeroScaffold) | `POST /auth/login`, `/auth/refresh`, `/auth/logout` |
| Đăng ký khách / luật sư, kiểm tra email, gửi lại | Đăng ký (chọn vai), Kiểm tra email | `POST /auth/register`, `/auth/register-lawyer`, `/auth/resend-verification` |
| Quên / đặt lại mật khẩu | Quên mật khẩu; đặt lại qua link (deep link vào app, hoặc web) | `POST /auth/forgot-password`, `/auth/reset-password` |
| Hồ sơ cá nhân: tên, SĐT, ngày sinh, ảnh đại diện | Tài khoản → Thông tin cá nhân | `GET/PATCH /users/me`, `PATCH/DELETE /users/me/avatar` |
| Đổi mật khẩu (có danh sách điều kiện) | Tài khoản → Đổi mật khẩu (FormScaffold) | `PATCH /users/me/password` |
| Xoá tài khoản (lý do, chặn khi ví còn tiền) | Tài khoản → Xoá tài khoản | `GET /users/deletion-policy`, `DELETE /users/me` |
| Thông báo trong app | Chuông + danh sách thông báo | `GET /notifications`, `/notifications/unread-count`, `PATCH .../read`, `/read-all` |
| Ngôn ngữ, giao diện sáng/tối | Tài khoản → Cài đặt | (cục bộ) |
| Push | Toàn app | **mới**: đăng ký thiết bị FCM |

### 8.2 Khách hàng

| Chức năng | Màn app | API |
|---|---|---|
| Trang chủ: tư vấn ngay, đặt lịch, hỏi AI, luật sư nổi bật theo lĩnh vực | Trang chủ (HeroScaffold) | `GET /lawyers`, `/practice-areas` |
| Tìm luật sư: tên, lĩnh vực, khu vực, giá, đánh giá, sẵn sàng, sắp xếp | Tab Luật sư (ListPageScaffold) | `GET /lawyers`, `/lawyers/provinces` |
| Hồ sơ luật sư: giới thiệu, dịch vụ, kinh nghiệm, đánh giá, luật sư cùng lĩnh vực | Hồ sơ luật sư (DetailScaffold) | `GET /lawyers/:slug`, `/reviews` |
| Đặt lịch: chọn dịch vụ, hình thức (chat / chat + gọi), ngày giờ trống, mô tả, xác nhận, giữ tiền | Đặt lịch (từng bước) | `GET /lawyers/:slug/availability`, `POST /consultations` |
| Tư vấn ngay: gửi yêu cầu, đếm ngược chờ, rút lại | Tư vấn ngay | `POST /consultations/instant`, `POST /consultations/:slug/cancel` |
| Đặt lịch tiếp với luật sư cũ (rebook) | Chi tiết lịch hẹn | `GET /consultations/:slug` (`rebook`) |
| Lịch hẹn của tôi: lọc trạng thái, chi tiết, huỷ, kết quả tư vấn | Tab Lịch hẹn, Chi tiết | `GET /consultations`, `/consultations/:slug`, `POST .../cancel` |
| Đánh giá (sửa được, ẩn danh) | Chi tiết lịch hẹn | `POST/PATCH /consultations/:slug/review` |
| Báo cáo luật sư / khiếu nại phiên | Chi tiết lịch hẹn | `POST /consultations/:slug/reports` |
| Tin nhắn: hộp thư, phòng chat, gửi file, chưa đọc | Tab Tin nhắn, Phòng chat | `GET /conversations`, `/unread-count`, `/:slug`, `/:slug/messages`, `POST .../messages`, `.../messages/file`, `/open`, `GET /realtime/chat-sync` |
| Gọi thoại / video, chuông cuộc gọi đến | Màn cuộc gọi | `GET /conversations/current-call`, `POST /consultations/:slug/call`, `/call/end`, Agora RTC |
| Ví: số dư, lịch sử giao dịch | Ví | `GET /wallets/me`, `/transactions` |
| Nạp tiền PayOS/MoMo, kết quả, huỷ lệnh chờ | Nạp tiền, Kết quả | `GET /wallets/me/topups/options`, `POST /wallets/me/topups`, `GET /topups/:orderCode`, `POST .../cancel` |
| Rút tiền: tài khoản ngân hàng, mã xác nhận email, huỷ | Rút tiền | `GET/POST/PATCH/DELETE /bank-accounts`, `GET /wallets/me/withdrawals/options`, `POST .../withdrawals/code`, `POST /wallets/me/withdrawals`, `.../cancel` |
| Trợ lý AI: cuộc trò chuyện, stream, nguồn, gợi ý luật sư, form đặt lịch điền sẵn | Tab Trợ lý AI | `/chats/sessions*`, `.../messages/stream`, `/legal-topics` |
| Trợ lý AI, phần còn thiếu so với web: chọn mức suy nghĩ, đính kèm tệp/ảnh (kể cả chụp ảnh), nhập bằng giọng nói, ghim/đổi tên/kéo sắp xếp cuộc trò chuyện, tìm cuộc trò chuyện, tải câu trả lời ra Word, xem tài liệu nguồn của trích dẫn, câu hỏi gợi ý | Trợ lý AI | `POST /chats/attachments`, `GET /chats/attachments/view-url`, `PATCH /chats/sessions/:id`, `/reorder`, `GET /thinking-levels`, `.../export-url`, `/documents/:slug/view`; giọng nói dùng nhận dạng giọng nói của máy (`speech_to_text`, quyền micro) |

### 8.3 Luật sư

| Chức năng | Màn app | API |
|---|---|---|
| Trang chủ luật sư: trạng thái hồ sơ, bật/tắt sẵn sàng tư vấn ngay, việc cần làm, thu nhập tóm tắt | Trang chủ luật sư (HeroScaffold) | `GET /lawyers/me`, `PATCH /lawyers/me/availability`, `/lawyer/earnings/summary` |
| Nhận yêu cầu tư vấn ngay (hộp thoại + chuông, mọi màn) | Lớp phủ toàn khu | hint Agora / push, `POST /lawyer/consultations/:slug/accept`, `/reject` |
| Lịch hẹn: lọc, chi tiết, nhận/từ chối, huỷ, nộp kết quả tư vấn | Tab Lịch hẹn, Chi tiết, Nộp kết quả | `GET /lawyer/consultations*`, `POST .../accept`, `/reject`, `/cancel`, `/summary` |
| Tin nhắn, gọi | như khách | như khách |
| Dịch vụ: thêm, sửa, bật/tắt, xoá | Dịch vụ | `GET/POST/PATCH/DELETE /lawyers/me/services` |
| Lịch rảnh: thêm khung giờ, xoá, huỷ cưỡng bức khi còn lịch hẹn | Lịch rảnh | `GET/POST/DELETE /lawyers/me/availabilities`, `POST .../:id/force-delete` |
| Hồ sơ hành nghề: thông tin, lĩnh vực, học vấn/công tác, giấy tờ, gửi duyệt, cập nhật chứng chỉ sau duyệt, xem trước trang công khai | Hồ sơ hành nghề, Xem trước | `GET/PATCH /lawyers/me`, `/experiences*`, `/documents*`, `POST /lawyers/me/submit`, `/credential-update*`, `GET /lawyers/me/preview*` |
| Thu nhập: rút được, đang chờ, đã nhận, phí; danh sách theo phiên | Thu nhập | `GET /lawyer/earnings`, `/summary` |
| Ví và rút tiền | như khách (không có nạp) | như khách |
| Tài khoản | như khách | như khách |

### 8.4 Thanh tab

- Khách: **Trang chủ · Luật sư · Trợ lý AI · Lịch hẹn · Tài khoản**. Tin nhắn
  mở từ chuông/biểu tượng trên header và từ lịch hẹn; khi có chat thì đổi
  "Trợ lý AI" thành nút nổi đỏ và đưa **Tin nhắn** vào thanh tab (quyết định ở
  lớp chat, ghi lại tại đây).
- Luật sư: **Tổng quan · Lịch hẹn · Tin nhắn · Thu nhập · Tài khoản**. Dịch
  vụ, lịch rảnh, hồ sơ hành nghề, ví nằm trong Tài khoản (thẻ menu kiểu Tammi).

## 9. Lộ trình (mỗi bước một PR vào `develop`)

| # | Bước | Nội dung chính | Sửa backend? |
|---|---|---|---|
| 0 | Khung + auth | Đăng nhập/đăng ký, refresh token, điều hướng theo vai | Không |
| 1 | Màn chỉ đọc của khách | Trang chủ, tìm luật sư, hồ sơ, trợ lý AI | Không |
| 2 | **Design system Tammi + tái cấu trúc + iOS** | Token, font, `widgets/ui`, `widgets/layout`, làm lại mọi màn đã có theo §4–§5, thêm `ios/`, env theo nền tảng | Không |
| 3 | **Bù đủ trợ lý AI** + tài khoản | Trợ lý AI: mọi mục còn thiếu ở dòng "Trợ lý AI, phần còn thiếu" của §8.2. Tài khoản: thông tin cá nhân + ảnh, đổi mật khẩu (checklist điều kiện), xoá tài khoản, cài đặt ngôn ngữ/giao diện, thông báo trong app | Không |
| 4 | Đặt lịch + lịch hẹn của khách | Đặt lịch, tư vấn ngay, lịch hẹn, chi tiết, huỷ, rebook, đánh giá, báo cáo/khiếu nại | Không |
| 5 | Ví | Số dư, giao dịch, nạp PayOS/MoMo (in-app browser + deep link), rút tiền, tài khoản ngân hàng | **Có**: URL quay về cho app |
| 6 | Chat | Hộp thư, phòng chat, gửi file, chưa đọc, polling `chat-sync`; sau đó Agora RTM | Không |
| 7 | Gọi | Agora RTC thoại/video, chuông khi app mở, quyền camera/micro | Không |
| 8 | Khu luật sư | Tổng quan, sẵn sàng, yêu cầu tư vấn ngay, lịch hẹn + nộp kết quả, dịch vụ, lịch rảnh, hồ sơ hành nghề + giấy tờ, thu nhập, rút tiền | Không |
| 9 | Push | FCM Android + APNs iOS, đăng ký thiết bị, mở đúng màn khi bấm thông báo | **Có**: bảng thiết bị + gửi |
| 10 | Hoàn thiện | Deep link (xác nhận email, đặt lại mật khẩu, nạp tiền), icon + splash LegalMateVN, kiểm tra iOS trên macOS, APK release | Có thể |

Bước nào cũng: **đối chiếu từng màn với web cho đủ 100%** (§1, dòng Phạm
vi), theo §4–§5, có test như §5.2 mục 7, chụp ảnh, cập nhật §10 và
mục Tiến độ của `phase2-data-model.md`.

## 10. Tiến độ

| # | Trạng thái | Ghi chú |
|---|---|---|
| 0 | ✅ PR #49 | Riverpod 3, go_router, Dio interceptor single-flight refresh |
| 1 | ✅ PR #50 | Viết trước khi có §4–§5, giao diện làm lại ở bước 2. **Trợ lý AI còn thiếu** mức suy nghĩ, tệp/ảnh, giọng nói, ghim/đổi tên, Word, xem nguồn: bù ở bước 3 |
| 2 | ✅ PR #51 | Token + font Be Vietnam Pro, `widgets/ui` (20 component), `widgets/layout` (Hero/ListPage/Detail/Form scaffold, thanh tab nổi, `BottomInset`), mọi màn làm lại theo §4–§5, tab khách thêm Trợ lý AI, khu luật sư thêm Tổng quan (trạng thái duyệt hồ sơ, số dư ví, thông báo), tài khoản kiểu Tammi. iOS: `ios/`, ATS mạng local, khoá dọc, địa chỉ backend theo nền tảng, widget test giao diện iOS. **Chưa chạy trên iOS thật** (cần Mac) |
| 3 | ✅ nhánh `feat/mobile-assistant-account` | Trợ lý AI đủ như web: mức suy nghĩ (nhớ trên máy, mặc định theo admin), đính kèm tệp/ảnh/chụp ảnh (tối đa 5, tải lên ngay, thử lại/bỏ), nhập giọng nói (`speech_to_text`, vi/en), giới hạn 2000 từ có bộ đếm, ảnh/tệp đã gửi, sao chép, hỏi lại, tải/xem Word, nhãn "Nguồn" theo ngôn ngữ câu trả lời, mở PDF nguồn đúng trang (`flutter_pdfview`), tìm không dấu/ghim/đổi tên/kéo sắp xếp/tải thêm cuộc trò chuyện. Tài khoản (`/me/*`, cho cả hai vai): thông tin cá nhân + ảnh đại diện (JPEG/PNG/WEBP ≤ 3 MB), đổi mật khẩu với checklist, xoá tài khoản (lý do, ghi chú, mật khẩu, báo lý do bị chặn), cài đặt ngôn ngữ + sáng/tối (`shared_preferences`), thông báo đủ 30 loại như web, đánh dấu đã đọc. Quyền micro/camera/thư viện ảnh cho Android và iOS. Bấm thông báo chưa mở được trang đích (lịch hẹn, ví, chat chưa có): làm ở bước 4–6 |
| 4–10 | ⏳ | |

## 11. Ngoài phạm vi

- App cho admin (admin dùng web).
- Đăng nhập Google/Facebook, SSO, 2FA, đăng nhập bằng OTP/sinh trắc học.
- Đưa lên Play Store / App Store (khoá luận cần APK và demo; iOS chạy trên
  Simulator hoặc máy thật qua Xcode).

## 12. Việc treo không liên quan tới app (đừng tự sửa)

- 913 tin nhắn mồ côi trong Mongo (`consultation_messages` của các cuộc trò
  chuyện đã xoá).
- Bất biến §6 ở `/admin/finance` lệch 100.000đ do các lượt e2e ngày 02–03/11.
