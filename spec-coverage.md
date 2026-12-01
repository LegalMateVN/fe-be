# Đối chiếu đặc tả ↔ hệ thống

Tài liệu này trả lời một câu: **đặc tả yêu cầu gì, chỗ nào trong hệ thống làm
việc đó, và cái gì cố ý không làm.** Dùng để rà trước bảo vệ, và để khi hội
đồng chỉ vào một dòng trong đặc tả thì mở đúng màn hình tương ứng.

- Nguồn đối chiếu: `IUH_LegalMateVN_TaiLieuMoTaDuAn_v1.0.pdf` (mục 3.1–3.4 và
  mục 5).
- Đối chiếu tại `develop` commit `3657d87`, ngày 2026-11-05. Migration mới nhất
  `1700000000049`.
- Thiết kế và quy tắc nghiệp vụ: [`phase2-data-model.md`](./phase2-data-model.md).
  Kịch bản chạy tay từng luồng: [`TESTING.md`](./TESTING.md). Kiến trúc, lệnh
  chạy, các quyết định lệch đặc tả: [`README.md`](./README.md).

**Kết luận:** mọi chức năng trong mục 3.1–3.4 đều có code chạy. Đăng nhập đi
qua **Keycloak** như mục 5 đề xuất; xác thực cho giao dịch nhạy cảm (rút tiền)
làm bằng **mã OTP gửi email** thay cho SMS Firebase — lý do ở
[§ Cố ý không làm](#cố-ý-không-làm). Việc còn lại duy nhất không phải chức
năng: đăng ký webhook nạp tiền PayOS, chỉ làm được khi backend có URL công khai.

## 3.1. Người dùng

| Đặc tả yêu cầu | Làm ở đâu |
|---|---|
| Tìm kiếm, xem hồ sơ, chọn luật sư **đã kiểm duyệt** | `/lawyers` (lọc lĩnh vực, tỉnh, giá, đánh giá), `/lawyers/[slug]`; chỉ luật sư `approved` mới hiện |
| Thông tin hỗ trợ chọn luật sư: giới thiệu, lĩnh vực, kinh nghiệm, mức phí, đánh giá người trước | trang hồ sơ công khai: bio, lĩnh vực, học vấn/công tác, gói dịch vụ kèm giá, điểm và danh sách đánh giá |
| Chọn dịch vụ rồi gửi yêu cầu thuê | panel đặt lịch trên trang hồ sơ → `POST /consultations`; tư vấn ngay → `POST /consultations/instant` |
| Nhắn tin với luật sư sau khi phiên bắt đầu | `/messages`, dock chat nổi ở mọi trang (bước 6) |
| Gọi điện qua ứng dụng | cửa sổ gọi riêng `/call/[slug]`, có cả video, chuông đổ ở mọi trang (bước 8) |
| Hệ thống quản lý thông tin và trạng thái từng phiên | `Consultations` hai trục `status` + `settlementStatus`, nhật ký `ConsultationEvents`; `/consultations` phía khách |
| Đánh giá chất lượng, nhận xét, báo cáo luật sư | bước 7: đánh giá một lần mỗi phiên (sửa được, ẩn danh tuỳ chọn), báo cáo luật sư, khiếu nại phiên |
| Ví: xem số dư | `/wallet` |
| Ví: nạp tiền | `/wallet/topup` — PayOS (tiền thật) và MoMo sandbox |
| Ví: lịch sử nạp tiền, lịch sử thanh toán | sổ cái `WalletTransactions` hiện ở `/wallet`, lọc theo loại giao dịch |
| Ví: yêu cầu rút về tài khoản ngân hàng | `/wallet/withdraw` + `BankAccounts`, xác nhận bằng mã gửi email, admin duyệt |
| Số dư dùng để thanh toán khi thuê luật sư | lúc đặt, tiền trừ ví và nằm ở ví hệ thống `ESCROW` cho tới khi phiên xong |

## 3.2. Trợ lý AI

| Đặc tả yêu cầu | Làm ở đâu |
|---|---|
| Nguồn dữ liệu pháp luật do Admin quản lý | `/admin/documents`, `/admin/ai-management`; file ở MinIO, chỉ mục ở Elasticsearch |
| Đặt câu hỏi qua giao diện hội thoại | `/assistant` và widget nổi ở trang công khai |
| Truy xuất rồi trả lời dựa trên dữ liệu tìm được, hạn chế bịa | repo `ai`: RAG hybrid (KNN + BM25, hợp nhất RRF), intent guard chặn câu ngoài phạm vi |
| Trích dẫn nguồn: tên văn bản, **Điều, Khoản, Điểm** | `Citation` của `ai` mang `article` / `clause` / `point`; frontend mở đúng trang tài liệu |
| Không tìm thấy thì trả lời theo mẫu trong đặc tả | trạng thái `no_context` dùng **đúng nguyên văn** câu trong đặc tả |
| Cần tư vấn sâu thì chuyển sang tìm và thuê luật sư | dưới câu `no_context` hiện 3 luật sư cùng lĩnh vực + link `/lawyers?area=…`; AI còn điền sẵn form đặt lịch (`prepare_booking`) để người dùng tự bấm đặt |
| Xem lại lịch sử, tiếp tục hội thoại cũ, quản lý lịch sử | danh sách phiên chat, đổi tên, sắp xếp, xoá; phòng chat đọc ngược từng trang 50 tin; xuất câu trả lời ra file |
| (Thêm, ngoài đặc tả) Luật sư và admin hỏi dữ liệu của chính họ | bong bóng AI ở mọi trang của hai khu, mục "Trợ lý AI" ở menu trái của luật sư và nút "✦ Trợ lý AI" trên header của admin (trang đầy đủ `/lawyer/assistant`, `/admin/assistant`): lịch hẹn, khách, thu nhập (luật sư); số liệu nền tảng, việc cần xử lý, tra phiên/tài khoản (admin). AI chỉ đọc qua công cụ cố định, thẻ "Xem chi tiết" mở đúng màn ([`staff-ai-assistant.md`](./staff-ai-assistant.md)) |

## 3.3. Luật sư

| Đặc tả yêu cầu | Làm ở đâu |
|---|---|
| Đăng ký tài khoản vai trò Luật sư | `/lawyer/register` (cổng riêng, không dùng chung trang khách) |
| Điền hồ sơ chuyên môn + giấy tờ → gửi duyệt → `PENDING` → admin duyệt/từ chối | bước 2; file kiểm theo **magic bytes** chứ không tin MIME từ client |
| Phân biệt trạng thái tài khoản vs trạng thái kiểm duyệt hồ sơ | `Users.isActive` (tài khoản) và `LawyerProfiles.verificationStatus` (hồ sơ) — hai cột tách rời |
| Duyệt rồi mới hiện cho người dùng tìm thấy | trang công khai và `/lawyers` chỉ lấy `approved` |
| Từ chối thì thông báo kèm lý do để bổ sung | `rejectionReason` + thông báo `verification_rejected`, luật sư gửi duyệt lại |
| Quản lý thông tin cá nhân, giới thiệu, chuyên môn, kinh nghiệm, lĩnh vực | khu `/lawyer`; mục học vấn/công tác và giấy tờ sửa sau khi duyệt thì **đi qua duyệt lại**, bản cũ giữ `superseded` |
| Cấu hình dịch vụ: lĩnh vực, mức phí, thời lượng, theo giới hạn hệ thống | `/lawyer/services`; giá phải nằm trong `minServicePrice`–`maxServicePrice` của `PlatformSettings`, thời lượng là bội số 30 phút |
| Nhận yêu cầu, xem thông tin/lĩnh vực/chi phí, chấp nhận hoặc từ chối | `/lawyer/consultations`; hết `respondBy` (24 giờ) thì cron tự huỷ và hoàn 100% |
| Nhắn tin và gọi điện trong phạm vi phiên | `/lawyer/messages`; chỉ gửi được khi phiên đang diễn ra (mở sớm `joinEarlyMinutes` trước giờ hẹn), gọi chỉ khi khách thuê gói có gọi điện |
| Xem danh sách phiên, lịch sử phiên đã hoàn thành, theo dõi thanh toán từng phiên | `/lawyer/consultations` + `/lawyer/earnings` (lọc theo nơi tiền đang nằm) |
| Tài chính: tổng thu nhập, thu nhập từng phiên, lịch sử giao dịch, tiền đang chờ, tiền rút được | `/lawyer/earnings`: rút được / đang chờ (kèm ngày khoản gần nhất về ví) / tổng đã nhận / phí đã trả |
| Tạo yêu cầu rút tiền về tài khoản ngân hàng | `/lawyer/withdraw`; thu nhập chờ hết `earningHoldHours` (72 giờ) mới rút được |

## 3.4. Quản trị viên

| Đặc tả yêu cầu | Làm ở đâu |
|---|---|
| Xem và quản lý danh sách Người dùng, quản lý hoạt động tài khoản | `/admin/users`, có cả mục "Đã xoá" (xoá mềm, khôi phục trong 14 ngày) |
| Xem và quản lý danh sách Luật sư, tiếp nhận hồ sơ mới | `/admin/lawyers` + hàng đợi kiểm duyệt |
| Xem và kiểm tra hồ sơ chuyên môn, kiểm tra giấy tờ | trang chi tiết hồ sơ: mở từng giấy tờ qua link ký ngắn hạn |
| Phê duyệt hoặc từ chối kèm lý do | nút duyệt/từ chối, `rejectionReason` bắt buộc khi từ chối |
| Khoá hoặc mở khoá tài khoản luật sư | `PATCH /users/:id` đổi `isActive` (luật sư cũng là một `User`) |
| Tài liệu pháp luật: tải lên, cập nhật, xoá | `/admin/documents`, `/admin/ai-management` |
| **Thống kê câu hỏi phổ biến** của người dùng với trợ lý AI | `/admin/questions` (bước 10): số câu hỏi/cuộc trò chuyện theo 7/30/90 ngày, phân bố `status`, lĩnh vực được hỏi, cụm từ hay gặp, câu lặp lại, danh sách câu chưa trả lời được — đếm thẳng trên Mongo, không gọi LLM nên số tái lập được |
| Xem trạng thái các phiên tư vấn, quản lý lịch sử tư vấn | `/admin/consultations` (chỉ xem) + tab "Quá giờ chưa có kết quả" |
| Hỗ trợ xử lý phát sinh, tranh chấp | `/admin/reports`: bác khiếu nại (luật sư giữ thu nhập) hoặc hoàn một phần/toàn bộ; phiên quá giờ thì admin đọc được tin nhắn và "Huỷ và hoàn tiền cho khách" kèm lý do |
| Tài chính: nạp tiền, thanh toán dịch vụ, hoàn tiền, thu nhập luật sư, rút tiền của luật sư **và** của người dùng | `/admin/finance` (dòng tiền, sổ cái toàn hệ thống, kiểm bất biến) và `/admin/withdrawals` (hàng đợi duyệt, chi tay hoặc chi hộ tự động qua PayOS) |

## Mục 5 — công nghệ: chỗ nào lệch đặc tả và vì sao

Lý do đầy đủ nằm ở mục **Decisions** của [`README.md`](./README.md); đây là bản
rút gọn để trả lời nhanh.

| Đặc tả đề xuất | Thực tế | Vì sao |
|---|---|---|
| Socket.IO + Redis làm broker | **Agora Signaling** | không phải tự dựng và giữ sống broker; Agora chỉ chở "hint" không mang nội dung, nên Agora chết thì chat vẫn chạy nhờ `GET /realtime/chat-sync` |
| WebRTC P2P + Coturn/Metered (STUN/TURN) | **Agora RTC** | khỏi tự vận hành TURN — khoản hay vỡ nhất khi demo qua NAT; có luôn video |
| Qdrant | **Elasticsearch** | ES đã cho hybrid KNN + BM25 hợp nhất RRF; thêm vector store thứ hai không đổi kết quả mà thêm một service phải chạy |
| Keycloak | **Keycloak** (đúng đặc tả), sau trang đăng nhập của LegalMate | Keycloak giữ mật khẩu, phát token RS256 và gửi email xác nhận khi đăng ký; giữ trang đăng nhập riêng để giữ ba cổng và giao diện song ngữ. Thiết kế: [`keycloak-auth.md`](./keycloak-auth.md). Thêm **đăng nhập bằng Google** cho khách hàng (Keycloak làm identity broker; email đã có tài khoản thì liên kết sau khi nhập mật khẩu) |
| RabbitMQ | cron `@nestjs/schedule` | việc chạy tự động ở đây là **định kỳ** (hết hạn, bắt đầu, nhắc, chốt, đối soát, dọn), không phải hàng đợi giữa các service: một tiến trình, một DB, cron đặt cạnh code nó điều khiển |
| Firebase Phone OTP cho giao dịch nhạy cảm | **OTP qua email** khi rút tiền | mã 6 số tới email đã được Keycloak xác thực, không tốn tiền SMS — xem dưới |

## Cố ý không làm

**OTP qua SMS (Firebase Phone Auth) — thay bằng OTP qua email.** Từ 9/2024
Firebase Phone Auth đòi gói Blaze (phải gắn thẻ thanh toán) và tính tiền từng
SMS gửi đi, kể cả mã không ai nhập, chỉ miễn 10 tin đầu mỗi ngày. Bước xác
nhận cho giao dịch nhạy cảm vẫn có: **rút tiền cần mã 6 số gửi tới email** mà
Keycloak đã xác thực lúc đăng ký, gửi qua SMTP sẵn có nên không tốn tiền
(`phase2-data-model.md` §3.3, mục "Xác nhận rút tiền bằng email"). Mọi lệnh rút
vẫn qua admin duyệt.

Hai thứ nữa trong đặc tả mục 5 đã bỏ (Qdrant, RabbitMQ) nằm ở bảng trên.

## Còn lại, không phải chức năng

1. ✅ **Đăng ký webhook nạp tiền với PayOS** — xong 1/12/2026 khi deploy:
   `https://api.legalmatevn.id.vn/payments/payos/webhook` (PayOS gọi thử và nhận).
   Code phía nhận (route, kiểm chữ ký, chống trùng) có từ bước 5.2, test ở
   `topup.e2e-spec.ts`. Thiếu nó tiền vẫn
   vào ví: trang kết quả hỏi lại cổng ngay khi người trả tiền quay về, và cron
   5 phút quét lại. PayOS **không** có webhook cho chi hộ, phía đó luôn tự hỏi.
2. **Deploy thủ công** — ✅ đang chạy ở https://legalmatevn.id.vn (1/12/2026). Không có CI/CD; các bước và script ở
   [`deploy.md`](./deploy.md) (máy cloud, Caddy HTTPS, `backend/deploy/deploy.sh`).
   Merge PR **không** deploy.

## Tình trạng kiểm thử

Chạy trên `develop` `3657d87` ngày 2026-11-05:

| Bộ | Kết quả |
|---|---|
| `cd backend && npx jest` (unit) | 31 suite / 276 test pass |
| `cd backend && npx jest --config ./test/jest-e2e.json` | 21 suite / 180 test pass |
| `cd frontend && npx tsc --noEmit` | sạch |
| `cd frontend && npx playwright test` (20 spec) | chưa chạy trong lần rà này |

Trước khi chạy bộ e2e: đặt `THROTTLE_LIMIT=2000`, `AUTH_THROTTLE_LIMIT=100`,
`UPLOAD_THROTTLE_LIMIT=200` trong `backend/.env` rồi
`docker compose up -d --force-recreate backend` — thiếu bước này thì suite báo
429 ở spec nào chạm ngưỡng trước, thường không phải spec có lỗi. Chi tiết và
kịch bản chạy tay từng luồng nằm ở [`TESTING.md`](./TESTING.md).
