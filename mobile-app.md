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
chạy ổn định trên cả Android và iOS); 2026-11-11 chốt tiến độ sau PR #52 và
chia các bước còn lại cho Hùng và Hoàng làm song song (§11).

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
| Thư viện | `dio`, `flutter_secure_storage`, `flutter_riverpod` 3, `go_router`, `intl` + `gen-l10n`, `flutter_markdown_plus`, `url_launcher`; bước 3 thêm `file_picker`, `image_picker` (tệp/ảnh/chụp ảnh), `speech_to_text` (giọng nói), `flutter_pdfview` + `path_provider` (PDF nguồn; `pdfrx` cần trình biên dịch C nên bỏ), `shared_preferences` (cài đặt, mức suy nghĩ); bước 5 thêm `flutter_web_auth_2` (trang thanh toán PayOS/MoMo trong in-app browser tự đóng khi cổng trả về `legalmate://topup-result/...`: Chrome Auth Tab trên Android, ASWebAuthenticationSession trên iOS; `url_launcher` không biết lúc nào cổng trả về nên không tự đóng được); bước 6b thêm `agora_rtm` (Agora Signaling RTM 2.x, nhận hint chat ngay; bản 2.2.6 còn ghim `ffi ^1.2.1` nên `pubspec.yaml` có `dependency_overrides: ffi` để đi cùng `flutter_secure_storage` 11) và `pointycastle` (kiểm chữ ký RS256 của hint, Dart không có sẵn RSA); bước 7 thêm `agora_rtc_engine` 6.6 (Agora RTC thoại/video; Android bỏ các extension không dùng và thay RTM "special" bằng RTM "lite" để hai SDK dùng chung một `libaosl.so`, xem dòng 7 ở §10), `permission_handler` 12 (xin quyền micro/camera lúc gọi: Agora không tự xin trên Android; bản 13 cần compileSdk 37) và `flutter_ringtone_player` (chuông máy khi có cuộc gọi đến lúc app mở); bước 9 thêm `firebase_core` 4 + `firebase_messaging` 16 (FCM; bản 17 đổi sang đăng ký theo Firebase Installation ID, chưa dùng) và `flutter_local_notifications` 22 (app tự hiện thông báo từ push chỉ dữ liệu, kênh riêng và màn toàn màn hình cho cuộc gọi; bản 23 cần compileSdk 37); bước 10 thêm `app_links` 7 (deep link: nhận cả link mở app lúc tắt lẫn lúc đang chạy, nguyên URI gồm scheme và host; deep link sẵn của Flutter chỉ đẩy phần path vào router nên `legalmate://topup-result/123` thành `/123`, đã tắt bằng `flutter_deeplinking_enabled` / `FlutterDeepLinkingEnabled`); bước 10 thêm hai gói chỉ dùng lúc phát triển, `flutter_launcher_icons` và `flutter_native_splash` (cắt ảnh nguồn `assets/branding/` ra mọi cỡ icon Android/iOS, icon thích ứng + icon theo chủ đề Android 13, splash Android 12+ và iOS; vẽ tay từng file dễ thiếu cỡ, không đi vào app). Thêm thư viện mới phải ghi lý do ở đây |
| Ngôn ngữ | Tiếng Việt (mặc định) và tiếng Anh, theo ngôn ngữ máy; gửi `Accept-Language` để backend trả thông báo cùng ngôn ngữ |

## 2. Cách làm việc (từ `../CLAUDE.md`, nhắc lại vì hay quên)

- Trả lời Hùng bằng tiếng Việt; code, comment, commit bằng tiếng Anh.
- Nhánh feature tách từ `develop`, PR vào `develop`. Commit theo Conventional
  Commits, chỉ commit việc đã xong và đã test. **Không** có `Co-Authored-By`
  hay ghi công Claude trong commit/PR.
- Tạo PR: tài khoản `gh` mặc định không thấy repo, dùng
  `GH_TOKEN=$(gh auth token --user nguyenduchung-ss)`.
- Nghiệp vụ khó (ví, đặt lịch, rút tiền, tranh chấp, push, gọi): tham khảo
  các ứng dụng tương tự, chỉ lấy ý tưởng.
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
- **Máy thật: đặt cả `BACKEND_PUBLIC_URL=http://<IP LAN>:23000`** trong
  `backend/.env` (không commit) rồi `docker compose up -d backend`. Backend
  ghép biến này vào mọi link file nó trả ra (ảnh đại diện, file trong phòng
  chat tư vấn, link xem/tải của web); để `localhost` thì điện thoại hiểu là
  chính nó và không mở được. Các file của trợ lý AI trên app (văn bản nguồn,
  file Word của câu trả lời, file đính kèm) không phụ thuộc biến này nữa: app
  tải thẳng qua API (`GET /documents/:id/display-content`,
  `GET /chats/sessions/:id/messages/:id/export`,
  `GET /chats/attachments/content`) rồi mở bằng Quick Look / bảng chia sẻ
  (`lib/services/file_opener.dart`, gói `open_filex` + `share_plus`). Riêng
  "Xem file Word" hiện bản PDF của chính file Word đó
  (`…/export/pdf`) trong trình xem PDF của app (`AnswerPdfScreen`): nhiều máy
  Android không có app mở .docx, đưa file Word cho máy mở thì lỗi; chuyển PDF
  lỗi thì màn đó vẫn cho lưu / chia sẻ file Word.
- Xem DOCX/TXT và xuất Word cần LibreOffice trong image backend. Dockerfile
  chọn bản theo kiến trúc máy (x86_64 / aarch64 cho Mac Apple Silicon) và
  dừng build nếu `soffice --version` không chạy; trước đó image trên Mac
  không có LibreOffice và mọi chức năng này lỗi `spawn libreoffice ENOENT`.
- **iOS không build được trên máy Hùng (Linux).** Muốn chạy iOS cần macOS +
  Xcode. Từ 2026-11-13 dùng **MacBook của Hùng** (xem dưới).
- **MacBook (macOS, Xcode 26.6, Flutter 3.50 ở `~/development/flutter`)**:
  repo ở `~/LegalMateVN/fe-be` + `~/LegalMateVN/ai`, clone qua SSH host
  `github-personal` (máy còn dùng một tài khoản GitHub khác, đừng đụng
  `Host github.com`). Simulator `iPhone 17 Pro` (iOS 26.5). Backend chạy Docker
  với `backend/.env` đặt cùng bộ cổng như máy Linux (`BACKEND_HOST_PORT=23000`,
  Keycloak `28080`, Postgres `25433`, Mongo `27018`, MinIO `29000`, Mailpit
  `28025`), nên app iOS dùng mặc định `localhost:23000`. Seed demo chạy trong
  container: `docker compose run --rm -e KEYCLOAK_URL=http://keycloak:8080
  -e MINIO_ENDPOINT=minio -e MINIO_PORT=9000 -e MONGODB_URI=mongodb://mongo:27017/legalai
  migrate npm run seed:demo`. Ổ đĩa nhỏ: hết chỗ thì xoá
  `~/Library/Developer/Xcode/DerivedData` và `iOS DeviceSupport`; Docker
  treo khi ổ đầy, phải Restart Docker Desktop. Đừng commit `pubspec.lock` do
  Flutter 3.50 đổi (máy Linux vẫn 3.47.9).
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

### 4.4 Dải dịch vụ cong, logo, ảnh (Hùng yêu cầu 2026-11-14)

- **Dải dịch vụ cong** trên trang chủ khách (`widgets/home/arc_service_carousel.dart`),
  học bố cục trang chủ Tammi, không dùng hình của Tammi: một dải tràn hết bề
  ngang, mép trên là cung lồi (cao giữa, thấp hai bên) có gò tròn sau mục ở
  giữa (`arc_band_painter.dart`, màu `background` nên chạy cả sáng/tối), đặt
  ở chỗ gradient đỏ nhạt dần (`gradientHeight` của trang chủ 540). Các mục
  chạy theo cung trong `PageView` vòng tròn vô hạn, mục giữa to hơn, giếng
  icon đỏ, nhãn đậm; vuốt thì dừng đúng mục; bấm mục nào chạy mục đó. Dưới
  dải là "Xem tất cả >" đỏ mở bảng lưới mọi dịch vụ (`all_services_sheet.dart`).
  Thứ tự: Tư vấn ngay (giữa lúc đầu), Đặt lịch hẹn, Trợ lý AI, Lịch hẹn, Tin
  nhắn, Ví của tôi. Khu luật sư vẫn dùng hàng icon `QuickActionsCard`.
- **Logo cổng thanh toán và ngân hàng** như `frontend/components/wallet/payment-logo.tsx`:
  `ProviderLogo` vẽ chữ "payOS" / "MoMo" trắng trên màu của cổng (token
  `ProviderColors`, giống nhau ở sáng/tối vì là nhãn của cổng), dùng ở chọn
  cổng, lệnh nạp gần đây, dải nhắc lệnh chưa trả, màn kết quả; `BankLogo`
  (logo VietQR, lỗi thì chữ viết tắt) ở tài khoản ngân hàng, lệnh rút và bảng
  nhập mã rút tiền.
- **Ảnh đại diện**: `AppAvatar` tự đổi link `localhost` của backend sang địa
  chỉ thiết bị tới được (`Env.reachable`), nên mọi chỗ có `avatarUrl` đều hiện
  ảnh trên emulator; header trang chủ khách hiện ảnh của người đang đăng nhập.
- **Ảnh minh hoạ**: ảnh Unsplash của web (`frontend/public/images`) thu về
  900 px, JPEG 80 trong `assets/images/` (nguồn ở `assets/images/SOURCES.md`,
  tên ở `theme/tokens/images.dart`). `hero-justice.jpg` thay ô cân đỏ ở thẻ
  trang chủ (mark của app thành huy hiệu tròn ở góc ảnh), `hero-consultation.jpg`
  sau lời chào ở màn đăng nhập, phủ gradient đỏ để chữ trắng đọc được. Không
  thêm ảnh ở chỗ khác để màn không rối.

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
├── router/                 routes.dart, redirect.dart, app_router.dart,
│                             notification_target.dart, routes/ (một file mỗi luồng, §11.2)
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
| Icon | Logo LM đỏ (cột trụ và chữ M trong vòng cung) trên nền trắng, `assets/branding/logo_mark.png`. `python3 tool/app_icon.py` vẽ thẳng mọi cỡ: AppIcon iOS (nền trắng, không alpha, iOS tự bo góc), `mipmap-*/ic_launcher.png` cho Android 7 (ô trắng bo góc), lớp nền trắng / foreground / monochrome của icon thích ứng, và `drawable-*/ic_notification.png` (logo trắng trên nền trong suốt) cho thanh trạng thái. Thông báo Android dùng icon đó với màu đỏ `#C8102E` (`push_notifier.dart`, và meta-data FCM trong `AndroidManifest.xml`); thông báo iOS luôn hiện AppIcon. `--from-artwork ảnh.png` cắt lại logo từ ảnh logo đỏ trên nền trắng |
| Splash | Logo LM đỏ (`logo_mark.png`) trong ô trắng bo góc trên đỏ của header, như icon app; màn chờ của app (`BrandLogo`, `screens/common/splash_screen.dart`) cũng là ô trắng đó, chữ LegalMateVN và vòng xoay xếp dọc. `tool/brand_assets.py` vẽ `assets/branding/splash.png` (ô trắng, cho iOS và Android trước 12) và `splash_android12.png` (logo trơn: Android 12+ cắt icon thành hình tròn và tô `icon_background_color` trắng phía sau, hình tròn trắng đó thay cho ô), rồi `dart run flutter_native_splash:create` (cấu hình trong `pubspec.yaml`). Cùng script đó vẽ logo cho web (`frontend/public/brand/logo-mark.png`, favicon / `icon.png` / `apple-icon.png` trong `frontend/app`) và cho hoá đơn PDF (`backend/src/modules/invoice/assets/`), để mọi nơi dùng một nguồn. Hai gói đó tự sửa file của dự án: **xem lại diff** — `flutter_native_splash` viết lại `AndroidManifest.xml` (làm mất `screenOrientation`) và `Info.plist`, `flutter_launcher_icons` sửa nhầm `project.pbxproj` và thêm cỡ iPad cũ; chỉ giữ ảnh, `res/values*`, `launch_background.xml`, `LaunchScreen.storyboard` và imageset |
| APK release | Ký bằng upload key: `android/key.properties` (ngoài git) trỏ tới keystore ngoài repo (máy Hùng: `~/development/keys/legalmate-upload.jks`, alias `upload`); thiếu file thì bản release ký bằng khoá debug. **Mất keystore hoặc mật khẩu thì không cập nhật được app đã cài**: sao lưu cả hai. Build: `flutter build apk --release --split-per-abi --target-platform android-arm64,android-x64` (arm64 cho điện thoại, x86_64 cho emulator, mỗi bản ~86 MB vì Agora). Bản release chỉ HTTPS; demo với backend local qua HTTP thì thêm `-P allowCleartext=true` và `--dart-define=API_BASE_URL=http://<IP máy>:23000`. R8 giữ Agora theo `proguard-rules.pro` |
| Kiểm tra iOS | Máy Linux không build được iOS; build và chạy Simulator trên MacBook (§3). Mỗi PR: (1) code không dùng API riêng Android; (2) widget test chạy với `TargetPlatform.iOS` cho các khuôn chính; (3) trước khi demo/bàn giao, build trên macOS (`flutter build ios --no-codesign` và chạy Simulator). Đề xuất workflow GitHub Actions `macos-latest` chạy việc (3) khi Hùng đồng ý (tốn phút macOS) |

## 7. Những thứ phải xử lý riêng (giữ từ bản cũ)

- **Push (FCM) là việc lớn nhất sau auth.** App ở nền chỉ push mới gọi dậy
  được (yêu cầu tư vấn ngay, cuộc gọi đến, tin nhắn). Xong ở bước 9 (§10).
  Push có thể đến chậm hơn hạn `instantResponseSeconds` của tư vấn ngay: giữ
  nguyên "hết hạn thì hoàn 100%" (chốt 2026-11-12).
- **Agora**: `agora_rtm` 2.2.x (cùng dòng RTM 2.x của backend) và
  `agora_rtc_engine` 6.x, đọc FAQ ghép Signaling + RTC trước khi gài. Đường lui
  khi `AGORA_ENABLED=false`: chat hỏi lại `GET /realtime/chat-sync`, nên làm chat
  bằng polling trước, RTM sau. Throttle 100 request/phút/IP: canh nhịp polling.
- **Deep link** (bước 10, xong phần link): `state/deep_link_state.dart` nghe
  `app_links`, `router/routes/deep_link_routes.dart` đổi link thành trang:
  | Link | Màn trong app |
  |---|---|
  | `FRONTEND_URL/reset-password?token=…` (email quên mật khẩu) | Đặt lại mật khẩu (như web: quy tắc mật khẩu, xác nhận, `POST /auth/reset-password`, xong thì sang đăng nhập); mở được cả khi đang đăng nhập |
  | `FRONTEND_URL/login?verified=1`, `/lawyer/login?verified=1` (Keycloak chuyển về sau khi xác nhận email) | Đăng nhập kèm "Email đã được xác nhận"; đang đăng nhập thì bỏ qua như web |
  | `legalmate://topup-result/:orderCode`, `FRONTEND_URL/wallet/topups/:orderCode` mở ngoài in-app browser | Kết quả nạp tiền (chưa đăng nhập thì về đăng nhập) |
  | `legalmate://<đường dẫn ở trên>` | Như đường dẫn đó |

  Link đến lúc app còn khôi phục phiên thì chờ qua màn splash rồi mở đè lên
  trang đầu (Back về đó). Bản thân link xác nhận của Keycloak vẫn mở trình
  duyệt (Keycloak phải xử lý). Tài khoản đăng ký từ app (`X-Client: app`) thì
  trang xác nhận không tự chuyển sang web mà hiện nút "Mở ứng dụng
  LegalMateVN" (Android: `intent://` tới `legalmate://login?verified=1`, chưa
  cài app thì sang trang web; iOS: `legalmate://` thẳng), vì App Links /
  Universal Links của tên miền thật chưa xác minh
  (`keycloak-auth.md` mục "Xác nhận email từ app", 7/12/2026).
  - **Android**: `MainActivity` có App Links cho `https://<webLinkHost>`
    (thuộc tính Gradle, mặc định `legalmate.vn`, `-PwebLinkHost=` để đổi) với
    `autoVerify`; bản debug thêm `http://localhost:23001` (không xác minh
    được: thử bằng `adb shell am start -a android.intent.action.VIEW -d <url>
    vn.legalmate.legalmate`). Muốn link web tự mở app thì web phải phục vụ
    `/.well-known/assetlinks.json` có SHA-256 của khoá ký release (làm cùng
    APK release). `legalmate://` vẫn do `PaymentCallbackActivity` bắt: đúng
    `topup-result` và in-app browser đang chờ thì giao cho
    `flutter_web_auth_2`, còn lại chuyển nguyên link sang `MainActivity`.
  - **iOS**: `CFBundleURLTypes` khai báo `legalmate`; link web cần Universal
    Links (Associated Domains `applinks:<tên miền>` + file
    `apple-app-site-association` trên web, cần App ID có capability đó), làm
    khi web có tên miền. Thêm pod `app_links`: lần build tới trên macOS chạy
    `pod install` để cập nhật `Podfile.lock`.
  - Đã thử trên emulator (Android 15, 2026-11-14) với backend thật: link đặt
    lại mật khẩu từ Mailpit mở lúc app tắt vào đúng màn, đặt lại thành công
    rồi sang đăng nhập, đăng nhập lại bằng mật khẩu mới; link
    `/lawyer/login?verified=1` hiện thông báo; `legalmate://topup-result/…`
    lúc chưa đăng nhập về đăng nhập, đã đăng nhập vào màn kết quả; link web
    `/wallet/topups/…` lúc app tắt vào màn kết quả, Back về trang chủ; nạp
    qua in-app browser vẫn tự đóng tab và về màn kết quả.
- **Nạp tiền PayOS/MoMo** là trang của cổng: mở in-app browser. Xong ở bước 5
  (PR #56): app gửi `client: app` khi tạo lệnh, backend cho cổng quay về
  `APP_TOPUP_RETURN_URL/:orderCode` (mặc định `legalmate://topup-result`),
  in-app browser bắt URL đó và tự đóng, app mở màn kết quả (hỏi lại backend
  như web). Người dùng đóng trình duyệt trước thì màn kết quả vẫn hỏi lại.
  Đã thử trên emulator (Android 15, Chrome 124): PayOS và MoMo đều nhận URL
  `legalmate://`, nạp thật 10.000đ qua PayOS cộng đúng vào ví, bấm Huỷ trên
  PayOS về màn đã huỷ; MoMo sandbox từ chối thẻ test của chính nó (lỗi phía
  cổng). Chrome không có Auth Tab thì `CallbackActivity` của plugin chạy trong
  task của trình duyệt nên tab không tự đóng; PR #57 thay bằng
  `PaymentCallbackActivity` của app (giao URL cho plugin rồi đưa `MainActivity`
  lên trước). Còn lại: Chrome cũ hỏi "Continue to LegalMateVN?" khi PayOS tự
  chuyển hướng sau khi trả; bấm Continue thì về app, bỏ qua thì đóng tab bằng
  X, màn kết quả vẫn hỏi lại. Chrome có Auth Tab không hỏi.
- **File** phục vụ qua link ký ngắn hạn trên tên miền backend.

## 8. Danh mục chức năng web → app

Cột "API" là endpoint backend app dùng (đã có, trừ chỗ ghi **mới**).

### 8.1 Chung

| Chức năng | Màn app | API |
|---|---|---|
| Đăng nhập (khách + luật sư), chặn admin | Đăng nhập (HeroScaffold) | `POST /auth/login`, `/auth/refresh`, `/auth/logout` |
| Đăng ký khách / luật sư, kiểm tra email, gửi lại | Đăng ký (chọn vai), Kiểm tra email | `POST /auth/register`, `/auth/register-lawyer`, `/auth/resend-verification` |
| Quên / đặt lại mật khẩu | Quên mật khẩu; đặt lại qua link (deep link vào app, hoặc web; ✅ bước 10) | `POST /auth/forgot-password`, `/auth/reset-password` |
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
| Hồ sơ luật sư: giới thiệu, dịch vụ, kinh nghiệm, đánh giá, luật sư cùng lĩnh vực; bấm ảnh đại diện xem ảnh lớn | Hồ sơ luật sư (DetailScaffold): điểm, thanh số sao (bấm mở trang đánh giá theo số sao đó), 3 đánh giá mới nhất, "Xem tất cả"; trang **Đánh giá** `/lawyers/:slug/reviews` như Shopee: lọc Tất cả / Có nhận xét / số sao kèm số đếm, sắp xếp, tìm trong nhận xét, cuộn tải thêm (fe-be PR #119) | `GET /lawyers/:slug` (`ratingBreakdown`, `commentedReviewCount`), `/reviews?rating=&withComment=&sort=&q=` |
| Đặt lịch: chọn dịch vụ (gói cho gọi thì phiên có gọi, không chọn hình thức từ fe-be PR #119), ngày giờ trống, mô tả, xác nhận, giữ tiền | Đặt lịch (từng bước) | `GET /lawyers/:slug/availability`, `POST /consultations` |
| Tư vấn ngay: gửi yêu cầu, đếm ngược chờ, rút lại | Tư vấn ngay | `POST /consultations/instant`, `POST /consultations/:slug/cancel` |
| Đặt lịch tiếp với luật sư cũ (rebook) | Chi tiết lịch hẹn | `GET /consultations/:slug` (`rebook`) |
| Lịch hẹn của tôi: lọc trạng thái, chi tiết, huỷ, kết quả tư vấn | Tab Lịch hẹn, Chi tiết | `GET /consultations`, `/consultations/:slug`, `POST .../cancel` |
| Đánh giá (sửa được, ẩn danh) | Chi tiết lịch hẹn | `POST/PATCH /consultations/:slug/review` |
| Báo cáo luật sư / khiếu nại phiên | Chi tiết lịch hẹn | `POST /consultations/:slug/reports` |
| Tin nhắn: hộp thư (20 dòng một trang, cuộn tải thêm, tìm tên trên server không phân biệt dấu), phòng chat, gửi file, chưa đọc | Tab Tin nhắn, Phòng chat | `GET /conversations/threads`, `/unread-count`, `/:slug`, `/:slug/messages`, `POST .../messages`, `.../messages/file`, `/open`, `GET /realtime/chat-sync` |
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
| Trợ lý AI cho luật sư (`staff-ai-assistant.md`): hỏi lịch hẹn, khách, thu nhập, ví… của mình và hỏi luật; thẻ "Xem chi tiết" mở đúng màn | Nút AI nổi trên 5 tab → trang Trợ lý toàn màn hình kiểu Tammi (`/lawyer/assistant`) | như trợ lý của khách; câu trả lời `staff_data` có `links` |

### 8.4 Thanh tab

- Khách: **Trang chủ · Luật sư · Trợ lý AI · Lịch hẹn · Tài khoản**. Tin nhắn
  mở từ nút Tin nhắn trên header trang chủ (cạnh chuông, có số chưa đọc), thẻ
  Tin nhắn trong Tài khoản (có số chưa đọc) và từ lịch hẹn. **Chốt ở bước 6
  (Hùng chọn 2026-11-11): giữ nguyên 5 tab**, không đổi Trợ lý AI thành nút
  nổi.
- Luật sư: **Tổng quan · Lịch hẹn · Tin nhắn · Thu nhập · Tài khoản**. Dịch
  vụ, lịch rảnh, hồ sơ hành nghề, ví nằm trong Tài khoản (thẻ menu kiểu Tammi).
  Trợ lý AI là **bong bóng tròn đỏ** nổi trên các tab (§4.1 mục 14), kéo đi
  đâu cũng được rồi bám mép như chat head, mở trang riêng toàn màn hình; ô
  "Trợ lý AI" ở Tổng quan cũng mở trang này (Hoàng, 2026-11-19/20, bước
  L3/L3b của `staff-ai-assistant.md`).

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
| 3 | ✅ PR #52 | Trợ lý AI đủ như web: mức suy nghĩ (nhớ trên máy, mặc định theo admin), đính kèm tệp/ảnh/chụp ảnh (tối đa 5, tải lên ngay, thử lại/bỏ), nhập giọng nói (`speech_to_text`, vi/en), giới hạn 2000 từ có bộ đếm, ảnh/tệp đã gửi, sao chép, hỏi lại, tải/xem Word, nhãn "Nguồn" theo ngôn ngữ câu trả lời, mở PDF nguồn đúng trang (`flutter_pdfview`), tìm không dấu/ghim/đổi tên/kéo sắp xếp/tải thêm cuộc trò chuyện. Tài khoản (`/me/*`, cho cả hai vai): thông tin cá nhân + ảnh đại diện (JPEG/PNG/WEBP ≤ 3 MB), đổi mật khẩu với checklist, xoá tài khoản (lý do, ghi chú, mật khẩu, báo lý do bị chặn), cài đặt ngôn ngữ + sáng/tối (`shared_preferences`), thông báo đủ 30 loại như web, đánh dấu đã đọc. Quyền micro/camera/thư viện ảnh cho Android và iOS. Bấm thông báo chưa mở được trang đích (lịch hẹn, ví, chat chưa có): làm ở bước 4–6 |
| B0 | ✅ PR #54 | Khung chung cho hai luồng (§11.2): router tách theo người, route + màn giữ chỗ cho bước 4–10, menu Tài khoản, điểm gắn tư vấn ngay, bấm thông báo theo file route, mốc ARB, fake test theo miền |
| 5 | ✅ PR #56 | B1 của Hùng. Ví cho hai vai (số dư khả dụng, đang chờ đối soát cho luật sư, sổ giao dịch cuộn tải thêm), nạp PayOS/MoMo qua in-app browser tự đóng (`flutter_web_auth_2`, backend thêm `client: app` + `APP_TOPUP_RETURN_URL`), màn kết quả hỏi lại như web (3 giây × 20, 3 lần nếu cổng báo từ chối), mở lại trang thanh toán, huỷ lệnh, dải nhắc lệnh chưa trả, 5 lệnh gần đây; rút tiền (chọn tài khoản, hạn mức, mã email 6 số có đếm ngược gửi lại, huỷ lệnh chờ), trang tài khoản ngân hàng (thêm/sửa/mặc định/xoá, logo VietQR); bấm thông báo nạp/rút mở đúng màn. Đã thử trên emulator: nạp thật PayOS, huỷ, tab tự đóng (PR #57 sửa tab không đóng trên Android 15) |
| H1 = 4a | ✅ PR #58 | Đặt lịch như bảng đặt lịch của web, thành trang riêng `/lawyers/:slug/book` (nút "Đặt lịch" trên hồ sơ luật sư): đặt lịch hẹn / tư vấn ngay, chọn dịch vụ, chỉ nhắn tin hoặc nhắn tin + gọi (chỉ hỏi khi dịch vụ cho gọi), ngày/giờ trống tính như `buildBookingDays` của web, mô tả vấn đề ≤ 2000 ký tự, tóm tắt, lưu ý của nền tảng; khách chưa đăng nhập thấy lời mời đăng nhập. Xác nhận ở bottom sheet: số dư ví, số dư sau khi đặt, thiếu tiền thì nút "Nạp tiền" sang `Routes.walletTopup`, lỗi backend giữ nguyên form; sau mỗi lần gửi tải lại giờ trống. Form AI điền sẵn và "đặt lịch tiếp" đi qua query của route (`BookingPrefill.toQuery`), giờ AI chọn đã bị đặt thì báo. Trang chi tiết phiên `/consultations/:slug` phần của 4a: trạng thái + lời giải thích, đếm ngược tư vấn ngay (hỏi lại backend 3 giây/lần khi đang chờ), huỷ / rút lại yêu cầu kèm lý do, "Tìm luật sư khác đang sẵn sàng" khi bị từ chối / hết hạn. Phần còn lại của trang chi tiết (chat, kết quả, đánh giá, đặt lịch tiếp, báo cáo) và tab "Lịch hẹn" là H2. Đã thử trên điện thoại thật (Realme, Android 11) với backend local qua `adb reverse tcp:3000`: đặt lịch, huỷ, tư vấn ngay (rút lại, luật sư từ chối / nhận trên web), form AI điền sẵn; `integration_test/booking_test.dart` viết rồi nhưng chưa chạy |
| 6 | ✅ PR #60 | B2 của Hùng, phần polling. Thiết bị đăng ký `POST /realtime/devices` + heartbeat (giữ luật sư online), hẹn giờ theo `pollIntervalMs` của backend làm mới mọi màn chat, dừng khi app ở nền, đăng xuất thì huỷ đăng ký. Hộp thư (tìm không dấu, tin cuối, "Bạn: ", chấm chưa đọc), phòng chat (tải trang cũ khi kéo lên, gộp trang mới không mất phần đã đọc, link bấm được, ảnh xem toàn màn hình, PDF mở bằng app của máy, đánh dấu đã đọc khi vào và khi đang mở), gửi chữ ≤ 4000 ký tự hoặc PDF/ảnh/chụp ảnh (≤ 5 tệp, 10 MB) kèm chú thích, `clientMessageId`, lý do khi không gửi được; bảng thông tin (người kia, phiên tư vấn + mở phiên, file, liên kết). Số chưa đọc ở header trang chủ, thẻ Tin nhắn trong Tài khoản, tab Tin nhắn của luật sư (§8.4). Bấm thông báo tin nhắn / gọi nhỡ mở phòng. Link `localhost` của backend đổi sang `API_BASE_URL` cho emulator. Agora RTM làm ở 6b |
| 6b | ✅ PR #61 | B2b của Hùng. Backend bật Agora (`realtimeEnabled`) thì thiết bị lấy `POST /realtime/signaling-token` và đăng nhập Agora Signaling (`agora_rtm`) bằng identity backend tính từ device id; gia hạn token khi sắp hết, đăng nhập lại một lần khi link `failed`, đăng xuất thì logout. Hint kiểm như `hint.ts` của web (`pointycastle`): RS256 với khoá lấy qua HTTPS (`/realtime/hint-verification-key`, cache theo keyId, keyId lạ hỏi backend tối đa 1 lần/phút), gắn với identity người nhận, hạn tính theo giờ backend, bỏ event id đã gặp. Hint hợp lệ hoặc vừa kết nối lại thì tăng `syncTick` ngay; polling 15 giây vẫn chạy làm đường lui, Agora lỗi thì chat vẫn chạy bằng polling. Backend cũng gửi hint cho luật sư khi có yêu cầu tư vấn ngay: H3 chỉ cần `ref.watch(syncTickProvider)`. Android: `extra["compileSdkVersion"] = 36` ở `android/build.gradle.kts` (plugin `iris_method_channel` mặc định 31) và `app/proguard-rules.pro` giữ `io.agora.**` cho R8. Đã thử trên emulator với backend có Agora: tin đến sau khoảng 1,3–2,5 giây (debug và release), thay vì tới 15 giây |
| H2 = 4b | ✅ PR #62 | Tab Lịch hẹn của khách như `/consultations`: lọc Sắp tới / Đang diễn ra / Đã qua (tab Đang diễn ra và thứ tự "vừa kết thúc lên đầu" của Đã qua thêm cùng PR này cho cả backend và web, cột `statusChangedAt`, migration 052), cuộn tải thêm, kéo để làm mới, nút đặt lịch mới; mỗi dòng có luật sư, trạng thái, dịch vụ, giờ, giá, hạn xác nhận. Trang chi tiết đủ như web: thẻ "Mở tin nhắn" (`push` sang `Routes.conversation` của Hùng; "Gọi luật sư" sang `Routes.call` khi phiên nhắn tin + gọi đang diễn ra), đặt lịch tiếp (mở trang đặt lịch với gói và hình thức cũ, hoặc lý do không đặt được), kết quả tư vấn, đánh giá (1–5 sao bắt buộc, nhận xét ≤ 1000 ký tự, ẩn danh, sửa được, báo bị ẩn), báo cáo luật sư (chọn vấn đề) và khiếu nại hoàn tiền (mô tả 20–2000 ký tự, hạn khiếu nại, phản hồi admin và số tiền hoàn). Bấm thông báo lịch hẹn / khiếu nại / báo cáo mở trang chi tiết phiên (tin nhắn, cuộc gọi nhỡ để luồng của Hùng). Đặt lịch, huỷ, khiếu nại xong thì tab Lịch hẹn tự làm mới |
| 7 | ✅ PR #63 | B3 của Hùng. Gọi thoại/video Agora RTC như cửa sổ gọi của web: màn `/me/call/:slug` (`?video=1` mở luôn camera) toàn màn hình tối, mở màn là gọi hoặc bắt máy (cùng `POST /consultations/:slug/call`), rời màn là cúp (`/call/end`). Hình người kia đầy màn, mình ở góc khi bật camera; tắt/mở micro, bật/tắt camera (camera bị từ chối thì vẫn gọi tiếng), đổi camera, loa ngoài (gọi video tự bật loa), cúp; trạng thái đang gọi / đang kết nối / đang trong cuộc gọi kèm đồng hồ; micro bị từ chối thì báo và cúp ngay để bên kia không đổ chuông mãi, lỗi kết nối có nút thử lại; cuộc gọi mình gọi tự bỏ khi hết `ringingUntil`; bên kia cúp hoặc cron đóng thì hiện "Cuộc gọi đã kết thúc"; token gần hết thì xin token mới. Phòng chat: nút gọi thoại / gọi video ở thanh tiêu đề khi `canCall`, biểu tượng "chưa bật gọi điện" khi `calls_unavailable`, thanh cuộc gọi dưới tiêu đề khi có `activeCall` (trả lời / vào cuộc gọi, từ chối / kết thúc, đồng hồ). Chuông như `call-ringer.tsx`: `IncomingCallOverlay` bọc cả app, hỏi `GET /conversations/current-call` 5 giây/lần và mỗi `syncTick` (hint Agora tới là đổ ngay), màn cuộc gọi đến toàn màn hình với chuông máy lặp (`flutter_ringtone_player`), Trả lời / Từ chối / Để sau (để sau thì vẫn trả lời được ở thanh trong phòng), tự tắt khi hết giờ đổ chuông; không đổ chuông đè màn cuộc gọi của chính nó. Android: quyền `CAMERA`, `MODIFY_AUDIO_SETTINGS`, `BLUETOOTH_CONNECT`; `android.uniquePackageNames=false` (iris-rtc và iris-rtm cùng khai namespace `io.agora.rtc`, không có resource nên vô hại); thay `agora-rtm-special` bằng `agora-rtm-lite:2.2.6` theo FAQ của Agora (RTM special mang aosl 1.2.13 trùng file với aosl 1.3.5 của RTC); bỏ 12 extension Agora không dùng (làm đẹp, nền ảo, chia sẻ màn hình, AV1...); ép compileSdk 36 cho `flutter_ringtone_player`. iOS: `UIBackgroundModes audio`, câu xin quyền micro/camera nhắc cuộc gọi, `ios/Podfile` có `PERMISSION_MICROPHONE/CAMERA` cho `permission_handler` và `pre_install` xoá `aosl.xcframework` trong pod AgoraRtm (theo FAQ của Agora) — **chưa chạy `pod install`**, cần Mac. Đã thử trên emulator với backend có Agora, phía luật sư là web thật trong Chromium có camera/micro giả: app gọi → web đổ chuông → nghe máy, video hai chiều, bật camera trên app, cúp từ app; web gọi → app đổ chuông đè trang chủ → trả lời / từ chối / để sau rồi trả lời từ thanh trong phòng; web cúp → app báo đã kết thúc. Chưa có: đổ chuông khi app ở nền hoặc đã tắt (cần push, bước 9) và giữ cuộc gọi khi app ở nền lâu trên Android (cần foreground service) |
| 9 | ✅ PR #64 | B4 của Hùng (Android; iOS viết sẵn). Backend như `phase2-data-model.md` §4 "Push lên app mobile (FCM)": `PushTokens` (migration 053), `POST /push/tokens` và `/push/tokens/remove`, outbox `Notifications.pushedAt` + `PushDispatcherService`, push `ringing` / `ended` cho cuộc gọi, bật bằng `FIREBASE_SERVICE_ACCOUNT_BASE64` (file JSON nằm ngoài git và ngoài image Docker). App: `android/app/google-services.json` + plugin `com.google.gms.google-services` 4.5.0, desugaring cho `flutter_local_notifications`; `FirebasePushMessaging.start` ở `main()` không bao giờ ném lỗi (thiếu cấu hình Firebase thì chạy như cũ, không push); `PushController` (`state/push_state.dart`) xin quyền thông báo, đăng ký token theo ngôn ngữ của Cài đặt (đổi ngôn ngữ thì đăng ký lại), lưu ngôn ngữ + vai cho isolate nền, huỷ token trước khi đăng xuất (qua `SignOutHooks` ở `auth_state.dart` vì push đọc trạng thái đăng nhập nên AuthController không gọi thẳng được). Push đến khi app ở nền / đã tắt: `pushBackgroundHandler` hiện thông báo bằng `notification_text.dart` (đúng câu của chuông), kênh Thông báo chung / Tin nhắn / Yêu cầu tư vấn ngay / Cuộc gọi đến; cuộc gọi hiện toàn màn hình (`USE_FULL_SCREEN_INTENT`; cố ý không bật `showWhenLocked` để máy có khoá không mở được cả app, máy khoá thì đổ chuông bằng thông báo trên màn hình khoá) với chuông máy lặp, nút Từ chối / Trả lời, tự tắt khi hết giờ đổ chuông, push `ended` gỡ đi. Push đến khi app đang mở: làm mới mọi màn (`syncTick`, số chuông) và hiện banner, trừ khi đang ở đúng phòng chat đó; cuộc gọi thì để chuông trong app lo. Bấm thông báo (kể cả lúc nó mở app): đánh dấu đã đọc và mở trang như chuông (`notification_target.dart`); Trả lời mở màn cuộc gọi, Từ chối gọi `/call/end`. iOS (PR #65): `ios/Runner/GoogleService-Info.plist` gắn vào target Runner, `Runner.entitlements` (`aps-environment`), `UIBackgroundModes remote-notification`, `AppDelegate` đặt delegate của `UNUserNotificationCenter` để thông báo của app hiện khi app đang mở; thử bằng Simulator với `ios/push-samples/` (`xcrun simctl push`, cách làm trong README ở đó). Push iOS thật từ backend cần APNs key upload lên Firebase (tài khoản Apple Developer); ký cho iPhone thật cần App ID có quyền Push Notifications. Đã thử trên emulator với Firebase `legalmatevn` và backend thật: app xin quyền thông báo và đăng ký token; app ở nền, luật sư nhắn tin → thông báo đúng câu của chuông, bấm mở đúng phòng chat; app đã tắt hẳn, luật sư gọi → app bật lên màn cuộc gọi đến, Trả lời vào cuộc gọi, Từ chối kết thúc cuộc gọi, luật sư huỷ thì màn đổ chuông tự tắt và hiện thông báo cuộc gọi nhỡ |
| H3 = 8a | ✅ PR #66 | Khu luật sư phần lịch hẹn, không sửa backend. **Tổng quan**: thẻ duyệt hồ sơ, công tắc "Sẵn sàng tư vấn ngay" như `availability-toggle.tsx` (`PATCH /lawyers/me/availability`; đọc lại trạng thái khi thiết bị vừa đăng ký realtime; offline thì khoá công tắc và nói lý do), thẻ **Việc cần làm** (số yêu cầu chờ trả lời, số phiên đang diễn ra cần gửi kết quả, số phiên đã nhận, phiên tiếp theo; bấm mở tab Lịch hẹn đúng bộ lọc hoặc mở phiên), thu nhập tóm tắt từ `/lawyer/earnings/summary` (rút được, đang chờ kèm ngày khoản gần nhất về ví, tiền đang giữ hộ của phiên đang diễn ra). **Hộp thoại yêu cầu tư vấn ngay** ở mọi màn của luật sư, kể cả trang đẩy lên, như `incoming-instant-request.tsx`: hỏi `GET /lawyer/consultations?tab=requests&mode=instant` 5 giây/lần và ngay khi `syncTick` tăng (hint Agora, push của Hùng), dừng khi app ở nền; rung + âm báo của máy một lần cho mỗi yêu cầu; tên khách, đếm ngược, dịch vụ, tiền luật sư nhận, vấn đề; Nhận và bắt đầu (mở phiên) / Từ chối / Để sau (không hỏi lại yêu cầu đó); tự đóng khi yêu cầu không còn. **Tab Lịch hẹn** như `/lawyer/consultations`: công tắc sẵn sàng, Yêu cầu mới / Sắp tới / Đã qua, cuộn tải thêm, kéo để làm mới, mỗi dòng có khách, trạng thái, giờ, "Trả lời trước", tiền luật sư nhận. **Trang chi tiết** như `/lawyer/consultations/[slug]`: khách, trạng thái và lời giải thích theo phía luật sư (đếm ngược tư vấn ngay, quá giờ chưa gửi kết quả, tiền đang chờ / đã về / bị hoàn do khiếu nại), khách trả / phí nền tảng / bạn nhận, nhận lịch, từ chối (lý do không bắt buộc), huỷ lịch đã nhận (bắt buộc lý do), gửi kết quả tư vấn (ba mục bắt buộc), mở tin nhắn / gọi khách, kết quả đã gửi, khiếu nại và đánh giá của khách. Bấm thông báo lịch hẹn / tư vấn ngay / nhắc gửi kết quả / đánh giá / khiếu nại mở trang chi tiết (thông báo duyệt hồ sơ để H5). Dùng chung với phía khách: model `ConsultationBase`, `ConsultationTile`, `ReasonSheet` (bảng nhập lý do) |
| 9 (iOS) | ✅ PR #67 | Chạy lần đầu trên macOS (2026-11-13): `pod install` và build Simulator qua với Podfile/pbxproj viết trên Linux, chỉ thêm file CocoaPods sinh ra (`Podfile.lock`, tích hợp Pods trong pbxproj/xcconfig/workspace). `xcrun simctl push` theo `ios/push-samples`: app ở nền thì banner hiện, bấm mở đúng phòng chat (`PATCH /notifications/:id/read`, `POST /conversations/:slug/open`); push cuộc gọi hiện banner, bấm thì app lên và hỏi `current-call`. Sửa hai lỗi: (1) app ở trước thì banner riêng của app không hiện vì firebase_messaging trả "không hiện" cho mọi thông báo trước flutter_local_notifications, `AppDelegate` giờ cho thông báo không có `gcm.message_id` hiện luôn; (2) màn mở bằng `push` (phòng chat từ thông báo, màn gọi) không có trong `currentConfiguration.uri`, nên đang ở đúng phòng vẫn hiện banner và chuông có thể kêu đè màn gọi, sửa bằng `GoRouter.currentPath`. Còn lại: push thật từ backend cần APNs key trong Firebase (tài khoản Apple Developer) |
| 10 (deep link) | ✅ PR #68 | Phần đầu của B5, không sửa backend. `app_links`: link đặt lại mật khẩu mở màn đặt lại mật khẩu trên app (như `/reset-password` của web), trang đăng nhập `?verified=1` mà Keycloak chuyển về sau khi xác nhận email hiện thông báo, kết quả nạp tiền mở ngoài in-app browser vào màn kết quả; nhận cả link web (App Links, host Gradle `webLinkHost`; debug thêm `localhost:23001`) và `legalmate://`. `PaymentCallbackActivity` chỉ giao `topup-result` cho in-app browser đang chờ, link khác chuyển sang `MainActivity`. iOS khai báo scheme `legalmate`. Chi tiết và kết quả thử trên emulator ở §7 "Deep link". Còn lại: `assetlinks.json` / Universal Links khi web có tên miền |
| 10 (icon, splash, release) | ✅ PR #69 | Phần hai của B5, không sửa backend. Icon (cả icon thích ứng, icon theo chủ đề Android 13, bộ AppIcon iOS) và splash native (Android trước 12, Android 12+, iOS, sáng/tối) từ mark của app trên đỏ của header, xem §6 "Icon + splash". Ký release bằng upload key ngoài git, cờ `allowCleartext` cho bản demo. Đã thử APK release x86_64 trên emulator (2026-11-14): icon trên launcher, splash đỏ có mark, mở trang chủ với backend local, `legalmate://login?verified=1` hiện thông báo, đăng nhập được, logcat không có crash. Bỏ qua phần chỉ iOS cần tài khoản Apple Developer (Universal Links, APNs): Hùng không có tài khoản cá nhân (2026-11-14) |
| 10 (iOS Simulator) | ✅ merge thẳng vào `develop` (không có PR: gh trên MacBook không thấy repo) | Phần cuối của B5, không sửa backend. Chạy `develop` (sau PR #69) trên MacBook, iPhone 17 Pro iOS 26.5, `flutter run` debug, backend Docker trên Mac (`localhost:23000`); ảnh chụp ở `~/LegalMateVN/ios-sim-check/` trên MacBook. `pub get` + `pod install` qua không cần sửa (pod mới: app_links, Firebase; `pre_install` xoá `aosl.xcframework` trong AgoraRtm vẫn đúng). **Qua**: icon LegalMateVN trên màn hình chính, splash đỏ có mark rồi màn chào; đăng xuất / đăng nhập khách (`client01`); trang chủ; tìm luật sư theo tên, hồ sơ luật sư; ví (số dư, lịch sử); hộp thư và phòng chat (phòng khoá khi không có phiên, mở khi phiên đang diễn ra; gửi tin; luật sư thấy chấm chưa đọc và trả lời được); tab Lịch hẹn (phiên hiện ở Đang diễn ra); push bằng `xcrun simctl push`: đang ở đúng phòng thì không có banner, app mở ở màn khác thì banner riêng của app, app ở nền thì banner hệ thống; deep link `legalmate://topup-result/<mã>` (màn kết quả, lệnh hết hạn), `legalmate://reset-password?token=` (màn đặt lại mật khẩu, token sai thì báo lỗi của backend), `legalmate://login?verified=1` (thông báo đã xác nhận email); đăng nhập luật sư, Tổng quan, Lịch hẹn, Tin nhắn; chuyển sáng/tối. **Sửa ở PR này**: icon thanh trạng thái trắng (gần như không thấy) trên các tab nền sáng (Tìm luật sư, Trợ lý AI, Lịch hẹn, Tin nhắn, Tài khoản khi chưa đăng nhập) sau khi mở một màn đầu đỏ, vì `ListPageScaffold` không đặt kiểu thanh trạng thái nên giữ kiểu `light` của `HeroScaffold`; giờ `ListPageScaffold` tự đặt icon đậm ở giao diện sáng, trắng ở giao diện tối. **Không thử được trên Simulator**: Trợ lý AI trả lời (dịch vụ AI không chạy trên Mac, chưa có `.env`/key; app hiện đúng câu "Hệ thống AI đang gặp sự cố"); bấm thông báo để mở phòng (chạm giả lập của công cụ không mở được thông báo trên màn hình khoá; đã thử tay ngày 2026-11-13 ở PR #67); gọi thoại/video (cần phía kia và Agora). Ghi chú: banner thông báo trên Simulator vẫn dùng icon Flutter cũ dù màn hình chính đã có icon mới, do Simulator lưu icon của thông báo từ bản cài trước (gỡ app rồi cài lại là hết); tab Thu nhập của luật sư vẫn là màn giữ chỗ (H6 của Hoàng) |
| Giao diện trang chủ + ví | ✅ nhánh `feat/mobile-home-arc-logos` (chờ Hùng duyệt giao diện) | Không sửa backend. Dải dịch vụ cong trên trang chủ khách thay hàng 4 icon, thêm Tin nhắn và Ví của tôi, "Xem tất cả" mở bảng lưới; logo payOS/MoMo và logo ngân hàng; ảnh đại diện thật ở header trang chủ, `AppAvatar` tự đổi link localhost; ảnh của web ở thẻ trang chủ và màn đăng nhập (chi tiết §4.4). Widget test cho dải cong (cả giao diện iOS) và cho logo. Chụp trước/sau trên iPhone 17 Pro Simulator (`~/LegalMateVN/ios-sim-check/arc/`), sáng và tối. Chưa chụp được lệnh rút có logo ngân hàng: backend Docker trên Mac gửi mã email tới `127.0.0.1:1025` trong container nên không tạo được lệnh rút (widget test có kiểm) |
| H4 = 8b | ✅ PR #71 | Dịch vụ và lịch rảnh của luật sư, không sửa backend. **Dịch vụ tư vấn** như `/lawyer/services` (mở từ Tổng quan hoặc menu Tài khoản): danh sách dịch vụ (lĩnh vực, nhắn tin / nhắn tin + gọi, thời lượng, đặt lịch hẹn / tư vấn ngay, mô tả, giá), bật/tắt nhận đặt, xoá có hỏi lại (dịch vụ đã có lượt đặt thì backend chặn, app báo lý do), nhắc hồ sơ chưa duyệt / chưa có lĩnh vực, quy định giá và phí của nền tảng. Trang thêm/sửa `/lawyer/services/new`, `/lawyer/services/:id/edit` như `LawyerServiceDialog`: tên, lĩnh vực, cho phép gọi, giá (hiện tiền luật sư nhận sau phí), thời lượng theo bước của admin (tối đa 240 phút), cách khách đặt (ít nhất một), mô tả; kiểm tra như web trước khi gửi. **Lịch rảnh** như `/lawyer/schedule`: chọn nhiều ngày trên **lịch theo tháng** (Hoàng góp ý sau khi thử: qua tháng trước/sau trong `scheduleHorizonDays`, hiện đủ ngày của tháng, ngày chọn được sáng, ngày đã qua hoặc ngoài khoảng thì xám, hôm nay có nhãn, chấm xanh ngày đã có giờ, chú thích màu; web `/lawyer/schedule` đổi theo cùng kiểu bằng `components/lawyer/schedule-calendar.tsx`; nút Thứ 2 – Thứ 6, Bỏ chọn), chọn giờ từ / đến theo bước, mở cùng một khung cho mọi ngày đã chọn; danh sách khung giờ theo ngày, xoá khung trống, khung có lịch hẹn thì mở bảng huỷ cưỡng bức (liệt kê lịch bị ảnh hưởng, bắt buộc lý do gửi khách, khoá khi có lịch không huỷ được nữa). `ReasonSheet` thêm nội dung phụ và khoá nút xác nhận, nút xếp dọc cho nhãn dài. Theo góp ý: lỗi của form dịch vụ hiện ngay trên nút Lưu (không phải đầu form), lỗi bật/tắt/xoá ở danh sách hiện bằng toast; công tắc dùng `widgets/ui/app_switch.dart` (khi tắt có viền và núm xám đậm, không mờ như mặc định), áp cho thẻ dịch vụ, form và Sẵn sàng tư vấn ngay. Đã thử trên emulator với backend local: thêm / sửa / tắt / xoá dịch vụ, xoá dịch vụ đã có lượt đặt bị chặn, mở khung cho 2 ngày, xoá khung trống, huỷ cưỡng bức khung có 2 lịch (lịch đã nhận bị huỷ, yêu cầu bị từ chối, cả hai hoàn tiền kèm lý do) |
| H5 = 8c | ✅ PR #74 | Hồ sơ hành nghề, không sửa backend, không thêm migration. **Hồ sơ hành nghề** như `/lawyer/profile` (mở từ thẻ duyệt hồ sơ ở Tổng quan, menu Tài khoản, hoặc bấm thông báo `verification_*` / `credential_update_*`): thẻ trạng thái duyệt (nháp / chờ duyệt / đã duyệt / bị từ chối kèm lý do, giờ gửi), checklist những gì còn thiếu, nút Gửi duyệt / Gửi duyệt lại (backend trả `400` kèm `missingRequirements` thì checklist cập nhật theo). "Thông tin hành nghề": số chứng chỉ, đoàn luật sư, số năm kinh nghiệm 0–70, tỉnh/thành, văn phòng, giới thiệu ≤ 3000 ký tự, tối đa 10 lĩnh vực; khoá khi chờ duyệt, sau duyệt chỉ khoá số chứng chỉ và đoàn luật sư. "Học vấn & công tác": thêm / sửa / xoá trong bảng dưới (nơi đang công tác bắt buộc địa chỉ, ngày chọn bằng lịch), sau duyệt chỉ đổi qua yêu cầu cập nhật. "Giấy tờ hành nghề" theo từng loại (chứng chỉ và thẻ luật sư bắt buộc): tải lên bằng tệp PDF / ảnh / chụp ảnh (máy kiểm tra đuôi và 10MB, backend kiểm magic bytes), xem bằng link ký 5 phút (ảnh mở toàn màn hình, PDF mở bằng app của máy), xoá, danh sách giấy tờ cũ đã thay. **Cập nhật chứng chỉ, giấy tờ** (luật sư đã duyệt) như `LawyerCredentialUpdateSection`: tạo yêu cầu, số chứng chỉ / đoàn luật sư mới, đánh dấu Gỡ mục học vấn/công tác hoặc Sửa (đề xuất bản mới, mục cũ tự đánh dấu gỡ), thêm mục mới, đánh dấu Thay thế giấy tờ, tải giấy tờ mới theo loại, báo hồ sơ sẽ thiếu gì, gửi duyệt (lưu số chưa lưu trước), huỷ yêu cầu; khi chờ duyệt / đã duyệt hiện bảng cũ → mới. **Xem trước** `/lawyer/preview` như web: trang công khai như khách thấy (dùng chung `LawyerPageBody` với hồ sơ luật sư), báo khi hồ sơ chưa duyệt nên khách chưa thấy, thanh Đặt lịch thay bằng ghi chú; mở từ trang Hồ sơ hành nghề và trang Dịch vụ |
| H6 = 8d | ✅ PR #76 | Thu nhập của luật sư, không sửa backend, không thêm migration. **Tab Thu nhập** như `/lawyer/earnings`: Rút được và Đang chờ (kèm lúc khoản gần nhất về ví), nút **Rút tiền** mở màn rút tiền của Hùng (`Routes.withdraw`, quay lại thì đọc lại số liệu), tổng thu nhập (số phiên đã hoàn thành) và phí nền tảng đã trả, câu tiền dự kiến của các phiên đang diễn ra. Danh sách theo phiên (`GET /lawyer/earnings`, mới nhất trước, cuộn tải thêm, kéo để làm mới) lọc như web: Tất cả / Đã nhận / Đang chờ / Đang giữ / Bị hoàn một phần; mỗi dòng có dịch vụ, khách (tài khoản đã xoá vẫn hiện), giờ hẹn, tiền luật sư nhận, giá và phí, trạng thái tiền (khoản đang chờ ghi ngày về ví); bấm mở chi tiết phiên. Bộ lọc giữ khi chuyển tab; nhận / huỷ / gửi kết quả một phiên thì danh sách tự đọc lại. Backend không có thông báo riêng cho thu nhập nên không thêm đích bấm thông báo. Widget test (số liệu, bộ lọc, tải thêm, mở phiên, rút tiền, lỗi và thử lại); chụp sáng/tối và màn 360px. **Sửa kèm (file của Hùng, Hoàng thử trên Realme RMX3700 rộng 354dp)**: `SectionHeader` cho link xuống dưới tiêu đề khi không đủ chỗ (tiêu đề "Tài khoản nhận tiền" ở màn Rút tiền bị ép mỗi dòng một chữ); nhãn thanh tab dưới tự thu nhỏ cho vừa và có khoảng cách hai bên ("Tổng quan", "Tài khoản" bị cắt); `StatCardRow` cho các cặp thẻ số (Thu nhập, Tổng quan luật sư, Ví, Tài khoản) dùng chung một cỡ số vừa với số dài nhất nên hai thẻ cao bằng nhau (trước đó "165.978.000 đ" bị thu nhỏ cạnh "252.000 đ" to). Hiệu ứng chuyển trang/tab dùng bản của Hùng (PR #73, `slideRoute`, `SlidingBranches`); thêm test trang mở từ tab Thu nhập trượt vào trên Android (`test/widgets/transitions_test.dart`). Test màn hẹp ở `test/widgets/narrow_screen_test.dart` |
| Màn gọi (PR 1/3) | PR này | Làm lại màn trong cuộc gọi theo cách app gọi video trên điện thoại (tham khảo các app gọi video phổ biến), không sửa backend, không thêm thư viện. **Video**: người kia đầy màn, mình ở cửa sổ nhỏ; chạm cửa sổ nhỏ để đổi chỗ, kéo thả thì tự bám góc gần nhất (thanh nút đang hiện thì nằm giữa thanh trên và hàng nút, ẩn thì vào sát góc, hiện lại thì tự dời ra); vuốt xuống thì hai hình xếp chồng (mình ở trên, xoay ngang thì ở trái), mỗi hình cao đúng theo tỉ lệ của nó nên không có dải giữa, vuốt lên trở lại; lúc đang đổ chuông có camera thì mình đầy màn. Video vẽ đúng tỉ lệ của nó (`onVideoSizeChanged` của Agora): mặc định kín khung khi cùng chiều với ô, đủ khung khi khác chiều (camera ngang của web trên điện thoại dọc) với phần trống là chính hình đó phóng to và làm mờ (`BackdropFilter` trên một view thứ hai của cùng luồng), nhấn đúp để đổi; cửa sổ nhỏ lấy hình dạng của video trong nó. Mỗi chỗ vẽ video có `VideoViewController` riêng với `videoViewSetupAdd`: dùng chung một controller thì view đóng sau gỡ mất view mới (cửa sổ thu nhỏ bị đen). Màn gọi xoay ngang được (`Info.plist` thêm hai hướng ngang, cả app vẫn khoá dọc, mở phòng chat từ màn gọi thì khoá dọc lại). Camera tắt thì ô đó hiện ảnh đại diện; cả hai tắt thì thành giao diện gọi thoại. Gọi video có người kia thì thanh trên và hàng nút tự ẩn sau 5 giây, chạm để hiện. **Thu nhỏ**: vuốt xuống lần hai (hoặc vuốt xuống ở màn gọi thoại, hoặc nút thu nhỏ ở góc trái thanh trên) thì cuộc gọi thành cửa sổ nổi trên mọi màn của app (`MiniCallOverlay` quanh router, dưới chuông; `minimizedCallProvider` giữ cuộc gọi sống sau khi màn gọi đóng): hình người kia, mình ở góc khi bật camera, đồng hồ, kéo thả bám góc, bấm để mở lại; bên kia cúp thì cửa sổ tự tắt và báo đã kết thúc. Ra ngoài app (iOS): hình người kia tiếp tục trong cửa sổ PiP của hệ thống (`AgoraPipController` có sẵn trong `agora_rtc_engine` 6.6, chỉ khi người kia bật camera); camera của mình vẫn tạm tắt vì giữ camera ở nền cần entitlement `multitasking-camera-access` của Apple. **Thanh trên**: thu nhỏ, tên, trạng thái và đồng hồ, thời gian còn lại của buổi tư vấn (vàng khi còn ≤ 5 phút), nút mở phòng chat (chấm đỏ khi có tin chưa đọc; phòng mở đè lên, cuộc gọi vẫn chạy, nút "Vào cuộc gọi" ở thanh cuộc gọi quay lại màn gọi thay vì mở màn mới) và nút đổi camera trước/sau. **Hàng nút**: micro, camera, âm thanh, kết thúc. Nút âm thanh: gọi thoại thì đổi loa trong / loa ngoài (nhấn giữ mở danh sách đầu ra); gọi video thì mở danh sách đầu ra của iOS (`AVRoutePickerView`: loa ngoài, AirPods, Bluetooth) và hiện đầu ra hiện tại; Android không có danh sách đó nên chuyển giữa loa ngoài và tai nghe đang kết nối, không có tai nghe thì báo. Loa tự theo kiểu cuộc gọi (có camera nào bật thì loa ngoài, cả hai tắt thì loa trong), chỉ khi kiểu đổi. **Khác**: giữ màn hình sáng suốt cuộc gọi; gọi thoại để loa trong thì bật cảm biến tiệm cận; app ra nền hoặc khoá máy thì tạm tắt camera, quay lại thì bật lại (camera tự tay tắt thì giữ tắt); thông báo "... đã vào / đã rời cuộc gọi", biểu tượng micro tắt của người kia, "Kết nối yếu" / "Đang kết nối lại…"; quyền micro/camera bị từ chối thì có nút "Mở Cài đặt". Người nhận vẫn vào cuộc chỉ với micro như `phase2-data-model.md` §4 "Tiếng trước, hình sau". Phần native ở `services/call_device.dart` (kênh `legalmate/call_device`): iOS trong `AppDelegate.swift` (để không phải thêm file vào project Xcode), Android ở `CallDeviceChannel.kt` (thêm quyền `WAKE_LOCK`). Màn `call_screen.dart` tách thành `widgets/call/` (`CallView`, `CallVideoStage`, `CallVideoTile`, `CallTopBar`, `CallControls`, `CallVoiceView`, `CallLifecycle`, `MiniCallWindow`...), màu của màn gọi vào `CallColors`. Không làm khoá nút camera tới khi người kia vào như các app gọi video phổ biến: đó là cách họ né lỗi riêng của họ, app không có lỗi đó. Đã thử trên iPhone 11 thật (iOS 17.5.1, bản release) gọi với web trên Mac (2026-11-26): video hai chiều, đổi chỗ, kéo thả, xếp chồng, nền mờ, thu nhỏ trong app, PiP ngoài app. **Chưa build Android** (Mac không có Android SDK): cần build và thử trên máy Linux trước khi phát hành. Web cùng đợt (PR riêng): hiện đủ khung video dọc của điện thoại với nền mờ, nhấn đúp để đổi, biểu tượng micro tắt của người kia |
| Cuộc gọi trong tin nhắn | PR này | Backend, web và app cùng PR, không thêm migration Postgres. Mỗi cuộc gọi đã đóng thành một dòng trong phòng chat như Messenger/Zalo (`phase2-data-model.md` §4 "Cuộc gọi trong luồng tin"): tin `type: 'call'` của người gọi, mang kết quả (`answered` / `missed` / `declined`) và thời lượng. App: `CallMessageTile` (`widgets/messenger/`) bên phía người gọi, biểu tượng gọi đi / gọi đến / gọi nhỡ, "Cuộc gọi đi · 12 phút 30 giây", "Cuộc gọi nhỡ" chữ đỏ với người bị nhỡ, "Không có người trả lời" với người gọi, "Bạn đã từ chối cuộc gọi" / "Cuộc gọi bị từ chối"; nhấn giữ không mở menu; "Đã xem" bỏ qua dòng cuộc gọi. Dòng tin cuối trong hộp thư do backend tạo. Không có nút "Gọi lại", không tạo dòng cho cuộc gọi cũ |
| Đóng phòng sau giờ hẹn | PR này | Backend, web và app cùng PR; migration 060 thêm `PlatformSettings.roomGraceMinutes` (mặc định 5). Phòng tư vấn còn mở 5 phút sau `endAt` rồi đóng: không nhắn, không gọi, cuộc gọi đang diễn ra bị ngắt (`phase2-data-model.md` §4 "Kết thúc"). Phòng trả thêm `activeConsultation.closesAt`, lý do `consultation_ended` và `endedConsultation`. App: `RoomClosingBanner` (`widgets/messenger/room_closing.dart`) đếm ngược trên ô nhập trong 5 phút ân hạn và tải lại phòng đúng lúc đóng; ô nhập đã đóng ghi "Luật sư sẽ gửi kết quả tư vấn" với khách, có nút "Gửi kết quả tư vấn" với luật sư; màn gọi hiện "Hết giờ · cuộc gọi kết thúc sau m:ss" và tự dừng khi phòng đóng. Thông báo `consultation_ended` cho khách, `summary_required` cho luật sư lúc đóng phòng, nhắc lại sau 1 giờ và 24 giờ. Luật sư hết `busy` khi phòng đóng |
| Trạng thái Chờ kết quả | PR này | Backend, web và app cùng PR; migration 061 thêm `awaiting_summary` vào `consultations_status_enum`. Phòng đóng thì cron chuyển phiên `in_progress` sang `awaiting_summary` ("Chờ kết quả"), luật sư gửi kết quả thì thành `completed`. App: tab "Chờ kết quả" (khách) / "Chờ gửi kết quả" (luật sư) ở danh sách lịch hẹn, nhãn trạng thái cam, lời nhắc ở trang chi tiết; thẻ việc cần làm của luật sư đếm theo tab này và mở thẳng nó |
| Luật sư vắng mặt | PR này | Backend, web và app cùng PR; migration 062 thêm `PlatformSettings.noShowCancelMinutes` (mặc định 10). Luật sư có mặt khi nhắn tin hoặc gọi / nghe máy từ giờ bắt đầu, mở phòng không tính (`phase2-data-model.md` §4 "Vắng mặt"). App: `LawyerAbsenceCard` (`widgets/consultation/`) trên trang chi tiết của khách khi luật sư chưa có mặt, nói từ mấy giờ được huỷ rồi tới mốc thì hiện "Huỷ và hoàn tiền" (hỏi lại trước khi huỷ, `POST /consultations/:slug/cancel-absent`); lịch huỷ vì vắng mặt có câu riêng cho cả hai vai (`lawyerNoShow`); hai thông báo mới `consultation_absence_reminder` / `consultation_absence_cancellable` |
| Đăng nhập Google | ✅ PR #126 | G5 của [`keycloak-auth.md`](./keycloak-auth.md) mục "Đăng nhập bằng Google" (backend và web ở PR #123). Không thêm thư viện: dùng lại `flutter_web_auth_2` và scheme `legalmate://` của cổng thanh toán. Màn Đăng nhập: "hoặc — Tiếp tục với Google" dưới nút Đăng nhập; màn Đăng ký: nút ở trên form, chỉ khi chọn Khách hàng; dòng "Tiếp tục với Google là bạn đồng ý với Điều khoản…" mở văn bản trong app; nút ẩn khi backend báo Google chưa bật. `AuthController.loginWithGoogle`: PKCE S256 (`utils/pkce.dart`, pointycastle) + `state`, mở Keycloak trong Chrome Auth Tab (`services/google_sign_in_browser.dart`, chia cookie với trình duyệt để chọn tài khoản Google sẵn có), về `legalmate://auth/google`, đóng trình duyệt hay huỷ ở Google thì không báo lỗi, `state` lạ thì từ chối; `ui_locales` theo ngôn ngữ của app; tài khoản luật sư bị backend từ chối thì báo "đăng nhập bằng email và mật khẩu". Tài khoản: `GET /users/me/sign-in-methods` quyết định "Đổi mật khẩu" hay "Đặt mật khẩu" (gửi mail quên mật khẩu), dòng "Đăng nhập bằng Google — Đã liên kết / Chưa liên kết" (khách hàng): huỷ liên kết sau hộp thoại xác nhận, chưa có mật khẩu thì giải thích phải đặt trước; Xoá tài khoản không có mật khẩu dùng mã 6 số gửi email (`POST /users/me/deletion-code`); Thông tin cá nhân lưu được khi chưa có SĐT / ngày sinh. Hộp thoại xác nhận (`showConfirmDialog`, dùng chung) rộng hơn trên máy hẹp và tự xếp hai nút dọc khi chữ không vừa nửa hàng (trước đó "Huỷ liên kết" bị cắt thành "…" trên máy 354dp; `test/widgets/ui/confirm_dialog_test.dart` đo bằng font thật). Backend: script `keycloak:google` thêm `legalmate://auth/google` vào redirect URI của client. Test: `test/utils/pkce_test.dart` (ví dụ RFC 7636), `test/state/google_sign_in_test.dart`, `test/screens/google_sign_in_flow_test.dart` (10 ca), `test/widgets/ui/confirm_dialog_test.dart` |
| Gọi khi rời app / khoá máy (Android) | ✅ PR #142 | Lỗi tìm ra khi thử thật trên Realme RMX3700 (Android 13) với web (2/12/2026), không sửa backend. **PiP Android**: `MainActivity` kế thừa `AgoraPIPFlutterActivity` của `agora_rtc_engine`, manifest `supportsPictureInPicture`; `call_media.dart` bật `AgoraPipController` cho Android (iOS vẫn như cũ) với `autoEnterEnabled` cho cả cuộc gọi thoại và video, khung theo tỉ lệ hình người kia (thoại: 3:4) — ra màn hình chính là cuộc gọi thu vào cửa sổ nổi của hệ thống. Cửa sổ đó là chính app thu nhỏ nên `CallPipLayer` (quanh router) phủ cả app bằng `CallThumbnail` (hình người kia hoặc ảnh, mình ở góc, đồng hồ — tách từ `MiniCallWindow`, dùng chung) theo `pictureInPictureCallProvider`; app vẫn hiện nên micro và camera của mình không tắt (lifecycle chỉ `inactive`). Không gọi `pipStop` khi app quay lại (trên Android nó đẩy app xuống nền); cuộc gọi kết thúc lúc đang ở cửa sổ thì `pipStop` để cửa sổ đóng theo. **Cuộc gọi đến khi khoá máy**: trước đây cố ý không `showWhenLocked` nên máy tắt màn chỉ rung, phải mở khoá mới thấy cuộc gọi. Giờ `MainActivity` bật `setShowWhenLocked` + `setTurnScreenOn` chỉ khi được mở bởi thông báo cuộc gọi đến (payload `kind=call, event=ringing`) — màn sáng lên đúng màn đổ chuông — và `LockScreenCall` (quanh router, kênh `legalmate/call_device` → `showOverLockScreen`) giữ nó trong lúc chuông đổ hoặc đang ở màn gọi, tắt ngay khi cúp / từ chối / để sau / thu nhỏ, nên máy khoá không mở được cả app; chưa tắt khi phiên đăng nhập còn đang đọc lúc khởi động (`IncomingCallState.checked`). Màn đổ chuông trong app gỡ thông báo cuộc gọi của chính nó (`PushNotifier.cancelCall`): trước đó thông báo kêu song song và còn lại sau khi đã trả lời. Test widget cho PiP, màn khoá, gỡ thông báo; thử thật: PiP có hình hai bên + camera/micro vẫn chạy, khoá máy → màn sáng, trả lời trên màn khoá, cúp xong về màn khoá. Gặp một lần crash trong driver Vulkan của Adreno lúc Impeller dựng shader (không lặp lại sau 4 cuộc gọi); nếu còn gặp thì đặt `io.flutter.embedding.android.ImpellerBackend=opengles` |
| 8, 10 | ✅ | Chia cho hai người từ 2026-11-11, xem §11. Hoàng xong H1–H6 (bước 4, 8). B5 của Hùng xong (Android và iOS Simulator); Universal Links và push iOS thật chờ tài khoản Apple Developer |

## 11. Chia việc: Hùng và Hoàng làm song song (từ 2026-11-11)

Bước 0–3 đã xong (§10). Bảy bước còn lại chia thành **hai luồng theo miền
nghiệp vụ**, giống cách đã chia trên web: **Hoàng đi mạch luật sư → lịch hẹn**
(đúng phần Hoàng đã làm ở backend/web), **Hùng đi mạch tiền → realtime** (ví,
chat, gọi, push, những phần cần sửa backend và cấu hình native). Mỗi luồng sở
hữu hẳn thư mục của mình; chỗ hai luồng chạm nhau được dựng sẵn một lần ở PR
khung chung (§11.2) để sau đó không ai phải sửa file của người kia.

### 11.1 Ai làm gì

| Luồng | Bước | Nội dung (đủ 100% như web, §1) | Sửa backend? |
|---|---|---|---|
| **Hoàng** | H1 = bước 4a | Đặt lịch từ hồ sơ luật sư (chọn dịch vụ, hình thức chat / chat + gọi, ngày giờ trống, mô tả, xác nhận, báo thiếu số dư kèm nút Nạp tiền), tư vấn ngay (gửi, đếm ngược, rút lại), nối form đặt lịch AI điền sẵn (`booking_draft_card`) vào bảng đặt lịch. ✅ PR #58 | Không |
| | H2 = bước 4b | Tab Lịch hẹn của khách: lọc trạng thái, chi tiết, huỷ, kết quả tư vấn, rebook, đánh giá (sửa, ẩn danh), báo cáo / khiếu nại; nút "Vào phòng chat" / "Gọi" chỉ `push` sang route của Hùng. ✅ PR #62 | **Có**: tab `in_progress`, cột `statusChangedAt` (migration 052) |
| | H3 = bước 8a | Khu luật sư: Tổng quan đủ như web (bật/tắt sẵn sàng tư vấn ngay, việc cần làm, thu nhập tóm tắt), hộp thoại **yêu cầu tư vấn ngay** ở mọi màn (polling như `incoming-instant-request.tsx` của web), tab Lịch hẹn: lọc, chi tiết, nhận/từ chối, huỷ, nộp kết quả. ✅ PR #66 | Không |
| | H4 = bước 8b | Dịch vụ (thêm/sửa/bật tắt/xoá, giá trong khoảng min/max), lịch rảnh (thêm, xoá, huỷ cưỡng bức). ✅ PR #71 | Không |
| | H5 = bước 8c | Hồ sơ hành nghề: thông tin, lĩnh vực, học vấn/công tác, giấy tờ, gửi duyệt, cập nhật chứng chỉ sau duyệt, xem trước trang công khai. ✅ PR #74 | Không |
| | H6 = bước 8d | Tab Thu nhập của luật sư (rút được, đang chờ, đã nhận, phí, theo phiên); nút Rút tiền `push` sang màn rút tiền của Hùng. ✅ PR #76 | Không |
| **Hùng** | B0 | **PR khung chung (§11.2)**, merge trước khi Hoàng tách nhánh. ✅ PR #54 | Không |
| | B1 = bước 5 | Ví (số dư, giao dịch), nạp PayOS/MoMo qua in-app browser + deep link, kết quả, huỷ lệnh chờ, rút tiền + tài khoản ngân hàng + mã xác nhận email, dùng chung cho luật sư. ✅ PR #56 | **Có**: URL quay về cho app |
| | B2 = bước 6 | Hộp thư, phòng chat, gửi file, chưa đọc, polling `chat-sync` rồi Agora RTM; quyết định đổi thanh tab khách khi có chat (§8.4). ✅ PR #60 (polling, giữ 5 tab) | Không |
| | B2b | Agora RTM: token signaling, kiểm hint RS256 như web, hint đến thì đồng bộ ngay; polling giữ làm đường lui. ✅ PR #61 | Không |
| | B3 = bước 7 | Gọi thoại/video Agora RTC, chuông khi app mở, quyền camera/micro. ✅ PR #63 | Không |
| | B4 = bước 9 | Push FCM + APNs, đăng ký thiết bị, bấm thông báo mở đúng màn. ✅ PR #64 (Android; iOS chờ cấu hình) | **Có**: bảng thiết bị + gửi (migration 053) |
| | B5 = bước 10 | Deep link (xác nhận email, đặt lại mật khẩu, nạp tiền) ✅ PR #68 (không sửa backend); icon + splash, APK release ✅ PR #69; chạy thử iOS Simulator trên MacBook ✅ merge thẳng vào `develop` (không có PR: gh trên MacBook không thấy repo) (sửa màu icon thanh trạng thái ở các tab nền sáng). Universal Links / APNs bỏ qua vì chưa có tài khoản Apple Developer | Có thể |

Thứ tự trong mỗi luồng như bảng, mỗi dòng một PR vào `develop`. **Xong dòng nào thì trong cùng PR đánh dấu ✅ kèm số PR ở bảng này và §10**, và ghi vào mục Tiến độ của `phase2-data-model.md`, để lần sau đọc là biết đang ở đâu. Khối lượng
hai bên gần bằng nhau: luồng Hoàng nhiều màn nhưng không đụng native/backend;
luồng Hùng ít màn hơn nhưng có backend, SDK Agora/Firebase và cấu hình native.
Ai xong trước thì lấy bước kế tiếp của người kia **sau khi hỏi**, không làm
chồng.

### 11.2 PR khung chung (B0, xong ở PR #54)

Dựng sẵn mọi chỗ hai luồng cùng phải sửa, để sau PR này mỗi người chỉ sửa
file trong phần của mình. Cụ thể:

1. **Router tách theo luồng.** `router/app_router.dart` chỉ ghép danh sách
   route từ các file con (`...bookingRoutes` v.v.) và các tab; thêm trang mới
   thì thêm vào file của mình, không sửa `app_router.dart`:
   - `router/routes/booking_routes.dart`, `router/routes/lawyer_area_routes.dart`: Hoàng.
   - `router/routes/wallet_routes.dart`, `router/routes/messaging_routes.dart`: Hùng.
2. **Đường dẫn khai báo trước** trong `routes.dart`, chia hai khối có dòng
   mốc `// (Hoàng: new paths above this line.)` và `// (Hùng: ...)`; thêm
   đường dẫn mới ngay trên mốc của mình. Đã có: `booking(slug)`
   (`/lawyers/:slug/book`), `consultation(slug)`, `lawyerConsultation(slug)`,
   `lawyerServices`, `lawyerSchedule`, `lawyerPractice`, `lawyerPreview`;
   `wallet`, `walletTopup`, `topupResult(orderCode)`, `withdraw`,
   `bankAccounts`, `messages`, `conversation(slug)`, `call(slug)`. Ví, tin
   nhắn, cuộc gọi nằm dưới `/me/` vì cả hai vai đều mở (luật sư không có nạp
   tiền, màn tự ẩn).
3. **Màn giữ chỗ** cho mọi tab và route ở trên, mỗi màn một file ở đúng thư
   mục chủ sở hữu (`screens/booking/`, `screens/consultations/`,
   `screens/lawyer/lawyer_*_screen.dart`; `screens/wallet/`,
   `screens/messages/`, `screens/call/`), hiện `ComingSoonScreen` (thêm
   `pushed: true` cho trang đẩy lên có nút quay lại). Làm bước nào thì thay
   ruột file màn đó, giữ tên class và tham số.
4. **Menu Tài khoản** có sẵn mọi thẻ: luật sư có Hồ sơ hành nghề, Dịch vụ tư
   vấn, Lịch rảnh; cả hai vai có Ví của tôi; khách có Tin nhắn. Thẻ số dư cũng
   mở Ví. Không ai cần sửa `account_screen.dart` nữa.
5. **Tư vấn ngay**: `LawyerShell` bọc sẵn `InstantRequestListener`
   (`widgets/lawyer/instant_request_listener.dart`, hiện chỉ trả `child`);
   Hoàng làm ruột ở H3.
6. **Bấm thông báo**: màn thông báo gọi `router/notification_target.dart`, file
   này hỏi lần lượt hàm `...NotificationTarget` trong file route của từng
   luồng (đang trả `null` = chỉ đánh dấu đã đọc). Màn đích xong thì người làm
   điền loại thông báo của mình trong **file route của mình**.
7. **ARB**: khoá mốc `zzBlockHoangEnd` (giữa file, sau `servicesEmpty`) và
   `zzBlockHungEnd` (cuối file) ở cả `app_vi.arb` và `app_en.arb`. Mỗi người
   **chỉ chèn khoá mới ngay trên dòng mốc của mình**, tiền tố theo miền
   (`booking*`, `consultation*`, `lawyer*` cho Hoàng; `wallet*`, `topup*`,
   `withdraw*`, `chat*`, `call*`, `push*` cho Hùng). Tiêu đề các màn giữ chỗ
   đã có sẵn trong hai khối.
8. **Test**: fake theo miền ở `test/support/fakes_booking.dart`,
   `fakes_lawyer_area.dart` (Hoàng), `fakes_wallet.dart`,
   `fakes_messaging.dart` (Hùng); mỗi file đã `export 'fakes.dart'`, nên test
   chỉ cần import file của miền mình. `integration_test/harness.dart` có
   `demoClientB` (`client02`) cho luồng Hùng. `test/screens/placeholder_routes_test.dart`
   kiểm tra mọi thẻ menu/tab mở đúng màn; bước nào thay màn giữ chỗ thì sửa
   dòng tương ứng trong test đó.

### 11.3 Ai sở hữu file nào

| Vùng | Chủ | Người kia được làm gì |
|---|---|---|
| `models/` `services/` `state/` của `consultation*`, `booking*`, `lawyer_area*`, `lawyer_service*`, `availability*`, `practice_profile*`, `earnings*` | Hoàng | Chỉ đọc / import |
| `router/routes/booking_routes.dart`, `router/routes/lawyer_area_routes.dart`, `test/support/fakes_booking.dart`, `fakes_lawyer_area.dart` | Hoàng | Chỉ đọc |
| `widgets/booking/`, `widgets/consultation/`, `widgets/lawyer/`, `screens/consultations/`, `screens/booking/`, `screens/lawyer/` (trừ `lawyer_home_screen` sau H3 vẫn là Hoàng) | Hoàng | Chỉ đọc |
| `models/` `services/` `state/` của `wallet*`, `topup*`, `withdrawal*`, `bank_account*`, `conversation*`, `message*`, `call*`, `realtime*`, `push*` | Hùng | Chỉ đọc / import |
| `router/routes/wallet_routes.dart`, `router/routes/messaging_routes.dart`, `test/support/fakes_wallet.dart`, `fakes_messaging.dart` | Hùng | Chỉ đọc |
| `widgets/wallet/`, `widgets/messenger/`, `widgets/call/`, `screens/wallet/`, `screens/messages/`, `screens/call/` | Hùng | Chỉ đọc |
| `services/core/` (api_client, sse, auth), `config/`, `app.dart`, `main.dart` | Hùng | Cần sửa thì nhắn Hùng |
| `pubspec.yaml`, `pubspec.lock` | Hùng | Luồng Hoàng dự kiến **không cần thư viện mới** (ngày giờ dùng `intl`, giấy tờ dùng `file_picker` có sẵn). Cần thật thì nhắn Hùng thêm trong một PR riêng nhỏ |
| `android/`, `ios/` (Manifest, Info.plist, Gradle, Podfile) | Hùng | Không sửa |
| `widgets/layout/` (shell, thanh tab, scaffold) | Hùng | Không sửa; cần khuôn mới thì nhắn |
| `widgets/ui/`, `theme/` | Chung | Chỉ **thêm file mới** (một widget mỗi file, test ở `test/widgets/ui/<tên>_test.dart`). Sửa widget có sẵn thì làm PR riêng nhỏ, báo người kia, merge ngay |
| `routes.dart`, ARB | Chung theo khối | Mỗi người chỉ thêm ngay trên dòng mốc của mình (§11.2) |
| `app_router.dart`, `notification_target.dart`, `account_screen.dart`, `coming_soon_screen.dart` | Hùng (B0) | Không cần sửa; thêm trang/loại thông báo ở file route của mình |
| `mobile-app.md` §10, mục Tiến độ của `phase2-data-model.md` | Chung | Mỗi người chỉ sửa dòng bước của mình |
| Backend (`backend/`) | Hùng (B1, B4) | Hoàng không dự kiến sửa; nếu phải sửa thì theo quy ước số migration bên dưới |

### 11.4 Chỗ hai luồng gặp nhau (thống nhất trước, không chờ nhau)

| Chỗ gặp | Ai cung cấp | Người kia dùng thế nào khi bên kia chưa xong |
|---|---|---|
| Số dư khi đặt lịch | Đã có `walletSummaryProvider` (`state/account_state.dart`) | Hoàng đọc provider này; nút "Nạp tiền" `push(Routes.walletTopup)` (màn giữ chỗ tới khi B1 xong) |
| Mở chat / gọi từ lịch hẹn | Hùng: `Routes.conversation(slug)`, `Routes.call(slug)` | Hoàng chỉ đặt nút `push`; Hùng làm màn đích |
| `Consultation` (model + service + provider chi tiết) | Hoàng: `models/consultation.dart`, `consultationDetailProvider(slug)` | Hùng import để hiện thông tin phiên trong phòng chat/cuộc gọi; trước H2, Hùng chỉ dùng `slug` |
| Rút tiền của luật sư | Hùng: `Routes.withdraw` | Nút ở tab Thu nhập của Hoàng `push` sang |
| Yêu cầu tư vấn ngay | Hoàng: polling như web | Hùng ở B2/B4 chỉ thêm `ref.invalidate(...)` khi có hint Agora / push, không viết lại |
| Bấm thông báo | Mỗi người điền hàm `...NotificationTarget` trong file route của mình | Loại nào chưa có màn đích thì giữ hành vi hiện tại (đánh dấu đã đọc) |

### 11.5 Quy tắc chung để ít conflict

- **Nhánh ngắn**: mỗi dòng ở §11.1 là một PR; PR lớn thì cắt nhỏ hơn (vd. H3
  tách hộp thoại tư vấn ngay và tab lịch hẹn). Không để nhánh sống quá 2–3
  ngày. Trước khi mở PR: `git pull --rebase origin develop`.
- **File sinh ra** (`lib/l10n/generated/*`): conflict thì không sửa tay; gộp
  xong ARB rồi chạy `flutter gen-l10n`. `pubspec.lock` conflict thì lấy bản
  của `develop` rồi `flutter pub get`.
- **Migration** (chỉ luồng Hùng dự kiến có): trước khi mở PR thì pull
  `develop` và đổi số migration của mình thành số kế tiếp còn trống (quy ước
  cũ của web).
- **Test tích hợp** mỗi luồng một file trong `integration_test/`
  (`booking_test.dart`, `lawyer_area_test.dart`, `wallet_test.dart`,
  `messaging_test.dart`...), dùng tài khoản demo khác nhau nếu chạy song song
  trên cùng backend: Hoàng dùng `client01` + `nguyen.minh.tuan`, Hùng dùng
  `client02` + một luật sư demo khác, để lịch hẹn/ví của hai bên không giẫm
  nhau.
- Máy của Hoàng cần cài như §3 (Flutter 3.47.9, JDK 21, Android SDK 36,
  emulator), cách chạy ở [`mobile/README.md`](./mobile/README.md).
- Quy tắc §2, §4, §5 áp dụng cho cả hai; mỗi PR cập nhật dòng bước của mình ở
  §10 và mục Tiến độ của `phase2-data-model.md`.

## 12. Ngoài phạm vi

- App cho admin (admin dùng web).
- Đăng nhập Facebook, SSO, 2FA, đăng nhập bằng OTP/sinh trắc học (Google đã làm,
  xem §10).
- Đưa lên Play Store / App Store (khoá luận cần APK và demo; iOS chạy trên
  Simulator hoặc máy thật qua Xcode).

## 13. Việc treo không liên quan tới app (đừng tự sửa)

- 913 tin nhắn mồ côi trong Mongo (`consultation_messages` của các cuộc trò
  chuyện đã xoá).
- Bất biến §6 ở `/admin/finance` lệch 100.000đ do các lượt e2e ngày 02–03/11.
