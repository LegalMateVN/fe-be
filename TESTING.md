# Kịch bản chạy thử LegalMate

Tài liệu này để chạy tay toàn bộ nghiệp vụ trước khi demo hoặc bảo vệ. Thiết kế
và quy tắc nghiệp vụ nằm ở [`phase2-data-model.md`](./phase2-data-model.md);
lệnh chạy và cấu hình nằm ở [`README.md`](./README.md).

## 0. Chuẩn bị

```bash
cd fe-be/backend
docker compose up -d --build backend frontend
docker compose run --rm --build migrate     # khi có migration mới
npm run seed:demo                           # dữ liệu demo: luật sư, dịch vụ, phiên mẫu
```

| Thứ | Địa chỉ |
|---|---|
| Khách hàng | http://localhost:23001 |
| Luật sư | http://localhost:23001/lawyer/login |
| Admin | http://localhost:23001/admin/login — `admin@gmail.com` / `admin` |
| API (Swagger) | http://localhost:23000/api/docs |
| Mailpit — hộp thư nhận email xác nhận đăng ký | http://localhost:28025 |
| Keycloak admin console (realm `legalmate`) | http://localhost:28080/admin |

`npm run seed:demo` tạo sẵn tài khoản, **mật khẩu chung `Demo@123`**:

| Vai | Email |
|---|---|
| Khách | `client01@demo.legalmate.vn` … `client14@…` |
| Luật sư | `nguyen.minh.tuan@demo.legalmate.vn`, `tran.thi.thu.ha@…`, `le.hoang.nam@…`, `pham.quynh.anh@…` |

Tài khoản demo, admin và mọi tài khoản tạo trước Keycloak đăng nhập được ngay
(lần đăng nhập đầu tự chuyển sang Keycloak, coi như đã xác nhận email). Tài
khoản **đăng ký mới** phải mở link trong email trước — xem bước 0 của kịch bản A.

Hai bên phải ngồi ở **hai cửa sổ trình duyệt khác nhau** (một thường, một ẩn
danh): chung một cửa sổ thì phiên đăng nhập sau đá phiên trước.

Hai tham số nên chỉnh ở `/admin/settings` **trước khi test** cho đỡ phải chờ, và
**trả lại trước khi bảo vệ**:

| Tham số | Khi test | Mặc định |
|---|---|---|
| `earningHoldHours` | `0` — thu nhập về ví ngay, không chờ 72 giờ | `72` |
| `minWithdrawalAmount` | `10000` — rút được số nhỏ khi thử tiền thật | `50000` |

## 1. Tiền thật hay tiền thử?

| Cổng | Tiền | Ghi chú |
|---|---|---|
| **PayOS** | **Thật** | Khoá trong `backend/.env`. Kiểm bằng `npm run payos:check` |
| **MoMo** | Sandbox | Khoá test công khai, giao diện tự gắn nhãn "Thử nghiệm" |
| **Chi hộ PayOS** | **Thật** | Trừ thẳng vào số dư Ví payOS |

> **Bẫy duy nhất phải nhớ:** tiền nạp bằng MoMo sandbox vào sổ cái **y hệt tiền
> thật** — ví cộng, ESCROW giữ, thu nhập luật sư tính bình thường. Vì vậy
> **không bao giờ bấm "Chi qua PayOS" cho lệnh rút có gốc là tiền sandbox**:
> tiền đi ra là tiền thật của mình, tiền vào thì không có thật. Với số dư
> sandbox, admin duyệt bằng nút **"Đã chuyển"** (ghi tay).

Hai túi tiền ở PayOS cũng khác nhau: **nạp** chảy vào *tài khoản thu*, còn **chi
hộ** trừ vào *Ví payOS*. Đừng trông chờ số dư hai bên bù trừ cho nhau.

## 2. Kịch bản A — vòng nghiệp vụ đầy đủ (MoMo sandbox, không tốn tiền)

Dùng cho hầu hết việc kiểm thử.

| # | Làm gì | Kỳ vọng |
|---|---|---|
| 0 | Đăng ký tài khoản khách mới ở `/register` → đăng nhập ngay → mở Mailpit, bấm link trong email "Xác nhận email đăng ký LegalMateVN" → bấm **Xác nhận email** | Sau đăng ký là màn "Kiểm tra email của bạn" (nút gửi lại khoá 60 giây). Đăng nhập trước khi xác nhận bị chặn, có nút **Gửi lại email xác nhận**. Trang Keycloak tiếng Việt, xác nhận xong tự về `/login?verified=1` với thông báo xanh, rồi đăng nhập được. Luật sư (`/lawyer/register`) giống hệt, link về `/lawyer/login` |
| 1 | Khách: `/wallet/topup` → **MoMo** → `500.000đ` → thẻ `9704 0000 0000 0018` / `NGUYEN VAN A` / `03/07` / OTP `OTP` | Quay về trang kết quả, ví cộng đủ; `/wallet` có dòng giao dịch `topup` |
| 2 | Luật sư: `/lawyer/services` tạo một dịch vụ, bật công tắc **"Cho phép gọi điện"** | Giá phải nằm trong `minServicePrice`–`maxServicePrice`, ngoài khoảng là bị từ chối. Gói **không** chọn kênh nữa — nhắn tin luôn có, công tắc chỉ mở thêm đường gọi (§3.1) |
| 3 | Luật sư: `/lawyer/schedule` mở khung giờ trong 14 ngày tới | Khung giờ hiện trên trang hồ sơ công khai |
| 4 | Khách: `/lawyers` lọc theo lĩnh vực/tỉnh/giá/đánh giá → mở hồ sơ → chọn gói ghi **"Nhắn tin + gọi điện"** → đặt giờ | Không có bước chọn hình thức: gói cho gọi thì phiên có gọi. Ví trừ tiền ngay, phiên **Chờ luật sư nhận**, tiền nằm ESCROW |
| 5 | Luật sư: `/lawyer/consultations` bấm **Nhận** | Phiên thành **Đã nhận**; khách nhận thông báo |
| 6 | Tới giờ hẹn (cron mỗi phút) | Phiên tự chuyển **Đang diễn ra**; cả hai nhận thông báo bắt đầu |
| 7 | Hai bên nhắn tin trong phòng chat (`/messages`, `/lawyer/messages`), gửi file PDF/ảnh | Tin nhắn hiện bên kia; file mở được cả hai phía; dòng xem trước của tin chỉ có file đọc theo loại (*"Đã gửi 1 ảnh"*) chứ không in tên file |
| 8 | Gọi điện và video | Xem [kịch bản D](#5-kịch-bản-d--gọi-điện-và-video) |
| 9 | Luật sư nộp **Kết quả tư vấn** | Phiên **Hoàn thành**; khách xem được kết quả; thu nhập luật sư vào *chờ về ví*, phí 10% vào `PLATFORM_REVENUE` |
| 10 | Khách đánh giá phiên (1–5 sao) | Điểm trung bình của luật sư đổi theo; luật sư nhận thông báo |
| 11 | Luật sư: `/lawyer/earnings` → `/lawyer/withdraw` rút ≥ `minWithdrawalAmount` → mở Mailpit lấy mã trong mail "Mã xác nhận rút tiền" → nhập vào hộp thoại | Bấm gửi yêu cầu chỉ gửi mã, **chưa** trừ tiền; mã sai báo còn mấy lần thử; mã đúng thì lệnh rút **Chờ duyệt**, tiền chuyển sang ESCROW. Mail ghi đúng số tiền và 4 số cuối tài khoản |
| 12 | Admin: `/admin/withdrawals` → **Đã chuyển** + nhập mã giao dịch | Lệnh **Đã chi**; luật sư nhận thông báo |

## 3. Kịch bản B — vòng tiền thật (PayOS), chạy một lần, số nhỏ

| # | Làm gì | Kỳ vọng |
|---|---|---|
| 1 | Khách nạp **10.000đ** qua **PayOS**, quét QR bằng app ngân hàng | Quay về trang kết quả là ví cộng ngay (backend hỏi lại PayOS). Đóng tab sớm thì cron 5 phút cũng cộng |
| 2 | Tạo lệnh rút **10.000đ** về **chính tài khoản ngân hàng của mình** | Lệnh **Chờ duyệt** |
| 3 | Admin: `/admin/withdrawals` → **Chi qua PayOS** | Lệnh chuyển **Đang chi**, tiền **vẫn nằm ESCROW** |
| 4 | Chờ ≤ 1 phút (cron đối soát) | Lệnh thành **Đã chi**, tiền về tài khoản ngân hàng, người rút nhận thông báo |
| 5 | Thử nhánh hỏng: tạo lệnh rút tới **số tài khoản sai** rồi bấm chi | PayOS từ chối → lệnh **quay lại hàng đợi kèm lý do**, tiền vẫn nằm ESCROW, không ai mất gì |
| 6 | Trả `minWithdrawalAmount` về `50000` | |

Ngân hàng ngoài 15 mã trong `BANK_BINS` thì nút "Chi qua PayOS" không hiện —
đó là chủ ý, admin chi tay.

## 4. Kịch bản C — các nhánh phụ nên thử

| Nhánh | Cách tạo | Kỳ vọng |
|---|---|---|
| Khách huỷ đúng hạn | Huỷ trước giờ hẹn hơn `cancelCutoffMinutes` (30 phút) | Hoàn 100% vào ví |
| Khách huỷ muộn | Huỷ sát giờ | Bị từ chối kèm lý do |
| Luật sư từ chối | `/lawyer/consultations` → Từ chối | Hoàn 100%, khách nhận thông báo |
| Hết hạn trả lời | Để quá `respondBy` (24 giờ, hoặc sửa trong DB) | Cron tự huỷ + hoàn 100% |
| Luật sư vắng mặt | Phiên `in_progress` mà luật sư không mở phòng chat tới hết giờ | Cron huỷ, hoàn 100%, `noShowCount + 1` |
| Tư vấn ngay | Luật sư bật "Sẵn sàng tư vấn ngay" → khách vào `/lawyers?now=1` → gửi yêu cầu | Luật sư thấy hộp thoại + tiếng bíp; quá 2 phút không nhận thì tự huỷ và hoàn tiền |
| Khiếu nại | Khách khiếu nại phiên đã hoàn thành trong thời gian thu nhập còn chờ | Phiên **Tranh chấp**, cron ngừng chốt thu nhập; admin xử ở `/admin/reports` (bác hoặc hoàn một phần/toàn bộ) |
| Phiên quá giờ chưa có kết quả | Để phiên hết giờ mà luật sư không nộp kết quả | Hiện ở tab "Quá giờ chưa có kết quả" của `/admin/consultations`; admin đọc được tin nhắn và huỷ-hoàn kèm lý do |
| Giữ đăng nhập | Đăng nhập, mở DevTools → Application: localStorage `auth-storage` chỉ có `user`, cookie `legalmate_refresh` của backend có cờ HttpOnly. Tải lại trang, mở tab mới | Vẫn đăng nhập (trang gọi `/auth/refresh`); `document.cookie` không thấy refresh token |
| Đăng xuất nhiều tab | Mở hai tab cùng tài khoản, đăng xuất ở một tab | Tab kia tự thoát về trang đăng nhập; đăng nhập lại ở một tab thì tab kia cũng vào lại không cần tải lại |
| Đăng xuất từng thiết bị | Đăng nhập trên hai trình duyệt (hoặc một cửa sổ ẩn danh), đăng xuất ở một bên | Bên kia vẫn dùng bình thường, kể cả sau 15 phút (token tự gia hạn) |
| Đổi / quên mật khẩu | Đăng nhập hai trình duyệt; đổi mật khẩu ở `/profile` của trình duyệt A. Lần sau: quên mật khẩu → đặt lại qua link Mailpit | Đổi: A vẫn đăng nhập, B bị đẩy ra trong tối đa 15 phút. Đặt lại: cả hai bị đẩy ra |
| Xoá tài khoản | `/profile` → xoá tài khoản | Xoá mềm, nằm mục "Đã xoá" của admin, khôi phục được trong 14 ngày; còn tiền trong ví thì bị chặn |
| Dock chat nổi | Ở một trang bất kỳ (`/lawyers`, `/lawyer/earnings`…) bấm nút tròn tin nhắn góc phải dưới | Cửa sổ nhỏ mở **bên trái** cột nút, căn cùng mép dưới: danh sách → chọn người → nhắn. Chuyển sang trang khác (bấm link, không F5) thì cửa sổ vẫn mở đúng phòng cũ |
| Dock và trợ lý AI | Mở dock rồi bấm nút trợ lý AI, và ngược lại | Hai ô dùng chung một chỗ nên mở cái này thì cái kia thu lại, không đè lên nhau |
| Thu nhỏ và đóng dock | Bấm **thu nhỏ** (mũi tên xuống) rồi mở lại; sau đó bấm **đóng** (X) rồi mở lại | Thu nhỏ: quay lại đúng phòng đang xem. Đóng: lần mở sau bắt đầu từ danh sách |
| Đọc ngược tin cũ | Nhắn qua lại cho quá 50 tin trong một đoạn chat, mở lại phòng rồi cuộn lên đầu | Tự nạp thêm 50 tin trước đó kèm vòng xoay, và **giữ nguyên dòng đang đọc** — không nhảy về tin cũ nhất |
| Chấm đỏ chưa đọc | Để bên kia gửi tin, rồi mở phòng | Chấm ở danh sách và số trên nút dock tắt **ngay** khi chạm vào phòng (focus ô nhập hoặc cuộn tới tin mới nhất), không đợi vòng đồng bộ |
| Trả lời, cảm xúc, thu hồi | Trong phòng chat: rê chuột lên tin (web) hoặc nhấn giữ / vuốt phải (app) → Trả lời; chọn cảm xúc; ở tin của mình → Thu hồi | Tin trả lời có trích dẫn, bấm vào cuộn về tin gốc; mỗi người một cảm xúc mỗi tin, bên kia thấy sau vòng đồng bộ; tin thu hồi hiện "Tin nhắn đã được thu hồi" ở cả hai bên, admin vẫn đọc bản gốc trong transcript; quá 24 giờ không thu hồi được |
| Tin nhắn thoại, nói để nhập | Ô nhập trống → nút micro ghi âm → gửi; nút sóng âm để nói thành chữ | Bong bóng phát được kèm độ dài, mở được ở cả web và app; chữ nói ra nối vào sau chữ đang có |
| Nút gọi luôn hiện | Mở phòng của phiên chỉ nhắn tin (hoặc chưa tới giờ) | Hai nút gọi thoại/video vẫn ở header, mờ đi; bấm thì báo lý do, không mở cuộc gọi |

## 5. Kịch bản D — gọi điện và video

Cần **Agora đã cấu hình** (`AGORA_ENABLED=true` + 4 khoá, xem README). Chưa bật
thì phòng chat ghi "Tính năng gọi điện chưa được bật" thay vì đưa nút — đó cũng
là một trạng thái đáng kiểm.

Gọi chỉ được khi **phiên đang diễn ra** và khách đã thuê dạng **"nhắn tin + gọi
điện"**. Trình duyệt chỉ cấp micro/camera trên `localhost` hoặc HTTPS.

Cuộc gọi diễn ra trong **cửa sổ riêng** (`/call/[slug]`, 960×640), phòng chat
chỉ mở nó ra. Để luật sư **ở một trang bất kỳ** (ví dụ **Thu nhập**) lúc khách
gọi — chuông phải tới được người, không chỉ tới được phòng.

| # | Làm gì | Kỳ vọng |
|---|---|---|
| 1 | Khách mở phòng chat, bấm **Gọi điện** (hoặc **Gọi video**) ở đầu phòng | Cửa sổ cuộc gọi bật ra, hỏi quyền micro; phòng phía sau đổi thành thanh *"Đang gọi…"* với **Mở cửa sổ cuộc gọi** và **Cúp máy** (không đợi vài giây mới hiện) |
| 2 | Nhìn sang màn luật sư — đang ở trang khác | Hộp thoại *"… đang gọi cho bạn"* hiện ngay trên trang đó kèm hai tiếng bíp |
| 3 | Luật sư bấm **Trả lời** | Cửa sổ cuộc gọi của luật sư bật ra và vào cuộc; cả hai thấy *"Đang trong cuộc gọi"*; nghe được tiếng nhau (cắm tai nghe kẻo hú) |
| 4 | Một bên bấm nút **camera** trong cửa sổ | Người kia chiếm cả khung cửa sổ bên này, mình nằm ô nhỏ góc dưới phải. Bên chưa bật camera thì khung hiện avatar + tên + trạng thái |
| 5 | Tắt camera giữa cuộc | Cuộc gọi vẫn chạy bằng tiếng, khung hình trở lại avatar |
| 6 | Bấm gọi lần nữa ở phòng chat khi cửa sổ đang mở | **Không** mở cửa sổ thứ hai — cửa sổ đang có được nâng lên |
| 7 | Một bên **đóng cửa sổ** (nút X của trình duyệt) | Đó là cúp máy: bên kia hiện *"Cuộc gọi đã kết thúc. Bạn có thể đóng cửa sổ này."*, phòng chat trở lại nút **Gọi điện** |
| 8 | Admin mở phiên ở `/admin/consultations` | Nhật ký có `Bắt đầu gọi`, `Bắt máy`, `Kết thúc cuộc gọi · 0:xx` |

Các nhánh nên thử thêm:

| Nhánh | Cách làm | Kỳ vọng |
|---|---|---|
| Từ chối cuộc gọi | Luật sư bấm **Từ chối** ở hộp thoại chuông (không mở cửa sổ nào) | Cuộc gọi đóng, **không** có chuông cuộc gọi nhỡ — người từ chối đã biết |
| Cúp máy từ phòng | Bấm **Cúp máy** trên thanh trong phòng chat, không mở cửa sổ | Cuộc gọi đóng — từ chối và cúp máy không cần micro nên làm được ngay trong phòng |
| Cuộc gọi nhỡ | Người gọi **đóng cửa sổ** trước khi bên kia bắt | Bên kia nhận chuông *"Bạn có cuộc gọi nhỡ từ…"*, bấm vào mở đúng phiên |
| Không ai bắt | Người gọi đóng cả cửa sổ lẫn tab chính (mất mạng, sập máy) | Sau 45 giây + một vòng cron, cuộc gọi tự đóng (`no_answer`) và bên kia nhận chuông cuộc gọi nhỡ |
| Chặn micro | Bấm **Chặn** khi cửa sổ hỏi quyền | Cửa sổ báo *"Không truy cập được micro…"* và cuộc gọi được gỡ, không để bên kia đổ chuông vô ích |
| Chặn camera | Cho micro, chặn camera | Cuộc gọi **vẫn chạy bằng tiếng**, chỉ báo lỗi camera |
| Popup bị chặn | Bật chặn popup cho `localhost:23001` rồi bấm gọi | Rơi về mở tab mới; chặn nốt thì đi thẳng trong trang hiện tại — không bao giờ bấm gọi mà không có gì xảy ra |
| Gói chỉ nhắn tin | Đặt phiên mới trên gói **không** cho gọi | Phòng không gọi được (nút gọi mờ, bấm thì báo lý do); nhắn tin bình thường |
| Gói không cho gọi | Gọi API đặt lịch với `channel: "call"` trên gói `allowsCall = false` | API bỏ qua `channel`: phiên vẫn là `chat` |

**Dựng nhanh một phiên đang diễn ra** (khỏi chờ tới giờ hẹn). Dịch vụ cho gọi
điện trong dữ liệu demo: id 2, 3 (luật sư Tuấn), 6, 7 (Hà), 9, 10 (Nam).

```bash
cd fe-be/backend
CT=$(curl -s -X POST http://localhost:23000/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"client01@demo.legalmate.vn","password":"Demo@123","portal":"user"}' \
  | python3 -c 'import sys,json; print(json.load(sys.stdin)["data"]["access_token"])')
LT=$(curl -s -X POST http://localhost:23000/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"nguyen.minh.tuan@demo.legalmate.vn","password":"Demo@123","portal":"lawyer"}' \
  | python3 -c 'import sys,json; print(json.load(sys.stdin)["data"]["access_token"])')

# giờ bắt đầu phải nằm trong một khung rảnh của luật sư:
#   docker compose exec -T db psql -U postgres -d legalmate \
#     -c 'select "startAt","endAt" from "LawyerAvailabilities" where "lawyerProfileId"=1 and "endAt">now() order by "startAt" limit 3;'
SLUG=$(curl -s -X POST http://localhost:23000/consultations -H "Authorization: Bearer $CT" \
  -H 'Content-Type: application/json' \
  -d '{"serviceId":3,"channel":"call","startAt":"<ISO UTC trong khung rảnh>","problemDescription":"Thử gọi điện."}' \
  | python3 -c 'import sys,json; print(json.load(sys.stdin)["data"]["slug"])')
curl -s -X POST http://localhost:23000/lawyer/consultations/$SLUG/accept -H "Authorization: Bearer $LT" -o /dev/null

docker compose exec -T db psql -U postgres -d legalmate -c \
  "update \"Consultations\" set status='in_progress', \"startAt\"=now()-interval '5 minutes', \"endAt\"=now()+interval '55 minutes' where slug='$SLUG';"
echo "khách:   http://localhost:23001/consultations/$SLUG"
echo "luật sư: http://localhost:23001/lawyer/consultations/$SLUG"
```

## 6. Kiểm sổ sách sau mỗi vòng

- `/admin/finance`: tổng quan dòng tiền và nút kiểm **bất biến §6**. Phải luôn
  cân — lệch là có lỗi thật, không phải lỗi hiển thị.
- `/admin/consultations` → mở một phiên: nhật ký có đủ `status_changed`,
  `lawyer_joined`, `call_started` / `call_answered` / `call_ended`.
- `/admin/withdrawals`: lệnh đang chi hiện trạng thái PayOS; lệnh hỏng hiện lý do.

## 7. Test tự động

```bash
cd fe-be/backend
npx jest                       # unit
npm run test:e2e               # chạm Postgres + Mongo thật
npx eslint <file>

cd fe-be/frontend
npx tsc --noEmit
E2E_BASE_URL=http://localhost:23001 E2E_API_URL=http://localhost:23000 npx playwright test
```

Playwright cần Keycloak và Mailpit đang chạy (`docker compose up -d keycloak
mailpit`): tài khoản test mới được xác nhận email bằng cách mở link từ Mailpit
(`E2E_MAILPIT_URL`, mặc định `http://localhost:8025`; port lệch thì đặt biến này).

Trước khi chạy Playwright, đặt trong `backend/.env`: `THROTTLE_LIMIT=2000`,
`AUTH_THROTTLE_LIMIT=100`, `UPLOAD_THROTTLE_LIMIT=200` rồi
`docker compose up -d --force-recreate backend` — thiếu bước này thì suite báo
429 ở spec chạm ngưỡng trước, thường không phải spec có lỗi.

Dữ liệu test bị xoá mềm (nằm mục "Đã xoá" và tự ẩn danh sau 14 ngày); mọi suite
có chạm ví hệ thống đều trả ví về như cũ khi kết thúc, nên chạy test không làm
lệch bất biến §6.

## 8. Việc còn để lại cho lúc deploy

- **Webhook nạp tiền**: chỉ rút ngắn thời gian tiền vào ví (trang kết quả và
  cron 5 phút đã lo). Khi backend có URL công khai thì đặt
  `PAYMENT_WEBHOOK_BASE_URL` và chạy
  `npm run payos:webhook -- <url>/payments/payos/webhook`. Chi hộ **không có**
  webhook, luôn đối soát bằng cron.
- **Cookie đăng nhập**: site và API phải chung tên miền gốc (vd `legalmate.vn`
  + `api.legalmate.vn`), chạy HTTPS, origin của site có trong `CORS_ORIGINS`.
  Áp thời hạn token lên Keycloak đang chạy (lệnh trong README, mục Quick
  start); mọi người đăng nhập lại một lần.
- **Keycloak**: đặt `KEYCLOAK_PUBLIC_URL` là địa chỉ công khai của Keycloak
  (link trong email và `iss` của token), `KEYCLOAK_SMTP_*` trỏ tới SMTP thật,
  đổi `KEYCLOAK_ADMIN_PASSWORD`; nên chạy `start` + Postgres thay vì
  `start-dev` (xem `keycloak-auth.md`). Không bao giờ xoá volume
  `backend_keycloak_data`.
- **Agora**: chat vẫn chạy khi `AGORA_ENABLED=false` (hỏi lại định kỳ), nhưng
  **gọi điện thì không** — phòng sẽ báo "chưa bật gọi điện".
