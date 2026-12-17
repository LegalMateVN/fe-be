# Phase 2 — Thiết kế dữ liệu và nghiệp vụ tư vấn luật sư

Tài liệu này chốt mô hình dữ liệu và quy tắc nghiệp vụ cho phần mở rộng từ
chatbot AI thành nền tảng LegalMateVN (tài liệu mô tả dự án mục 3.1, 3.3, 3.4):
luật sư và kiểm duyệt, dịch vụ và lịch làm việc, phiên tư vấn (đặt lịch và tư
vấn ngay), nhắn tin/gọi, ví và thanh toán, đánh giá và tranh chấp.

Mỗi bước triển khai tạo bảng của chính nó (xem
[Lộ trình tạo bảng](#8-lộ-trình-tạo-bảng)) để không có bảng nằm sẵn mà chưa
có code dùng. Ngoại lệ: bảng của bước sau được tạo sớm khi đã có code đọc nó
(ví dụ `Consultations`, `Reviews` cho trang hồ sơ luật sư, PR #9).

## Tiến độ

Cập nhật mục này trong cùng PR mỗi khi xong một bước hoặc chốt thêm quy tắc.

| Bước | Nội dung | Trạng thái |
|---|---|---|
| 0 | Đặt tên LegalMate, đổi port local | ✅ fe-be PR #2, #5; ai PR #2, #3 |
| 1 | Tài liệu thiết kế này | ✅ fe-be PR #4 |
| 2 | Đăng ký luật sư + admin kiểm duyệt (§5), cập nhật chứng chỉ/giấy tờ sau khi duyệt (giữ bản cũ), kiểm tra file tải lên theo nội dung thật | ✅ fe-be PR #6 (migration 029–034) |
| — | Học vấn/công tác qua duyệt (§5): sau khi luật sư được duyệt, thêm/sửa/gỡ mục học vấn, công tác đi qua yêu cầu cập nhật chứng chỉ như giấy tờ (mục đề xuất `pending`, mục bị gỡ `superseded` giữ lại, trang công khai chỉ hiện `active`); mục công tác có địa chỉ nơi công tác, bắt buộc với nơi đang công tác, admin kiểm tra và liên hệ xác minh khi cần; thêm loại giấy tờ "Bằng cấp"; công cụ xem hồ sơ của trợ lý AI trả nơi đang công tác kèm địa chỉ | ✅ migration 048, nhánh `feat/ai-lawyer-suggestions` |
| — | Xoá tài khoản: xoá mềm, bắt buộc lý do khi tự xoá, admin khôi phục trong 14 ngày, sau đó ẩn danh hoá (§7) | ✅ fe-be PR #8 (migration 035) |
| — | Trang chủ công khai, trợ lý AI nổi, danh sách luật sư theo lĩnh vực, seed dữ liệu demo (`npm run seed:demo`) | ✅ fe-be PR #7 |
| 3 | Dịch vụ, lịch rảnh, tìm kiếm luật sư | ✅ Bảng và trang hồ sơ công khai `/lawyers/[slug]`: fe-be PR #9 (migration 036–038). Luật sư tự quản lý dịch vụ (`/lawyer/services`) và lịch rảnh (`/lawyer/schedule`), trang tìm kiếm `/lawyers` (lọc lĩnh vực, khu vực, giá, đánh giá), danh sách luật sư trang chủ trượt từng trang; tách khu luật sư thành cổng riêng (đăng nhập/đăng ký riêng, menu trái như admin, "Xem trang công khai"), trang tài khoản của luật sư và admin nằm trong khu của mình (§2): fe-be PR #13 (không thêm migration). Xoá khung giờ còn lịch hẹn bằng "huỷ cưỡng bức" (§3.1): nhánh `feat/availability-force-cancel` (không thêm migration). Gói dịch vụ bỏ `channel`, chỉ còn cờ `allowsCall`; khách chọn "chỉ nhắn tin" hay "nhắn tin + gọi điện" lúc đặt (migration 049); lựa chọn này bỏ ở fe-be PR #119, gói cho gọi thì phiên có gọi |
| 4 | Phiên tư vấn | ✅ 4a đặt lịch: `POST /consultations` (giữ tiền vào `ESCROW`, ghi `ConsultationEvents`, báo luật sư), hộp thoại xác nhận trên trang hồ sơ, `settlementStatus` / `settleAt` (migration 040, fe-be PR #14). 4b vòng đời: luật sư nhận/từ chối, hai bên huỷ, luật sư nộp kết quả tư vấn (hoàn thành, giải ngân), cron mỗi phút (hết hạn, bắt đầu, nhắc lịch trong app + email, nhắc nộp kết quả, chốt thu nhập), trang "Lịch hẹn của tôi" (`/consultations`) và "Lịch hẹn" của luật sư (`/lawyer/consultations`), lịch hẹn demo giữ tiền thật (fe-be PR #19, không thêm migration). Màn admin theo dõi phiên `/admin/consultations` (chỉ xem): mọi phiên lọc theo trạng thái, nơi tiền nằm, loại phiên, ngày bắt đầu, tên/email hoặc mã phiên; tab "Quá giờ chưa có kết quả" (cùng điều kiện với cảnh báo ở `/admin/finance`, nối từ đó sang); trang chi tiết có tiền chốt lúc thuê, nhật ký `ConsultationEvents` kèm người thao tác, kết quả tư vấn, đánh giá và báo cáo dẫn sang `/admin/reports` (fe-be PR #24, không thêm migration). 4c tư vấn ngay: `POST /consultations/instant` (chỉ khi luật sư đang `available_now`, không bận, dịch vụ cho tư vấn ngay), giữ tiền và giữ chỗ `[bây giờ, bây giờ + thời lượng]`, báo `instant_request_incoming`; luật sư nhận thì phiên `in_progress` ngay, thời gian tính lại từ lúc nhận; từ chối / hết `instantResponseSeconds` thì hoàn 100% (cron riêng 10 giây/lần); khách rút lại được trước khi luật sư nhận; trang chờ có đếm ngược, luật sư có hộp thoại "Có yêu cầu tư vấn ngay" ở mọi trang trong khu luật sư; `busy` hiện trên trang công khai, bộ lọc "Sẵn sàng tư vấn ngay" ở `/lawyers` (`?now=1`, nút "Tư vấn ngay" trang chủ dẫn tới đây) ; admin xử lý phiên quá giờ mà luật sư có vào phòng: đọc tin nhắn của phiên (chỉ khi phiên quá giờ, đang khiếu nại hoặc bị báo cáo) và "Huỷ và hoàn tiền cho khách" bắt buộc ghi lý do (nhánh `feat/instant-consultation`, không thêm migration). 4d đặt lịch tiếp: phiên đã kết thúc có thẻ "Tư vấn tiếp với luật sư này" trên trang chi tiết, mở lại bảng đặt lịch của luật sư đó với gói dịch vụ và hình thức của phiên cũ chọn sẵn (`rebook` trong `GET /consultations/:slug`); luật sư không thuê được nữa hoặc không còn gói nào thì hiện lý do thay vì nút (nhánh `feat/rebook-from-consultation`, không thêm migration) |
| 5 | Ví và thanh toán (PayOS + MoMo sandbox) | ✅ 5.1 lõi ví: `Wallets`, `WalletTransactions`, API ví cho phiên tư vấn, trang "Ví của tôi", admin điều chỉnh ví (migration 039, fe-be PR #11). 5.2 nạp tiền PayOS + MoMo sandbox: trang nạp tiền và trang kết quả, huỷ lệnh đang chờ, webhook/IPN và đối soát bằng cách hỏi lại cổng (migration 041, fe-be PR #16). 5.3 rút tiền: `BankAccounts`, `WithdrawalRequests`, trang rút tiền cho user và luật sư, hàng đợi duyệt của admin, chặn xoá tài khoản khi ví còn tiền (migration 042, fe-be PR #17). 5.4 màn tài chính admin: tổng quan dòng tiền, sổ cái toàn hệ thống, kiểm tra bất biến §6, xoá cưỡng bức kèm ghi hoàn số dư (migration 043, fe-be PR #18). 5.5 kiểm trọn vòng tiền sau khi bước 4b nối hai nửa lại: test `money-loop.e2e-spec.ts` đi hết nạp → giữ → giải ngân → chốt → rút → chi trả, và dọn dữ liệu demo cho các bảng rút tiền; mỗi suite e2e có chạm ví hệ thống thì trả lại ví như cũ khi kết thúc (`test/system-wallets.ts`) nên chạy test không làm lệch bất biến §6. 5.6 xoá cưỡng bức huỷ luôn phiên tư vấn chưa kết thúc (§7), chặn khi có phiên `disputed`. 5.7 trang thu nhập của luật sư `/lawyer/earnings`: rút được / đang chờ (kèm ngày khoản gần nhất về ví) / tổng đã nhận / phí đã trả, danh sách từng phiên lọc theo nơi tiền đang nằm, module `earnings` chỉ đọc. 5.8 màn tài chính admin thêm danh sách phiên đang giữ tiền và cảnh báo phiên quá giờ chưa có kết quả tư vấn. 5.9 dữ liệu demo chạy qua sổ cái thật (ví luật sư demo có số dư đúng), bỏ nút nạp tiền của luật sư (không thêm migration). 5.10 chi hộ tự động qua PayOS (§3.3 mục "Chi hộ tự động", migration 047): trạng thái `processing`, `POST /admin/withdrawals/:id/payout` gửi lệnh với `referenceId` + idempotency key cố định, tiền chỉ rời `ESCROW` khi PayOS báo `SUCCEEDED`, cron mỗi phút đối soát (PayOS không có webhook cho chi hộ), lệnh hỏng quay lại hàng đợi kèm lý do, `BANK_BINS` ánh xạ mã ngân hàng sang BIN; chưa cấu hình `PAYOS_PAYOUT_*` thì hàng đợi chạy y như cũ (admin chi tay). 5.11 nạp tiền từ app mobile: `POST /wallets/me/topups` nhận `client` (`web` mặc định | `app`); lệnh của app cho cổng quay về `APP_TOPUP_RETURN_URL/:orderCode` (mặc định `legalmate://topup-result`) thay vì trang kết quả web (fe-be PR #56, không thêm migration) |
| 6 | Chat realtime | ✅ 6a: nền tảng realtime qua **Agora Signaling** thay Socket.IO (§4 phần realtime) — `Conversations`, `RealtimeDevices`, `consultation_messages` (Mongo, mang luôn trạng thái gửi hint), `POST /realtime/devices` (đăng ký + nhịp tim), `POST /realtime/signaling-token`, `GET /realtime/hint-verification-key`, `GET /realtime/chat-sync`, worker gửi hint 2 giây/lượt; phòng chat trong phiên tư vấn cho cả hai bên (`/conversations/:slug`), hộp thư `/messages` và `/lawyer/messages`, badge tin chưa đọc; trạng thái online theo nhịp tim + cron hạ `offline`, luật sư bật/tắt `available_now`; xét vắng mặt của luật sư lúc hết giờ phiên (§7) nhờ sự kiện `lawyer_joined`; chạy được khi `AGORA_ENABLED=false` (client hỏi lại `chat-sync` định kỳ); phòng mở trước giờ hẹn `joinEarlyMinutes` (§1) nhưng mở sớm không tính là có mặt; tin nhắn hết hạn lưu 3 năm thì cron xoá (§7) (migration 045, nhánh `feat/realtime-chat-agora`). 6b: gửi file trong phòng chat — một request vừa tải lên vừa gửi tin (`POST /conversations/:slug/messages/file`), nhận PDF/JPG/PNG/WEBP tối đa 10MB xét theo magic bytes, **cả hai bên** xem được (khác chat AI chỉ người tải lên xem được), phục vụ qua link ký ngắn hạn trên tên miền backend; cron xoá hết hạn lưu xoá luôn file trên MinIO. Đổ chuông tư vấn ngay: `bookInstant` gửi hint cho luật sư sau khi commit, hộp thoại phát 2 tiếng bíp (Web Audio, không cần file âm thanh) (không thêm migration) |
| 7 | Đánh giá, báo cáo, tranh chấp | ✅ 7a đánh giá: khách đánh giá phiên đã hoàn thành (mỗi phiên một lần, sửa được, ẩn danh tuỳ chọn), điểm luật sư tính lại từ đánh giá đang hiện, báo luật sư khi có đánh giá mới hoặc khách sửa, lọc/sắp xếp đánh giá trên trang công khai, admin lọc, tìm theo tên/email và ẩn/hiện ở `/admin/reviews` (fe-be PR #21). 7b báo cáo và tranh chấp: khách báo cáo luật sư hoặc khiếu nại phiên đã hoàn thành trong thời gian thu nhập còn chờ (phiên `disputed`, cron ngừng chốt), luật sư thấy nội dung khiếu nại, admin xử lý ở `/admin/reports`: bác (luật sư giữ thu nhập) hoặc hoàn một phần/toàn bộ 90/10 (`WalletService.refundDisputedConsultation`, phần còn lại chốt ngay) (migration 044, fe-be PR #22) |
| 8 | Gọi điện | ✅ Gọi thoại trong phòng chat của phiên có `channel = call` đang diễn ra (§4 mục "Gọi điện trong phiên"): `ConsultationCallSessions` (migration 046, mỗi phiên tối đa một cuộc đang mở bằng unique index một phần), `POST /consultations/:slug/call` (gọi / bắt máy / vào lại, phát token Agora RTC, `uid` là vai chứ không phải id tài khoản) và `POST /consultations/:slug/call/end` (lý do do backend suy ra: `hung_up` / `declined` / `cancelled`); bên kia biết qua `activeCall` trong `GET /conversations/:slug` + hint của bước 6, kèm tiếng bíp; cuộc gọi nhỡ vào chuông `call_missed`; nhật ký `call_started` / `call_answered` / `call_ended`; cron mỗi phút dọn cuộc treo (`no_answer`, `session_ended`). Agora tắt thì phòng báo "chưa bật" thay vì đưa nút không bấm được. Có cả camera: bật/tắt trong cuộc gọi, camera bị từ chối vẫn gọi tiếng bình thường. **Sau nhánh `feat/messenger-ui`** cuộc gọi chuyển sang cửa sổ riêng `/call/[slug]` và chuông đổ ở mọi trang qua `GET /conversations/current-call` — xem §4 mục "Gọi điện trong phiên" |
| 9 | AI gợi ý luật sư khi không trả lời được | ✅ 9a gợi ý khi không trả lời được: backend gửi danh sách `PracticeAreas` đang bật kèm mỗi câu hỏi, intent guard của AI gắn luôn lĩnh vực (`practice_area`, cùng một lượt gọi Gemini, chỉ nhận slug có trong danh sách); câu trả lời `no_context` dùng đúng câu của đặc tả; `chat_messages` lưu thêm `status` và `practiceArea` (Mongo, không thêm migration) nên tải lại phiên vẫn thấy gợi ý; dưới câu trả lời `no_context` hiện 3 luật sư đánh giá cao nhất cùng lĩnh vực (không có ai thì lấy 3 người cao nhất mọi lĩnh vực) và link sang `/lawyers?area=…`, ở cả `/assistant` lẫn widget nổi (nhánh `feat/ai-lawyer-suggestions` ở `fe-be` và `ai`). 9b hỏi về luật sư: guard thêm nhãn `LAWYER` (tìm luật sư theo lĩnh vực/tỉnh/giá/đánh giá, ai đang sẵn sàng tư vấn ngay, ai rảnh ngày nào; câu hỏi nội dung pháp luật vẫn là `LEGAL`), AI trả lời bằng function calling với 3 công cụ cố định đọc API công khai `GET /lawyers`, `/lawyers/:slug`, `/lawyers/:slug/availability` lúc hỏi (không nạp sẵn dữ liệu vào prompt; lĩnh vực và tỉnh là enum nên luôn lọc khớp; giờ trống tính đúng như khung đặt lịch), trạng thái `lawyer_info` kèm `lawyers` (slug các luật sư câu trả lời nhắc tới), `chat_messages.lawyers` lưu lại, frontend hiện thẻ từng luật sư lấy mới qua `GET /lawyers?slugs=` (không thêm migration). 9c điền sẵn form đặt lịch (tham khảo hệ thống tương tự: AI điền form rồi mở deeplink, người dùng tự bấm đặt): công cụ `prepare_booking` kiểm tra dịch vụ, giờ còn trống (hoặc luật sư đang sẵn sàng tư vấn ngay) và mô tả vấn đề AI viết từ cuộc trò chuyện, trả bản nháp `booking`; `chat_messages.bookingDraft` lưu lại; thẻ "Form đặt lịch đã điền sẵn" dẫn tới `/lawyers/[slug]?mode=&service=&start=&problem=#booking`, panel đặt lịch chọn sẵn chế độ, dịch vụ, giờ và điền mô tả, báo khi giờ AI chọn đã kín; AI không bao giờ tự đặt hay giữ tiền, `POST /consultations` vẫn kiểm tra lại mọi thứ khi người dùng xác nhận (không thêm migration). 9d hướng dẫn sử dụng (tham khảo route `policy` của hệ thống tương tự, nhưng không cần RAG vì tài liệu nhỏ): guard thêm nhãn `GUIDE` (cách dùng LegalMateVN: đăng ký, nạp ví, đặt lịch, huỷ, đánh giá, khiếu nại, rút tiền, xoá tài khoản, đăng ký làm luật sư...; thủ tục pháp lý ngoài đời vẫn là `LEGAL`), AI trả lời từ file hướng dẫn viết tay `ai/src/prompts/platform_guide/guide.md` nạp nguyên vào prompt, trạng thái `guide`; link tới trang trong site (`/wallet`...) mở ngay trong trang, link ngoài mở tab mới. Các con số trong hướng dẫn (hạn huỷ, hạn phản hồi, phí, giới hạn nạp/rút, thời hạn khiếu nại, xoá tài khoản...) không viết cứng: AI đọc `GET /platform-settings` (công khai, chỉ những quy định người dùng và luật sư được biết, liệt kê từng trường) mỗi lần trả lời, không đọc được thì không nêu con số. Sửa giao diện, nhãn nút hay luồng nghiệp vụ thì cập nhật file hướng dẫn trong cùng PR. Thống nhất tên hiển thị của AI là "LegalMateVN" (không thêm migration) |
| 10 | Thống kê câu hỏi phổ biến cho trợ lý AI | ✅ Màn admin `/admin/questions` + module `question-stats` (chỉ đọc, §9): đếm thẳng trên `chat_messages` trong Mongo, không gọi Gemini nên cùng một khoảng thời gian luôn ra cùng một bảng. Có: số câu hỏi và số cuộc trò chuyện theo 7/30/90 ngày hoặc toàn bộ; phân bố câu trả lời theo `status`; lĩnh vực được hỏi kèm số câu tài liệu chưa trả lời được; cụm từ xuất hiện ở từ hai cuộc trò chuyện trở lên; câu hỏi lặp lại; danh sách câu `no_context`/`out_of_scope`/`error` mới nhất để biết cần bổ sung tài liệu gì. Thêm index Mongo cho `chat_messages`, và `npm run seed:demo` nay tạo sẵn ~21 cuộc chat AI để màn này có dữ liệu lúc demo (không thêm migration) |
| — | Tách cổng chặt hơn và làm lại giao diện trợ lý AI cho hợp khung site mới | ✅ Luật sư/admin đang đăng nhập mở trang của khách hàng (gõ địa chỉ, link cũ, mở lại trình duyệt khi token còn hạn) bị đưa về khu của mình, sang đúng trang tương ứng nếu có; trang đăng nhập/đăng ký cũng vậy (§2). `/assistant`: cột lịch sử như cột "Tin nhắn" (bỏ logo trùng header, mobile mở dưới header), thanh trên khung chat chỉ còn nút mở cột và cuộc trò chuyện mới, ô nhập viền trung tính, một nút đính kèm, nhãn mức trả lời luôn hiện, mobile/widget xếp nút xuống hàng dưới, giờ tin `HH:mm`, câu trả lời lỗi có màu cảnh báo và nút thử lại, bong bóng người dùng đọc được ở dark mode, nút chat nổi không đè nút gửi của widget AI trên mobile (nhánh `fix/role-redirect-and-assistant-ui` ở `fe-be` và `ai`, không thêm migration) |
| — | Xác nhận rút tiền bằng mã gửi email | ✅ Nhánh `feat/keycloak-auth`: §3.3 mục "Xác nhận rút tiền bằng email" — thay OTP SMS của đặc tả bằng mã 6 số gửi tới email đã được Keycloak xác thực; `POST /wallets/me/withdrawals/code` kiểm tra rồi gửi mã, `POST /wallets/me/withdrawals` cần mã đúng tài khoản + số tiền (10 phút, 5 lần thử, dùng một lần); hộp thoại nhập mã ở trang rút tiền của khách và luật sư; SMTP local là Mailpit (migration 051) |
| — | Keycloak + xác thực email khi đăng ký | ✅ Nhánh `feat/keycloak-auth`, thiết kế và kiểm chứng ở [`keycloak-auth.md`](./keycloak-auth.md). Keycloak 26 (realm `legalmate`, chạy trong `docker compose` cùng Mailpit) giữ mật khẩu, phát access token RS256 sống 1 ngày (frontend vẫn gửi Bearer như cũ, không refresh token — nay đã thay bằng 15 phút + refresh token, xem dòng "Phiên đăng nhập" bên dưới) và tự gửi email xác nhận khi đăng ký (theme tiếng Việt/Anh, trang xác nhận tự về `/login?verified=1` đúng cổng). Giữ trang đăng nhập của LegalMate; chưa xác nhận email thì đăng nhập trả 403 `emailNotVerified` kèm nút gửi lại (`POST /auth/resend-verification`). Bảng `Users` vẫn quyết định vai trò, khoá, xoá; email không đổi được sau khi đăng ký. Tài khoản cũ tự chuyển sang Keycloak lần đăng nhập đầu, coi như đã xác nhận (migration 050: `Users.keycloakId`, `password` cho phép null) |
| — | Phiên đăng nhập: refresh token, đăng xuất thật, cookie HttpOnly | ✅ Nhánh `feat/auth-refresh-token`, chi tiết ở [`keycloak-auth.md`](./keycloak-auth.md) mục "Phiên đăng nhập". Access token 15 phút, phiên 30 ngày không dùng / tối đa 90 ngày (realm Keycloak); `POST /auth/refresh` (hỏi lại bảng `Users`: khoá/xoá thì không refresh được và phiên bị kết thúc) và `POST /auth/logout` (kết thúc phiên Keycloak của thiết bị đó, thiết bị khác không ảnh hưởng). Web nhận refresh token trong cookie `HttpOnly; Secure; SameSite=Strict; Path=/auth` (request có `Origin` thuộc `CORS_ORIGINS`), access token chỉ trong bộ nhớ, tự refresh và gửi lại khi `401`, đồng bộ nhiều tab bằng `BroadcastChannel` + Web Lock; app mobile nhận refresh token trong body. Đặt lại mật khẩu đăng xuất mọi thiết bị, đổi mật khẩu đăng xuất các thiết bị khác (không thêm migration) |
| — | App mobile (Flutter, Android) | 🚧 Thiết kế và thứ tự việc ở [`mobile-app.md`](./mobile-app.md): một app điều hướng theo vai (khách / luật sư, không có admin), code ở `fe-be/mobile/`. Bước 1 (refresh token cho backend) xong ở dòng trên. Bước 2, lớp 1 (nhánh `feat/mobile-app-shell`, không thêm migration): khung app Flutter 3.47 + Riverpod + go_router + Dio, đăng nhập (một màn chung cho khách và luật sư), đăng ký khách / luật sư kèm "Kiểm tra email" và gửi lại email xác nhận, quên mật khẩu (link mở trang web); refresh token trong `flutter_secure_storage`, access token chỉ trong bộ nhớ, interceptor tự refresh trước khi hết hạn và khi gặp `401` (một lần refresh cho mọi request hỏng cùng lúc), phiên bị backend kết thúc thì về đăng xuất kèm lý do, mất mạng lúc mở app thì vào bằng user đã lưu; điều hướng theo vai: khu khách công khai (4 tab), khu luật sư chỉ cho luật sư (4 tab), admin đăng nhập thì kết thúc phiên ngay và báo dùng web. Các tab ngoài "Tài khoản" là chỗ giữ cho các lớp sau (fe-be PR #49). Lớp 2, màn chỉ đọc của khách (nhánh `feat/mobile-client-browse`, không sửa backend, không thêm migration): trang chủ (tư vấn ngay / đặt lịch / hỏi AI, luật sư đánh giá cao theo lĩnh vực), tab "Luật sư" như `/lawyers` (tìm theo tên, lọc lĩnh vực / khu vực / giá / đánh giá / đang sẵn sàng, sắp xếp, cuộn tải thêm), hồ sơ luật sư công khai (dịch vụ và giá, kinh nghiệm, điểm và đánh giá tải thêm; nút đặt lịch báo sẽ có ở lớp sau), tab "Trợ lý AI" (cần đăng nhập như web: danh sách cuộc trò chuyện, nhấn giữ để xoá, câu trả lời stream qua SSE, markdown kèm nguồn `[[n]]` mở được, gợi ý luật sư dưới câu `no_context`, thẻ luật sư của câu `lawyer_info`, form đặt lịch AI điền sẵn mở hồ sơ luật sư). Chưa có trên app: đính kèm tệp, ghim/đổi tên cuộc trò chuyện, chọn mức suy nghĩ, tải câu trả lời ra Word. Bước 2 (nhánh `feat/mobile-tammi-design`): Hùng yêu cầu giao diện theo Viettel Tammi, chia component như frontend, đủ chức năng như web cho hai vai, chạy cả Android và iOS — `mobile-app.md` viết lại thành kế hoạch đầy đủ (quy tắc thiết kế, cây thư mục, danh mục chức năng web → app, lộ trình 10 bước) và mọi màn đã có được làm lại theo đó (fe-be PR #51). Bước 3 (fe-be PR #52, không sửa backend): trợ lý AI trên app đủ mọi chức năng web (mức suy nghĩ, tệp/ảnh/chụp ảnh, giọng nói, giới hạn 2000 từ, sao chép, hỏi lại, xuất Word, PDF nguồn, tìm/ghim/đổi tên/sắp xếp cuộc trò chuyện) và trang tài khoản cho cả hai vai (thông tin + ảnh đại diện, đổi mật khẩu, xoá tài khoản, cài đặt ngôn ngữ/giao diện, thông báo). Từ 2026-11-11 các bước 4–10 chia cho hai người làm song song (`mobile-app.md` §11): Hoàng làm đặt lịch, lịch hẹn và khu luật sư (bước 4, 8); Hùng làm PR khung chung rồi ví, chat, gọi, push, hoàn thiện (bước 5, 6, 7, 9, 10). PR khung chung (không sửa backend): router tách file theo luồng, mọi route bước 4–10 khai báo trước kèm màn giữ chỗ, menu Tài khoản đủ thẻ cho hai vai, điểm gắn hộp thoại tư vấn ngay ở khu luật sư, bấm thông báo đi qua hàm của từng luồng, mốc ARB và fake test theo miền (fe-be PR #54); từ đây hai luồng chạy song song: Hoàng bắt đầu bước 4a, Hùng bắt đầu bước 5. Bước 5 (fe-be PR #56, sửa backend như 5.11, không thêm migration): ví, nạp tiền PayOS/MoMo trong in-app browser tự đóng khi cổng trả về, màn kết quả, rút tiền có mã email, tài khoản ngân hàng, cho cả hai vai. Bước 4a (H1 của Hoàng, fe-be PR #58, không sửa backend): trang đặt lịch trên app như bảng đặt lịch của web (đặt lịch hẹn / tư vấn ngay, dịch vụ, nhắn tin hoặc nhắn tin + gọi, ngày giờ trống, mô tả, xác nhận với số dư ví và nút nạp tiền khi thiếu), form AI điền sẵn mở thẳng trang đặt lịch, trang chi tiết phiên có đếm ngược tư vấn ngay, rút lại / huỷ kèm lý do. Bước 6 (B2 của Hùng, fe-be PR #60, không sửa backend): tin nhắn trên app cho hai vai (hộp thư, phòng chat, gửi PDF/ảnh kèm chú thích, chưa đọc, bảng thông tin như cột phải của web), đồng bộ bằng polling + heartbeat thiết bị (`/realtime/devices`, giữ luật sư online); khách giữ 5 tab, Tin nhắn mở từ header trang chủ và Tài khoản; Agora RTM để PR sau. Bước 4b (H2 của Hoàng, fe-be PR #62, migration 052): tab Lịch hẹn trên app (Sắp tới / Đang diễn ra / Đã qua, tải thêm, làm mới; backend và web cùng thêm tab Đang diễn ra và xếp Đã qua theo lúc kết thúc, xem §4 "Danh sách"; trang chi tiết phiên trên app và web tách "Khiếu nại hoàn tiền" và "Báo cáo luật sư" thành hai khối riêng, khiếu nại tô đỏ nhạt) và trang chi tiết phiên đủ như web: mở tin nhắn / gọi sang màn của Hùng, đặt lịch tiếp, kết quả tư vấn, đánh giá (sửa, ẩn danh), báo cáo luật sư và khiếu nại hoàn tiền; bấm thông báo lịch hẹn mở đúng phiên. Bước 6b (B2b của Hùng, fe-be PR #61, không sửa backend): app nhận hint Agora Signaling (RTM 2.x) như web, kiểm chữ ký RS256 / người nhận / hạn / trùng lặp rồi đồng bộ ngay, polling giữ làm đường lui. Bước 7 (B3 của Hùng, fe-be PR #63, không sửa backend, không thêm migration): gọi thoại/video trên app bằng Agora RTC như cửa sổ gọi của web (§4 "Gọi điện trong phiên": mở màn là gọi/bắt máy, rời màn là cúp, micro bị từ chối thì cúp ngay, camera bị từ chối vẫn gọi tiếng), nút gọi và thanh cuộc gọi trong phòng chat, chuông cuộc gọi đến đè mọi màn khi app mở (`GET /conversations/current-call` + hint); đổ chuông khi app ở nền chờ push (bước 9). Bước 9 (B4 của Hùng, fe-be PR #64, migration 053): push FCM cho app, §4 mục "Push lên app mobile (FCM)": bảng `PushTokens`, `/push/tokens`, outbox trên `Notifications.pushedAt`, push cuộc gọi đến / kết thúc; app hiện thông báo bằng câu của chuông, bấm mở đúng màn, cuộc gọi đến toàn màn hình khi app ở nền hoặc đã tắt (Android; iOS gắn Firebase ở PR #65, thử trên Simulator bằng `xcrun simctl push`, push iOS thật chờ APNs key). Bước 8a (H3 của Hoàng, fe-be PR #66, không sửa backend, không thêm migration): khu luật sư trên app có Tổng quan (công tắc sẵn sàng tư vấn ngay, việc cần làm, thu nhập tóm tắt), hộp thoại yêu cầu tư vấn ngay ở mọi màn (polling 5 giây + `syncTick` từ hint/push, rung và âm báo, nhận / từ chối / để sau), tab Lịch hẹn (Yêu cầu mới / Sắp tới / Đã qua) và trang chi tiết phiên đủ như web (nhận, từ chối, huỷ kèm lý do, gửi kết quả tư vấn, khiếu nại và đánh giá của khách); bấm thông báo lịch hẹn của luật sư mở đúng phiên. Kèm sửa Dockerfile: LibreOffice 26.2.6 bị gỡ khỏi trang stable, nâng 26.2.7. Bước 10, phần deep link (B5 của Hùng, nhánh `feat/mobile-deep-links`, không sửa backend, không thêm migration): link trong email và của cổng thanh toán mở thẳng màn trong app (`app_links`): link đặt lại mật khẩu `FRONTEND_URL/reset-password?token=` mở màn đặt lại mật khẩu trên app (kiểm như web, `POST /auth/reset-password`, xong thì sang đăng nhập; mở được cả khi đang đăng nhập), link xác nhận email kết thúc ở `FRONTEND_URL/login?verified=1` (hoặc `/lawyer/login`) mở màn đăng nhập kèm thông báo đã xác nhận, `legalmate://topup-result/:orderCode` hay `/wallet/topups/:orderCode` mở ngoài in-app browser thì vào màn kết quả nạp tiền; mọi đường dẫn đó cũng nhận dạng `legalmate://<đường dẫn>`. Link web chỉ mở app khi web có tên miền thật phục vụ `/.well-known/assetlinks.json` (Android) / Universal Links (iOS), xem `mobile-app.md` §7; Bước 10, phần icon + splash + APK release (nhánh `feat/mobile-icon-splash-release`, không sửa backend): icon và splash LegalMateVN cho Android/iOS, ký release bằng upload key ngoài git, APK release theo ABI. Bước 10, phần chạy thử iOS (nhánh `fix/ios-sim-check-b5`, không sửa backend): `develop` chạy trên iOS Simulator của MacBook với backend local, các luồng của khách và luật sư, push bằng `xcrun simctl push` và deep link `legalmate://` đều qua (kết quả ở `mobile-app.md` §10); sửa icon thanh trạng thái bị trắng trên các tab nền sáng. Universal Links và push iOS thật bỏ qua vì chưa có tài khoản Apple Developer. Giao diện trang chủ và ví (nhánh `feat/mobile-home-arc-logos`, không sửa backend, không thêm migration): dịch vụ trên trang chủ khách thành dải cong vuốt vòng tròn kiểu Tammi kèm "Xem tất cả" (thêm Tin nhắn, Ví của tôi); logo PayOS/MoMo và logo ngân hàng như `payment-logo.tsx` của web ở chọn cổng, lệnh nạp, kết quả nạp, lệnh rút; ảnh đại diện thật ở header trang chủ; ảnh Unsplash của web ở thẻ trang chủ và màn đăng nhập (`mobile-app.md` §4.4) Bước 8b (H4 của Hoàng, fe-be PR #71, không sửa backend, không thêm migration): luật sư quản lý dịch vụ tư vấn trên app như `/lawyer/services` (thêm / sửa / bật tắt / xoá, giá trong khoảng admin đặt, thời lượng theo bước, tiền nhận sau phí) và lịch rảnh như `/lawyer/schedule` (chọn ngày trên lịch theo tháng, đổi cả trang web cùng kiểu; mở một khung giờ cho nhiều ngày, xoá khung trống, huỷ cưỡng bức khung có lịch hẹn kèm lý do, khách được hoàn tiền). Bước 8c (H5 của Hoàng, fe-be PR #74, không sửa backend, không thêm migration): hồ sơ hành nghề trên app như `/lawyer/profile` (trạng thái duyệt + checklist + gửi duyệt, thông tin hành nghề và lĩnh vực, học vấn/công tác, giấy tờ tải lên từ tệp / ảnh / máy ảnh, xem bằng link ký; sau duyệt là yêu cầu cập nhật chứng chỉ, giấy tờ với bảng cũ → mới), xem trước trang công khai như `/lawyer/preview`, bấm thông báo duyệt hồ sơ mở đúng trang. Bước 8d (H6 của Hoàng, fe-be PR #76, không sửa backend, không thêm migration): tab Thu nhập của luật sư trên app như `/lawyer/earnings` (rút được, đang chờ và ngày về ví, tổng thu nhập, phí nền tảng, tiền dự kiến của phiên đang diễn ra, nút Rút tiền sang màn rút tiền; danh sách theo phiên lọc theo trạng thái tiền, cuộn tải thêm, bấm mở chi tiết phiên); xong phần app của Hoàng (H1–H6). |
| — | Trợ lý AI cho luật sư và admin | ✅ Thiết kế và thứ tự việc ở [`staff-ai-assistant.md`](./staff-ai-assistant.md): luật sư rồi admin hỏi dữ liệu của chính họ (lịch hẹn, khách, thu nhập; số liệu nền tảng) bằng công cụ cố định như bước 9b, AI đọc qua route `/assistant-data/*` bằng token dữ liệu do backend ký (không dùng token đăng nhập), chỉ đọc. L0 tài liệu + L1 backend `assistant-data` (token dữ liệu, 9 route cho luật sư), AI nhãn `MY_DATA` + `StaffAssistantService`, `chat_messages.links`, `question-stats` chỉ đếm câu hỏi của khách; L2 web luật sư: bong bóng AI ở mọi trang khu luật sư, `/lawyer/assistant`, thẻ "Xem chi tiết" (không thêm migration); L3 app luật sư: nút AI nổi trên 5 tab, trang trợ lý toàn màn hình kiểu Tammi. L0–L3: ✅ fe-be PR #92, ai PR #26 (nhánh `feat/lawyer-ai-assistant`). A1 backend `/assistant-data/admin/*` (9 route, dùng lại service của các màn admin) + AI công cụ và prompt cho admin; A2 web admin: bong bóng AI để hỏi nhanh cạnh trang, nút "✦ Trợ lý AI" trên header (theo cách Google Cloud, AWS, Salesforce, Jira đặt trợ lý) mở trợ lý trượt ra phủ cả vùng nội dung mà trang bên dưới giữ nguyên, `/admin/assistant` cho link, thẻ "Xem chi tiết" sang trang admin (không thêm migration). A1–A2: ✅ fe-be PR #94, ai PR #29 (nhánh `feat/admin-ai-assistant`) |
| — | Điều khoản sử dụng, chính sách bảo mật, quy định dành cho luật sư; đồng ý khi đăng ký | ✅ Module `legal`: 3 văn bản markdown có phiên bản (vi + en) trong `backend/src/modules/legal/content/`, `GET /legal/:slug` công khai, số liệu lấy trực tiếp từ `PlatformSettings`. Web `/legal/[slug]`, footer, và trang `/legal` là một mục riêng trong menu tài khoản của khách và luật sư (admin không có — admin là chủ hệ thống); app `/legal/:slug`, Tài khoản → Điều khoản & chính sách. Ô "Tôi đồng ý" không tick sẵn ở form đăng ký web và app (luật sư thêm quy định dành cho luật sư); backend từ chối khi thiếu `acceptTerms`; lưu `Users.termsAcceptedAt` / `termsVersion` (migration 058). Tài khoản cũ không bị hỏi lại |
| — | Hóa đơn GTGT cho khách khi phiên tư vấn hoàn tất (§3.4): PDF, email, tra cứu bằng mã/QR, hủy hoặc thay thế khi hoàn tiền tranh chấp | ✅ migration 059; web: thẻ "Hóa đơn" trong chi tiết phiên của khách, trang công khai `/invoices/lookup`, admin `/admin/invoices`; app: thẻ "Hóa đơn" + xem PDF. fe-be PR #108 |
| — | Góp ý sau khi thử (2026-11-26): bỏ chọn hình thức lúc đặt lịch, hồ sơ đã duyệt chỉ sửa qua yêu cầu cập nhật, xem ảnh đại diện, bộ lọc đánh giá trên app, hướng dẫn sử dụng có trợ lý AI cho luật sư | ✅ fe-be PR #119, ai PR #43 (không thêm migration). (1) Khách không còn chọn "chỉ nhắn tin" / "nhắn tin + gọi điện": gói cho gọi thì phiên có gọi, `channel` của `POST /consultations` bị bỏ qua (§3.1). (2) Luật sư đã duyệt không sửa thẳng hồ sơ hành nghề nữa, kể cả giới thiệu, số năm kinh nghiệm, công ty luật, tỉnh/thành, lĩnh vực: mọi thay đổi đi qua yêu cầu cập nhật (đổi tên "Cập nhật hồ sơ hành nghề"), admin thấy cũ → mới cho từng trường (§5). (3) Bấm ảnh đại diện để xem ảnh lớn: web (hồ sơ luật sư, tài khoản, chi tiết phiên hai phía, cột thông tin tin nhắn, admin xem luật sư) và app (hồ sơ luật sư, tài khoản, chi tiết phiên hai phía, thông tin hội thoại); nút đóng của trình xem ảnh trên app có nền tối, không còn lẫn vào ảnh sáng. (4) App: trang "Đánh giá" riêng như Shopee — lọc Tất cả / Có nhận xét / số sao (kèm số đếm), sắp xếp, tìm trong nhận xét (`q` mới của `QueryReviewsDto`), `commentedReviewCount` mới trên hồ sơ công khai; hồ sơ hiện 3 đánh giá mới nhất và "Xem tất cả". (5) Hướng dẫn sử dụng (web + app): chủ đề "Trợ lý AI cho luật sư", bước 4 của "Đăng ký làm luật sư" (yêu cầu cập nhật hồ sơ) |
| — | Deploy cho báo cáo khoá luận (VPS Việt Nam tới 23/12/2026) | ✅ fe-be PR #122: chuẩn bị xong, chưa chạy trên server — các bước ở [`deploy.md`](./deploy.md). `TRUST_PROXY` để giới hạn request đếm theo IP người dùng sau Caddy; `backend/docker-compose.prod.yml` (chỉ Caddy mở 80/443, Keycloak `start` + database riêng trong Postgres, không Mailpit); `backend/deploy/` (`Caddyfile`, `server-setup.sh`, `make-env.sh`, `deploy.sh`), diễn tập trọn trên máy local. 1/12: ✅ **đang chạy** ở https://legalmatevn.id.vn (VPS Bizfly 2 vCPU / 8 GB, dùng thử tới 4/12), webhook PayOS đã đăng ký — tiến độ và kết quả test ở đầu `deploy.md` |
| — | Đăng nhập bằng Google (chỉ cổng khách hàng) | ✅ Web: fe-be PR #123 — thiết kế và kiểm chứng ở [`keycloak-auth.md`](./keycloak-auth.md) mục "Đăng nhập bằng Google". Keycloak làm identity broker (`npm run keycloak:google`, `-- --fake` cho test); email đã có tài khoản thì Keycloak hỏi rồi bắt nhập mật khẩu trước khi liên kết; lần đầu dùng Google tạo tài khoản luôn (email, tên từ Google; dòng "tiếp tục là đồng ý điều khoản" dưới nút; `Users.phone` nullable, migration 064). Đổi mật khẩu / tự xoá theo "tài khoản có mật khẩu không" (`GET /users/me/sign-in-methods`): không có thì ẩn form đổi, đặt qua email quên mật khẩu, và xoá bằng mã 6 số gửi email (`AccountDeletionCodes`, migration 063, §7). App mobile: fe-be PR #126 ([`mobile-app.md`](./mobile-app.md) §10) |
| — | Hướng dẫn sử dụng cập nhật theo đăng nhập Google, bảng giọng nói của app, luật sư vắng mặt, phòng đóng và gọi điện | ✅ fe-be PR #131, ai PR #47 (không thêm migration). Web `/guide` và app: bài "Đăng ký và đăng nhập" thêm nút **Tiếp tục với Google** và một bước cuối (Thông tin cá nhân / tab Tài khoản: liên kết Google, đặt mật khẩu, xoá tài khoản bằng mã); màn quá dài cho một ảnh thì tách hai bước (app: form đăng ký khách và luật sư, đánh giá / khiếu nại sau buổi tư vấn, tổng quan thu nhập / thu nhập từng buổi); bài "Trong buổi tư vấn" thêm thẻ **Luật sư chưa có mặt** / **Huỷ và hoàn tiền**, phòng đóng sau giờ kết thúc, nhập bằng giọng nói (web: nút sóng âm; app: bảng giọng nói "Gửi bản ghi âm" / "Gửi dạng văn bản") và hai bước gọi điện (nút gọi thoại / video, màn cuộc gọi). Ảnh nạp tiền chụp với PayOS đã cấu hình. Chụp lại ảnh (`frontend/guide-capture`, kịch bản chọn dịch vụ có gọi điện; `mobile/tool/guide_capture.py`, khung đỏ đo lại tới khi trang đứng yên và bao cả ô nhập (nhãn, viền) thay vì chỉ phần chữ); hướng dẫn của trợ lý AI (`guide.md`) thêm đăng nhập Google và nhập bằng giọng nói. Kiểm tra phần này trên iOS: Hùng |
| — | Sửa lỗi tìm ra khi test trên server thật (1/12/2026) | ✅ fe-be PR #136, ai PR #50 (không thêm migration). Upload văn bản tạo embedding bằng nguồn Gemini admin chọn (`GeminiProviderService.getCurrentConfig()` → `geminiProvider` trong `POST /ingestions/documents`), không còn dùng `DEFAULT_GEMINI_PROVIDER` của AI service; app: màn ví đọc lại số dư mỗi lần mở (hoàn tiền / admin điều chỉnh từ server), danh sách và trang lịch hẹn của khách và luật sư tự tải lại đúng mốc giờ phiên đổi trạng thái (`lib/state/consultation_clock.dart`: hết hạn trả lời, bắt đầu, kết thúc; quá mốc thì xem lại mỗi phút trong 1 giờ) |
| — | Nút nổi góc phải dưới che nội dung (2/12/2026) | ✅ fe-be PR #138 (không thêm migration). Nút trợ lý AI, nút hộp tin nhắn và thẻ tiến độ upload văn bản của admin là **một cụm kéo được** bằng chuột hoặc ngón tay (`hooks/use-floating-corner.ts`, vị trí lưu ở `localStorage` `floating-corner`): kéo cái nào cả cụm đi theo, bấm không kéo vẫn mở như cũ, không kéo ra ngoài màn hình, cửa sổ thu nhỏ hoặc thêm thẻ upload thì tự kéo lại vào trong; khung chat AI / hộp tin nhắn vẫn mở ở góc cũ. Nội dung khu admin, khu luật sư và chân trang công khai (trên điện thoại) chừa khoảng trống ở đáy nên dòng cuối (phân trang, nút Lưu) luôn cuộn lên khỏi các nút. App mobile không có nút nổi nên không đổi |
| — | Deploy tự động (CD) | ✅ fe-be PR #140, ai PR #52. Có code mới vào `main` (PR release) thì GitHub Actions SSH vào server chạy deploy cho cả hai repo; key chỉ chạy được script deploy cài sẵn trên server (`deploy.md` §7.9) |
| — | Sửa lỗi thử thật lần 2 (2/12/2026) | ✅ fe-be PR #142 (không thêm migration). Web: ô "Tên chủ tài khoản" (thêm tài khoản ngân hàng) không viết hoa theo từng phím nữa — viết hoa bằng CSS, lưu bằng chữ hoa — vì đổi giá trị giữa lúc gõ làm bộ gõ tiếng Việt (Telex/VNI) nhảy và lặp chữ. App Android: cuộc gọi vào cửa sổ PiP khi rời app; cuộc gọi đến làm sáng màn và hiện trên màn khoá, chỉ trong lúc có cuộc gọi (`mobile-app.md` mục "Gọi khi rời app / khoá máy") |
| — | Xuất Excel (4/12/2026) | ✅ fe-be PR #153, ai PR #69 (không thêm migration). Nút **Xuất Excel** ở 10 trang admin (tài chính, rút tiền, hóa đơn, phiên tư vấn, đánh giá, báo cáo/khiếu nại, người dùng, luật sư, câu hỏi phổ biến, góp ý câu trả lời AI): mọi trang của danh sách theo bộ lọc đang chọn, đầu file ghi báo cáo gì / lúc nào / ai xuất / bộ lọc / số dòng, tiền và ngày là số thật, có dòng Tổng cộng. Câu trả lời của trợ lý AI (mọi vai, web và app) có bảng thì nút ⋯ → Xuất sang tài liệu có thêm mục Tải file Excel về máy, mỗi bảng một sheet; xin "xuất Excel" thì AI trả lời bằng bảng và chỉ chỗ tải. Chi tiết §10 |
| — | Một phiên cho mỗi loại thiết bị (3/12/2026) | ✅ fe-be PR #151, ai PR #62 (migration 066). Như Zalo: mỗi tài khoản (mọi vai, mật khẩu hay Google) chỉ giữ **một phiên web** và **một phiên app**; đăng nhập trên trình duyệt khác / điện thoại khác thì nơi cũ bị đăng xuất **ngay** (request kế tiếp hoặc lúc quay lại tab) kèm câu "Tài khoản vừa đăng nhập trên thiết bị khác", điện thoại cũ hết nhận push; web và app dùng song song được, nhiều tab một trình duyệt vẫn là một phiên. Bảng `UserSessions` (phiên theo `sid` của Keycloak, loại web/app, lý do kết thúc), `PushTokens.sessionId`; script, Swagger và test API không bị giới hạn. Kèm theo: đăng xuất và đổi mật khẩu chặn luôn access token đã phát của web/app, không chờ 15 phút. Thiết kế ở [`keycloak-auth.md`](./keycloak-auth.md) mục "Một phiên cho mỗi loại thiết bị" |
| — | Trợ lý AI biết người hỏi (3/12/2026) | ✅ fe-be PR #147, ai PR #57. Mọi câu hỏi gửi kèm tên và vai trò lấy từ tài khoản (`asker_name`, `persona` cả khi là khách): hỏi "tôi tên gì" trả lời đúng tên; khách tự xưng "tôi là luật sư…" vẫn được trả lời như khách (muốn dùng chức năng luật sư thì đăng nhập tài khoản luật sư). Hướng dẫn của trợ lý ghi rõ chỗ bấm vào trang Hướng dẫn sử dụng (menu Hướng dẫn, menu tài khoản, chân trang; luật sư: ô tên cuối thanh menu trái; app: tab Tài khoản) |
| — | Xác nhận email khi đăng ký từ app (7/12/2026) | ✅ fe-be PR #160, ai PR #71 (không thêm migration, không cần build lại APK). Hùng thấy lúc demo: đăng ký trên app, bấm link xác nhận trong mail trên điện thoại thì về trang đăng nhập web. Nay đăng ký (hoặc bấm "Gửi lại") từ app (`X-Client: app`) thì link xác nhận mang `&app=1`: trên Android và iPhone trang xác nhận của Keycloak hiện một nút "Mở ứng dụng LegalMateVN" mở app vào màn đăng nhập "Email đã được xác nhận" (Android chưa cài app thì sang web), trên máy tính chỉ nhắc quay lại app; đăng ký trên web giữ nguyên. `deploy.sh` restart Keycloak khi theme đổi. Hướng dẫn của trợ lý AI nói thêm bước này. Chi tiết ở [`keycloak-auth.md`](./keycloak-auth.md) mục "Xác nhận email từ app" |
| — | Chính sách bảo mật: tìm ngược bằng ảnh (8/12/2026) | ✅ fe-be PR #162. Mục 4 thêm Google Cloud Vision (ai PR #84, `IMAGE_SOURCE_ENABLED`, bật trên server 8/12): ảnh một người/cảnh hỏi về vụ việc trên báo mà không nêu tên ai được gửi đi tìm trang đã đăng; chỉ giữ tiêu đề + địa chỉ trang báo và `.gov.vn`; ảnh giấy tờ, tin nhắn, bài mạng xã hội không gửi. `LEGAL_DOCUMENTS_VERSION` → 2026-12-08 (tài khoản cũ không bị hỏi lại) |
| — | Vai trò kế toán (9/12/2026) | ✅ fe-be PR #164 (migration 067). Bước K1 của kế hoạch kế toán + voucher: vai `accountant`, đúng một kế toán đang hoạt động, tạo bằng `npm run accountant:create` (kế toán tự đặt mật khẩu từ mail Keycloak), đăng nhập `/admin/login` và chỉ thấy Tài chính / Hóa đơn / Rút tiền. Điều chỉnh ví và xử lý lệnh rút chỉ kế toán làm; admin chỉ xem. Chi tiết ở [§11](#11-kế-toán). Kế hoạch các bước sau và chia việc Hoàng / Hùng ở [`accountant-voucher.md`](./accountant-voucher.md) |
| — | Chi hàng loạt qua PayOS (10/12/2026) | ✅ fe-be PR #167 (migration 068). Bước K3: kế toán tick các lệnh chờ ở `/admin/withdrawals` → "Chi tất cả qua PayOS" (tối đa 30): xem trước lệnh nào gửi, lệnh nào bỏ qua và vì sao; số dư ví chi PayOS không đủ cho cả lô thì không gửi lệnh nào; gửi lần lượt bằng `sendPayout` sẵn có, mỗi lệnh một idempotency key. Bảng `PayoutBatches` (mã `LMB<yyMMdd>-<nn>`), `WithdrawalRequests.payoutMethod` / `payoutBatchId`; cron đối soát chỉ hỏi PayOS lệnh `payos`. Nội dung chuyển khoản `LMW<id> LEGALMATEVN`, người dùng thấy "Mã lệnh LMW…" trong lịch sử rút (web + app). Trang Lô chi + in bảng kê chi PDF để admin ký. Chi tiết ở [§3.3](#33-ví-và-tiền) "Chi hàng loạt" và [§11](#11-kế-toán). **Chưa ghi nhật ký thao tác**: thêm khi K2 vào `develop` |
| — | Quỹ khuyến mãi + chiến dịch voucher (10/12/2026) | ✅ fe-be PR #168 (migration 069). Bước V1: ví hệ thống `PROMOTION`; `PromotionFundings` (nạp qua PayOS, ghi chuyển khoản tay, chuyển từ doanh thu) và chuyển phần còn trống về doanh thu, trang `/admin/finance/promotion`; `VoucherCampaigns` (admin tạo / sửa / gửi duyệt, kế toán duyệt theo phần quỹ còn trống / từ chối / kết thúc sớm, cron kết thúc khi hết giờ / hết lượt), trang `/admin/vouchers`; 4 loại sổ cái mới; bất biến §6 cộng tiền nạp quỹ từ ngoài; các hàm ví cho V3 (`holdVoucherSubsidy`, `refundConsultation` + `subsidy`, `refundDisputedConsultation` + `paidAmount` / `discountAmount`, `consumeBudget` / `releaseBudget`, `computeVoucherDiscount`). Chi tiết ở [`accountant-voucher.md`](./accountant-voucher.md) § 0.3, B2. **Chưa ghi nhật ký thao tác**: thêm khi K2 vào `develop` |
| — | Nhật ký thao tác (10/12/2026) | ✅ fe-be PR #170 (migration 070). Bước K2: bảng `AuditLogs` chỉ ghi thêm (trigger chặn UPDATE / DELETE / TRUNCATE, `actorId` không có khoá ngoại, chụp vai / email / tên lúc thao tác), `AuditLogService.record(manager, …)` ghi trong cùng transaction, IP + user agent lấy qua `RequestOriginMiddleware` (AsyncLocalStorage). Ghi: điều chỉnh ví, xoá cưỡng bức, quyết định khiếu nại, đổi cài đặt nền tảng; lệnh rút (gửi PayOS, PayOS báo thành công / thất bại — vai `system`, chi tay, từ chối, in bảng kê); lô chi (tạo, in bảng kê); quỹ khuyến mãi (QR, huỷ QR, PayOS báo đã nạp, ghi tay, từ doanh thu, trả về doanh thu); chiến dịch voucher (tạo, sửa, gửi duyệt, duyệt, từ chối, kết thúc, tự kết thúc). Trang `/admin/audit-logs` (admin + kế toán; lọc người / thao tác / đối tượng / ngày; xuất Excel), nút **Lịch sử** ở mỗi lệnh rút. Chính sách bảo mật mục 5 thêm dòng nhật ký (giữ ≥ 10 năm, không ẩn danh hoá), `LEGAL_DOCUMENTS_VERSION` → 2026-12-10. Chi tiết § 11 "Nhật ký thao tác" |
| — | Ưu đãi phí luật sư mới (10/12/2026) | ✅ fe-be PR #171 (migration 071). Bước L1: cài đặt `newLawyerFeePercent` (7) + `newLawyerPromoHours` (72, 0 = tắt) ở `/admin/settings` (mục "Ưu đãi luật sư mới", không lớn hơn phí chuẩn). Lúc admin **duyệt hồ sơ lần đầu**, hồ sơ chép % và `newLawyerFeeEndsAt`; luật sư cũ không được tính lại. Lúc khách thuê (`createRequest`, đặt lịch lẫn tư vấn ngay) phiên chép % thấp hơn trong hai mức (`lawyer-fee.rules.ts`) và thêm `Consultations.standardFeePercent` (% chuẩn lúc thuê); thuê trước giờ hết thì giữ 7% dù phiên diễn ra sau. Ba mốc báo (chuông + push + email): chào mừng, còn 24 giờ (bỏ nếu ưu đãi ≤ 24 giờ), đã kết thúc; `NewLawyerFeeNoticeService` chạy mỗi phút, mỗi mốc một cột `…SentAt`. Web: thẻ đếm ngược trên mọi trang cổng luật sư (`GET /lawyers/me/fee`), "Bạn nhận được 465.000 ₫ (93%) đến 14:00 12/12, sau đó 450.000 ₫ (90%)" ở trang dịch vụ và form, nhãn "Phí 7% · ưu đãi thành viên mới" ở thu nhập và chi tiết phiên, ghi chú ở trang phiên của admin. App: thẻ đếm ngược ở màn Tổng quan, cùng các dòng trên, 3 thông báo. Điều khoản luật sư thêm câu về phí luật sư mới. Chi tiết `accountant-voucher.md` § B8 "Đã làm (L1)" |
| — | Phát voucher + Ví voucher (10/12/2026) | ✅ fe-be PR #172 (migration 072). Bước V2: bảng `UserVouchers` (mỗi khách tối đa 1 voucher / chiến dịch). Khách lưu mã ở "Ví voucher" (web `/vouchers` trong menu tài khoản, app: tab Tài khoản → Ví voucher), 3 tab Dùng được / Đã dùng / Hết hạn. Admin **phát voucher** cho chiến dịch đang chạy: mọi khách, khách đăng ký từ ngày X, khách chưa từng thuê, hoặc danh sách email; mỗi người nhận một thông báo `voucher_granted` (chuông + push), ghi nhật ký thao tác. Admin và kế toán xem **người nhận** của chiến dịch. Cron mỗi phút đổi voucher chưa dùng của chiến dịch đã hết thành `expired`. Chi tiết `accountant-voucher.md` § B4 "Đã làm (V2)" |
| — | Dùng voucher khi thuê (11/12/2026) | ✅ fe-be PR #173 (migration 073). Bước V3: `Consultations.userVoucherId` + `discountAmount` (số khách trả = `price − discountAmount`, không thêm cột), `Invoices.discountAmount` + `discountLabel`. Bước xác nhận thuê (web + app, đặt lịch và tư vấn ngay) hiện voucher dùng được kèm số giảm tính sẵn, tự chọn voucher giảm nhiều nhất, nhập mã tại chỗ; `GET /consultations/voucher-options`. Backend khoá voucher và tính lại số giảm, giữ tiền khách + phần quỹ khuyến mãi bù trong cùng transaction. Phiên bị hoàn thì voucher về lại ví (hoặc hết hạn nếu chiến dịch đã hết) và trả ngân sách; khiếu nại hoàn tối đa số đã trả; hoá đơn có dòng chiết khấu. Chi tiết `accountant-voucher.md` § B4 "Đã làm (V3)" |
| — | Chi tay theo lô (12/12/2026) | ✅ fe-be PR #179 (không migration). Bước K4: kế toán tick các lệnh chờ → "Chi tay theo lô" (`POST /admin/payout-batches/manual`): lệnh vào lô `manual` `open`, trạng thái `processing`, người rút không huỷ được, PayOS không đụng tới. Trang lô có file Excel chuyển khoản (tên IN HOA KHÔNG DẤU, nội dung `LMW<id> LEGALMATEVN`) và mã VietQR từng dòng sinh ở backend (thư viện `qrcode`, không gửi số TK ra ngoài). Kế toán đánh dấu từng dòng Đã chuyển (mã GD riêng hoặc mã chung của lô) / Thất bại (lý do, lệnh về hàng chờ), xác nhận nhiều lần tới khi hết dòng thì lô tự chốt; "Huỷ lô" khi chưa xác nhận dòng nào. Mọi bước ghi nhật ký thao tác. Chi tiết `accountant-voucher.md` § A4.2 "Đã làm (K4)" |
| — | Báo cáo khuyến mãi (12/12/2026) | ✅ fe-be PR #181 (không migration). Bước V4: trang `/admin/finance/voucher-report` (admin + kế toán) và `GET /admin/promotion-reports`: chi phí voucher (sổ cái quỹ, đã trừ hoàn) theo tháng / chiến dịch, cặp khách–luật sư từ 2 phiên voucher, phí đã miễn giảm theo tháng / chương trình; xuất Excel. Chi tiết `accountant-voucher.md` § B7 "Đã làm (V4)" |
| — | Báo chi thất bại + tổng lô (12/12/2026) | Người rút nhận thông báo `withdrawal_transfer_failed` (web, app, push) khi PayOS từ chối hoặc kế toán đánh dấu dòng chi tay thất bại. Bảng kê PDF và tổng trên trang lô chỉ cộng dòng đã chi / đang chi (`payoutCount` / `payoutAmount`), dòng không chi được vẫn liệt kê. Chi tiết `accountant-voucher.md` § A4.2 "Sau K4" |
| — | Dán văn bản dài vào trợ lý AI → trả lại thành chữ (17/12/2026) | ✅ fe-be PR #189 (chỉ frontend). Đoạn dán dài hơn 500 từ vẫn thành tệp "Văn bản đã dán.txt"; thẻ tệp đó (chỉ tệp sinh ra từ thao tác dán, không phải .txt tự tải lên) có nút "Chuyển thành văn bản": đưa nội dung về ô nhập đúng chỗ con trỏ, gỡ tệp. Ô nhập vẫn giới hạn 2000 từ: phần thừa cắt ở cuối đoạn dán (không đụng chữ người dùng đã gõ), báo "Đã bỏ N từ cuối…" kèm "Hoàn tác" (trả lại chữ cũ và tệp) cho tới lần gõ tiếp theo. Test `e2e/chat-paste-to-text.spec.ts`. |
| — | Tìm ngược ảnh ở câu hỏi nối tiếp (17/12/2026) | ✅ ai PR #87 (không đổi API). Trước đây ảnh của các tin nhắn cũ luôn được gửi kèm câu hỏi mới, nên từ ảnh thứ hai trong một cuộc trò chuyện bước tra ảnh (Cloud Vision) bị bỏ qua và câu trả lời mở đầu bằng ảnh cũ. Nay mỗi ảnh/tệp có nhãn "[ẢNH n — gửi kèm câu hỏi hiện tại / gửi ở tin nhắn trước]"; guard trả thêm `image_ref` (ảnh đang được hỏi, vd "ảnh thứ 3"); ảnh được tra là ảnh guard chỉ ra, không thì ảnh gửi kèm câu hỏi, không thì ảnh duy nhất. Guard: mở tiệm/kinh doanh món trong ảnh là LEGAL, lượt trước ngoài phạm vi không kéo theo; tên trên bảng tên/quân phục cán bộ không phải tên người trong vụ; ảnh mới không mang tên vụ của ảnh cũ. Câu trả lời không nói "không tìm được bằng hình ảnh". |
| — | Chương trình phí cho luật sư (11/12/2026) | ✅ fe-be PR #174 (migration 074). Bước L2: admin tạo chương trình phí nền tảng thấp hơn (`LawyerFeePromotions`) cho tất cả / theo lĩnh vực / danh sách email, có thời gian và số phiên tối đa mỗi luật sư; kế toán chỉ xem. Lúc thuê lấy % thấp nhất (không cộng dồn), chốt `Consultations.feePromotionId`; khoá dòng thành viên để không vượt suất. Luật sư được báo (chuông + push) khi vào, khi còn 24 giờ, khi bị kết thúc sớm; thẻ chương trình web + app. Chi tiết `accountant-voucher.md` § B8 "Đã làm (L2)" |

Việc đã hẹn cho các bước sau (chi tiết ở mục được dẫn):

- ✅ Bước 4c/6: `busy` không lưu mà suy ra từ phiên `in_progress` (6a,
  `LawyerPresenceService`); 4c dùng nó ở trang công khai, danh sách luật sư và
  điều kiện nhận yêu cầu tư vấn ngay.
- ✅ Bước 6a: xét vắng mặt lúc hết giờ phiên (§7) đã làm — phòng chat ghi
  `lawyer_joined` lần đầu luật sư mở phòng, cron `noShow` chạy trước bước nhắc
  nộp kết quả, huỷ phiên và hoàn 100%, `noShowCount + 1`.
- ✅ Thao tác của admin trên phiên quá giờ chưa có kết quả: đọc tin nhắn của
  phiên và "Huỷ và hoàn tiền cho khách" (§7, mục màn theo dõi phiên tư vấn).
- ✅ Bước 6a: tin nhắn người dùng ↔ luật sư được giữ khi một bên bị xoá
  (`Conversations` trỏ `Users`/`LawyerProfiles` bằng `ON DELETE RESTRICT`, không
  nằm trong `AccountPurgeService.anonymize`); phòng chat hiện "Tài khoản đã xoá"
  và khoá ô nhập, tài khoản bị khoá thì ghi "tạm thời không hoạt động" (§7).
  Thời hạn lưu tin nhắn đã chốt 3 năm và có cron xoá (§7).
- ✅ Bước 6b: gửi file đính kèm trong phòng chat (§3.2 `attachments[]`) đã làm —
  quyền xem theo cuộc trò chuyện chứ không theo người tải lên.
- ✅ Luật sư "huỷ cưỡng bức" lịch hẹn khi xoá khung giờ còn phiên bên trong
  (cách hệ thống tương tự làm, §3.1 mục khung giờ): `POST
  /lawyers/me/availabilities/:id/force-delete`, hộp thoại liệt kê lịch hẹn ở
  `/lawyer/schedule`.
- **Khi deploy**: đăng ký webhook nạp tiền với PayOS
  (`PAYMENT_WEBHOOK_BASE_URL` + `npm run payos:webhook -- <url>/payments/payos/webhook`).
  Chạy trên máy cá nhân thì cổng không gọi vào được, mà webhook chỉ rút ngắn
  thời gian tiền vào ví — trang kết quả hỏi lại cổng ngay khi người trả tiền
  quay về, và cron 5 phút quét lại — nên để tới lúc backend có URL công khai.
  Code phía nhận (route, kiểm chữ ký, chống trùng) đã xong từ bước 5.2.
- Mọi bảng mới trỏ tới `Users`/`LawyerProfiles`: quyết định là dữ liệu cá nhân
  (xoá trong `AccountPurgeService.anonymize`) hay bản ghi cần giữ
  (`ON DELETE RESTRICT`) (§7).

**Giao diện nhắn tin và gọi — nhánh `feat/messenger-ui`, đã xong.** Trang
`/messages` ba cột, thẻ file, dán ảnh, gửi nhiều file đã làm; năm việc dưới đây
cũng đã xong:

- ✅ **Chấm đỏ chưa đọc tắt ngay.** Chạm vào phòng là đọc nó: focus ô nhập hoặc
  cuộn tới tin mới nhất đều gọi `markRead` (`chat-panel.tsx`), và chấm ở danh
  sách lẫn badge trên header **tắt ngay** chứ không chờ máy chủ trả lời. Trạng
  thái lạc quan nằm ở `readThreads` trong `store/realtime-store.ts`: mỗi phòng
  vừa đọc ghi lại số tin đang che, `selectUnreadMessages` trừ đi phần đó nên
  một lượt `refreshUnread` đang bay về không bật lại badge. Che đến khi một lần
  tải danh sách trả về **con số khác** với con số đang che
  (`settleThreadRead`) — bằng 0 là máy chủ đã ghi nhận, khác 0 là tin mới đến
  sau và xứng đáng có chấm; bằng đúng con số cũ nghĩa là câu trả lời còn trên
  đường. Mỗi lần vuốt chỉ gửi một request nhờ nhớ đã đánh dấu tới tin nào.
- ✅ **Dòng xem trước của tin có file** đọc theo loại và số lượng ("Đã gửi 1
  ảnh", "Đã gửi 2 tệp") thay vì in tên file. Dựng ở backend
  (`consultation-messages/message-preview.ts`) nên hộp thư, dock sau này và mọi
  chỗ đọc cuộc trò chuyện đều dùng chung một câu; tin trộn ảnh với tài liệu thì
  gọi là "tệp" cho khỏi nói sai.
- ✅ **Nút ẩn/hiện cột thông tin bên phải** nằm ở cuối header phòng chat
  (`ChatPanel` nhận `headerAction`, trang phiên tư vấn không truyền gì). Lựa
  chọn nhớ trong localStorage (`messenger.details`), và vẫn ẩn sẵn dưới màn
  `xl` — nút cũng chỉ hiện từ `xl` trở lên vì dưới đó không có cột để ẩn.
- ✅ **Dock chat nổi ở mọi trang** (`components/messenger/chat-dock.tsx`): nút
  tròn góc phải dưới kèm số tin chưa đọc, mở cửa sổ 340×460 đi đúng đường
  danh sách → chọn người → nhắn, dùng lại nguyên `MessengerThreads` (prop
  `onPick` mở phòng tại chỗ thay vì đổi URL) và `ChatPanel fill`, nên phòng
  trong dock giống hệt phòng trang lớn. Ba nút ở thanh trên: mở trang lớn, thu
  nhỏ (giữ phòng đang xem), đóng (lần mở sau quay về danh sách). Phòng đang xem
  nằm ở `store/chat-dock-store.ts` chứ không nằm trong URL — vừa để dock không
  kéo người đọc đi đâu, vừa để chuyển trang không mất chỗ. Mobile là sheet toàn
  màn (nút mở trang lớn và thu nhỏ ẩn đi vì thừa). Gắn ở `SiteShell` và layout
  khu luật sư, **trừ** chính trang `/messages` và `/lawyer/messages` (đó là bản
  lớn của nó) và trừ `/assistant`. Chỗ ngồi với trợ lý AI: hai nút tròn xếp dọc
  cùng góc phải dưới, chat nằm trên AI (luật sư không có nút AI nên dock hạ
  xuống sát đáy); **ô chat mở ra bên trái cột nút chứ không đè lên trên**, căn
  cùng mép dưới với nút — panel của trợ lý AI cũng dời về đúng chỗ ngồi đó
  (`chat-widget.tsx`) nên hai ô trùng khít nhau. Hai ô dùng chung một chỗ nên
  mở cái này thì cái kia thu lại (dock gọi `chatWidget.close()`, và dock tự thu
  khi thấy widget mở).
- ✅ **Cuộc gọi mở cửa sổ riêng** (`app/call/[slug]`, `lib/call-window.ts`):
  route không header/footer, `window.open` 960×640 đặt tên theo cuộc trò
  chuyện nên bấm gọi lần nữa là nâng đúng cửa sổ đang mở chứ không mở cái thứ
  hai; popup bị chặn thì rơi về tab mới, chặn nốt thì đi thẳng trong trang
  hiện tại. Video người kia chiếm cả khung, mình nằm góc dưới phải, người kia
  không bật camera thì hiện avatar + tên + trạng thái. Hình người kia hiện đủ
  khung (`fit: "contain"`: điện thoại cầm dọc gửi hình dọc, phủ kín cửa sổ
  ngang thì mất đầu), phần trống là chính hình đó phóng to và làm mờ (một
  `<video>` thường chạy cùng track); nhấn đúp để phủ kín cửa sổ. Người kia tắt
  micro thì hiện biểu tượng micro gạch cạnh tên (`user-unpublished` audio khi
  app tắt micro, `user-info-updated` khi web tắt). **Media chỉ còn ở cửa
  sổ**: `use-call.ts` nay chỉ cửa sổ dùng, phòng chat không chạm micro nữa —
  nút gọi mở cửa sổ, thanh cuộc gọi trong phòng chỉ còn "mở cửa sổ" và "cúp
  máy / từ chối" (hai việc này không cần micro).
  - **Chuông ở mọi trang** (`components/consultation/call-ringer.tsx`, gắn ở
    root layout cạnh `RealtimeEffect`, trừ chính `/call/`): hỏi
    `GET /conversations/current-call` — endpoint mới trả cuộc gọi đang mở của
    *người* chứ không của *phòng*, vì chuông phải tới được người đang ở bất kỳ
    trang nào. Nhận máy mở cửa sổ ngay trong cú bấm (mở sau một `await` là bị
    chặn), chính cửa sổ mới là bên bắt máy; từ chối thì gọi thẳng `call/end`.
  - **Đóng cửa sổ là cúp máy**: `pagehide` gửi `call/end` bằng `fetch` kèm
    `keepalive` (trang đang đóng không kịp `await`). Cron dọn cuộc treo vẫn là
    lưới cuối.
  - **Cửa sổ báo ngược về trang** (`lib/call-broadcast.ts`, `BroadcastChannel`,
    không mang dữ liệu y như hint của Agora): không ai gửi hint cho chính mình,
    nên nếu không có cái này thì phòng vừa bấm gọi sẽ còn hiện nút gọi tới tận
    vòng poll sau. Cửa sổ báo "hỏi lại", mọi tab đang mở `requestSync`.

**Dọn nốt sau nhánh `feat/messenger-ui` — nhánh
`fix/messenger-followups`, đã xong.** Hai chỗ còn sót lại từ lúc tách
phòng chat ra khỏi trang phiên tư vấn:

- ✅ **Chuông dẫn thẳng vào phòng.** `new_message` và `call_missed` mang thêm
  `conversationSlug`, nên bấm thông báo là mở `/messages/:slug` (hoặc
  `/lawyer/messages/:slug`) chứ không dừng ở trang phiên — trang đó giờ chỉ còn
  thẻ dẫn sang phòng, nên trước đây phải bấm hai lần. `consultationSlug` vẫn
  giữ: thông báo cũ trong DB không có trường mới nên rơi về trang phiên như cũ.
  Cuộc gọi nhỡ đọc slug ngay lúc đóng cuộc gọi (`conversationSlug` trong
  `ConsultationCallService`) vì cron dọn cuộc treo nạp phiên không kèm cuộc
  trò chuyện.
- ✅ **Menu trái của luật sư đếm tin chưa đọc** như menu tài khoản bên khách:
  mục "Tin nhắn" mang badge lấy từ `selectUnreadMessages`, cùng con số với dock
  và tắt ngay khi đọc phòng (trạng thái lạc quan ở `readThreads`).

**Tính năng chat kiểu messenger — nhánh `feat/chat-messenger-features`, đã
xong (web và mobile).** Không có migration: mọi trường mới nằm trên document
Mongo `consultation_messages` (§3.2).

- ✅ **Nút gọi thoại và gọi video luôn ở header**, bên phải tên người kia.
  Trước đây `CallHeaderButtons` (web và app) không vẽ gì khi `canCall = false`,
  nên ngoài lúc phiên gói gọi đang diễn ra người dùng không thấy nút nào. Nay
  nút luôn hiện (trừ khi đang có cuộc gọi, lúc đó là thanh cuộc gọi), mờ đi khi
  không gọi được, bấm thì báo đúng lý do theo `callBlockedReason`
  (`not_a_call_service` → "Gói tư vấn này chỉ có nhắn tin…", `not_in_progress`,
  `calls_unavailable`). Quy tắc gọi ở backend giữ nguyên: chỉ phiên
  `in_progress` thuê kênh `call`.
- ✅ **Trả lời tin nhắn**: `replyToId` trên cả tin chữ, file và tin thoại; backend
  kiểm tin gốc cùng cuộc trò chuyện (khác phòng là 404, không nói gì về phòng
  khác) và chụp lại `replyTo` (160 ký tự đầu). Bấm trích dẫn thì cuộn về tin
  gốc (web nạp thêm tối đa 5 trang cũ nếu cần). Web: nút trên thanh thao tác
  khi rê chuột; app: nhấn giữ → "Trả lời", hoặc vuốt tin sang phải.
- ✅ **Thả cảm xúc** từ bộ cố định 👍 ❤️ 😂 😮 😢 🙏, mỗi người một cảm xúc mỗi tin
  (chọn cái khác là thay, chọn lại là gỡ): `PUT/DELETE
  /conversations/:slug/messages/:id/reaction`. Thả được cả sau khi phiên đã
  xong — nó không nói gì mới nên quy tắc đóng ô nhập không áp dụng.
- ✅ **Thu hồi tin nhắn của chính mình** trong 24 giờ
  (`POST …/messages/:id/recall`, `RECALL_WINDOW_HOURS`): hai bên chỉ thấy "Tin
  nhắn đã được thu hồi", file ngừng phục vụ ngay cả với link vừa phát, trích
  dẫn của nó cũng ẩn nội dung, hộp thư xem trước đổi theo. **Document giữ
  nguyên nội dung và file** vì là bằng chứng tranh chấp (§7): transcript admin
  vẫn đọc bản gốc, kèm dòng "Người gửi đã thu hồi lúc …".
- ✅ **Tin nhắn thoại**: `POST …/messages/voice` (một file + `durationMs` ≤ 5
  phút), kiểm magic bytes bằng `detectAudioMimeType` riêng (WebM, Ogg, MP4/M4A,
  WAV, MP3) — `detectMimeType` của giấy tờ và chat không nhận âm thanh. Web ghi
  bằng `MediaRecorder` (ưu tiên AAC/MP4 để iPhone phát được, rơi về WebM/Opus),
  app ghi M4A/AAC bằng gói `record`, phát bằng `audioplayers`. Route file trả
  `Range`/206 vì Safari và AVPlayer chỉ phát âm thanh khi server trả được byte
  range.
- ✅ **Nói để nhập chữ** dùng đúng cơ chế của trợ lý AI: web tách thành hook
  chung `hooks/use-voice-input.ts` (Web Speech API) cho cả `chat-interface.tsx`
  và phòng chat; app tách `DictationMixin` (`widgets/ui/dictation.dart`) cho cả
  ô hỏi AI và ô nhắn tin.
- ✅ **Biểu tượng cảm xúc trong ô nhập**: lưới dựng sẵn (~90 emoji, cùng danh
  sách ở web và app), chèn đúng chỗ con trỏ — không thêm gói picker.
- ✅ **"Đã xem / Đã gửi"** dưới tin mới nhất của mình (từ `readAt` có sẵn),
  **dòng ngăn ngày** (Hôm nay / Hôm qua / ngày), **sao chép** nội dung tin.
- ⏭️ **Đang soạn tin (typing)**: bỏ qua. Theo thiết kế hint (§4), Agora chỉ gõ
  cửa còn nội dung luôn lấy từ backend; "đang soạn" là trạng thái thoáng qua
  theo từng phím, muốn đúng thiết kế phải ghi xuống backend mỗi vài giây (Mongo
  chạy một node, không có Redis) rồi gửi hint, và khi tắt Agora thì nhịp poll
  3 giây đã trễ hơn chính cái nó muốn báo. Làm sau nếu có kênh tạm thời riêng.
- **Đồng bộ chỉnh sửa trên tin cũ.** Phòng refetch trang mới nhất sau mỗi hint,
  nhưng trước đây giữ nguyên object của tin đã thấy (để ảnh không nháy) nên
  `readAt`, cảm xúc, thu hồi không bao giờ hiện ra. Nay so `changedAt` (trường
  mới, đổi khi gửi/đọc/thả cảm xúc/thu hồi; không dùng `updatedAt` vì worker
  hint bump nó mỗi lần gửi): khác thì lấy bản mới nhưng giữ link file cũ. Tin
  nằm trên trang mới nhất (đã cuộn lên) thì hỏi thêm
  `GET …/messages/changes?since=<changedAt mới nhất đang giữ>`. Cảm xúc và thu
  hồi đánh thức bên kia bằng cách **nạp lại hint của chính tin đó**
  (`notify = freshNotify(targetUserId)`, `targetUserId` là người không thao
  tác — có khi là người gửi tin), nên vẫn là một document, không thêm bảng.

Theo đúng convention hiện có của `backend/`: bảng PascalCase số nhiều, `id`
integer tự tăng, cột `slug` uuid cho những gì lộ ra URL, cột camelCase, enum là
Postgres enum, migration SQL viết tay đánh số tiếp từ `1700000000029`, tin nhắn
lưu MongoDB.

## 1. Quyết định đã chốt

| Tham số | Giá trị mặc định | Ghi chú |
|---|---|---|
| Phí nền tảng | 10% | Admin chỉnh được; chốt cứng vào từng phiên lúc thuê |
| Đặt lịch hẹn | Có ngay từ bản đầu | Luật sư mở khung giờ rảnh, user chọn giờ |
| Tư vấn ngay | Có ngay từ bản đầu | Luật sư bật "Sẵn sàng tư vấn ngay", user chat/gọi liền |
| Hạn luật sư trả lời (đặt lịch) | 24 giờ | Hoặc tới giờ bắt đầu phiên nếu sớm hơn |
| Hạn luật sư trả lời (tư vấn ngay) | 2 phút | Hết hạn thì huỷ và hoàn 100% |
| Huỷ phiên đặt lịch | Chậm nhất 30 phút trước giờ hẹn | Hoàn 100%; sau mốc này không huỷ được |
| Huỷ phiên tư vấn ngay | Chỉ khi luật sư chưa nhận | Hoàn 100% |
| Thu nhập luật sư chờ | 72 giờ | Hạn để user khiếu nại; sau đó mới rút được |
| Bước lịch | 30 phút | Thời lượng dịch vụ là bội số của 30 |
| Nhắc lịch | 10 phút trước giờ hẹn | Cho cả hai bên |
| Mở lịch tối đa | 14 ngày tới | |
| Vào phòng sớm | 5 phút trước giờ hẹn | `joinEarlyMinutes`. Nhắn tin được từ mốc này (gửi trước hợp đồng, bối cảnh) cho tới khi phòng đóng |
| Luật sư vắng mặt | 10 phút sau `startAt` | `noShowCancelMinutes`. Luật sư chưa nhắn tin hay gọi cho khách (gọi đi hoặc nghe máy) tới mốc này thì khách được huỷ và hoàn 100%, tính là một lần vắng mặt; luật sư được nhắc trước 5 phút (§4 "Vắng mặt") |
| Ân hạn sau giờ kết thúc | 5 phút sau `endAt` | `roomGraceMinutes`. Phòng còn mở để nói nốt; hết mốc này thì đóng nhắn tin và gọi (cuộc gọi đang diễn ra bị ngắt), luật sư vẫn nộp kết quả được (§4 "Kết thúc") |
| Thời hạn lưu tin nhắn | 3 năm (1095 ngày) sau khi tin nhắn được gửi | `MESSAGE_RETENTION_DAYS`; cron 3 giờ sáng xoá nội dung quá hạn, giữ lại cuộc trò chuyện và phiên tư vấn (§7) |

Tất cả nằm trong bảng `PlatformSettings` để admin chỉnh.

## 2. Ý tưởng chính

1. **Luật sư là một `User` có `role = lawyer`** kèm `LawyerProfiles` (1-1). Dùng
   lại toàn bộ đăng nhập, JWT, avatar, quên mật khẩu.
   **Mỗi vai trò một cổng riêng, không chồng chéo** (giống hệ thống tương tự: bác sĩ dùng
   `clinic_portal` và API đăng nhập riêng): khách hàng đăng nhập ở `/login`
   và dùng trang công khai; luật sư ở `/lawyer/login`, `/lawyer/register` rồi
   làm việc trong `/lawyer` (menu trái như admin); admin ở `/admin/login`.
   `POST /auth/login` nhận `portal` (= role của trang): tài khoản khác vai trò
   bị từ chối 403 kèm `accountRole` để giao diện dẫn sang đúng trang (không
   gửi `portal` thì không kiểm tra, cho script API). Trang tài khoản
   (`/profile`) và ví (`/wallet`) chỉ cho khách hàng; luật sư có
   `/lawyer/account`, `/lawyer/wallet`, admin có `/admin/account`. Trang công
   khai là giao diện của khách hàng và khách vãng lai: luật sư hay admin đang
   đăng nhập mà mở bất kỳ trang nào trong đó (gõ địa chỉ, link cũ, mở lại
   trình duyệt khi token còn hạn) đều bị đẩy về khu của mình — sang đúng trang
   tương ứng nếu khu đó có (`/wallet` → `/lawyer/wallet`, `/consultations/:slug`
   → `/lawyer/consultations/:slug`, `/profile` → `/lawyer/account` hoặc
   `/admin/account`…), còn lại về trang chủ của khu (`ownAreaPathFor` trong
   `frontend/lib/portal.ts`, chặn ở `SiteShell`). Trang đăng nhập nào cũng vậy:
   đã đăng nhập thì về khu của mình, muốn đổi tài khoản thì đăng xuất trước.
   Luật sư xem trang của mình bằng nút "Xem
   trang công khai" ở trang Dịch vụ: `/lawyer/preview`
   (`GET /lawyers/me/preview`) dựng lại trang đúng như khách hàng thấy, ngoài
   khung menu, chỉ có nút thoát, được cả khi hồ sơ chưa duyệt.
2. **Hai loại trạng thái tách biệt** (tài liệu mục 3.3): trạng thái tài khoản là
   `Users.isActive` có sẵn; trạng thái kiểm duyệt là
   `LawyerProfiles.verificationStatus`.
3. **Phiên tư vấn có hai trục trạng thái**: `status` (diễn biến nghiệp vụ) và
   `settlementStatus` (tiền đang ở đâu). Mỗi trục ít trạng thái, dễ kiểm soát.
4. **Chốt giá lúc thuê**: phiên lưu lại giá, thời lượng, % phí, phí, thu nhập
   luật sư. Luật sư đổi giá sau đó không ảnh hưởng phiên cũ.
5. **Tiền đi qua ví hệ thống**: `ESCROW` giữ tiền của phiên chưa xong,
   `PLATFORM_REVENUE` nhận phí. Mọi biến động là chuyển tiền giữa hai ví, ghi
   sổ cái có số dư trước/sau.
6. **Database tự chặn những lỗi nguy hiểm nhất**: trùng lịch (ràng buộc
   `EXCLUDE`), trả/hoàn tiền hai lần (`idempotencyKey` unique). Không chỉ dựa
   vào kiểm tra trong code, vì hai request đồng thời có thể cùng lọt qua.
7. **Phiên chỉ hoàn thành khi luật sư nộp "Kết quả tư vấn"** (tóm tắt, căn cứ
   pháp lý, khuyến nghị). User có tài liệu để giữ, admin có căn cứ khi tranh
   chấp.
8. **Mọi hạn chót được kiểm tra ở cả hai nơi**: handler từ chối thao tác quá
   hạn (vd: luật sư bấm nhận sau `respondBy`), còn cron mỗi phút dọn các phiên
   quá hạn. Cron chậm vài chục giây cũng không gây sai.

Nhiều quy tắc vận hành (huỷ trước 30 phút, nhắc trước 10 phút, bước lịch 30
phút, tư vấn ngay theo trạng thái sẵn sàng, nhật ký sự kiện phiên, ví giữ tiền
trung gian, bắt buộc kết quả tư vấn mới kết thúc phiên) được tham khảo từ một
nền tảng khám bệnh từ xa đang vận hành, có điều chỉnh cho LegalMateVN.

## 3. Mô hình dữ liệu

### 3.1. Luật sư, dịch vụ, lịch làm việc

```mermaid
erDiagram
  Users ||--o| LawyerProfiles : "là luật sư"
  LawyerProfiles ||--o{ LawyerExperiences : "học vấn, công tác"
  LawyerProfiles ||--o{ LawyerDocuments : "giấy tờ"
  LawyerProfiles ||--o{ LawyerVerificationRequests : "lần gửi duyệt"
  LawyerProfiles ||--o{ LawyerPracticeAreas : "hành nghề"
  PracticeAreas ||--o{ LawyerPracticeAreas : "gồm"
  LawyerProfiles ||--o{ LawyerServices : "cung cấp"
  PracticeAreas ||--o{ LawyerServices : "thuộc"
  LawyerProfiles ||--o{ LawyerAvailabilities : "mở lịch"
  Users ||--o{ Notifications : "nhận"

  LawyerProfiles {
    int id PK
    int userId FK, UK
    uuid slug UK
    text bio
    int yearsOfExperience
    string licenseNumber
    string barAssociation
    string lawFirm
    string province
    enum verificationStatus "draft / pending / approved / rejected"
    text rejectionReason
    timestamptz submittedAt
    timestamptz approvedAt
    numeric newLawyerFeePercent "ưu đãi luật sư mới, chép lúc duyệt (L1)"
    timestamptz newLawyerFeeEndsAt
    timestamptz newLawyerFeeStartedSentAt
    timestamptz newLawyerFeeEndingSentAt
    timestamptz newLawyerFeeEndedSentAt
    enum availabilityStatus "offline / online / available_now / busy"
    timestamptz lastSeenAt
    bool isAcceptingRequests
    numeric avgRating
    int reviewCount
    int completedCount
    int cancelCount
    int noShowCount
  }
  LawyerExperiences {
    int id PK
    int lawyerProfileId FK
    enum type "education / work"
    string title
    string organization
    string address "nơi công tác, bắt buộc nếu đang công tác"
    enum status "active / pending / superseded"
    int proposedByRequestId FK
    int supersededByRequestId FK
    date fromDate
    date toDate
  }
  LawyerDocuments {
    int id PK
    int lawyerProfileId FK
    enum type "license / bar_card / id_card / other"
    string objectKey "MinIO lawyer-docs/"
    string fileName
    string mimeType
    int size
  }
  LawyerVerificationRequests {
    int id PK
    int lawyerProfileId FK
    jsonb snapshot
    enum status "pending / approved / rejected"
    text reason
    int reviewedById FK
    timestamptz submittedAt
    timestamptz reviewedAt
  }
  PracticeAreas {
    int id PK
    string name UK
    string nameEn
    string slug UK
    text description
    int sortOrder
    bool isActive
  }
  LawyerPracticeAreas {
    int lawyerProfileId PK, FK
    int practiceAreaId PK, FK
  }
  LawyerServices {
    int id PK
    int lawyerProfileId FK
    int practiceAreaId FK
    string name
    text description
    bool allowsCall "cho phép thuê dạng gọi điện"
    int durationMinutes "bội số của 30"
    bigint price "VND"
    bool allowScheduled
    bool allowInstant
    bool isActive
  }
  LawyerAvailabilities {
    int id PK
    int lawyerProfileId FK
    timestamptz startAt
    timestamptz endAt
    bool isHidden
  }
  Notifications {
    int id PK
    int userId FK
    string type
    jsonb data
    timestamptz readAt
  }
```

- `LawyerVerificationRequests`: mỗi lần gửi duyệt là một dòng, lưu `snapshot`
  hồ sơ lúc gửi; admin xem được lịch sử. Mỗi hồ sơ có tối đa một yêu cầu
  `pending` (unique index một phần).
- Thông tin hành nghề (`licenseNumber`, `barAssociation`, giấy tờ) bị khoá sau
  khi được duyệt: bản đầu chặn sửa và yêu cầu liên hệ admin. Luồng "gửi duyệt
  lại thông tin hành nghề trong khi hồ sơ cũ vẫn hiển thị" để giai đoạn sau.
- `licenseNumber` unique trên các giá trị khác null (unique index một phần).
- `LawyerDocuments`: chỉ admin và chính luật sư đó xem được file.
- `Notifications` chỉ lưu `type` + `data` (tham số như lý do từ chối), không lưu
  sẵn tiêu đề/nội dung: lúc hệ thống tạo thông báo chưa biết người nhận dùng
  ngôn ngữ nào, nên frontend tự dựng câu chữ theo `type` từ bản dịch của nó.
- `availabilityStatus`: luật sư tự bật/tắt `available_now`. Hệ thống tự chuyển
  `busy` khi có phiên đang diễn ra, và `offline` khi mất kết nối socket quá 2
  phút (`lastSeenAt`).
- `LawyerAvailabilities` là khung giờ rảnh luật sư mở, không cắt slot sẵn.
  Frontend tính giờ còn trống = khung giờ rảnh trừ các phiên đã đặt, theo bước
  30 phút. Cách này hợp với dịch vụ dài 30/60/90 phút hơn là cắt slot cố định.
- Luật sư quản lý dịch vụ và lịch rảnh ở mọi trạng thái kiểm duyệt (hồ sơ nháp
  chuẩn bị trước được), nhưng người dùng chỉ thấy khi hồ sơ đã duyệt.
- **Gói dịch vụ quyết định có gọi điện hay không.** `LawyerServices` chỉ có cờ
  `allowsCall`. Nhắn tin không cần cờ nào vì **mọi phiên đều có phòng chat**
  (§3.2) — luật sư không có gì để tắt ở đó. Thuê gói có `allowsCall` thì phiên
  có gọi (`Consultations.channel = call`), không thì chỉ nhắn tin (`chat`);
  `channel` ghi lại điều đó lúc thuê, gói đổi cờ sau cũng không ảnh hưởng phiên
  đã đặt. Khách **không** chọn hình thức: muốn chỉ nhắn tin thì không gọi là
  được (Hoàng, 2026-11-26 — trước đó lúc đặt có hai lựa chọn "chỉ nhắn tin" /
  "nhắn tin + gọi điện", thừa và khó hiểu). `channel` trong body của
  `POST /consultations` và `/consultations/instant` vẫn nhận nhưng bỏ qua, để
  bản app cũ còn gửi nó vẫn đặt được. Luật sư chỉ tạo **một** gói cho mỗi loại
  việc và vẫn giữ quyền không nhận gọi điện (tắt cờ). Bản đầu `channel` nằm
  trên gói (`chat`/`call`) — migration 049 chuyển sang cờ, gói cũ bán dạng gọi
  thì thành `allowsCall = true`. Vì vậy mọi chỗ đọc gói dịch vụ qua API công
  khai đều lấy `allowsCall` chứ không còn `channel`: công cụ xem hồ sơ của trợ
  lý AI (`lawyer_directory_client` ở repo `ai`) và bản nháp đặt lịch 9c
  (`allows_call` → `ChatBookingDraft.allowsCall`, thẻ hiện "chỉ nhắn tin" /
  "nhắn tin + gọi điện" theo gói).
- Dịch vụ (`LawyerServices`): lĩnh vực phải là một lĩnh vực hành nghề của luật
  sư; giá trong `[minServicePrice, maxServicePrice]`, thời lượng là bội số của
  `slotStepMinutes` (tối đa 240 phút), phải bật ít nhất một trong đặt lịch /
  tư vấn ngay. Các điều kiện này chỉ áp cho dịch vụ đang bật: admin đổi khoảng
  giá sau đó thì luật sư vẫn tắt được dịch vụ cũ. Tối đa 20 dịch vụ. Chỉ xoá
  được dịch vụ chưa có lượt đặt (`Consultations` trỏ tới bằng
  `ON DELETE RESTRICT`); đã có lượt đặt thì tắt (`isActive = false`).
- Khung giờ: hai đầu nằm trên lưới `slotStepMinutes` tính từ epoch (giống
  bảng đặt lịch), kết thúc sau hiện tại và không quá `scheduleHorizonDays` ngày
  tới; được bắt đầu trong quá khứ (mở nốt phần còn lại của hôm nay). Thêm nhiều
  khung một lần (cùng giờ cho các ngày đã chọn), lưu tất cả hoặc không; trùng
  nhau thì `EX_LawyerAvailabilities_no_overlap` từ chối (409). Xoá khung giờ
  còn phiên đặt lịch đang sống bên trong: `DELETE` bị chặn (409); luật sư
  "huỷ cưỡng bức" bằng `POST /lawyers/me/availabilities/:id/force-delete`
  (giống hệ thống tương tự cho bác sĩ huỷ lịch hẹn khi xoá lịch làm việc), bắt buộc lý do
  gửi cho khách. Huỷ cưỡng bức **không cho thêm quyền** so với thao tác từng
  phiên: yêu cầu chưa trả lời (trước `respondBy`) thì từ chối, lịch đã nhận
  còn trước mốc `cancelCutoffMinutes` thì huỷ và tính `cancelCount`; mỗi
  khách được hoàn 100% và nhận thông báo kèm lý do. Còn phiên nào đã bắt đầu,
  đã quá mốc huỷ, hoặc yêu cầu đã quá `respondBy` (sắp bị cron cho hết hạn) thì
  409 và không đổi gì. Tất cả trong một transaction giữ khoá dòng khung giờ
  (bước đặt lịch đọc khung giờ `FOR SHARE`), nên không có lịch mới lọt vào
  giữa chừng. `GET /lawyers/me/availabilities` trả từng lịch hẹn trong khung
  (`slug`, `status`, `withdrawable`) để giao diện liệt kê và khoá nút xác nhận
  khi có phiên không huỷ được.
- Tìm kiếm (`GET /lawyers`): `search` theo tên (không dấu), `province` khớp
  chính xác giá trị trong `GET /lawyers/provinces` (tỉnh đang là chữ tự nhập
  trên hồ sơ), `minPrice`/`maxPrice` = có ít nhất một dịch vụ đang bật trong
  khoảng, `minRating`, `sort` theo đánh giá / số đánh giá / kinh nghiệm / giá
  thấp nhất. Thẻ luật sư trả kèm `priceFrom` (dịch vụ đang bật rẻ nhất).
- `PracticeAreas` cũng là đầu vào cho bước 9: AI gợi ý luật sư cùng lĩnh vực
  khi không trả lời được.
- `Users`: thêm giá trị `lawyer` vào enum `Role`; thêm `deletedAt`, `deletedById`,
  `deletionReason`, `deletionNote`, `anonymizedAt` cho xoá tài khoản,
  `dateOfBirth` cho phép null (xem §7).

### 3.2. Phiên tư vấn, nhắn tin, đánh giá

```mermaid
erDiagram
  Users ||--o{ Consultations : "thuê"
  LawyerProfiles ||--o{ Consultations : "nhận"
  LawyerServices ||--o{ Consultations : "theo dịch vụ"
  Users ||--o{ Conversations : "tham gia"
  LawyerProfiles ||--o{ Conversations : "tham gia"
  Conversations ||--o{ Consultations : "gom theo cặp"
  Users ||--o{ RealtimeDevices : "tab đang mở"
  Consultations ||--o{ ConsultationEvents : "nhật ký"
  Consultations ||--o| Reviews : "được đánh giá"
  Consultations ||--o{ Reports : "báo cáo, tranh chấp"
  Consultations ||--o{ ConsultationCallSessions : "cuộc gọi"

  Consultations {
    int id PK
    uuid slug UK
    int userId FK
    int lawyerProfileId FK
    int serviceId FK
    int conversationId FK
    enum mode "scheduled / instant"
    enum channel "chat / call"
    timestamptz startAt
    timestamptz endAt
    timestamptz respondBy
    text problemDescription
    string serviceName "chốt lúc thuê"
    bigint price "chốt lúc thuê"
    numeric platformFeePercent "chốt lúc thuê"
    numeric standardFeePercent "phí chuẩn lúc thuê (L1)"
    bigint platformFee
    bigint lawyerEarning
    enum status
    enum settlementStatus
    timestamptz settleAt "completedAt + 72h"
    text summary
    text legalBasis
    text recommendations
    timestamptz summarySubmittedAt
    int cancelledById FK
    text cancelReason
    timestamptz completedAt
    timestamptz statusChangedAt "lần đổi trạng thái gần nhất"
  }
  ConsultationEvents {
    int id PK
    int consultationId FK
    string type
    int actorId FK
    jsonb metadata
    timestamptz createdAt
  }
  Conversations {
    int id PK
    uuid slug UK
    int userId FK
    int lawyerProfileId FK
    timestamptz lastMessageAt
  }
  RealtimeDevices {
    int id PK
    int userId FK
    uuid deviceId UK
    timestamptz lastSeenAt
    timestamptz createdAt
  }
  Reviews {
    int id PK
    int consultationId FK, UK
    int userId FK
    int lawyerProfileId FK
    smallint rating "1 đến 5"
    text comment
    bool isAnonymous
    bool isHidden
  }
  Reports {
    int id PK
    int reporterId FK
    int lawyerProfileId FK
    int consultationId FK
    enum category "misconduct / quality / dispute_refund / other"
    text description
    enum status "open / reviewing / resolved / dismissed"
    text adminNote
    int resolvedById FK
  }
  ConsultationCallSessions {
    int id PK
    int consultationId FK
    uuid roomId UK "tên channel Agora RTC"
    int startedById "người bấm gọi"
    timestamptz startedAt
    timestamptz answeredAt "null khi không ai bắt"
    int endedById "null khi cron đóng"
    timestamptz endedAt
    enum endReason "hung_up / declined / cancelled / no_answer / session_ended"
    int durationSeconds "answeredAt đến endedAt, 0 khi không ai bắt"
  }
```

**Chống trùng lịch bằng database** (cần `CREATE EXTENSION btree_gist`):

```sql
ALTER TABLE "Consultations" ADD CONSTRAINT "EX_Consultations_lawyer_time"
  EXCLUDE USING gist ("lawyerProfileId" WITH =, tstzrange("startAt", "endAt") WITH &&)
  WHERE ("status" IN ('requested', 'confirmed', 'in_progress'));

ALTER TABLE "Consultations" ADD CONSTRAINT "EX_Consultations_user_time"
  EXCLUDE USING gist ("userId" WITH =, tstzrange("startAt", "endAt") WITH &&)
  WHERE ("status" IN ('requested', 'confirmed', 'in_progress'));
```

Hai user bấm đặt cùng một giờ của cùng luật sư cùng lúc thì chỉ một người
thành công. Phiên tư vấn ngay cũng chiếm khoảng thời gian của nó nên không thể
chồng lên phiên đã đặt lịch. Ngoài ra, code kiểm tra giờ đặt nằm trọn trong một
`LawyerAvailabilities` không bị ẩn (chỉ áp dụng cho phiên đặt lịch).

- `Conversations`: unique theo cặp (`userId`, `lawyerProfileId`), giữ qua nhiều
  phiên. Ngoài giờ phiên thì chỉ đọc lại lịch sử.
- `ConsultationEvents`: ghi một lần, không sửa. Loại sự kiện: `status_changed`,
  `user_joined`, `lawyer_joined`, `user_left`, `lawyer_left`, `call_started`,
  `call_answered`, `call_ended` (metadata `{ endReason, durationSeconds }`),
  `summary_submitted`, `reminder_sent`. Dùng để xét vắng mặt và làm bằng chứng
  khi tranh chấp. `type` là varchar nên bước sau thêm loại mới không cần
  migration.
- `ConsultationCallSessions` (bước 8, §4 mục gọi điện): một dòng cho mỗi cuộc
  gọi của phiên, kể cả cuộc không ai bắt. `consultationId` là
  `ON DELETE CASCADE` như `ConsultationEvents`; `startedById` / `endedById` là
  int thường không FK (giống `ConsultationEvents.actorId`) nên bảng không vướng
  quy tắc xoá tài khoản ở §7. Một phiên tối đa một cuộc gọi đang mở, chốt bằng
  unique index một phần `WHERE "endedAt" IS NULL`: hai bên bấm gọi cùng lúc thì
  người sau đọc lại cuộc của người trước và thành người bắt máy.
- `Reports` (bước 7b, `ReportService`, migration 044): luôn gắn với một phiên
  của chính người gửi (chỉ ai đã làm việc với luật sư mới báo cáo được), không
  báo cáo được phiên còn `requested` hoặc `expired`. Mỗi phiên tối đa một báo
  cáo đang mở cho mỗi loại, và một khiếu nại (`dispute_refund`) duy nhất (unique
  index một phần). Báo cáo thường chỉ admin và người gửi thấy; khiếu nại thì
  luật sư thấy nội dung và kết quả. Admin: `open` → `reviewing` ("Nhận xử lý")
  → `resolved` / `dismissed`, bắt buộc ghi phản hồi.
- `Reviews` (bước 7a, `ReviewService`): chỉ khách của phiên, khi phiên đã
  `completed` (hoặc `disputed`); mỗi phiên một đánh giá
  (`POST /consultations/:slug/review`), khách sửa được (`PATCH`, giống hệ thống tương tự),
  1–5 sao, nhận xét tuỳ chọn tối đa 1000 ký tự, `isAnonymous` chỉ giấu tên trên
  trang công khai (luật sư vẫn thấy ở trang phiên). `avgRating` / `reviewCount`
  tính lại từ các đánh giá đang hiện trong cùng transaction, có khoá dòng
  `LawyerProfiles` để hai đánh giá cùng lúc không đếm sai. Admin ẩn/hiện
  (`PATCH /admin/reviews/:id`): đánh giá ẩn rời trang công khai và điểm, khách
  vẫn thấy kèm ghi chú; sửa không làm nó hiện lại.
  Luật sư được báo khi có đánh giá mới (`review_received`) và khi khách đổi số
  sao hoặc nhận xét (`review_updated`, kèm số sao cũ); chỉ đổi ẩn danh thì
  không báo. Danh sách công khai lọc theo số sao, chỉ đánh giá có nhận xét, tìm
  trong nhận xét (`q`, không phân biệt dấu và hoa thường, `%` `_` là chữ
  thường), sắp xếp mới nhất / điểm cao nhất / thấp nhất (`QueryReviewsDto`);
  hồ sơ công khai trả `ratingBreakdown` và `commentedReviewCount` để các nút lọc
  hiện số đếm (trang "Đánh giá" của app, như Shopee); danh sách admin
  thêm lọc ẩn danh, đang hiện/đã ẩn, và tìm theo tên hoặc email của khách và
  luật sư.
- MongoDB, collection `consultation_messages` (cùng Mongo với tin nhắn chat AI
  cho đồng bộ, nhưng tách collection): `conversationId`, `consultationId`,
  `senderId`, `recipientId`, `type` (text / file / voice / system), `content`,
  `attachments[]` (`objectKey`, `fileName`, `mimeType`, `size`, `durationMs` của
  tin thoại), `clientMessageId`, `readAt`, `replyTo` (`messageId`, `senderId`,
  `excerpt`, `hasAttachments`, `type` — chụp lúc gửi), `reactions[]` (`userId`,
  `emoji`, `createdAt`; mỗi người tối đa một), `recalledAt` (thu hồi: hai bên
  không thấy nội dung, document giữ nguyên làm bằng chứng), `changedAt` (lần
  cuối thứ hai bên thấy đổi: gửi, đọc, cảm xúc, thu hồi), `createdAt`. Index
  (`conversationId`, `_id`), (`conversationId`, `changedAt`), (`recipientId`, `readAt`).
  Mỗi document còn mang luôn **trạng thái gửi hint** của chính nó (`notify`, xem
  §4 phần realtime) thay vì một bảng outbox riêng như hệ thống tương tự: Mongo local chạy một
  node, không có transaction nhiều document, nên gộp vào một `insertOne` là cách
  duy nhất để tin nhắn và ý định thông báo không bao giờ lệch nhau.
- `clientMessageId` do frontend sinh (uuid) + unique index một phần theo
  (`senderId`, `clientMessageId`): bấm Gửi hai lần hay gửi lại sau khi mất mạng
  chỉ tạo một tin nhắn.
- File đính kèm (bước 6b, `ConsultationAttachmentService`): **tải lên và gửi tin
  trong cùng một request** (`POST /conversations/:slug/messages/file`), khác chat
  AI (tải lên trước, "commit" lúc bấm Gửi, có vòng đời dọn rác cho file bỏ dở).
  Nhờ vậy mỗi object dưới `consultation-attachments/{conversationId}/` luôn
  thuộc về một tin nhắn có thật, không cần staging. Kiểm tra theo đúng thứ tự:
  được phép nhắn trong phòng (giống tin nhắn chữ) → rỗng/quá 10MB → magic bytes
  (`common/file-signature.ts`, nhận PDF/JPG/PNG/WEBP; tin thoại dùng
  `detectAudioMimeType` riêng) → mới tải lên, nên file bị
  từ chối không để lại gì. Không có chú thích thì `content` là tên file, để hộp
  thư có cái mà xem trước.
  **Quyền xem theo cuộc trò chuyện, không theo người tải lên**: chat AI suy ra
  quyền từ `userId` nằm trong object key nên chỉ người tải lên mở lại được, còn
  ở đây cả khách lẫn luật sư đều phải mở được. Vì vậy link xem là token ký 5
  phút (`purpose: 'consultation-attachment'`, không dùng lại được cho loại file
  khác) chỉ phát cho người trong phòng, và lúc phục vụ file còn đọc lại tin nhắn
  — tin đã bị cron xoá hết hạn lưu thì file ngừng phục vụ.
- `RealtimeDevices` (Postgres): mỗi tab đang mở của một người là một "thiết bị"
  realtime. Dùng để phát token Agora đúng danh tính và để biết gửi hint tới đâu
  (§4 phần realtime).

### 3.3. Ví và tiền

```mermaid
erDiagram
  Users ||--o| Wallets : "sở hữu"
  Wallets ||--o{ WalletTransactions : "sổ cái"
  Users ||--o{ TopupOrders : "nạp tiền"
  Users ||--o{ BankAccounts : "lưu tài khoản"
  Users ||--o{ WithdrawalRequests : "rút tiền"
  BankAccounts ||--o{ WithdrawalRequests : "nhận tiền"

  Wallets {
    int id PK
    int userId FK, UK "null với ví hệ thống"
    string code UK "ESCROW / PLATFORM_REVENUE"
    bigint balance
    bigint pendingBalance
  }
  WalletTransactions {
    int id PK
    uuid groupId
    int walletId FK
    enum direction "debit / credit"
    enum bucket "available / pending"
    enum type
    bigint amount
    bigint balanceBefore
    bigint balanceAfter
    string refType
    int refId
    string idempotencyKey UK
    text note
    int createdById FK
    timestamptz createdAt
  }
  TopupOrders {
    int id PK
    enum provider "payos / momo"
    bigint orderCode UK "mã đơn gửi cổng"
    int userId FK
    bigint amount
    enum status "pending / paid / cancelled / expired / failed"
    string checkoutUrl
    string providerTransactionId
    jsonb providerPayload "câu trả lời gần nhất của cổng"
    timestamptz expiresAt
    timestamptz paidAt
  }
  BankAccounts {
    int id PK
    int userId FK
    string bankCode
    string bankName
    string accountNumber
    string accountHolderName
    bool isDefault
  }
  WithdrawalRequests {
    int id PK
    int userId FK
    int bankAccountId FK
    bigint amount
    bigint feeAmount
    jsonb bankSnapshot
    enum status "pending / processing / paid / rejected / cancelled"
    string payoutReference
    string payoutId "lệnh chi ở PayOS"
    uuid payoutIdempotencyKey "cố định theo yêu cầu"
    string payoutState "trạng thái lệnh chi lần hỏi gần nhất"
    text payoutError "lý do lệnh chi hỏng"
    timestamptz payoutSentAt
    text adminNote
    int processedById FK
    timestamptz processedAt
  }
  PlatformSettings {
    int id PK "luôn = 1"
    numeric platformFeePercent
    bigint minServicePrice
    bigint maxServicePrice
    int requestResponseHours
    int instantResponseSeconds
    int cancelCutoffMinutes
    int slotStepMinutes
    int reminderBeforeMinutes
    int scheduleHorizonDays
    int joinEarlyMinutes
    int roomGraceMinutes
    int noShowCancelMinutes
    int earningHoldHours
    bigint minWithdrawalAmount
    bigint dailyWithdrawalLimit
    int updatedById FK
  }
```

- `WalletTransactions.type`: `topup`, `consultation_hold`,
  `consultation_refund`, `consultation_release`, `platform_fee`,
  `earning_settle`, `withdrawal_hold`, `withdrawal_refund`, `withdrawal_payout`,
  `adjustment`; quỹ khuyến mãi (migration 069, `accountant-voucher.md` § B2):
  `promotion_funding` (tiền từ ngoài vào quỹ, một dòng như nạp ví),
  `promotion_transfer` (giữa quỹ và `PLATFORM_REVENUE`), `voucher_subsidy`
  (quỹ → `ESCROW` lúc thuê bằng voucher), `voucher_subsidy_refund` (về quỹ).
- Ví hệ thống thứ ba **`PROMOTION`** (quỹ khuyến mãi, migration 069): chỉ đầy
  lên từ tiền nạp quỹ hoặc chuyển từ doanh thu; chiến dịch voucher chỉ được
  duyệt khi phần chưa cam kết của quỹ đủ ngân sách.
- Mỗi lần chuyển tiền tạo hai dòng (ghi nợ ví nguồn, ghi có ví đích) chung một
  `groupId`. Nạp tiền và chi trả rút tiền chỉ có một dòng vì phía còn lại nằm
  ngoài hệ thống.
- Ví của người dùng được tạo ở lần chuyển tiền đầu tiên; hai ví hệ thống
  `ESCROW` và `PLATFORM_REVENUE` được tạo sẵn trong migration. Mỗi ví có đúng
  một trong hai: `userId` hoặc `code`.
- Một lần chuyển (debit + credit) dùng chung `idempotencyKey`; ràng buộc unique
  là `(idempotencyKey, direction)`.
- `adjustment`: admin cộng/trừ tay, bắt buộc ghi `note` và `createdById`. Dùng
  để demo và test khi chưa nối cổng thanh toán.
- `account_deletion_refund`: số dư còn lại của tài khoản bị admin xoá cưỡng
  bức, ghi ra khỏi ví (một dòng mỗi bucket vì đầu nhận nằm ngoài hệ thống).
  Admin tự chuyển tiền và ghi cách đã chuyển vào `note` (migration 043).
- **Cổng nạp tiền:** PayOS (VietQR, tiền thật, đăng ký được bằng tài khoản cá
  nhân) và MoMo sandbox (thẻ ATM test, không có tiền thật). Mỗi cổng là một lớp
  riêng cùng giao diện `createPayment`, `verifyWebhook`, `queryStatus`; lõi ví
  chỉ biết "đơn nạp X đã thanh toán". Thêm cổng mới (VNPay…) = thêm một lớp và
  một giá trị `provider`.
- **Đối soát đơn nạp** (tham khảo luồng inquiry của các cổng thanh toán): webhook / IPN chỉ là
  tín hiệu "xem lại đơn X"; trạng thái thật luôn lấy bằng cách hỏi lại cổng
  (`queryPayment`), ở ba chỗ: khi cổng gọi webhook, khi người dùng quay về trang
  kết quả (trang tự hỏi lại 3 giây/lần), và cron 5 phút/lần. Vì vậy chạy
  backend trên localhost (cổng không gọi webhook về được) vẫn nạp tiền được.
  Chốt đơn trong transaction có khoá dòng; `paid` thắng mọi trạng thái khác
  (tiền đã về thì luôn cộng ví), số tiền cổng báo khác số trên đơn → `failed`,
  không cộng.
- **Nạp từ app mobile** (`client: app`): cổng quay về
  `APP_TOPUP_RETURN_URL/:orderCode` (mặc định `legalmate://topup-result`),
  in-app browser của app bắt URL đó và tự đóng; xác nhận vẫn bằng cách hỏi lại
  cổng như trên.
- **Người dùng huỷ lệnh đang chờ** (`POST /wallets/me/topups/:orderCode/cancel`):
  nút "Quay về" của MoMo sandbox chỉ tải lại trang MoMo, nên LegalMateVN có nút huỷ
  riêng (trang kết quả, dải nhắc trên trang Nạp tiền khi bấm Back của trình
  duyệt). Hỏi lại cổng trước: đã trả thì giữ `paid`; chưa thì `cancelled` và huỷ
  link nếu cổng hỗ trợ (PayOS có, MoMo không). Trả tiền trên link MoMo còn mở
  sau khi huỷ vẫn được cộng ví (`paid` thắng).
- Thẻ bị từ chối trên MoMo không đóng đơn: MoMo giữ người dùng ở trang nhập thẻ
  để thử thẻ khác, đơn bên MoMo vẫn `1000` (chờ thanh toán).
- **Thời hạn đơn theo từng cổng:** PayOS nhận `expiredAt` (15 phút); MoMo bỏ qua
  hạn ngắn và giữ link khoảng 100 phút, nên đơn MoMo để 110 phút. Đơn chỉ hết
  hạn ở phía mình sau khi cổng chắc chắn không nhận tiền nữa.
- Cấu hình bằng biến môi trường (`PAYOS_*`, `MOMO_*`,
  `PAYMENT_WEBHOOK_BASE_URL`, xem `backend/.env.example`); cổng thiếu khoá thì
  trang nạp tiền không cho chọn. `npm run payos:check` kiểm tra khoá PayOS,
  `npm run payos:webhook -- <url>` đăng ký webhook PayOS.
- `WithdrawalRequests.bankSnapshot`: chụp lại thông tin ngân hàng lúc tạo yêu
  cầu, user sửa `BankAccounts` sau đó không ảnh hưởng.
- **Rút tiền:** `WithdrawalRequests.status` là `pending / paid / rejected /
  cancelled` (thêm `cancelled` so với bản thiết kế đầu: người dùng tự huỷ được
  lệnh khi admin chưa xử lý, đối xứng với nút huỷ đơn nạp). Giá trị enum khai
  báo theo đúng thứ tự đó nên `ORDER BY status` cho ra hàng đợi admin (chờ
  duyệt lên đầu) mà không cần cột phụ.
- **Xác nhận rút tiền bằng email.** Đặc tả muốn OTP cho giao dịch nhạy cảm;
  thay SMS (Firebase tính tiền từng tin) bằng mã gửi tới email đã được
  Keycloak xác thực lúc đăng ký (`keycloak-auth.md`). Mã do **backend** gửi qua
  SMTP (`MailService`), không phải Keycloak: Keycloak chỉ gửi mail cho việc của
  tài khoản (xác thực email, đặt lại mật khẩu), không có API gửi mã cho một
  giao dịch của ứng dụng. Hai bước, giống inquiry → confirm của hệ thống tương tự:
  1. `POST /wallets/me/withdrawals/code { bankAccountId, amount }` kiểm tra
     yêu cầu y như lúc tạo thật (tài khoản của chính mình, tối thiểu, hạn mức
     ngày, số dư) mà **không** động tới tiền, rồi gửi mã 6 số. Yêu cầu chắc
     chắn bị từ chối thì không gửi mã.
  2. `POST /wallets/me/withdrawals { bankAccountId, amount, code }` mới tạo
     lệnh và giữ tiền như trước.
  - Mã gắn với **đúng tài khoản và số tiền** đã xin (đổi một trong hai là mã
    không dùng được), hiệu lực 10 phút (dài hơn 2 phút SMS của hệ thống tương tự vì mail
    có thể tới chậm), sai 5 lần là mã chết, dùng một lần, mã mới vô hiệu mã
    cũ. Mã đang chờ nhập thì phải đợi 60 giây mới xin mã mới (chống spam
    mail); mã đã dùng để rút thì xin mã mới ngay được.
  - Bảng `WithdrawalCodes` (migration 051) chỉ lưu sha256 của `id:mã`. Lấy mã
    bằng `UPDATE … WHERE "usedAt" IS NULL AND attempts < 5 AND "expiresAt" >
    now()` có điều kiện nên hai lần bấm cùng một mã chỉ một lần qua; tạo lệnh
    thất bại (số dư đổi ngay giữa hai bước) thì trả mã lại để thử tiếp.
  - Mail ghi số tiền và 4 số cuối tài khoản nhận, để một mã không ai xin trông
    ra ngay là có người đang thử rút tiền, kèm lời dặn đổi mật khẩu.
  - Mã là dữ liệu cá nhân: ẩn danh hoá xoá `WithdrawalCodes` của tài khoản (§7).
  - `WithdrawalService.create` giữ nguyên chữ ký (test e2e gọi thẳng); qua HTTP
    chỉ tới được nó bằng `WithdrawalCodeService.confirm`.
- **Chi hộ tự động qua PayOS (bước 5.10).** Admin vẫn là người duyệt — nút
  "Chi qua PayOS" chỉ thay việc mở app ngân hàng gõ tay, chứ tiền không tự đi
  khi người dùng bấm rút. Chi tay vẫn còn nguyên, dùng khi chưa cấu hình kênh
  chuyển tiền hoặc khi lệnh chi hỏng.
  - Trạng thái `processing` nằm giữa `pending` và `paid`: đã gửi lệnh, **chưa
    biết kết quả**. Không có nó thì khoảng giữa lúc gọi API và lúc PayOS trả
    lời là vùng mù — đúng lúc nguy hiểm nhất. Enum khai báo theo thứ tự
    `pending / processing / paid / rejected / cancelled` nên `ORDER BY status`
    vẫn cho ra hàng đợi admin như cũ.
  - **Tiền chỉ rời `ESCROW` khi PayOS báo `SUCCEEDED`**, không phải lúc admin
    bấm. Mất mạng giữa chừng thì yêu cầu nằm ở `processing`: không ai mất tiền,
    cũng không ai được trả hai lần.
  - `payoutIdempotencyKey` (uuid sinh một lần cho mỗi yêu cầu) và
    `referenceId = LMW<id>`: gửi lại bao nhiêu lần PayOS cũng chỉ chi một lần,
    cùng tinh thần `idempotencyKey` của sổ cái §6.
  - **Đối soát bằng hỏi lại, không webhook**: PayOS không có webhook cho chi hộ,
    nên cron mỗi phút quét các lệnh `processing` và gọi `payouts.get`; lệnh gửi
    lỗi mạng (chưa kịp có `payoutId`) thì tra theo `referenceId`.
  - Kết quả: `SUCCEEDED` → `paid`, ghi `withdrawal_payout` (tiền rời `ESCROW`),
    báo chuông người rút. `FAILED` / `CANCELLED` / `REVERSED` → **quay lại
    `pending`** kèm `payoutError` cho admin đọc, không tự hoàn ví: tiền vẫn nằm
    `ESCROW` nên không ai mất gì, mà lý do hỏng thường là sai số tài khoản —
    cần người quyết định thử lại hay từ chối. `RECEIVED` / `PROCESSING` /
    `ON_HOLD` thì để nguyên, hỏi lại lần sau.
  - **BIN ngân hàng**: PayOS nhận `toBin` sáu số, không nhận mã ngắn như `VCB`.
    `BANK_BINS` ánh xạ mã trong danh sách ngân hàng của mình sang BIN chuẩn
    VietQR; mã nào chưa có BIN thì không chi tự động được và admin chi tay. Mã
    của mình lệch VietQR ở hai chỗ (`CTG` ↔ `ICB`, `VARB` ↔ `VBA`) nên ánh xạ
    đi theo BIN chứ không theo mã.
  - Trước khi gửi, hỏi số dư ví payOS (`payoutsAccount.balance`): không đủ thì
    báo admin ngay thay vì để lệnh hỏng. Khoá riêng của kênh chuyển tiền
    (`PAYOS_PAYOUT_*`, mặc định dùng lại khoá kênh thu); chưa cấu hình thì màn
    admin không hiện nút và mọi thứ chạy y như trước.
- **Chi hàng loạt qua PayOS** (K3, `accountant-voucher.md` § A4.1, A4.3,
  A4.4, A4.5). Kế toán tick các lệnh `pending` rồi "Chi tất cả qua PayOS"
  (`POST /admin/withdrawals/payouts { ids }`, tối đa 30; `…/payouts/preview`
  cho hộp xác nhận).
  - Không dùng API chi theo lô của PayOS: mỗi lệnh vẫn đi qua `sendPayout`,
    lần lượt, transaction và idempotency key riêng. Lệnh này hỏng không làm
    dừng lệnh khác; bấm hai lần cùng lúc thì khoá dòng trong `preparePayout`
    chỉ cho mỗi lệnh đi một lần.
  - Hỏi số dư ví chi PayOS **một lần cho cả lô**: không đủ thì không gửi lệnh
    nào và không tạo lô. Các lệnh trong lô không hỏi lại số dư.
  - `PayoutBatches` (migration 068): `code` `LMB<yyMMdd>-<nn>` (ngày giờ Việt
    Nam, số thứ tự trong ngày lấy dưới advisory lock), `method` `payos` /
    `manual`, `status` `open` / `confirmed` / `cancelled`, `itemCount`,
    `totalAmount`, `bankReference`, `createdById`, `confirmedById`,
    `confirmedAt`. Lô PayOS là `confirmed` ngay khi gửi; lô không gửi được
    lệnh nào là `cancelled`. `open` để cho lô chi tay (K4).
  - `WithdrawalRequests.payoutMethod` (`payos` / `manual`, null khi chưa ai
    chi) và `payoutBatchId` (lô của **lần chi gần nhất**). `sendPayout` ghi
    `payos`, "Đã chuyển" ghi `manual` và bỏ lô. Migration điền lệnh cũ: có
    `payoutIdempotencyKey` → `payos`; `paid` mà PayOS không báo `SUCCEEDED`
    → `manual`. `reconcilePayouts` chỉ quét lệnh `processing` **và**
    `payos`, để lô chi tay (K4) dùng được `processing`.
  - Nội dung chuyển khoản `LMW<id> LEGALMATEVN` (`payoutDescription`), cùng mã
    `LMW<id>` với `referenceId`. API rút tiền trả thêm `code`; web và app hiện
    "Mã lệnh LMW…" trong lịch sử rút.
  - Bảng kê chi PDF (pdfmake, dùng chung `src/common/pdf/pdfmake.ts` với hoá
    đơn): `GET /admin/payout-batches/:id/statement`,
    `GET /admin/withdrawals/:id/statement`. Số tài khoản che phần giữa, tổng
    tiền bằng số và bằng chữ, ô ký "Người lập (Kế toán)" / "Người duyệt
    (Admin)". Không chặn chi khi chưa ký.
  - Test: `withdrawal-batch-payout.e2e-spec.ts` (PayOS giả lập, gồm bấm hai
    lần cùng lúc), `payout-batch.rules.spec.ts`,
    `payout-statement-pdf.spec.ts`; Playwright `payout-batch.spec.ts` (stack
    local chạy với `PAYOS_PAYOUT_ENABLED=false`, không gửi tiền thật).
    Thử thật một lần 10/12 từ Mac: lô 3 × 2.000đ về 3 tài khoản TCB / MB,
    PayOS nhận nội dung `LMW<id> LEGALMATEVN`, cả 3 `SUCCEEDED` ngay lúc gửi.
  - Local và server dùng **chung tài khoản PayOS**, còn `LMW<id>` lấy theo id
    của database đang chạy: thử chi thật từ local thì trước đó tra
    `payouts.list({ referenceId })` để chắc mã chưa từng dùng.
- **Chi tay theo lô** (K4, `accountant-voucher.md` § A4.2).
  - `POST /admin/payout-batches/manual { ids }` (tối đa 30): trong **một**
    transaction, lấy số lô dưới advisory lock rồi khoá các dòng theo id; lệnh
    còn `pending` thành `processing`, `payoutMethod = manual`,
    `payoutBatchId` = lô mới (`open`). Lệnh khác trả về danh sách bỏ qua.
    Ngân hàng không có BIN vẫn vào lô được (chuyển tay).
  - Lệnh `processing` + `manual`: người rút không huỷ, "Đã chuyển" / "Chi qua
    PayOS" / "Từ chối" từng lệnh đều từ chối (chỉ nhận `pending`), cron đối
    soát bỏ qua.
  - `GET /admin/payout-batches/:id` trả thêm `qrCodes` (SVG VietQR cho từng
    dòng còn chờ của lô chi tay đang mở, ngân hàng có BIN). Payload theo
    EMVCo / NAPAS 247 (`vietqr.ts`: tag 38 `A000000727` + BIN + số TK +
    `QRIBFTTA`, số tiền, nội dung tag 62-08, CRC-16/CCITT-FALSE). Lệnh rút
    trả thêm `transferNote`.
  - `POST /admin/payout-batches/:id/confirm { bankReference?, lines }`: mỗi
    dòng `paid` (mã GD riêng hoặc mã chung) → `payoutWithdrawal`, báo người
    rút, `paid`; `failed` (bắt buộc lý do) → về `pending`, `payoutError`, vẫn
    giữ `payoutBatchId` (lần chi gần nhất). Một transaction cho cả lần gọi,
    khoá dòng lô trước: dòng nào sai thì không dòng nào đổi. Hết dòng
    `processing` thì lô `confirmed`.
  - `POST /admin/payout-batches/:id/cancel`: chỉ khi chưa dòng nào được xác
    nhận; mọi dòng về `pending`, bỏ `payoutMethod` / `payoutBatchId`, lô
    `cancelled` (giữ lại để mã lô không cấp hai lần).
  - Nhật ký: `payout_batch.created` / `confirmed` / `cancelled`,
    `withdrawal.batched_manual` / `paid_manual` / `manual_failed` /
    `returned_to_queue`.
  - Excel chuyển khoản sinh ở trình duyệt (`write-excel-file`), một dòng tiêu
    đề rồi tới bảng (không có khối thông tin như báo cáo admin) để dán vào
    mẫu chuyển lô của ngân hàng.
  - Test: `withdrawal-manual-batch.e2e-spec.ts` (giữ lệnh, xác nhận từng
    phần, huỷ, bấm xác nhận hai lần cùng lúc), `vietqr.spec.ts`; Playwright
    `manual-payout-batch.spec.ts`.
- **Phí rút tiền = 0.** Cột `feeAmount` vẫn có và mọi chỗ tính tiền đều cộng nó
  vào, nên sau này thu phí chỉ là đổi một hằng số, không cần migration.
  Tham khảo hệ thống tương tự: cũng để phí 0 ở bản đầu nhưng vẫn giữ cột `FeeAmount`.
- **Không có OTP khi rút tiền** (README mục Decisions). Firebase Phone Auth bắt
  buộc gói Blaze (phải gắn thẻ) từ 9/2024, miễn phí chỉ 10 SMS/ngày và tính
  tiền cả SMS người dùng không nhập; hệ thống tương tự cũng không có OTP. Admin duyệt tay
  từng lệnh nên rủi ro thấp. Nếu cần bước xác nhận, dùng OTP qua email bằng
  SMTP sẵn có.
- **Tài khoản ngân hàng xoá mềm.** `BankAccounts.deletedAt` + unique index từng
  phần `(userId, bankCode, accountNumber) WHERE deletedAt IS NULL` và
  `(userId) WHERE isDefault`. Không xoá được khi còn lệnh rút `pending`.
  `WithdrawalRequests.bankAccountId` là `ON DELETE SET NULL` (khác các bảng
  tiền khác dùng `RESTRICT`) vì khi ẩn danh hoá tài khoản thì thông tin ngân
  hàng bị xoá hẳn, còn lệnh rút phải giữ lại và đã có `bankSnapshot`.
- **Dữ liệu demo** (`npm run seed:demo`) cho **mọi** phiên từng giữ tiền chạy
  qua sổ cái thật: khách được một bút toán `adjustment` đúng bằng tổng tiền
  các phiên của mình, rồi từng phiên `hold`; phiên đã hoàn thành thì
  `release` + `settle` luôn. Nhờ vậy ví luật sư demo có số dư đúng bằng thu
  nhập đã chốt, trang `/lawyer/earnings` và màn tài chính admin khớp nhau, và
  bất biến §6 trên database mới dựng bằng **0**.
- Dọn dữ liệu demo phải gỡ cả **phía ví hệ thống**: `ESCROW` và
  `PLATFORM_REVENUE` sống lâu hơn tài khoản demo, nên nếu chỉ xoá ví khách và
  lịch sử của họ thì nền tảng giữ lại toàn bộ phí của các phiên demo trong khi
  bút toán `adjustment` nuôi số phí đó đã bị xoá — bất biến §6 lệch vĩnh viễn
  đúng bằng số phí. `removeDemoData` xoá các dòng sổ cái phía ví hệ thống của
  những phiên sắp xoá rồi trừ lại đúng phần ròng (đây là thao tác dọn dẹp, chỉ
  được phép ở đây). Test e2e gặp đúng vấn đề này và xử lý theo cách tương tự
  (`backend/test/system-wallets.ts`).
- Dọn dữ liệu demo cũng xoá `BankAccounts` và `WithdrawalRequests` của tài
  khoản demo trước khi xoá tài khoản (cả hai là `ON DELETE RESTRICT`), và hoàn
  qua sổ cái lệnh rút còn `pending`. Mỗi bảng tiền mới trỏ tới `Users` phải
  được thêm vào `removeDemoData` cùng lúc với migration của nó.
- **Luật sư không nạp tiền.** Ví của họ chỉ đầy lên từ thu nhập, và trang nạp
  tiền nằm ở khu khách hàng mà luật sư không vào được (§2), nên
  `/lawyer/wallet` không có nút nạp và luật sư tự gõ địa chỉ trang nạp thì
  `SiteShell` đưa về `/lawyer/wallet`.
- **Hạn mức ngày** tính theo ngày dương lịch giờ Việt Nam, cộng các lệnh
  `pending` + `paid` trong ngày; lệnh bị từ chối hoặc huỷ đã trả tiền về ví nên
  không tính. Tham khảo hệ thống tương tự: họ không có hạn mức ngày và tự ghi `TODO` về
  nguy cơ rửa tiền.

### 3.4. Hóa đơn

Nền tảng là bên bán dịch vụ tư vấn: khách trả nền tảng toàn bộ giá, phần của
luật sư là chi phí của nền tảng (giống flow 5 của hệ thống tương tự). Vì vậy khách nhận
**một hóa đơn GTGT cho toàn bộ giá, đã gồm thuế**, lập khi phiên tư vấn
**hoàn tất** — thời điểm hoàn thành cung cấp dịch vụ (Nghị định 123/2020,
Điều 9, khoản 2). Nạp ví không có hóa đơn (tiền trả trước, chưa mua gì).
Luật sư không nhận hóa đơn: phí nền tảng đã nằm trong hóa đơn của khách, phí
rút tiền đang bằng 0.

- **`Invoices`** (migration 059): ký hiệu, số, mã tra cứu, `consultationId`,
  `userId`, ngày lập, thông tin bên bán và người mua **chép tại thời điểm
  lập**, tên dịch vụ, `amountBeforeTax + vatAmount = totalAmount`, thuế suất,
  trạng thái `issued` / `cancelled` / `replaced`, `replacesInvoiceId`,
  `emailedAt`. Mỗi phiên chỉ có một hóa đơn `issued` (unique index một phần).
- **`InvoiceSeries`**: bộ đếm số hóa đơn theo ký hiệu, tăng bằng upsert nên
  hai phiên hoàn tất cùng lúc vẫn ra số liên tiếp, không trùng, không nhảy.
- **Ký hiệu** theo Thông tư 78/2021, Điều 4: `1K26TLM` = hóa đơn GTGT (`1`),
  không có mã của cơ quan thuế (`K` — nền tảng không gửi hóa đơn lên cơ quan
  thuế nên không tự in mã CQT), năm lập (`26`, số đếm lại từ 1 mỗi năm), `T`,
  hai chữ do bên bán chọn (`INVOICE_SERIES_SUFFIX`).
- **Thuế**: giá dịch vụ đã gồm VAT (`INVOICE_VAT_PERCENT`, mặc định 10%); tiền
  thuế làm tròn tới đồng, phần còn lại là tiền trước thuế.
- **Hoàn tiền sau tranh chấp** (§7 báo cáo): hoàn toàn bộ → hóa đơn `cancelled`;
  hoàn một phần → hóa đơn cũ `replaced`, lập hóa đơn thay thế cho số tiền khách
  thực trả, ghi "Thay thế cho hóa đơn ký hiệu …, số …, ngày …".
- **PDF** dựng bằng pdfmake (font Roboto có đủ dấu tiếng Việt, QR vẽ sẵn) từ
  bản ghi mỗi lần tải, không lưu MinIO. Hóa đơn đã hủy / bị thay thế có dấu
  "ĐÃ HỦY" / "ĐÃ BỊ THAY THẾ".
- **Gửi email**: lập trong transaction hoàn tất phiên; cron mỗi phút gửi PDF
  đính kèm cho hóa đơn chưa gửi (thử lại tới 3 ngày), tắt khi chưa cấu hình SMTP.
- **Tra cứu**: `GET /invoices/lookup/:code` và `/invoices/lookup/:code/pdf`
  công khai — mã tra cứu (10 ký tự, không có 0/O/1/I) là đủ, như trang tra cứu
  của các nhà cung cấp hóa đơn điện tử; QR trên hóa đơn dẫn tới trang web
  `/invoices/lookup?code=…`. Khách thấy hóa đơn của phiên trong trang chi tiết phiên (`invoices` của `GET /consultations/:slug`), như hóa đơn nằm trong chi tiết đơn hàng trên Shopee.
- **Admin** (`/admin/invoices`, giống trang hóa đơn của các trang quản trị tương tự): danh
  sách mọi hóa đơn, tìm theo tên/email người mua, số hóa đơn hoặc mã tra cứu,
  lọc trạng thái và ngày lập, thẻ tổng (số hóa đơn còn hiệu lực, doanh thu
  trước thuế, thuế GTGT, tổng tiền — chỉ tính hóa đơn `issued`), xem PDF, gửi
  lại email. Admin không tự hủy được hóa đơn: hủy / thay thế chỉ đi qua quyết
  định khiếu nại, để hóa đơn luôn khớp với tiền.
- **App**: thẻ "Hóa đơn" trong chi tiết phiên của khách, bấm mở PDF trong app
  (`/invoices/:code`), nút chia sẻ để lưu hoặc gửi đi.
- **Bên bán**: `INVOICE_SELLER_NAME`, `INVOICE_SELLER_TAX_CODE`,
  `INVOICE_SELLER_ADDRESS`, `INVOICE_SELLER_PHONE`, `INVOICE_SELLER_EMAIL`;
  dòng nào không cấu hình thì không in.
- Cột `provider` (`internal`) để chừa chỗ cho nhà cung cấp hóa đơn điện tử thật
  (MISA meInvoice, M-Invoice… cần pháp nhân và tài khoản).

## 4. Vòng đời phiên tư vấn

```mermaid
stateDiagram-v2
  [*] --> requested : user đặt và trả tiền
  requested --> confirmed : luật sư nhận (đặt lịch)
  requested --> in_progress : luật sư nhận (tư vấn ngay)
  requested --> rejected : luật sư từ chối
  requested --> expired : quá respondBy
  requested --> cancelled : user huỷ
  confirmed --> cancelled : huỷ trước giờ hẹn 30 phút
  confirmed --> in_progress : tới startAt
  in_progress --> cancelled : tới endAt mà luật sư vắng mặt
  in_progress --> completed : luật sư nộp kết quả tư vấn
  in_progress --> awaiting_summary : phòng đóng (endAt + roomGraceMinutes) chưa có kết quả
  awaiting_summary --> completed : luật sư nộp kết quả tư vấn
  awaiting_summary --> cancelled : admin huỷ và hoàn tiền
  completed --> disputed : user khiếu nại trong 72 giờ
  disputed --> completed : admin xử lý xong
  rejected --> [*]
  expired --> [*]
  cancelled --> [*]
  completed --> [*]
```

| Quy tắc | Đặt lịch (`scheduled`) | Tư vấn ngay (`instant`) |
|---|---|---|
| Điều kiện đặt | Giờ nằm trong khung rảnh của luật sư, trong 14 ngày tới, không trùng lịch | Luật sư đang `available_now`, không trùng lịch trong `[bây giờ, bây giờ + thời lượng]` |
| `respondBy` | Mốc sớm hơn giữa (lúc gửi + 24 giờ) và `startAt` | Lúc gửi + 2 phút |
| Luật sư nhận | `confirmed`, tới `startAt` cron chuyển `in_progress` | `in_progress` ngay; `startAt` = lúc nhận, `endAt` = lúc nhận + thời lượng |
| Huỷ | User hoặc luật sư, khi `requested`/`confirmed`, chậm nhất 30 phút trước `startAt`; hoàn 100% | User huỷ khi luật sư chưa nhận; hoàn 100% |
| Bị từ chối / hết hạn | Hoàn 100% | Hoàn 100%, gợi ý luật sư khác đang sẵn sàng |
| Vắng mặt | Luật sư có mặt (`lawyer_joined`) khi, từ `startAt`, gửi tin nhắn đầu tiên (chữ, tệp, tin thoại) hoặc gọi đi / nghe máy (gọi mà khách không nghe vẫn tính); chỉ mở phòng chat không tính (trước đây mở phòng là có mặt; hệ thống tương tự tính bác sĩ vào phòng gọi, chat ngay thì tin nhắn đầu tiên). `startAt + noShowCancelMinutes - 5 phút` chưa có mặt: nhắc luật sư `consultation_absence_reminder`. `startAt + noShowCancelMinutes` (10 phút) chưa có mặt: báo khách `consultation_absence_cancellable`, trang chi tiết có "Huỷ và hoàn tiền" (`POST /consultations/:slug/cancel-absent`): `cancelled`, hoàn 100%, `noShowCount + 1`. Tới `endAt` vẫn chưa có mặt: cron huỷ như vậy. Hai cách huỷ này là phiên `cancelled` duy nhất có `cancelledById` null, view trả `lawyerNoShow` để nói đúng lý do. Số lần vắng mặt hiện ở hồ sơ luật sư của admin. User vắng mà luật sư có mặt: phiên vẫn tính | Như đặt lịch |
| Kết thúc | Luật sư nộp kết quả tư vấn (được nộp sớm). Phòng còn mở thêm `roomGraceMinutes` (5 phút) sau `endAt` để nói nốt, rồi đóng: không nhắn, không gọi nữa, cuộc gọi đang diễn ra bị ngắt, phiên chuyển sang `awaiting_summary` (Chờ kết quả, tab riêng ở danh sách của hai bên; không giữ lịch của ai, tức không nằm trong ràng buộc trùng giờ; vẫn chặn xoá tài khoản; khách đặt lịch tiếp được). Lúc phòng đóng mà chưa có kết quả thì khách nhận `consultation_ended` ("luật sư sẽ gửi kết quả"), luật sư nhận `summary_required`, nhắc lại sau 1 giờ và 24 giờ tính từ `endAt`; admin thấy danh sách quá hạn, tiền vẫn giữ. Phòng đóng thì luật sư hết `busy` | Như đặt lịch |
| Nhắn tin | Từ `startAt - joinEarlyMinutes` (phiên đã `confirmed`) tới `endAt + roomGraceMinutes` | Chỉ khi `in_progress`, tới `endAt + roomGraceMinutes` |
| Đổi lịch | Chưa có trong bản đầu: huỷ rồi đặt lại | Không áp dụng |

Luật sư huỷ phiên được tính vào `cancelCount` để admin theo dõi.

**Đặt lịch** (`POST /consultations`, chỉ tài khoản `user`;
`ConsultationBookingService`). Kiểm tra theo thứ tự, dừng ở lỗi đầu tiên:

1. Dịch vụ đang bật của luật sư đã duyệt, tài khoản hoạt động và chưa xoá
   (không thì 404, như trang hồ sơ); dịch vụ cho đặt lịch, luật sư đang nhận
   yêu cầu (`isAcceptingRequests`) (400).
2. Giờ bắt đầu giống giờ bảng đặt lịch đưa ra: trên lưới `slotStepMinutes`,
   sau hiện tại, kết thúc trong `scheduleHorizonDays` (400).
3. Trong một transaction: đọc khung giờ rảnh chứa trọn `[startAt, endAt)` bằng
   `FOR SHARE` (không có thì 409), tạo phiên `requested` / `held` với giá, %
   phí, phí và thu nhập chốt tại lúc đặt (phí làm tròn tới đồng, luật sư nhận
   phần còn lại), trùng giờ thì ràng buộc `EXCLUDE` từ chối (409, phân biệt
   luật sư bận hay chính người dùng bận), rồi `holdForConsultation` (thiếu
   tiền thì 400 và không còn gì được ghi), ghi `status_changed`, báo luật sư
   `consultation_requested`.

`respondBy` = mốc sớm hơn giữa lúc đặt + `requestResponseHours` và
`startAt`. Giao diện hiện hộp thoại xác nhận với số dư ví trước khi gửi; khách
chưa đăng nhập được đưa sang `/login?next=…` rồi quay lại.

**Sau khi đặt** (`ConsultationLifecycleService`, quy tắc thuần ở
`consultation-lifecycle.rules.ts`). Mỗi bước đổi trạng thái bằng
`UPDATE … WHERE status = <trạng thái lúc đọc>` (kèm điều kiện thời gian của
bước, vd `"respondBy" > now`), rồi chuyển tiền, ghi `status_changed` và thông
báo trong cùng transaction: bấm hai lần, hay bấm cùng lúc cron chạy, chỉ một
bên thành công, bên kia nhận 409.

| Ai | API | Khi nào | Kết quả |
|---|---|---|---|
| Luật sư | `POST /lawyer/consultations/:slug/accept` | `requested`, trước `respondBy` | `confirmed`, báo khách |
| Luật sư | `…/reject` (lý do tuỳ chọn, lưu ở `cancelReason`) | như trên | `rejected`, hoàn tiền, báo khách kèm số tiền |
| Khách | `POST /consultations/:slug/cancel` (lý do tuỳ chọn) | `requested`/`confirmed`, trước giờ hẹn `cancelCutoffMinutes` | `cancelled`, hoàn tiền, báo luật sư |
| Luật sư | `…/cancel` (bắt buộc lý do) | chỉ `confirmed`, trước mốc trên | `cancelled`, hoàn tiền, `cancelCount + 1`, báo khách |
| Luật sư | `…/summary` (tóm tắt, căn cứ pháp lý, khuyến nghị: bắt buộc cả ba) | `in_progress` (nộp sớm được) hoặc `awaiting_summary` | `completed`, giải ngân (`released`, `settleAt`), `completedCount + 1`, báo khách |

Danh sách: khách `GET /consultations?tab=upcoming|in_progress|awaiting_summary|past`
(Sắp tới = `requested`/`confirmed`, giờ hẹn gần nhất lên đầu; Đang diễn ra =
`in_progress`; Chờ kết quả = `awaiting_summary`, phiên chờ lâu nhất lên đầu;
Đã qua = phiên đã kết thúc, **phiên vừa kết thúc lên đầu**);
luật sư `GET /lawyer/consultations?tab=requests|upcoming|in_progress|awaiting_summary|past`
(yêu cầu sắp hết hạn lên đầu; Sắp tới = `confirmed`; Đang diễn ra, Chờ gửi
kết quả và Đã qua như của khách — tab Đang diễn ra của luật sư thêm sau, trước đó phiên đang
diễn ra nằm lẫn trong Sắp tới). "Vừa kết thúc" đọc cột
`statusChangedAt`: mỗi lần đổi trạng thái (cùng lúc ghi sự kiện
`STATUS_CHANGED`) thì đóng dấu giờ (migration 052), nên phiên vừa huỷ, vừa
hoàn thành, vừa bị khiếu nại nằm trên cùng. Không dùng `updatedAt` vì cron
chốt thu nhập cũng sửa dòng đó vài ngày sau. Mỗi phiên trả kèm `actions` (được huỷ không, đến mấy giờ; được
nhận/từ chối, nộp kết quả không) để giao diện khỏi tự suy luận quy tắc. Tài
khoản đã xoá vẫn thấy trong danh sách của bên kia, tên hiện "Tài khoản đã xoá".

**Đặt lịch tiếp** (`rebook` trong `GET /consultations/:slug`, quy tắc thuần
`isRebookable` / `rebookOffer` ở `consultation-booking.rules.ts`). Phiên đã
kết thúc thì phòng chat chỉ còn để đọc lại, nên trang chi tiết đưa luôn một
nút mở lại bảng đặt lịch của chính luật sư đó, chọn sẵn gói dịch vụ của
phiên cũ — khách chỉ còn chọn giờ. Backend không đặt gì ở bước này, chỉ trả gợi ý:

- Chỉ có khi phiên đã xong hẳn (`completed`, `cancelled`, `rejected`,
  `expired`). Phiên còn sống thì chỗ để nói tiếp là phòng chat, nên `rebook`
  là `null`; phiên `disputed` cũng `null` vì hai bên giải quyết khiếu nại
  trước đã.
- `serviceId` là gói của phiên cũ nếu luật sư còn mở gói đó, không thì `null`
  và bảng đặt lịch tự mở gói đầu tiên (gói cũ đã tắt hoặc đổi giá thành dòng
  mới).
- `mode` là nửa nào của bảng đặt lịch được mở. Chỉ `instant` khi yêu cầu tư vấn
  ngay gửi lúc này sẽ nhận được: phiên cũ là tư vấn ngay, gói cũ còn bật
  `allowInstant`, luật sư đang `available_now` **và** không bận (không có phiên
  nào `in_progress` — `busy` suy ra chứ không lưu, giống
  `LawyerPresenceService`). Các trường hợp còn lại là `scheduled`, vì đặt lịch
  hẹn lúc nào cũng có giờ để chọn; khách không bị rơi vào cái tab chỉ biết báo
  "luật sư hiện không sẵn sàng". Phiên cũ là đặt lịch thì vẫn mở đặt lịch kể cả
  khi luật sư đang rảnh — giữ đúng ý khách lần trước.
- `blockedReason` = `lawyer_unavailable` khi luật sư không thuê được nữa (hồ
  sơ không còn `approved`, tài khoản bị khoá hoặc đã xoá, hoặc tắt
  `isAcceptingRequests`), `no_service` khi không còn gói nào đang bật. Hai
  trường hợp này hiện câu giải thích thay vì một cái nút dẫn vào chỗ không đặt
  được. Điều kiện lấy đúng theo `findBookableServiceOrThrow` của
  `ConsultationBookingService`, nên gợi ý không bao giờ rộng hơn cái mà
  `POST /consultations` cho phép.
- Trùng lịch không kiểm ở đây: bảng đặt lịch chỉ hiện giờ còn trống, và
  `POST /consultations` kiểm lại tất cả — hai ràng buộc `EXCLUDE` phân biệt
  luật sư bận với chính khách bận (khách đã có phiên khác cùng giờ, kể cả với
  luật sư khác). Đặt lịch tiếp đi đúng một đường với đặt lịch lần đầu, không
  có đường riêng nào.

Giao diện: link mang `?mode=&service=&channel=&from=rebook#booking`
(`lib/booking-prefill.ts`, cùng cơ chế với form AI điền sẵn ở bước 9c).
`from=rebook` chỉ để bảng đặt lịch ghi đúng câu "đã chọn sẵn gói dịch vụ và
hình thức của phiên trước" thay vì câu của trợ lý AI.

### Luồng tư vấn ngay

```mermaid
sequenceDiagram
  actor U as User
  participant BE as Backend
  actor L as Luật sư
  L->>BE: Bật Sẵn sàng tư vấn ngay
  U->>BE: Chọn Tư vấn ngay và dịch vụ
  BE->>BE: Kiểm tra available_now, không trùng lịch, đủ số dư
  BE->>BE: Giữ tiền vào ESCROW, tạo phiên requested, respondBy = 2 phút
  BE-->>L: Socket báo yêu cầu mới (đổ chuông)
  alt Nhận trong 2 phút
    L->>BE: Nhận
    BE->>BE: in_progress, luật sư chuyển busy
    BE-->>U: Mở phòng chat hoặc gọi
  else Từ chối hoặc hết 2 phút
    BE->>BE: rejected hoặc expired, hoàn 100%
    BE-->>U: Gợi ý luật sư khác đang sẵn sàng
  end
```

Đã làm ở bước 4c (`ConsultationBookingService.bookInstant`,
`ConsultationLifecycleService.accept`):

- `POST /consultations/instant` (`serviceId`, `problemDescription`). Kiểm tra
  theo thứ tự: dịch vụ đang bật của luật sư đã duyệt (404), dịch vụ cho tư vấn
  ngay và luật sư đang nhận yêu cầu (400), luật sư đang `available_now` (409),
  luật sư không có phiên `in_progress` nào — kể cả phiên đã quá giờ còn chờ kết
  quả, vì ràng buộc thời gian chỉ thấy chồng giờ (409 `lawyerBusy`). Phần tạo
  phiên, giữ tiền và ghi nhật ký dùng chung với đặt lịch (`createRequest`).
- Phiên giữ chỗ `[bây giờ, bây giờ + thời lượng]`: yêu cầu thứ hai tới cùng
  luật sư lúc yêu cầu đầu còn đổ chuông bị `EX_Consultations_lawyer_time` từ
  chối (409 "luật sư đang bận"), và không ai đặt lịch chen vào khoảng đó.
  `respondBy` = lúc gửi + `instantResponseSeconds`.
- Luật sư nhận: phiên vào `in_progress` ngay, `startAt` = lúc nhận, `endAt` =
  lúc nhận + thời lượng (`instantEnd`). Khoảng giờ mới được hai ràng buộc
  `EXCLUDE` kiểm lại: nếu một lịch hẹn của luật sư (hoặc của khách) bắt đầu
  trong khoảng đó thì từ chối 409 `instantScheduleConflict`, phiên vẫn
  `requested`. Khách nhận `consultation_started`.
- Hết hạn: cron mỗi phút vẫn xử lý, thêm một lượt riêng 10 giây/lần
  (`expireInstant`) chỉ cho yêu cầu tư vấn ngay, để khách không phải chờ thêm
  tới một phút mới được hoàn tiền và gợi ý luật sư khác.
- Khách rút lại được khi luật sư chưa nhận (quy tắc 4b), luật sư không huỷ
  được yêu cầu tư vấn ngay (từ chối thay vì huỷ).
- Luật sư được báo bằng `instant_request_incoming` và hộp thoại "Có yêu cầu tư
  vấn ngay" (`IncomingInstantRequest`, ở mọi trang của khu luật sư) hỏi lại
  `GET /lawyer/consultations?tab=requests&mode=instant` 5 giây/lần **và** mỗi
  khi `syncTick` của realtime store tăng. Trang chờ của khách hỏi lại 3 giây/lần
  trong lúc đổ chuông, cũng theo `syncTick`.
- ✅ Đổ chuông (bước 6b): `bookInstant` gửi một hint cho luật sư **sau khi
  commit** — hint chỉ có nghĩa "hỏi lại backend", gửi lúc yêu cầu chưa commit
  thì khu luật sư hỏi lại mà chẳng thấy gì. Gửi kiểu best-effort, không đi qua
  outbox như tin nhắn: khu luật sư vốn đã hỏi lại vài giây một lần nên hint
  không tới chỉ tốn chút thời gian, và lỗi lúc gửi tuyệt đối không được làm hỏng
  khoản tiền đã giữ. Hộp thoại phát 2 tiếng bíp dựng bằng Web Audio
  (`lib/ring.ts`) thay vì tải file âm thanh — file có thể tải hỏng đúng lúc luật
  sư chỉ có 2 phút để trả lời; trình duyệt chặn âm thanh khi trang chưa được
  tương tác thì bỏ qua, hộp thoại và đồng hồ đếm ngược vẫn là lời báo chính.
- Danh sách luật sư (`GET /lawyers?availableNow=true`) dùng đúng các điều kiện
  trên, để ai hiện trong danh sách thì gửi yêu cầu được. Trang công khai và thẻ
  luật sư hiện `busy` khi luật sư có phiên đang diễn ra mà phòng chưa đóng
  (`busy` không đè `offline`).

### Trạng thái sẵn sàng của luật sư

```mermaid
stateDiagram-v2
  [*] --> offline
  offline --> online : mở ứng dụng
  online --> available_now : bật tư vấn ngay
  available_now --> online : tắt tư vấn ngay
  available_now --> busy : phiên bắt đầu
  online --> busy : phiên đặt lịch bắt đầu
  busy --> available_now : phòng đóng (endAt + ân hạn), vẫn bật
  busy --> online : phòng đóng (endAt + ân hạn), đã tắt
  online --> offline : mất kết nối 2 phút
  available_now --> offline : mất kết nối 2 phút
```

Trạng thái này do nhịp tim (`heartbeat`) của thiết bị realtime nuôi, không do
một kết nối socket mở sẵn: còn tab nào của luật sư gửi nhịp tim thì luật sư còn
`online`. Cron mỗi phút hạ `offline` khi `lastSeenAt` quá 2 phút.

**Chỉ lưu `offline` / `online` / `available_now`; `busy` suy ra lúc đọc** từ việc
luật sư có phiên nào đang `in_progress` mà phòng chưa đóng (`endAt +
roomGraceMinutes` chưa tới; còn nợ kết quả không tính là bận). Nếu lưu `busy` thì phải nhớ lúc xong
phiên quay về đâu, và mất trạng thái đó khi server restart; suy ra thì không bao
giờ kẹt. Luật sư tự bật/tắt `available_now` ở `PATCH /lawyers/me/availability`
(đang `offline` thì bỏ qua, vì không có đường nào tới họ).

### Realtime: Agora Signaling chở "hint", nội dung luôn lấy từ backend

Bước 6 không dựng Socket.IO gateway như dự tính ban đầu, mà dùng **Agora
Signaling (RTM 2.x)** theo cách hệ thống tương tự làm: Agora **không bao giờ chở nội dung tin
nhắn**, chỉ chở một thông báo rỗng nội dung "có thay đổi, đi đồng bộ đi".

```mermaid
sequenceDiagram
  actor A as Người gửi
  participant BE as Backend
  participant AG as Agora Signaling
  actor B as Người nhận
  A->>BE: POST /conversations/:slug/messages
  BE->>BE: insertOne tin nhắn + notify.state = pending (một document)
  BE-->>A: 201 tin nhắn
  BE->>BE: Worker nhận lượt (lease) document pending
  BE->>AG: peer message = hint có chữ ký (không có nội dung)
  AG-->>B: hint
  B->>B: Kiểm chữ ký, hạn dùng, trùng eventId
  B->>BE: GET /realtime/chat-sync?cursor=…
  BE-->>B: Tin nhắn thật
```

**Vì sao không chở nội dung qua Agora.** Tin nhắn với luật sư là bằng chứng khi
khiếu nại (§7) và là dữ liệu cá nhân: để nó đi qua nhà cung cấp thứ ba thì vừa
mất quyền kiểm soát, vừa có hai nguồn sự thật. Cách này giữ backend là nguồn duy
nhất, Agora chỉ thay cho việc "gõ cửa", và khi Agora chết thì chat vẫn chạy
bằng cách hỏi lại định kỳ.

**Danh tính Agora theo từng tab** (`RealtimeDevices`). Agora chỉ cho một kết nối
trên mỗi `userId`: hai tab cùng danh tính thì tab sau đạp tab trước ra. Nên mỗi
tab tự sinh `deviceId` (uuid, giữ trong `sessionStorage`), đăng ký với backend
rồi gửi nhịp tim mỗi 60 giây; `pagehide` thì gỡ đăng ký. Danh tính gửi cho Agora
là `sha256("legalmate.signaling.identity.v1\0" + userId + "\0" + deviceId)`
dạng hex (64 ký tự, vừa đúng hạn mức 64 byte của Agora) — cùng một hàm dùng cho
cả lúc phát token và lúc tìm người nhận, nên không bao giờ lệch. `deviceId` là
uuid chỉ tab đó và backend biết, nên người ngoài không đoán được danh tính của
người khác để spam; `userId` cũng không lộ ra ngoài. Cron mỗi phút xoá thiết bị
`lastSeenAt` quá 5 phút.

**Token** (`POST /realtime/signaling-token`). Backend phát token RTM sống 1 giờ
bằng `agora-token` (gói chính thức của Agora, `RtmTokenBuilder`), chỉ cho chính
chủ của `deviceId` đó, và **kiểm lại quyền ở mỗi lần phát, kể cả lần gia hạn**:
tài khoản còn hoạt động, chưa xoá, đúng vai trò, thiết bị đã đăng ký. Giới hạn
20 lần/phút mỗi người. Client gia hạn khi SDK báo `onTokenPrivilegeWillExpire`.

**Hint có chữ ký.** Payload chỉ gồm
`{schema_version: 1, type: "realtime.sync_required", eventId, issuedAt, expiresAt}`
(hạn 60 giây), bọc trong `{keyId, payload, signature}`; chữ ký RS256 trên
`"legalmate.signaling.hint.v1\0" + keyId + "\0" + danh_tính_người_nhận + "\0" +
payload`. Buộc chữ ký vào danh tính người nhận để một hint bắt được không dùng
lại cho người khác. Client lấy khoá công khai ở
`GET /realtime/hint-verification-key` (qua HTTPS đã đăng nhập, **không** tin
khoá đi kèm hint), nhớ theo `keyId`, kiểm bằng Web Crypto rồi bỏ `eventId` đã
thấy. Ai cũng gửi được tin tới user channel của người khác trong cùng app Agora,
nên không có chữ ký thì người ngoài bắt được client đi đồng bộ liên tục.

**Không ai mở tab thì coi như xong** (khác hệ thống tương tự, chỗ đó tính là gửi thất bại và
thử lại): hint chỉ là tiếng gõ cửa, người không ngồi đó sẽ tự đồng bộ khi mở lại
ứng dụng. Thử lại 8 lần cho một người đang offline chỉ làm mọi tin nhắn gửi cho
họ nằm ở `failed`.

**Hàng đợi gửi hint nằm trong chính tin nhắn** (`notify`):
`{eventId, state: pending/published/failed, attempts, availableAt, leaseId,
leasedUntil, lastErrorClass}`. Worker 2 giây một lượt:
`findOneAndUpdate` lấy một document `pending` đã tới hạn và chưa ai giữ lượt
(atomic, nên chạy nhiều instance cũng không gửi trùng), gửi hint cho **mọi**
thiết bị của người nhận, rồi đánh `published`; lỗi tạm thời thì lùi giờ theo
luỹ thừa (5 giây → tối đa 5 phút), lỗi vĩnh viễn hoặc quá 8 lần thì `failed` để
người vận hành xem, không tự gửi lại. Gửi lại dùng đúng `eventId` cũ nên client
bỏ trùng được. `notify.state` chỉ nói "Agora đã nhận", không nói người kia đã
đọc.

**Đọc ngược lịch sử** (`GET /conversations/:slug/messages?before=&limit=`).
Phòng chat mở ra ở 50 tin mới nhất và trả kèm `nextBefore`; cuộn tới đầu danh
sách thì lấy tiếp trang phía trên. Cần có vì **một đoạn chat giữ chung cho mọi
phiên của cùng cặp khách–luật sư** (§3.2) và tin nhắn lưu 3 năm (§7), nên trang
mở đầu không bao giờ là toàn bộ. Hai điều phải giữ đúng: tin cũ chèn *phía
trên* dòng đang đọc nên phải đẩy khung nhìn xuống đúng bằng phần vừa mọc thêm
(đo trước khi chèn, trả lại trong `useLayoutEffect`), không thì màn hình nhảy
về tin cũ nhất; và một lượt đồng bộ chỉ nạp lại trang mới nhất, nên phải giữ
nguyên phần lịch sử người đọc đã kéo về thay vì ghi đè — trừ khi trang mới
không còn chồng lấn phần đang giữ (vắng mặt lâu, tin về nhiều hơn một trang),
lúc đó ghép vào sẽ thủng giữa nên quay về trang mới nhất.
Riêng admin đọc bằng chứng tranh chấp thì
`GET /admin/consultations/:slug/messages` trả **toàn bộ** tin của đúng phiên
đó, không phân trang.

**Danh sách hội thoại theo trang** (`GET /conversations/threads?cursor=&limit=&q=`).
Cột hội thoại bên trái của web (trang tin nhắn hai bên và dock) và hộp thư của app mobile tải 20 dòng
đầu, cuộn tới cuối thì lấy trang tiếp, như lịch sử trợ lý AI. Thứ tự là
`lastMessageAt DESC NULLS LAST, id DESC`; cursor là `"<lastMessageAt ISO hoặc
rỗng>|<id>"` của dòng cuối trang, so khớp chính xác vì `lastMessageAt` ghi từ
`Date` của JS (mili giây). Một hội thoại có tin mới chỉ đi *lên*, nên trang sau
không lặp dòng. Ô tìm kiếm hỏi server (`q`, `unaccent(LOWER(...)) LIKE` trên tên người bên kia
như các ô tìm tên khác: không phân biệt dấu và hoa thường, "vinh" ra "Vĩnh"; ký
tự `%` `_` là chữ thường), nên tìm thấy cả hội thoại chưa tải; tài khoản đã xoá không còn tên để khớp. Một lượt đồng bộ chỉ nạp lại trang
đầu và đặt lên phần đã cuộn tới, giữ nguyên cursor của trang kế. Người bên kia
của cả trang lấy trong một truy vấn. Không còn route trả toàn bộ hộp thư
(`GET /conversations` đã bỏ).

**Đồng bộ** (`GET /realtime/chat-sync?cursor=&limit=`). Quét tin nhắn của chính
mình, mới nhất trước, phân trang bằng cursor đặc (base64 của `ownerId` +
`_id`): cursor chỉ để đi tiếp, quyền luôn lấy từ token, và cursor của người khác
bị từ chối. Client gọi lại **không kèm cursor** sau khi đăng nhập, sau khi kết
nối lại, sau mỗi hint hợp lệ và định kỳ; ghi tin nhắn theo `_id` (upsert) nên
nhận trùng không sao. Đây là một lượt quét chứ không phải mốc nước, vì một
transaction có thể commit sau khi trang đã đọc.

**Không có Agora thì vẫn chạy.** `AGORA_ENABLED=false` (mặc định): không phát
token, không gửi hint, worker không chạy; client tự chuyển sang hỏi lại
`chat-sync` mỗi 3 giây khi đang mở phòng chat và mỗi 30 giây khi không. Bật cờ
lên là có realtime ngay, không phải sửa code. Client cũng tự rơi về hỏi định kỳ
khi RTM mất kết nối, nên Agora chết không làm chat chết.

**Khoá cần lấy ở Agora Console**: `AGORA_APP_ID`, `AGORA_APP_CERTIFICATE` (bật
App Certificate cho project), `AGORA_CUSTOMER_ID` + `AGORA_CUSTOMER_SECRET`
(RESTful API key, để server gửi hint), `AGORA_HINT_SIGNING_KEY` (khoá RSA 2048
PKCS8 base64 do mình tự sinh, không phải của Agora).

### Gọi điện trong phiên (Agora RTC)

Bước 8 đặt cuộc gọi thoại ngay trong phòng chat của phiên, dùng **Agora RTC**
trên cùng project với Signaling của bước 6. Khác chat ở một điểm quan trọng:
chat có đường lùi (hỏi lại backend thay cho tiếng gõ cửa), còn tiếng nói thì
không có gì thay được đường truyền. Nên Agora tắt là nút gọi tắt theo, chat vẫn
chạy y như cũ.

**Ai gọi được, khi nào.** Chỉ hai bên của phiên, chỉ khi phiên `in_progress`
mà phòng chưa đóng (`endAt + roomGraceMinutes`, §4 "Kết thúc"; tới mốc đó cron
dọn cuộc gọi ngắt cuộc đang diễn ra với `session_ended`) và
phiên được thuê dạng `channel = call` — tức là gói dịch vụ lúc thuê cho gọi
điện (§3.1). Phòng chat mở sớm `joinEarlyMinutes` (§1) nhưng gọi thì
không, vì cuộc gọi ăn vào giờ tư vấn thật. Phiên `channel = chat` không gọi
được: khách thuê hình thức nào thì dùng đúng hình thức đó. Phòng
chat trả thêm `canCall` và `callBlockedReason` (`not_a_call_service`,
`not_in_progress`, `calls_unavailable`) để giao diện nói đúng lý do, cùng cách
`canSend` / `blockedReason` đang làm. Xét bản thân phiên trước (không có phiên →
dịch vụ không có gọi → chưa tới giờ), Agora sau cùng: nếu ngược lại thì mọi
phòng chat trên máy chưa cấu hình Agora đều hiện "chưa bật gọi điện", trong khi
phòng đó vốn dĩ không gọi được.

**Hai endpoint, không thêm kênh nào.**

- `POST /consultations/:slug/call` — bấm gọi, bắt máy, hay vào lại cuộc đang mở
  đều là request này. Chưa có cuộc nào mở thì tạo (ghi `call_started`, gửi hint
  cho bên kia); đang có cuộc của bên kia thì đây là lần bắt máy đầu tiên
  (`answeredAt`, ghi `call_answered`, hint lại để người gọi biết đã có người
  nghe); đang có cuộc của chính mình thì chỉ phát lại token. Trả về
  `{ callId, roomId, appId, token, uid, expiresAt, startedAt, answeredAt, mine }`.
- `POST /consultations/:slug/call/end` — cúp máy. Lý do do **backend tự suy**,
  không nhận từ client: đã bắt rồi mà cúp là `hung_up`; chưa bắt mà bên nhận
  bấm là `declined`; chưa bắt mà người gọi bấm là `cancelled`. Ghi `endedAt`,
  `durationSeconds`, `call_ended` kèm metadata.

Bên kia biết có cuộc gọi qua chính `GET /conversations/:slug`, nay mang thêm
`activeCall`. Phòng chat đã refetch sau mỗi hint hợp lệ và theo nhịp poll của
bước 6, nên không cần kênh thăm dò riêng: hint tới là thanh cuộc gọi hiện ngay.
Người đã rời phòng thì nhận `call_missed` ở chuông thông báo.

**Chuông phải tới được người, không chỉ tới được phòng.** Trạng thái cuộc gọi
vốn là thuộc tính của *phòng*, nghĩa là chỉ ai đang mở đúng đoạn chat mới nghe
chuông — không đủ, vì người ta gọi lúc bên kia đang ở trang bất kỳ. Thêm
`GET /conversations/current-call`: cuộc gọi đang mở của **một người**, tìm từ
chính họ chứ không từ một phòng (`ConsultationCallService.current`, lọc theo
`endedAt IS NULL` + phiên của họ), trả kèm `conversationSlug`,
`consultationSlug`, tên đối phương và `activeCall`. Hầu như lúc nào cũng trả
`null` nên hỏi mỗi vòng sync vẫn rẻ. Hộp thoại đổ chuông
(`components/consultation/call-ringer.tsx`) gắn ở root layout cạnh
`RealtimeEffect` — cùng chỗ với kết nối realtime mà nó đi nhờ — nên hiện ở mọi
trang, trừ chính `/call/`. Hai tiếng bíp dùng lại Web Audio của hộp thoại tư
vấn ngay (bước 6b).

**Cuộc gọi có cửa sổ riêng.** `/call/[conversationSlug]` (`app/call/`, không
header/footer) là nơi cuộc gọi thật sự diễn ra; phòng chat chỉ mở nó ra, nên
cuộc trò chuyện vẫn nằm nguyên phía sau. **Chỉ cửa sổ chạm micro**:
`use-call.ts` nay chỉ cửa sổ dùng, còn phòng chỉ giữ hai nút gọi ở header và
thanh trạng thái với "mở cửa sổ" + "cúp máy / từ chối" — hai thao tác đó không
cần media. `window.open` 960×640 đặt tên theo cuộc trò chuyện nên bấm gọi lần
nữa là nâng đúng cửa sổ đang mở; popup bị chặn thì rơi về tab mới, chặn nốt thì
đi thẳng trong trang hiện tại. Popup chỉ mở được **ngay trong cú bấm**, nên
nhận máy ở hộp thoại chuông không gọi API trước — chính cửa sổ mới là bên bắt
máy, bằng đúng endpoint ở trên. Đóng cửa sổ là cúp máy: `pagehide` gửi
`call/end` bằng `fetch` kèm `keepalive`, vì trang đang đóng không kịp `await`
(cron dọn cuộc treo bên dưới vẫn là lưới cuối).

**Cửa sổ báo ngược về trang** (`lib/call-broadcast.ts`). Không ai gửi hint cho
chính mình, nên phòng vừa bấm gọi sẽ còn hiện nút gọi tới tận vòng poll sau —
tưởng như chưa có gì xảy ra. Cửa sổ phát một thông điệp `BroadcastChannel`
**không mang dữ liệu**, đúng tinh thần hint của Agora (backend vẫn là nguồn sự
thật duy nhất), mọi tab đang mở nhận được thì `requestSync`.

**Token.** `RtcTokenBuilder` của `agora-token`, channel chính là `roomId`
(uuid), `uid` = 1 cho khách và 2 cho luật sư. Không dùng `userId` làm `uid` vì
`uid` lộ ra cho người còn lại trong channel, mà vai thì hai bên đã biết của
nhau rồi. Hệ quả có lợi: hai tab cùng một người vào cùng `uid` thì Agora đạp
tab trước ra — đúng điều mình muốn ở một cuộc gọi. Token sống một giờ; phiên có
thể dài hơn, nên SDK báo sắp hết hạn thì client xin lại đúng endpoint trên và
`renewToken`, giống cách Signaling đang gia hạn.

**Dọn cuộc gọi treo.** Đóng tab giữa cuộc gọi thì không ai gửi `end`, nên cron
mỗi phút của riêng module cuộc gọi (`ConsultationCallSweeperService`, tách khỏi
`ConsultationSchedulerService` vì chỗ đó lo hạn chót và tiền của phiên, còn đây
chỉ dọn bản ghi cuộc gọi) đóng những cuộc còn `endedAt IS NULL`: chưa ai bắt sau `CALL_RING_SECONDS` (45 giây) → `no_answer`
kèm chuông `call_missed`; phiên không còn `in_progress` → `session_ended`. 45
giây là hằng số trong code, không phải tham số `PlatformSettings`: nó là chi
tiết kỹ thuật của cuộc gọi, không phải chính sách như mốc huỷ hay hạn khiếu
nại. Handler cũng từ chối thao tác trên cuộc đã đóng, nên cron chậm vài chục
giây không gây sai (§2.8).

**Cuộc gọi không chạm tiền.** Tiền vẫn chốt theo phiên lúc thuê (§1, §6);
`durationSeconds` chỉ dùng làm bằng chứng khi tranh chấp và hiện trong nhật ký
phiên ở khu admin. Không có đường nào từ cuộc gọi đi vào sổ cái, nên bất biến
§6 không bị ảnh hưởng.

**Tiếng trước, hình sau — trong cùng một cuộc gọi.** Vào cuộc là bật mic; camera
là nút riêng, ai muốn thì bật, và **camera bị từ chối không làm hỏng cuộc gọi**
(khác mic: không có tiếng thì không còn là cuộc tư vấn, nên mic hỏng là cúp
máy). Khung hình chỉ dựng khi thực sự có người bật camera, nên một cuộc gọi
thuần tiếng trông y như trước. Không thêm cột nào để ghi "cuộc này có video":
`durationSeconds` đã đủ làm bằng chứng, và bật/tắt camera giữa chừng thì một cờ
cũng không mô tả nổi.

**Cuộc gọi trong luồng tin.** Như Messenger/Zalo, mỗi cuộc gọi đã đóng thành
một dòng giữa các tin nhắn: tin `type: 'call'` trong `consultation_messages`
do backend ghi (`CallMessageService`) ngay sau khi `end()` hoặc cron đóng cuộc
gọi, trước khi rung bên kia. Người gửi là **người gọi**, người nhận là người
được gọi, nên dòng nằm bên phía người gọi và đi qua đúng đường của một tin
thường: hint, số chưa đọc, dòng tin cuối trong hộp thư, đồng bộ. Tin mang
`call: { callId, outcome, durationSeconds }`, `content` rỗng. `outcome` tính
một lần lúc đóng (`callOutcome` trong `consultation-call.rules.ts`): đã bắt
máy là `answered` (kể cả bị cắt vì hết phiên), từ chối là `declined`, còn lại
(hết giờ đổ chuông, người gọi huỷ, hết phiên lúc đang đổ chuông) là `missed`.
Mỗi bên tự diễn đạt: `missed` là "Cuộc gọi nhỡ" (chữ đỏ) với người được gọi và
"Không có người trả lời" với người gọi; `declined` là "Bạn đã từ chối cuộc gọi" /
"Cuộc gọi bị từ chối"; `answered` là "Cuộc gọi đi / đến · 12 phút 30 giây". Chỉ
cuộc gọi nhỡ để chưa đọc cho người bị nhỡ; các kiểu khác `readAt` là lúc đóng
vì cả hai đều đã thấy. Hộp thư dùng `previewOfCall` ("Cuộc gọi · 5 phút",
"Cuộc gọi nhỡ"). Chỉ ghi "Cuộc gọi", không tách thoại / video, vì backend
không biết cuộc gọi có bật camera (mục trên). Không trả lời, thả cảm xúc hay
thu hồi được (`message.cannotActOnCall`), và "Đã xem" không gắn vào nó.
Mongo không nằm trong transaction Postgres của cuộc gọi, nên dòng được ghi sau
khi cuộc gọi đã đóng, với `clientMessageId = call-<id>`: ghi lại (cron chạy lại,
thử lại) vẫn chỉ một dòng; ghi hỏng thì chỉ log, không làm hỏng việc cúp máy.
Không tạo dòng cho các cuộc gọi trước khi có tính năng này (chốt 2026-11-26).
Bản ghi hội thoại của admin hiện dòng này với người gọi là người gửi.

**Kiểm tới đâu được.** `RtcTokenBuilder` chỉ là phép ký, không gọi ra ngoài,
nên e2e dựng được token bằng App ID/Certificate giả (32 ký tự hex) và kiểm trọn
vòng một cuộc gọi qua service thật: tạo, bắt máy, cúp, thời lượng, không ai
bắt, phiên sai trạng thái, người ngoài. Âm thanh thật thì cần Agora thật, nên
Playwright chỉ kiểm phần giao diện quyết định được tại chỗ (nút gọi hiện/ẩn
đúng, lý do khi không gọi được, bấm gọi mở đúng cửa sổ, và chuông hiện trên một
trang không liên quan gì tới cuộc trò chuyện rồi nhận máy mở cửa sổ).

### Push lên app mobile (FCM)

Bước 9 của app (`mobile-app.md`). Khi app đang mở thì hint Agora và polling
đã đủ; push là đường duy nhất báo tin cho một điện thoại đang để app ở nền
hoặc đã tắt app.

- **Thiết bị**: bảng `PushTokens` (migration 053: `userId` → `Users` ON DELETE
  CASCADE, `token` unique, `platform` android/ios, `language` vi/en,
  `lastSeenAt`), tách khỏi `RealtimeDevices` vì dòng ở đó hết hạn đúng lúc
  app tắt. `POST /push/tokens` đăng ký hoặc làm mới (token đã thuộc tài khoản
  khác thì chuyển sang tài khoản mới: máy đổi người dùng), `POST
  /push/tokens/remove` trước khi đăng xuất (token đi trong body, không nằm
  trên URL). Chỉ khách và luật sư; FCM báo token chết thì xoá. Cột
  `sessionId` (migration 066) ghi phiên Keycloak đã đăng ký token: đăng nhập
  trên điện thoại khác thay phiên đó thì token của máy cũ bị xoá, máy cũ không
  nhận thông báo của tài khoản nữa ([`keycloak-auth.md`](./keycloak-auth.md)
  mục "Một phiên cho mỗi loại thiết bị").
- **Gửi gì**: mọi dòng chuông (`Notifications`) của người nhận, cộng hai push
  riêng của cuộc gọi: `ringing` (ai gọi, phiên nào, `ringingUntil`, sống tới
  lúc hết đổ chuông) và `ended` (gỡ màn đổ chuông). Push chỉ mang id, `type`
  và `data` của chuông, không mang nội dung tin nhắn (như hệ thống tương tự). Android nhận
  push chỉ có dữ liệu và app tự hiện thông báo bằng đúng câu của chuông trong
  app; iOS không đánh thức app cho push chỉ dữ liệu nên kèm một câu chung
  theo nhóm (tin nhắn, cuộc gọi, lịch hẹn, ví...) theo ngôn ngữ của máy, không
  có tên người hay tên dịch vụ trên màn hình khoá.
- **Outbox, không gửi trong transaction**: nhiều chuông được ghi trong
  transaction của nghiệp vụ; gửi ngay có thể báo một việc rồi bị rollback.
  `Notifications.pushedAt` (null = chưa gửi, các dòng có trước migration được
  đánh dấu đã gửi) là outbox: ghi chuông chỉ "huých" `PushDispatcherService`
  (0,3 giây và 3 giây sau), dispatcher nhận các dòng đã commit bằng `UPDATE …
  WHERE id IN (SELECT … FOR UPDATE SKIP LOCKED) RETURNING`, hai instance không
  gửi trùng; cứ 30 giây quét lại phòng khi huých sớm quá. Chuông quá 10 phút
  chưa gửi thì bỏ, không gửi tin cũ.
- **Ưu tiên**: yêu cầu tư vấn ngay và cuộc gọi gửi ưu tiên cao, hạn sống ngắn
  (5 phút / tới lúc hết đổ chuông); còn lại ưu tiên thường, sống 1 ngày.
- **Cấu hình**: `FIREBASE_SERVICE_ACCOUNT_BASE64` (service account JSON của
  Firebase, base64) hoặc `FIREBASE_SERVICE_ACCOUNT_FILE`. Không đặt thì push
  tắt, mọi thứ khác chạy như cũ. Firebase gói miễn phí (Spark) đủ dùng; push
  iOS thật cần thêm APNs key trong Firebase (tài khoản Apple Developer).

## 5. Kiểm duyệt luật sư

```mermaid
stateDiagram-v2
  [*] --> draft : đăng ký vai trò luật sư
  draft --> pending : gửi hồ sơ và giấy tờ
  pending --> approved : admin duyệt
  pending --> rejected : admin từ chối kèm lý do
  rejected --> pending : sửa và gửi lại
```

| Trạng thái | Sửa thông tin chung, lĩnh vực | Sửa số chứng chỉ, đoàn luật sư, học vấn/công tác | Thêm/xoá giấy tờ | Gửi duyệt |
|---|---|---|---|---|
| `draft` | ✓ | ✓ | ✓ | ✓ |
| `pending` | ✗ | ✗ | ✗ | ✗ |
| `approved` | ✗ (qua yêu cầu cập nhật) | ✗ (qua yêu cầu cập nhật) | ✗ (qua yêu cầu cập nhật) | ✗ |
| `rejected` | ✓ | ✓ | ✓ | ✓ |

**Hồ sơ đã duyệt chỉ đổi qua yêu cầu cập nhật** (Hoàng, 2026-11-26). Mọi
trường của hồ sơ hành nghề là thứ admin đã xác nhận khi duyệt, không riêng số
chứng chỉ: sửa thẳng thì luật sư tự nâng lên "50 năm kinh nghiệm" hay thêm lĩnh
vực chưa được kiểm mà khách vẫn thấy dấu "Đã xác minh". Nên sau khi duyệt,
`PATCH /lawyers/me` từ chối mọi trường (`lawyer.profileNeedsUpdateRequest`), và
yêu cầu cập nhật (`LawyerVerificationRequests` loại `update`) mang cả giới
thiệu, số năm kinh nghiệm, công ty luật, tỉnh/thành, lĩnh vực (kèm tên, để đọc
lại không đổi nếu lĩnh vực bị đổi tên) bên cạnh số chứng chỉ, đoàn luật sư,
học vấn/công tác và giấy tờ. Bắt đầu yêu cầu thì `proposedChanges` chép toàn bộ
giá trị đang hiện; thay đổi là chỗ khác với hồ sơ. Gửi duyệt cần có thay đổi và
hồ sơ sau cập nhật vẫn đủ điều kiện như lần gửi đầu (giới thiệu, kinh nghiệm,
ít nhất 1 lĩnh vực…). Duyệt thì áp hết một lượt; lĩnh vực admin đã ẩn từ lúc
gửi thì bị bỏ thay vì chặn việc duyệt. Yêu cầu gửi trước thay đổi này chỉ có số
chứng chỉ và đoàn luật sư: các trường khác giữ nguyên khi duyệt. Tên, số điện
thoại, ảnh đại diện là thông tin tài khoản, vẫn sửa thẳng. Code giữ tên
`CredentialUpdate` cho yêu cầu này; giao diện gọi là "Cập nhật hồ sơ hành
nghề".

**Học vấn/công tác cũng là thông tin admin xác nhận** (bằng cấp, nơi công tác
là căn cứ để khách tin hồ sơ "Đã xác minh"). Trước lần duyệt đầu luật sư sửa
thẳng, admin duyệt cùng cả hồ sơ; sau khi duyệt thì thêm/sửa/gỡ đi qua yêu cầu
cập nhật chứng chỉ, y như giấy tờ: mục mới là dòng `pending` gắn
`proposedByRequestId`, sửa một mục = đề xuất bản mới + gỡ bản cũ
(`proposedChanges.supersedeExperienceIds`), duyệt thì mục mới thành `active`,
mục bị gỡ thành `superseded` (giữ lại làm lịch sử), từ chối/huỷ thì xoá các mục
đề xuất. Trang công khai chỉ hiện mục `active`. Mỗi mục công tác có **địa chỉ
nơi công tác**: bắt buộc với nơi đang công tác (không có ngày kết thúc), tuỳ
chọn với nơi đã nghỉ, không có với học vấn; admin kiểm tra và liên hệ xác minh
khi cần (tham khảo hệ thống tương tự: nơi công tác và địa chỉ của bác sĩ lấy từ dữ liệu
chứng chỉ, không cho tự khai). Bằng chứng tải lên trong cùng yêu cầu: loại
giấy tờ **Bằng cấp** (`degree`) cho học vấn, xác nhận nơi công tác để ở "Giấy
tờ khác".

Điều kiện gửi duyệt: có giới thiệu, số năm kinh nghiệm, số chứng chỉ hành
nghề, đoàn luật sư, ít nhất 1 lĩnh vực, và đủ 2 giấy tờ bắt buộc là **chứng chỉ
hành nghề** (`license`) và **thẻ luật sư** (`bar_card`). CCCD và giấy tờ khác
là tuỳ chọn. Thiếu mục nào thì API trả về danh sách `missingRequirements`.

Chỉ luật sư `approved`, `Users.isActive = true` và tài khoản chưa bị xoá mới hiện trong tìm kiếm và
nhận được yêu cầu. Gửi duyệt thì mọi admin nhận thông báo; kết quả duyệt gửi
cho luật sư qua `Notifications`.

## 6. Dòng tiền

```mermaid
stateDiagram-v2
  [*] --> held : tiền vào ESCROW
  held --> refunded : rejected, expired, cancelled
  held --> released : completed, tiền vào pendingBalance luật sư
  released --> settled : hết 72 giờ hoặc admin bác khiếu nại
  released --> refunded : admin hoàn toàn bộ
  released --> partially_refunded : admin hoàn một phần
```

Ví dụ: dịch vụ 500.000đ, phí 10%.

| Sự kiện | Chuyển tiền | `settlementStatus` |
|---|---|---|
| User nạp 1.000.000đ qua PayOS | ngoài hệ thống → user `balance` +1.000.000 | |
| Thuê | user `balance` → `ESCROW`: 500.000 | `held` |
| Hoàn thành | `ESCROW` → luật sư `pendingBalance`: 450.000; `ESCROW` → `PLATFORM_REVENUE`: 50.000 | `released` |
| Hết 72 giờ không khiếu nại | luật sư `pendingBalance` → `balance`: 450.000 | `settled` |
| Từ chối / hết hạn / huỷ / luật sư vắng mặt | `ESCROW` → user `balance`: 500.000 | `refunded` |
| Tranh chấp, admin hoàn X đồng | lấy từ `pendingBalance` luật sư và `PLATFORM_REVENUE` theo tỷ lệ 90/10, trả user | `partially_refunded` |
| Rút tiền | user `balance` → `ESCROW` khi tạo yêu cầu; tiền rời `ESCROW` bằng `withdrawal_payout` khi khoản chi thành công (admin chuyển tay rồi ghi lại, hoặc PayOS báo `SUCCEEDED` ở bước 5.10); admin từ chối thì `ESCROW` → user | |

Vì thu nhập nằm ở `pendingBalance` trong 72 giờ, hoàn tiền khi tranh chấp
không bao giờ phải trừ vào số dư luật sư đã rút được, nên ví không bị âm.

**Quy tắc bắt buộc**

- Tiền là số nguyên VND, kiểu `bigint`. TypeORM trả `bigint` dạng string, dùng
  transformer sang `number` (an toàn tới 2^53).
- Mỗi lần chuyển tiền chạy trong một DB transaction, khoá các dòng ví liên quan
  bằng `SELECT … FOR UPDATE` theo thứ tự `id` tăng dần để tránh deadlock.
- `idempotencyKey` unique theo `(idempotencyKey, direction)`, vd
  `consultation:42:release`, `consultation:42:refund`, `topup:9001`. Gọi lại
  lần hai thì không có tiền nào di chuyển; database cũng từ chối nếu lọt qua.
- Webhook PayOS / IPN MoMo kiểm chữ ký và số tiền, rồi chỉ cộng tiền khi
  `UPDATE "TopupOrders" SET status = 'paid' WHERE "orderCode" = $1 AND status = 'pending'`
  cập nhật được đúng một dòng.
- Bất biến kiểm tra được bất cứ lúc nào:
  tổng (`balance` + `pendingBalance`) của mọi ví = tổng nạp + **tổng nạp quỹ
  khuyến mãi từ ngoài** (`promotion_funding`, V1) + điều chỉnh ròng − tổng đã
  chi trả rút tiền (− hoàn khi xoá cưỡng bức); và `balanceAfter` của dòng sổ cái mới nhất của
  mỗi bucket = số dư hiện tại của bucket đó.
- **Luật sư xem thu nhập của mình** ở `/lawyer/earnings` (module `earnings`,
  chỉ đọc). Trang tách rõ hai thứ hay bị lẫn: số dư ví (rút được /
  `pendingBalance` đang chờ hết hạn khiếu nại) lấy từ `WalletService`, còn
  tiền của phiên chưa kết thúc (`held`) báo riêng là "chưa phải của bạn", vì
  khách huỷ thì nó quay về.
  **Tổng thu nhập và phí đọc từ sổ cái, không cộng từ `Consultations`**: hoàn
  tiền tranh chấp lấy lại một phần thu nhập đã giải ngân (§6), và chỉ sổ cái
  biết luật sư giữ lại bao nhiêu — `Consultations.lawyerEarning` vẫn là số
  chốt lúc thuê. Thu nhập = tổng `consultation_release` ghi có trừ
  `consultation_refund` ghi nợ trên ví luật sư (hoàn tranh chấp là loại hoàn
  duy nhất trừ vào ví luật sư; hoàn thường trừ `ESCROW`); phí = tổng
  `platform_fee` trừ phần hoàn, lấy trên `PLATFORM_REVENUE` theo các phiên
  của luật sư đó. Danh sách liệt kê cả phiên `refunded` và
  `partially_refunded` để luật sư thấy phiên nào bị lấy lại tiền.
- **Chỗ nối giữa ba module tiền** (nạp → phiên tư vấn → rút) có test riêng
  `backend/test/money-loop.e2e-spec.ts`: một lượt đi hết từ đơn nạp đã thanh
  toán, qua đặt lịch và kết quả tư vấn, hết hạn khiếu nại, tới lệnh rút được
  admin chi trả; đồng thời kiểm thu nhập còn trong `pendingBalance` thì không
  rút được, và bất biến §6 không xê dịch sau cả chuỗi. Từng khúc đã có spec
  riêng (`topup`, `consultation-lifecycle`, `withdrawal`); chỉ ở đây mới thấy
  tiền giao từ module này sang module kia có nguyên vẹn hay không.

**API ví cho phiên tư vấn** (`WalletService`, `backend/src/modules/wallet`,
bước 4 gọi). Mọi hàm nhận `EntityManager` của bên gọi để đổi trạng thái phiên
và chuyển tiền trong cùng một transaction; số tiền lấy từ `Consultations`
(`price`, `lawyerEarning`, `platformFee`). Gọi lại cùng một phiên thì không làm
gì và trả `false`; số tiền 0 (phiên miễn phí) cũng không làm gì.

| Hàm | Khi nào | Tiền đi | Kiểm tra |
|---|---|---|---|
| `holdForConsultation(m, { consultationId, userId, amount })` | Thuê | user `balance` → `ESCROW` | Thiếu tiền → `BadRequestException` (`wallet.insufficientBalance`) |
| `refundConsultation(m, { consultationId, userId, amount })` | Từ chối, hết hạn, huỷ, luật sư vắng mặt | `ESCROW` → user `balance` | Phải đã giữ đúng `amount`, chưa release |
| `releaseConsultation(m, { consultationId, lawyerUserId, lawyerEarning, platformFee })` | Hoàn thành | `ESCROW` → luật sư `pendingBalance` + `PLATFORM_REVENUE` | `lawyerEarning + platformFee` = số đã giữ, chưa hoàn |
| `settleEarning(m, { consultationId, lawyerUserId, amount })` | Hết `earningHoldHours`, không khiếu nại | luật sư `pendingBalance` → `balance` | Phải đã release đúng `amount` |

Kiểm tra sai thì ném `LedgerMismatchError` (lỗi của bên gọi, không phải lỗi
người dùng).

| Hàm | Khi nào | Tiền đi | Kiểm tra |
|---|---|---|---|
| `refundDisputedConsultation(m, { consultationId, userId, lawyerUserId, amount, lawyerEarning, platformFee })` | Admin chấp nhận khiếu nại (bước 7b) | luật sư `pendingBalance` + `PLATFORM_REVENUE` → user `balance` theo tỷ lệ lúc thuê (`splitDisputeRefund`, làm tròn phần luật sư); phần thu nhập còn lại `pendingBalance` → `balance` ngay | Đã release đúng `lawyerEarning` và `fee`, chưa settle, chưa hoàn khiếu nại; `amount` từ 1 tới giá |

Hàm này chỉ thêm vào ví, không đổi hàm cũ: hoàn và chốt phần còn lại trong cùng
một lần chuyển, nên `settleEarning` (đòi đúng số đã release) không phải sửa.
Khiếu nại chỉ mở được khi phiên `completed`, tiền `released` và `now < settleAt`;
lệnh đổi sang `disputed` lặp lại điều kiện đó trong `UPDATE … WHERE`, còn cron
chỉ chốt phiên `completed`, nên khiếu nại và chốt thu nhập không thể cùng xảy
ra. Admin bác khiếu nại thì phiên về `completed`, cron chốt như thường (ngay
nếu `settleAt` đã qua).
`Consultations.settlementStatus` (migration 040) đổi cùng transaction với lệnh
chuyển tiền; `settleAt` ghi lúc release. Phiên có trước migration (dữ liệu
demo) được điền theo `status`.
- Rút tiền: tối thiểu `minWithdrawalAmount`, tổng mỗi ngày không vượt
  `dailyWithdrawalLimit`, admin duyệt tay và ghi `payoutReference` (mã giao dịch
  ngân hàng).

**API ví cho rút tiền** (`WalletService`, cùng dạng với nhóm phiên tư vấn: nhận
`EntityManager`, gọi lại lần hai không chuyển tiền).

| Hàm | Khi nào | Tiền đi | `idempotencyKey` |
|---|---|---|---|
| `holdForWithdrawal` | Người dùng tạo lệnh | user `balance` → `ESCROW` | `withdrawal:<id>:hold` |
| `refundWithdrawal` | Admin từ chối, hoặc người dùng tự huỷ | `ESCROW` → user `balance` | `withdrawal:<id>:refund` |
| `payoutWithdrawal` | Admin đã chuyển khoản xong | ghi nợ `ESCROW` một dòng (đầu kia ngoài hệ thống) | `withdrawal:<id>:payout` |

Lệnh rút chỉ rời trạng thái `pending` ở một chỗ duy nhất
(`WithdrawalService.moveOutOfPending`): khoá dòng, kiểm tra còn `pending`,
chuyển tiền và đổi trạng thái trong cùng một transaction. Hai admin bấm cùng
lúc, hay admin duyệt trong khi người dùng bấm huỷ, thì chỉ một bên thắng.
Tham khảo hệ thống tương tự: chỗ này họ hoàn tiền rồi mới cập nhật trạng thái ở lệnh
riêng, và chính comment trong code của họ ghi nhận có thể hoàn tiền hai lần.

## 7. Tác vụ tự động

Một cron mỗi phút (`@nestjs/schedule`, `ConsultationSchedulerService`) quét
database, mỗi tác vụ tối đa 100 phiên một lượt, mỗi phiên một transaction
riêng (một phiên lỗi không chặn phiên khác). Không cần Redis, server
khởi động lại không mất việc. Mỗi tác vụ chỉ chuyển trạng thái khi trạng thái
hiện tại còn đúng (`UPDATE … WHERE status = 'confirmed'`), nên chạy lặp lại
không gây hại.

| Tác vụ | Điều kiện | Kết quả |
|---|---|---|
| Hết hạn yêu cầu | `requested` và `respondBy <= now` | `expired`, hoàn tiền, báo user |
| Bắt đầu phiên | `confirmed` và `startAt <= now` | `in_progress`, báo hai bên (luật sư `busy`: bước 4c/6) |
| Nhắc lịch | `confirmed` và `startAt - reminderBeforeMinutes <= now < startAt`, chưa có `reminder_sent` `{kind: start}` | Thông báo + email hai bên (email gửi sau commit, lỗi mail không làm lại), ghi `reminder_sent` |
| Nhắc luật sư vắng | `in_progress`, `startAt + noShowCancelMinutes - 5 phút <= now < endAt`, chưa `lawyer_joined`, chưa có `reminder_sent` `{kind: absence_lawyer}` | Nhắc luật sư `consultation_absence_reminder` `{minutes}` |
| Báo khách được huỷ | `in_progress`, `startAt + noShowCancelMinutes <= now < endAt`, chưa `lawyer_joined`, chưa có `reminder_sent` `{kind: absence_client}` | Báo khách `consultation_absence_cancellable` |
| Kết thúc giờ phiên | `in_progress` và `endAt <= now`, luật sư chưa có mặt | Vắng mặt: `cancelled`, hoàn 100% (từ bước 6) |
| Phòng đóng | `in_progress` và `endAt + roomGraceMinutes <= now` | `awaiting_summary` (ghi `status_changed`); chưa có `reminder_sent` `{kind: summary}` thì báo khách `consultation_ended`, nhắc luật sư `summary_required`. Bản thân phòng đóng theo giờ, cron chuyển trạng thái và báo. Phiên quá giờ từ trước khi có trạng thái này được chuyển ở lần chạy đầu, không báo lại nếu đã nhắc |
| Nhắc lại kết quả | `awaiting_summary`, `endAt` đã qua 1 giờ (và chưa quá 24 giờ) / đã qua 24 giờ, chưa có `reminder_sent` `{kind: summary_hour}` / `{kind: summary_day}` | Nhắc luật sư `summary_required`. Phiên đã quá 24 giờ chỉ nhận lời nhắc 24 giờ |
| Chốt thu nhập | `settlementStatus = released`, `settleAt <= now`, không `disputed` | `pendingBalance` → `balance`, `settled` |
| Đối soát đơn nạp (5 phút/lần) | `TopupOrders.pending` tạo quá 2 phút | Hỏi lại cổng: `paid` → cộng ví; huỷ/thất bại → cập nhật; quá `expiresAt` → `expired` |
| Luật sư mất kết nối | `lastSeenAt` quá 2 phút | `offline` |

**Xoá tài khoản.** Người dùng tự xoá (nhập lại mật khẩu — tài khoản tạo bằng
Google chưa đặt mật khẩu thì nhập mã 6 số gửi email, bảng `AccountDeletionCodes`,
xem `keycloak-auth.md` mục "Đăng nhập bằng Google" —, bắt buộc chọn một lý
do: không còn nhu cầu, đã dùng dịch vụ khác, trải nghiệm chưa tốt, lo ngại
quyền riêng tư, hoặc lý do khác kèm ghi chú; lưu ở `Users.deletionReason` và
`Users.deletionNote`) hoặc admin xoá đều là xoá mềm: ghi `Users.deletedAt`, tài khoản bị chặn ngay (đăng nhập, token đang
dùng, danh sách duyệt luật sư) và chỉ admin khôi phục được. Một cron riêng chạy
3 giờ sáng mỗi ngày (và khi server khởi động) **ẩn danh hoá** các tài khoản quá
`ACCOUNT_DELETION_GRACE_DAYS` ngày (mặc định 14), sau đó không khôi phục được:

| Giữ lại | Xoá |
|---|---|
| Hàng `Users` (id, role, ngày tạo, `deletedAt`, `anonymizedAt`, `deletionReason` để thống kê) | Ghi chú lý do khác (`deletionNote`), tên, email (đổi thành `deleted-<id>@deleted.invalid` để email thật đăng ký lại được), SĐT, mật khẩu, ngày sinh, ảnh đại diện, `BankAccounts`, `WithdrawalCodes`, **user Keycloak** (giữ email và mật khẩu; xoá sau transaction ẩn danh hoá, lỗi thì cron lượt sau xoá tiếp — `keycloak-auth.md`) |
| Hàng `LawyerProfiles` (id, slug, điểm đánh giá, số phiên, lĩnh vực); `LawyerServices` (tắt `isActive`) | Giới thiệu, số chứng chỉ, đoàn luật sư, công ty, tỉnh; `LawyerExperiences`, `LawyerDocuments` (kèm file), `LawyerVerificationRequests`, `LawyerAvailabilities` |
| Các bản ghi phải giữ ở bước 4–5: phiên tư vấn, đánh giá, giao dịch ví | `ChatSessions` + tin nhắn Mongo + file đính kèm, `Notifications`, `PasswordResetTokens` |

Giữ hàng `Users`/`LawyerProfiles` để các bảng tiền và phiên tư vấn sau này vẫn
trỏ khoá ngoại hợp lệ; giao diện hiển thị "Tài khoản đã xoá" dựa vào
`anonymizedAt`. Khi thêm bảng mới trỏ tới `Users`/`LawyerProfiles`, phải quyết
định bảng đó là dữ liệu cá nhân (thêm vào phần xoá trong
`AccountPurgeService.anonymize`) hay bản ghi cần giữ (để nguyên), và dùng
`ON DELETE RESTRICT` thay vì `CASCADE` cho bản ghi cần giữ.

**Điều kiện xoá khi có ví và phiên tư vấn (làm ở bước 4–5).** Tham khảo hệ thống tương tự
(chặn xoá khi ví còn số dư, admin có tuỳ chọn xoá cưỡng bức rồi hoàn tiền):

- Không cho xoá (người dùng tự xoá và admin xoá thường) khi:
  - ví còn `balance` hoặc `pendingBalance` khác 0, hoặc còn `WithdrawalRequests`
    đang xử lý;
  - còn phiên tư vấn chưa kết thúc (`requested`, `confirmed`, `in_progress`)
    hoặc đang khiếu nại (`disputed`).
  API trả về lỗi kèm danh sách lý do để giao diện hướng dẫn (rút tiền trước,
  huỷ/hoàn tất phiên trước). ✅ Đã làm ở bước 5.3:
  `AccountDeletionGuard.assertDeletable` chạy cho cả người dùng tự xoá lẫn admin
  xoá thường, trả mã lý do (`walletBalance`, `pendingWithdrawal`,
  `activeConsultation`) trong `data` của lỗi.
- Admin có tuỳ chọn **xoá cưỡng bức**: huỷ các phiên chưa diễn ra (hoàn tiền
  cho người dùng theo luồng huỷ thường), rồi ghi một giao dịch hoàn số dư ví
  còn lại (loại `account_deletion_refund`, admin chuyển khoản thủ công và đánh
  dấu đã hoàn). Mục "Đã xoá" của admin hiện số dư ví và trạng thái đã hoàn tiền.
  ✅ `POST /users/:id/force-delete` làm cả ba việc trong **một** transaction,
  đúng thứ tự: chặn tài khoản → huỷ và hoàn tiền mọi phiên chưa kết thúc
  (`requested`, `confirmed`, `in_progress`, ở cả hai vai) → ghi số dư còn lại
  ra khỏi ví kèm ghi chú bắt buộc. Hoàn tiền phải xong **trước** khi ghi số dư
  ra, nếu không tiền vừa về từ `ESCROW` sẽ nằm lại trong ví của tài khoản đã
  xoá. Bên còn lại nhận thông báo `consultation_cancelled`; tài khoản bị xoá
  thì không. `cancelledById` là id của admin nên trang phiên của bên còn lại
  ghi "LegalMateVN đã huỷ lịch hẹn này" (`cancelledBy = admin`), không phải
  "Luật sư đã huỷ". Trả về `cancelledConsultations` để giao diện báo đã huỷ mấy phiên.
  **Phiên đang khiếu nại (`disputed`) vẫn chặn xoá**: tiền đã giải ngân và đang
  tranh chấp, không thuộc phần việc của lệnh xoá — admin phải xử lý khiếu nại
  trước (bước 7).
  Phần huỷ phiên nằm ở `AccountDeletionCancellations` trong module `user`, không
  gọi `ConsultationLifecycleService` vì `ConsultationModule` đã import
  `UserModule` (để lấy URL ảnh đại diện) nên không import ngược lại được; cách
  này giống `AccountDeletionGuard` — làm việc qua entity, tiền vẫn để
  `WalletService` lo.
- Ví, giao dịch, phiên tư vấn, đánh giá, **lệnh rút tiền** là bản ghi cần giữ:
  không xoá khi ẩn danh hoá, chỉ hiện tên "Tài khoản đã xoá". Riêng
  `BankAccounts` là dữ liệu cá nhân nên xoá hẳn; `WithdrawalRequests` giữ
  `bankSnapshot` (số tài khoản, tên chủ tài khoản) vì đó là bằng chứng đã chi
  tiền, và `bankAccountId` thành `NULL`.

**Tin nhắn khi một bên bị xoá hoặc bị khoá (làm ở bước 6).** Khác hệ thống tương tự (xoá luôn
cuộc trò chuyện của tài khoản bị xoá, nên bên còn lại mất lịch sử):

- Chat với AI (`ChatSessions` + Mongo) chỉ chủ tài khoản xem: xoá khi ẩn danh
  hoá như hiện nay.
- `Conversations` / `Messages` giữa người dùng và luật sư là bản ghi cần giữ:
  không xoá khi ẩn danh hoá, kể cả file đính kèm, vì luật sư cần xem lại nội
  dung đã tư vấn và đây là bằng chứng khi khiếu nại hoặc hoàn tiền.
- Bên còn lại vẫn đọc được tin nhắn cũ. Hiển thị theo trạng thái tài khoản kia:
  - đã xoá (`deletedAt` có giá trị, trong 14 ngày chờ hay đã ẩn danh): ảnh đại
    diện mặc định, tên "Tài khoản đã xoá", khoá ô nhập kèm dòng "Bạn không thể
    nhắn cho tài khoản này nữa"; admin khôi phục thì tên và ảnh hiện lại;
  - bị khoá (`isActive = false`): vẫn hiện tên và ảnh, ghi "Tài khoản tạm thời
    không hoạt động" (không nói là bị admin khoá), chặn gửi tin và đặt lịch mới.
- Điều khoản sử dụng phải nói rõ tin nhắn với luật sư được giữ lại sau khi xoá
  tài khoản, và giữ trong bao lâu.
- **Thời hạn lưu: 3 năm** kể từ lúc tin nhắn được gửi
  (`MESSAGE_RETENTION_DAYS`, mặc định 1095 ngày). Cron 3 giờ sáng
  (`MessageRetentionService`, cùng khung giờ với cron ẩn danh hoá) xoá nội dung
  quá hạn theo lô 500; cuộc trò chuyện và phiên tư vấn thì giữ, vì đó là bản ghi
  ai đã tư vấn cho ai và đã trả bao nhiêu. File đính kèm của lô đó xoá trên MinIO
  **trước** khi xoá tin nhắn (bước 6b): sót file thì nó sống lâu hơn tin nhắn trỏ
  tới nó mà không ai với tới được, còn sót tin nhắn thì lượt chạy hôm sau dọn
  tiếp.
- Chọn 3 năm vì đó là **thời hiệu khởi kiện tranh chấp hợp đồng** (Bộ luật Dân
  sự 2015, Điều 429) — khoảng thời gian dài nhất mà một trong hai bên còn có thể
  đưa vụ việc ra toà và cần tới bản ghi nội dung đã tư vấn. Giữ lâu hơn thì trái
  nguyên tắc "chỉ lưu trong thời gian cần cho mục đích đã thu thập" của **Luật
  Bảo vệ dữ liệu cá nhân 91/2025/QH15** (hiệu lực 01/01/2026, cùng Nghị định
  356/2025/NĐ-CP thay Nghị định 13/2023/NĐ-CP); giữ ngắn hơn thì có thể làm mất
  bằng chứng khi vụ việc vẫn còn khởi kiện được.
- Hệ quả phải ghi vào điều khoản sử dụng: người dùng **yêu cầu xoá** tin nhắn
  trong thời hạn này thì nền tảng từ chối được, vì đó là bản ghi cần cho việc
  giải quyết tranh chấp và cho nghĩa vụ của luật sư với khách hàng — Luật cũng
  loại trừ quyền xoá khi pháp luật không cho phép xoá. Dù vậy mọi dữ liệu cá
  nhân **khác** vẫn ẩn danh hoá sau 14 ngày như trên.
- Con số 3 năm là mặc định, đổi bằng một biến môi trường. Nếu giảng viên hoặc
  người hiểu luật muốn mốc khác (ví dụ 2 năm theo Luật Thương mại cho tranh chấp
  thương mại) thì chỉ cần đổi `MESSAGE_RETENTION_DAYS` và sửa điều khoản.

**Màn tài chính của admin** (bước 5.4, `/admin/finance`). Chỉ đọc — tiền chỉ
di chuyển từ màn ví, nạp tiền và rút tiền.

- Tiền đang ở đâu: số dư người dùng, `ESCROW`, `PLATFORM_REVENUE`, số lệnh rút
  đang chờ.
- Dòng tiền từ trước tới nay: tổng nạp, tổng chi trả rút, tổng phí nền tảng,
  điều chỉnh tay ròng, hoàn số dư khi xoá tài khoản, thu nhập luật sư đang chờ.
- **Kiểm tra bất biến §6 ngay trên màn hình**: tổng số dư mọi ví phải bằng
  tổng nạp + điều chỉnh ròng − tổng chi trả − tổng hoàn khi xoá. Lệch thì hiện
  cảnh báo đỏ kèm số tiền lệch thay vì giấu đi.
- Sổ cái toàn hệ thống, lọc theo loại giao dịch, hiện cả ví hệ thống lẫn ví của
  tài khoản đã xoá (truy vấn phải `withDeleted()` **trước** các join, nếu không
  TypeORM bỏ qua chủ ví đã xoá).
- **Phiên tư vấn đang giữ tiền**, sắp theo giờ kết thúc tăng dần nên phiên đã
  hết giờ nằm trên cùng — đúng thứ tự admin cần xử lý, không cần cột phụ hay
  biểu thức sắp xếp. Phiên `in_progress` đã quá `endAt` mà chưa có kết quả tư
  vấn được đánh dấu riêng và đếm thành một cảnh báo. Phiên luật sư không hề vào
  phòng được cron `noShow` tự huỷ và hoàn tiền; phiên luật sư có vào phòng thì
  admin xử lý ở `/admin/consultations` (dưới đây).
- **Màn theo dõi phiên tư vấn** (`/admin/consultations`,
  `ConsultationAdminController`). Chỉ đọc, trừ một thao tác cho phiên quá giờ
  (dưới đây); tranh chấp quyết định ở trang báo cáo. Danh sách mọi phiên, đặt
  mới nhất trước; tab quá giờ sắp theo `endAt` tăng dần.
  "Quá giờ" là một quy tắc dùng chung (`isAwaitingOutcome` cho từng phiên,
  `whereAwaitingOutcome` cho truy vấn): `in_progress`, tiền `held`, `endAt` đã
  qua — màn tài chính đếm bằng chính điều kiện đó nên hai màn luôn khớp số.
  Admin thấy tên và email thật của cả tài khoản đã xoá (kèm nhãn "đã xoá"),
  vì truy vấn `withDeleted()` trước các join. Nhật ký ghi người thao tác theo
  vai: khách, luật sư, hệ thống (`actorId` null, cron) hoặc admin (người
  khác hai bên, vd xoá cưỡng bức huỷ phiên bằng id của admin).
- **Admin xử lý phiên quá giờ mà luật sư có vào phòng** (bước 6a có
  `lawyer_joined` làm căn cứ). Trang phiên cho biết luật sư vào phòng lúc nào
  (hoặc chưa hề vào, khi đó cron `noShow` sẽ tự xử lý trong vài phút) và cho
  đọc lại tin nhắn, rồi admin chọn: để luật sư nộp kết quả, hoặc
  `POST /admin/consultations/:slug/cancel` — huỷ, hoàn 100% cho khách, luật sư
  không có thu nhập, **bắt buộc ghi lý do** (gửi cho cả hai bên, lưu ở
  `cancelReason`, `cancelledById` là admin). Chỉ làm được khi phiên còn
  `in_progress` và đã quá `endAt` (điều kiện lặp lại trong `UPDATE … WHERE`),
  nên luật sư nộp kết quả trước thì lệnh huỷ trả 409. Không cộng
  `noShowCount` / `cancelCount`: luật sư có mặt, lý do của admin là bản ghi.
- **Admin chỉ đọc tin nhắn khi chúng là căn cứ cho một quyết định**
  (`canAdminReadTranscript`): phiên quá giờ chưa có kết quả, đang khiếu nại,
  hoặc có báo cáo. Ngoài các trường hợp đó, `GET
  /admin/consultations/:slug/messages` trả 403 và trang không hiện phần tin
  nhắn. Chỉ trả tin nhắn của chính phiên đó, không phải cả cuộc trò chuyện
  nhiều phiên của cặp khách–luật sư. Module phiên tư vấn đọc collection
  `consultation_messages` trực tiếp (chỉ đọc), vì không import được module chat
  (module chat → realtime → luật sư → phiên tư vấn), giống cách module chat đọc
  `Consultations` qua entity.
- Thông báo `consultation_cancelled` do admin huỷ (phiên quá giờ, xoá cưỡng
  bức) mang `byAdmin: 1`, do luật sư vắng mặt mang `noShow: 1`, để chuông thông
  báo không ghi "{bên kia} đã huỷ" cho những lần bên kia không hề huỷ.

## 8. Lộ trình tạo bảng

| Bước | Bảng / thay đổi |
|---|---|
| 2. Luật sư và kiểm duyệt | `Role.lawyer`, `LawyerProfiles`, `LawyerExperiences`, `LawyerDocuments`, `LawyerVerificationRequests`, `PracticeAreas`, `LawyerPracticeAreas`, `PlatformSettings`, `Notifications` |
| 3. Dịch vụ và lịch | `LawyerServices`, `LawyerAvailabilities` (✅ migration 036) |
| 4. Phiên tư vấn | `Consultations` kèm 2 ràng buộc `EXCLUDE` (✅ migration 037), `settlementStatus` / `settleAt` và `ConsultationEvents` (✅ migration 040), `Conversations`, cron |
| 5. Ví và thanh toán | `Wallets` (+ 2 ví hệ thống), `WalletTransactions` (✅ migration 039), `TopupOrders` (✅ migration 041), `BankAccounts` và `WithdrawalRequests` (✅ migration 042), loại `account_deletion_refund` (✅ migration 043), `WithdrawalCodes` (✅ migration 051) |
| 6. Chat realtime | `Conversations`, `RealtimeDevices`, `consultation_messages` (MongoDB, mang luôn trạng thái gửi hint), Agora Signaling thay cho Socket.IO (§4 phần realtime), trạng thái sẵn sàng, đổ chuông tư vấn ngay |
| 7. Đánh giá, báo cáo | `Reviews` (✅ migration 038), `Reports` (✅ migration 044), xử lý tranh chấp |
| 8. Gọi điện | `ConsultationCallSessions` (migration 046; Agora RTC trên nền signaling của bước 6) |
| 10. Hóa đơn | `Invoices`, `InvoiceSeries` (migration 059) |
| 9. AI gợi ý luật sư | Không thêm bảng: AI trả `status: "no_context"`, backend gợi ý luật sư theo `PracticeAreas` |

Tư vấn ngay có dữ liệu từ bước 3–4, nhưng chỉ chạy trọn vẹn sau bước 6 (cần
realtime để đổ chuông và theo dõi `lastSeenAt`).

**Thông báo** (`Notifications.type`): `lawyer_verification_submitted` (gửi admin), `verification_approved`,
`verification_rejected`, `consultation_requested`, `instant_request_incoming`,
`consultation_confirmed`, `consultation_rejected`, `consultation_expired`,
`consultation_cancelled`, `consultation_reminder`, `consultation_started`,
`summary_required`, `consultation_ended` (gửi khách lúc phòng đóng), `consultation_absence_reminder` (gửi luật sư chưa có mặt), `consultation_absence_cancellable` (gửi khách khi được huỷ vì luật sư vắng), `consultation_completed`, `new_message`, `dispute_opened`,
`dispute_resolved`, `dispute_dismissed`, `report_submitted` (gửi admin), `report_resolved`, `review_received`, `review_updated` (gửi luật sư), `topup_succeeded`, `withdrawal_paid`, `withdrawal_rejected`.

`data` của thông báo chỉ là tham số để frontend dựng câu trong ngôn ngữ người
đọc, không bao giờ chứa nội dung tin nhắn. Riêng `new_message` và `call_missed`
mang thêm `conversationSlug` để chuông mở thẳng phòng chat (phòng là nơi giữ
cuộc trò chuyện, trang phiên chỉ dẫn sang).

## 9. Thống kê câu hỏi của trợ lý AI

Màn admin `/admin/questions` trả lời một câu: người dùng đang hỏi trợ lý những
gì, và chỗ nào kho tài liệu còn thiếu. Module `question-stats` chỉ đọc, không
tạo bảng nào.

Nguồn dữ liệu là `chat_messages` (Mongo): câu hỏi nằm ở message `role: "user"`,
còn `status` (AskStatus của repo `ai`) và `practiceArea` nằm ở message
`assistant` của cùng lượt, nên ghép hai thứ lại bằng `sessionId` + thời điểm
(`pairQuestions`), không có khoá ngoại nào nối chúng.

- **Không dùng LLM.** Gom cụm bằng Gemini thì mỗi lần chạy ra một kết quả khác
  và tốn quota; ở đây chỉ đếm, nên con số tái lập được và màn hình không phụ
  thuộc dịch vụ AI có sống hay không.
- **Cụm từ** (`vn-text.ts`): tiếng Việt viết rời từng âm tiết nên đếm từ đơn
  gần như vô nghĩa — đếm mọi đoạn 2–6 âm tiết, bỏ đoạn mở hoặc đóng bằng hư từ
  (danh sách stopword), **đếm theo số cuộc trò chuyện** chứ không theo số lần
  nhắc để một người hỏi đi hỏi lại không làm lệch bảng. Một câu nói ra nhiều
  đoạn chồng nhau, nên hai bước dọn lại: các đoạn **xuất hiện ở đúng cùng một
  tập cuộc trò chuyện** và nối tiếp nhau thì ghép thành cụm dài (chỉ cùng tập,
  không phải cùng số lượng, để không dán nhầm hai cụm tình cờ phổ biến như
  nhau), rồi bỏ cụm nằm trong một cụm dài hơn mà số đếm không lớn hơn. Cụm chỉ
  một cuộc trò chuyện dùng thì không hiện: đó không phải "cụm hay gặp".
- **Giới hạn đọc**: hai bảng cụm từ và câu lặp đọc nội dung 5000 câu hỏi mới
  nhất của khoảng thời gian (`SCAN_LIMIT`), các con số còn lại đếm bằng
  aggregate nên không giới hạn; màn hình nói rõ khi hai số này khác nhau.
- Index Mongo thêm cho `chat_messages`: `{sessionId, createdAt}` (ghép lượt),
  `{role, createdAt}` (quét theo khoảng), `{status, createdAt}` (danh sách chưa
  trả lời được).

## 10. Xuất Excel (báo cáo)

Hoàng yêu cầu 3/12/2026; làm như các hệ thống quản trị lớn (Shopify, KiotViet,
MISA): xuất **đúng thứ đang xem**, theo bộ lọc hiện tại, **mọi trang** chứ không
chỉ trang đang mở. Hệ thống tương tự chỉ có bảng trơn một sheet (SheetJS, `exportExcel.ts`).

- **Thư viện**: `write-excel-file` (chỉ phụ thuộc `fflate`), cả backend lẫn
  frontend. Không dùng `exceljs` (npm audit báo moderate qua `uuid` cũ) hay
  `xlsx`/SheetJS trên npm (bản 0.18.5 có lỗ hổng đã biết).
- **Trang admin — dựng file ở trình duyệt** (`frontend/lib/excel-export.ts`,
  `hooks/use-excel-export.ts`, `components/export/export-excel-button.tsx`,
  mỗi trang một file `lib/excel-reports/<trang>.ts`): lấy dữ liệu qua đúng API
  danh sách và đúng hàm truy vấn của trang (100 dòng/lần, lần lượt), dùng lại
  nhãn và cách hiển thị của trang nên file đọc giống màn hình; thư viện chỉ
  tải khi bấm nút lần đầu. Tối đa **5.000 dòng** (50 request, dưới giới hạn
  100 request/phút của API); quá thì file ghi rõ "chỉ xuất X/Y dòng, hãy lọc
  hẹp hơn". Gặp `429` thì chờ đúng `Retry-After` rồi đi tiếp.
- **Hình thức file**: tên `<báo-cáo>_<yyyy-mm-dd>.xlsx`. Đầu mỗi sheet: tên báo
  cáo, tên bảng, "Xuất lúc" (giờ Việt Nam), "Người xuất", "Bộ lọc", số dòng;
  hàng tiêu đề đậm, nền đỏ nhạt, **cố định khi cuộn**; cột rộng theo nội dung.
  Tiền là số `#,##0 "đ"`, ngày giờ là kiểu ngày (lưu theo giờ Việt Nam, UTC+7),
  nên cộng/lọc/sắp xếp được trong Excel. Cột tiền có dòng **Tổng cộng** bằng
  công thức `SUM` (sửa số thì tổng tự tính lại; công thức lưu không có dấu
  `=` đầu như chuẩn OOXML). Ô dài quá 32.767 ký tự (giới hạn Excel) bị cắt.
- **Các trang**: Tài chính (3 sheet: Tổng quan, Tiền đang giữ, Sổ cái theo bộ
  lọc loại giao dịch, số tiền có dấu để tổng là thay đổi ròng), Rút tiền (kèm
  ngân hàng, số tài khoản, chủ tài khoản, mã giao dịch — đủ để đối soát), Hóa
  đơn (trước thuế, thuế suất, thuế GTGT, tổng), Phiên tư vấn (giá, phí nền
  tảng, luật sư nhận), Đánh giá (tên thật của người đánh giá ẩn danh, như
  trang admin), Báo cáo/khiếu nại (số tiền hoàn), Người dùng (đăng ký, đồng ý
  điều khoản, xoá: ai xoá, lý do, ngày xoá vĩnh viễn, số dư ví), Luật sư (số
  thẻ, đoàn, lĩnh vực, ngày duyệt, link trang luật sư), Câu hỏi phổ biến (6
  sheet theo khoảng thời gian đang chọn), Góp ý câu trả lời AI (không có mã kỹ
  thuật, bỏ `[[n]]`). Tài khoản đã ẩn danh hoá ghi "(đã xoá)".
- **Trợ lý AI — dựng file ở backend**: `GET /chats/sessions/:sid/messages/:id/
  export/xlsx` (chủ phiên, chỉ câu trả lời; `chat-message-table-export.ts`):
  tách mọi bảng Markdown của câu trả lời bằng `marked`, mỗi bảng một sheet
  "Bảng n"; ô bỏ `[[n]]`, chữ đậm, link; số viết kiểu Việt ("1.500.000 đ",
  "1.234", "4,9", "12%") thành số thật, số điện thoại / mã có số 0 đầu giữ là
  chữ. Không có bảng → `400`. Không đặt nút riêng dưới câu trả lời (Hoàng
  thấy kỳ, 5/12): web thêm mục **Tải file Excel về máy** vào menu ⋯ →
  **Xuất sang tài liệu** (cạnh "Tải file Word về máy", "Xem file Word trên
  Microsoft Office"; `chat-interface.tsx`, `lib/markdown-table.ts`, CORS mở
  `Content-Disposition` để lấy tên file), app thêm **Lưu / chia sẻ file Excel**
  vào menu ⋯ (`answer_actions.dart`, qua bảng chia sẻ của máy). Mục Excel chỉ
  hiện ở câu trả lời đã lưu có bảng, mọi vai.
- **Trợ lý AI (repo `ai`)**: người hỏi xin "xuất Excel" / "lập bảng" thì trả lời
  bằng bảng Markdown (mỗi ô một giá trị) và chỉ chỗ tải (⋯ → Xuất sang tài liệu →
  Tải file Excel về máy; cả khi người hỏi nói "xuất Excel" sau một câu trả lời
  có sẵn, nhánh định dạng lại `generation/reformat.md`); trợ lý
  admin chỉ thêm nút Xuất Excel của trang danh sách khi cần đủ danh sách; câu
  trả lời soạn sẵn (không tìm thấy tài liệu...) không được nói nền tảng không
  xuất được file. Hướng dẫn sử dụng của trợ lý có mục xuất Excel cho khách,
  luật sư và admin.
- **Kiểm tra**: jest `chat-message-table-export.spec`, `chat-message-export
  .service.spec`; app `assistant_files_test` (có/không có nút, chia sẻ file);
  Playwright `excel-export.spec.ts` (người dùng theo ô tìm kiếm, công thức
  `SUM`). Chạy tay trên máy local: xuất đủ 10 trang và câu trả lời chatbot, đọc
  lại bằng openpyxl; LibreOffice tính đúng các dòng Tổng cộng; hỏi thật qua
  Vertex (luật sư: "5 lịch hẹn gần nhất… xuất Excel", khách: "lập bảng các hình
  phạt chính… xuất Excel") → trả lời bằng bảng, nhắc nút, file đúng.
- **Để sau** (hệ thống lớn có, khoá luận chưa cần): xuất nền rồi gửi file qua
  email khi dữ liệu rất lớn; nút lọc dựng sẵn trên hàng tiêu đề (trong Excel
  bấm Ctrl+Shift+L).

## 11. Kế toán

Nền tảng có đúng **một admin và một kế toán** (khoá luận không cần trang quản
lý nhân viên). Kế toán chịu trách nhiệm về tiền chạy ra/vào bằng tay; admin
vận hành phần còn lại và chỉ **xem** tiền.

- **Vai `accountant`** (migration 067). Partial unique index
  `UQ_Users_one_active_accountant` chỉ cho một kế toán chưa khoá, chưa xoá.
  Admin và kế toán là **nhân viên** (`STAFF_ROLES`): không nằm trong danh sách
  và số đếm người dùng, không có ví, không xoá được
  (`user.staffCannotBeDeleted`), không dùng app mobile.
- **Tạo tài khoản**: `npm run accountant:create -- --email … --name "…"`
  (server: `deploy.md` §7.8). Không có mật khẩu mặc định: Keycloak gửi mail
  **Đặt mật khẩu** (`execute-actions-email` `UPDATE_PASSWORD`, link 3 ngày, theme
  tiếng Việt), kế toán tự chọn mật khẩu rồi về `/admin/login?passwordSet=1`.
  Admin không biết mật khẩu, nên thao tác ghi tên kế toán là của đúng người.
  Link hết hạn thì bấm "Quên mật khẩu" ở `/admin/login`.
- **Đổi người**: thêm `--replace` — tài khoản cũ bị **khoá** (giữ lại, không
  xoá, vì các thao tác cũ vẫn ghi tên nó) và đăng xuất khỏi mọi phiên, rồi mới
  tạo tài khoản mới. Không có `--replace` thì script từ chối khi đã có kế toán.
- **Đăng nhập** ở `/admin/login` (cùng trang với admin, backend nhận cả hai
  vai ở cổng này; cổng khách/luật sư báo "dùng trang quản trị"), vào
  `/admin/finance`. Menu chỉ có Tài chính, Hóa đơn, Rút tiền (và trang tài
  khoản); trang admin khác, trang công khai đều đưa về Tài chính. Không có
  trợ lý AI và tiến độ upload văn bản của admin.
- **Phân quyền** (`@Roles` ở controller, method ghi đè class):

  | Việc | Admin | Kế toán |
  |---|---|---|
  | Xem tài chính, sổ giao dịch, hoá đơn, lệnh rút, ví một người | ✅ | ✅ |
  | Điều chỉnh ví (`POST /admin/wallets/users/:id/adjustments`) | — | ✅ |
  | Đã chuyển / Chi qua PayOS / Từ chối lệnh rút | — | ✅ |
  | Chi tất cả qua PayOS (`POST /admin/withdrawals/payouts`, K3) | — | ✅ |
  | Chi tay theo lô: tạo, xác nhận dòng, huỷ lô (`/admin/payout-batches/manual`, `…/:id/confirm`, `…/:id/cancel`, K4) | — | ✅ |
  | Xem lô chi, in bảng kê chi (`/admin/payout-batches`) | ✅ | ✅ |
  | Quỹ khuyến mãi: nạp (PayOS / tay / từ doanh thu), chuyển về doanh thu (V1) | — | ✅ |
  | Xem quỹ khuyến mãi, chiến dịch voucher | ✅ | ✅ |
  | Chiến dịch voucher: tạo, sửa, gửi duyệt (V1) | ✅ | — |
  | Chiến dịch voucher: duyệt ngân sách, từ chối, kết thúc sớm (V1) | — | ✅ |
  | Xem nhật ký thao tác `/admin/audit-logs` (K2) | ✅ | ✅ |
  | Báo cáo khuyến mãi `/admin/promotion-reports` (V4) | ✅ | ✅ |
  | Danh sách người dùng, luật sư, phiên tư vấn… | ✅ | — |

  Kế toán không có danh sách người dùng: nút **Điều chỉnh ví** ở trang Tài
  chính mở hộp tìm ví theo tên/email (`GET /admin/wallets/owners?search=`, tối
  đa 10 kết quả, chỉ khách và luật sư). Ở trang Người dùng, nút ví của admin
  chỉ mở số dư để xem.
- **Thông báo** lệnh rút mới và chi PayOS lỗi gửi cả admin và kế toán
  (`notifyFinanceStaff`).
- **Kiểm tra**: jest `login-portal.spec`, `accountant-account.spec`,
  `keycloak.service.spec`; Playwright `accountant.spec.ts` (menu, cổng đăng
  nhập, admin chỉ xem), `wallet.spec.ts` (kế toán điều chỉnh từ trang Tài
  chính), `withdrawal.spec.ts` (kế toán từ chối/chi). `e2e/global-setup.ts` tạo
  kế toán e2e bằng chính script và link trong Mailpit ở lần chạy đầu.
- **Nhật ký thao tác** (K2, `accountant-voucher.md` § A3; module
  `backend/src/modules/audit-log`):
  - Bảng `AuditLogs` (migration 070): `actorId` (null = hệ thống), `actorRole`
    / `actorEmail` / `actorName` chụp lúc thao tác, `action`
    (`<targetType>.<verb>`, enum `AuditAction`), `targetType`, `targetId`,
    `batchId`, `data` jsonb (số tiền, trạng thái trước → sau, mã giao dịch, lý
    do), `ip`, `userAgent`, `createdAt`. Trigger `audit_logs_append_only` chặn
    UPDATE, DELETE, TRUNCATE. `actorId` không có khoá ngoại: test e2e backend
    xoá user thử của nó, còn tài khoản nhân viên thật không bao giờ bị xoá.
  - Ghi bằng `AuditLogService.record(manager, { actor, action, targetType,
    targetId, batchId?, data?, request? })` **trong transaction của thao
    tác**. `actor` là id nhân viên (tự tra vai / email / tên), `AuditActor`,
    hoặc `SYSTEM_ACTOR` (cron, PayOS báo kết quả). IP và user agent lấy tự
    động từ request đang chạy (`common/request-context.ts`, middleware ở
    `app.module.ts`), cron thì để trống.
  - Đang ghi: điều chỉnh ví, xoá cưỡng bức (ghi hoàn), quyết định khiếu nại
    hoàn tiền (cả bác khiếu nại), đổi cài đặt nền tảng (chỉ trường thật sự
    đổi, cũ → mới), mọi bước của lệnh rút và lô chi, in bảng kê, quỹ khuyến
    mãi và chiến dịch voucher. Lệnh rút do người dùng tạo / huỷ không ghi
    (không phải thao tác của nhân viên): dòng thời gian lấy từ chính lệnh.
  - `GET /admin/audit-logs` (lọc `actorId`, `system=true`, `action`,
    `targetType`, `targetId`, `from`, `to`, `order=ASC` cho dòng thời gian),
    `GET /admin/audit-logs/actors`. Không có API sửa / xoá.
  - Web: `/admin/audit-logs` (menu "Nhật ký thao tác", cả admin và kế toán),
    xuất Excel theo bộ lọc; nút **Lịch sử** ở mỗi dòng `/admin/withdrawals`
    mở dòng thời gian: tạo lệnh → gửi PayOS → PayOS báo lỗi → chi tay, mã GD….
  - Kiểm tra: `backend/test/audit-log.e2e-spec.ts` (trigger, rollback cùng
    thao tác, IP, từng bước lệnh rút / lô / bảng kê), Playwright
    `audit-log.spec.ts`.
- **Bước sau**: kế hoạch đầy đủ (kế toán, voucher, ưu đãi phí luật sư) và
  chia việc Hoàng / Hùng ở [`accountant-voucher.md`](./accountant-voucher.md):
  K2 nhật ký thao tác ✅, K3 chi hàng loạt qua PayOS ✅, V1 quỹ khuyến mãi ✅ +
  chiến dịch, K4 chi tay theo lô ✅, V4 báo cáo ✅, L1 ưu đãi luật sư mới ✅,
  V2 phát voucher ✅, V3 dùng voucher ✅, L2 chương trình phí ✅.
