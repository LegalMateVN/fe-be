# Deploy LegalMate

Tài liệu sống cho việc đưa LegalMate lên server để báo cáo khoá luận: đã chốt gì,
chuẩn bị gì, và **các bước làm từ máy Windows** (§7). Mỗi lần làm tiếp thì thêm một
dòng vào [Nhật ký](#nhật-ký).

Tóm tắt: một **VPS Việt Nam** Ubuntu 8 GB RAM (§3, cách thuê §7.2c), chạy toàn bộ
stack bằng Docker Compose như local, **Caddy** đứng trước lo HTTPS cho ba tên
`legalmatevn.id.vn` (web), `api.` (backend), `auth.` (Keycloak). Chạy tới **23/12/2026**.

**Đang ở đâu (2/12/2026):** ✅ **đang chạy thật** ở https://legalmatevn.id.vn
(`api.`, `auth.`, HTTPS Let's Encrypt). Server **Bizfly Cloud** loại VPS 2 vCPU / 8 GB / 40 GB SSD,
IP `<IP máy chủ>`, **dùng thử tới 14:19 4/12** — trước giờ đó phải nâng cấp trả phí (374.000đ/tháng
gồm VAT, chọn gói theo số đo ở Nhật ký 1/12). Tên miền `legalmatevn.id.vn` (iNET, hết hạn 01/12/2028).
Đã test luồng chính trên web + app thật và upload xong kho luật (Nhật ký 1/12, 2/12); còn: gọi có tiếng (máy có micro), nạp/rút
PayOS thật (Hùng), đăng ký mới / Google do người thật làm.

## Nhật ký

| Ngày | Ai | Đã làm | Làm tiếp |
|---|---|---|---|
| 2026-11-27 | Hoàng | Tìm hiểu: cấu hình Docker và `.env.example` của hai repo, cách các hệ thống tương tự deploy (AWS EC2 Singapore, `git pull` + `docker compose`), giá VPS / gói miễn phí / tên miền | — |
| 2026-11-27 | Hoàng | Chốt: không dùng server giai đoạn 1; chạy tới 23/12/2026; tên miền `.id.vn`; kho luật upload lại. AWS bị loại: tài khoản cũ của Hoàng đã đóng, tạo mới báo **"You are not eligible for the free plan — Your information is associated with an existing or previously registered AWS account"** (chỉ có gói trả phí, không credit; không bấm Confirm, không dùng thẻ khác để lách), Hùng cũng đã có AWS → **Azure for Students**. Máy ở nhà của Hoàng là Windows 11, demo cũng bằng máy đó (§6). Gemini giữ mặc định **AI Studio** (demo nhanh hơn; nạp tiền trước hôm demo), lúc chuẩn bị dùng Vertex | — |
| 2026-11-27 | Hoàng | Nhánh `chore/deploy-prod`: `TRUST_PROXY` cho backend (+ test), `backend/docker-compose.prod.yml`, `backend/deploy/` (`Caddyfile`, `server-setup.sh`, `make-env.sh`, `deploy.sh`). Diễn tập trọn `deploy.sh` trên máy Ubuntu với tên miền `*.localhost` (§8) | — |
| 2026-11-27 | Hoàng | GitHub: Education đã Verified (tới 18/03/2028); deploy key của org **bị tắt** ("Disabled by LegalMateVN") → cách bật hoặc dùng token chỉ đọc (§7.0, §7.3). Tên miền dự kiến `legalmatevn.id.vn`, hướng dẫn đăng ký iNET (§7.0). Diễn tập đạt (§8) | — |
| 2026-11-27 | Hoàng | Đã bật deploy key cho org (repo có nút Add deploy key). Hướng dẫn đăng ký Azure for Students bằng link trực tiếp + mail trường, GitHub chỉ là đường xác minh dự phòng (§7.0) | — |
| 2026-11-27 | Hoàng | Đăng ký Azure for Students (tài khoản Microsoft cá nhân của Hoàng, mail trường IUH) bị chặn: **"You do not have access — our systems are detecting a problem with your account"** (SessionID `215089b8-7102-4495-856a-0ff3aafb6ce3`). Lỗi do hệ thống chống gian lận của Microsoft, không phải điền sai; không tạo tài khoản khác để lách | Thử lại 1 lần (cửa sổ ẩn danh, tắt VPN) → không được thì ticket ở aka.ms/studentsupport kèm SessionID. **Tới ~30/11 chưa xong → VPS Việt Nam** (§7.0 cuối). Tên miền (iNET), gom khoá (§7.1) |
| 2026-11-27 | Hoàng | Thêm **Google Cloud** (Compute Engine, trừ vào credit $300 đang dùng cho Vertex) làm phương án chính, Azure (chờ ticket / tài khoản Hùng) và VPS Việt Nam dự phòng; viết lại §3, §7.0, §7.2 theo từng nơi; tên miền ghi sẵn `legalmatevn.id.vn` | Hoàng: xem credit GCP còn bao nhiêu, hạn ngày nào (§7.0). Ở nhà: đăng ký tên miền, gom khoá (§7.1); ~1/12 làm §7.2 trở đi |
| 2026-11-27 | Hoàng | Credit GCP của Hoàng còn ~59% nhưng **hết hạn 9/12/2026** → không thuê máy bằng nó được, và Vertex ngừng từ 9/12 (kho luật phải upload trước đó). Mã GitHub Education chỉ để xác minh sinh viên, không gỡ được lỗi chống gian lận của Microsoft. Thứ tự mới: Azure for Students của Hùng → GCP trial của Hùng → VPS Việt Nam (§3) | Hỏi Hùng 2 cách miễn phí; tới ~30/11 chưa được thì thuê VPS. Ở nhà: tên miền, gom khoá |
| 2026-11-27 | Hoàng | Hùng cũng không tạo được máy miễn phí → **chốt thuê VPS Việt Nam** (§3), viết hướng dẫn thuê chi tiết ở §7.2c (giá xem ngày 27/11). Khoá: key Vertex JSON còn trong máy và vẫn lấy được token; `.env` backend của Hùng đủ Agora / Firebase / PayOS; SMTP Gmail, `GEMINI_API_KEY`, `GCP_PROJECT_ID` có ở máy Ubuntu; bộ file luật có ở máy Windows | ✅ `TAVILY_API_KEY` đã có (`envai.rtf` Hùng gửi; `GEMINI_API_KEY`, `GCP_PROJECT_ID` trùng máy Ubuntu). Ở nhà: đăng ký tên miền. Thuê VPS (§7.2c) khi nhánh deploy đã lên `main`, **trễ nhất ~4/12** |
| 2026-11-27 | Hoàng | Chuẩn bị xong, gửi **fe-be PR #122** (nhánh `chore/deploy-prod` cập nhật theo `develop` sau #121). Đã gom đủ khoá bắt buộc; Cohere / LangSmith không bắt buộc, lấy ở máy Windows nếu cần | Ở nhà: đăng ký tên miền, chép khoá + file key sang Windows. Hùng sửa bug xong → PR `develop` → `main` hai repo → thuê VPS (§7.2c) → §7.3 trở đi |
| 2026-11-27 | Hoàng | Nhánh `feat/google-login`: đăng nhập bằng Google. `GOOGLE_CLIENT_ID/SECRET` trong `.env` (make-env.sh để trống), `deploy.sh` chạy `npm run keycloak:google` khi có khoá; cách tạo OAuth client ở §7.6 bước 6 | Có tên miền → tạo OAuth client (§7.6 bước 6) |
| 2026-11-30 | Hoàng | Soát lại trước khi deploy: `develop` (sau #127, #128 của Hùng) qua hết test, không có gì đổi cấu hình deploy. Hai file env lấy từ máy Windows chỉ là cấu hình local (Mailpit, thiếu Agora/Firebase/PayOS/Tavily); khoá cho server vẫn gom từ các nguồn ở §7.1 và **đã đủ**. Chốt: server giữ `PAYOS_PAYOUT_ENABLED=true` (demo bằng tiền thật, tạo một luật sư có dịch vụ 1–2 nghìn đồng — §7.6 bước 9); đăng nhập Google dùng **OAuth client có sẵn** trong project `gen-lang-client-0438246962` (không tạo được project mới), chỉ thêm redirect URI của server; hoá đơn in thông tin người bán (`INVOICE_SELLER_*`) | Đăng ký tên miền (§7.0), thuê VPS (§7.2c, trễ nhất ~4/12), rồi PR `develop` → `main` |
| 2026-12-01 | Hoàng | Hai repo sạch, `develop` mới nhất (fe-be sau #133, ai sau #48); `main` còn thiếu `develop` (fe-be 233, ai 135 commit). **Đăng ký xong tên miền `legalmatevn.id.vn`** ở iNET (Đang hoạt động, hết hạn 01/12/2028); VNNIC đã trỏ về DNS của iNET (`sapa/laocai.vclouddns.com`), chưa có bản ghi nào. **Sửa giá VPS** ở §7.2c: Vietnix 420k là gói 2 GB, gói 8 GB tháng lẻ là 920k → chọn **Bizfly Cloud** loại VPS 2 vCPU / 8 GB / 40 GB SSD, Subscription 1 tháng, **374.000đ gồm VAT** (đã xem trong trang tạo máy). Đã nhắn tư vấn Bizfly hỏi KVM/Docker, IP, ổ ephemeral, sao lưu, và xin dùng thử 24 giờ cấu hình 8 GB (gói dùng thử mặc định chỉ 2 GB, 3 ngày); Bizfly hẹn liên hệ | Chờ Bizfly trả lời → thuê (§7.2c "Bizfly — đang làm") → 3 bản ghi A ở iNET → PR `develop` → `main` hai repo → §7.3 trở đi. Vertex còn tới 9/12: upload kho luật trước ngày đó |
| 2026-12-01 | Hoàng + Claude | **Deploy lần đầu xong.** Bizfly cho dùng thử 3 ngày (14:19 1/12 → 14:19 4/12) và nâng quota lên 8 GB. Máy: Ubuntu 24.04, KVM, 2 CPU, 7,8 GB, ổ 38 GB, cổng 80/443 thông. `sshd_config` của Bizfly **không có dòng `Include`** → tắt đăng nhập mật khẩu/root phải sửa thẳng file chính (bản gốc lưu `sshd_config.bizfly-orig`); user `legalmate` sudo không mật khẩu, chỉ SSH key. DNS: 3 bản ghi A ở iNET, trang "Bản ghi" là OneShield — **phải tắt "Bảo vệ" (Chỉ DNS)**, để bật thì traffic đi qua proxy của iNET. Deploy key chỉ đọc cho 2 repo (thêm qua `gh`). `deploy.sh` (lần đầu `NO_PULL=1`) chạy hết: migration 001–065, `seed:demo`, webhook PayOS đã đăng ký. Google OAuth: thêm redirect URI server, điền Branding (`/legal/privacy-policy`, `/legal/terms-of-use` — **không** phải `/legal/privacy`), Publish. APK release trỏ về server (ký khoá debug). **Test thật** (3 profile Chrome + điện thoại): đặt lịch web và app, luật sư nhận/từ chối, khách huỷ, hoàn tiền, chat 2 chiều, thông báo đẩy, gửi file, AI khách/admin, upload Bộ luật Hình sự (150 trang OCR ~22 phút, 533 đoạn) và AI trích đúng Điều 173, góp ý AI, quên mật khẩu. **Lỗi tìm ra → fe-be PR #136, ai PR #50:** upload văn bản embed bằng `DEFAULT_GEMINI_PROVIDER` (AI Studio hết tiền) thay vì nguồn admin chọn; app hiện số dư ví cũ sau hoàn tiền; lịch hẹn trên app không tự sang "Đang diễn ra". **Số đo:** RAM đỉnh 3,1 GB / 7,8 GB (cả lúc OCR), swap 0, ổ 20 GB; CPU là chỗ nghẽn — lúc OCR một câu AI 9 s → 38 s. Gọi chưa nghe được tiếng: PC không có micro | Nâng cấp Bizfly **trước 14:19 4/12** (giữ 2/8/40 374k hoặc 4 vCPU/4 GB/60 GB 396k). Kho luật từ máy Windows trước 9/12. Test gọi trên máy có micro; Hùng test nạp/rút PayOS thật. Hôm demo: mỗi tài khoản mở 1 nơi (Agora đá phiên cũ), không upload văn bản lúc trình bày, không duyệt rút tiền tài khoản `@demo.legalmate.vn` |
| 2026-12-02 | Hoàng + Claude | **Release lần 2:** fe-be #137, ai #51 (`develop` → `main`, gồm sửa lỗi #136 / #50), `deploy.sh` chạy lại trên server; lúc build cạnh stack đang chạy RAM đỉnh **3,9 GB**, swap 0 → gói 4 GB không đủ, **giữ 2 vCPU / 8 GB / 40 GB 374k**. APK mới cài trên điện thoại: ví hiện đúng số dư ngay sau khi admin trừ, lịch hẹn tự sang "Đang diễn ra" đúng giờ. Luồng hoàn thành: luật sư nộp kết quả → hoá đơn VAT phát hành (PDF qua mail) → đánh giá 5★ → khách khiếu nại → admin chấp nhận, hoàn 100% → hoá đơn tự huỷ. Luật sư không vào phòng → tự huỷ, hoàn tiền. **Kho luật đã upload xong qua Vertex:** 21 văn bản (20 PDF + 1 DOCX Luật Thuế TNCN 2025), ~5.300 đoạn trong Elasticsearch, AI trả lời có trích nguồn. Tiền test của tài khoản thử đã trừ về 0. Lỗi Hoàng thấy: nút trợ lý AI che phân trang (và thẻ upload che theo) → **fe-be PR #138**: cụm nút nổi kéo đi được, đáy trang chừa khoảng trống | Nâng cấp Bizfly **trước 14:19 4/12**. Test gọi có tiếng trên máy có micro; Hùng test nạp/rút PayOS thật. Sau 9/12: nạp AI Studio, chuyển nguồn ở `/admin/ai-management` và `DEFAULT_GEMINI_PROVIDER=ai_studio` trong `ai/.env` server |
| 2026-12-02 | Hoàng + Claude | **CD** (§7.9): fe-be PR #140, ai PR #52 thêm `.github/workflows/deploy.yml` (có code mới vào `main` → SSH vào server chạy deploy; nút "Run workflow"), `backend/deploy/ci-deploy.sh` cài ở `~/bin/legalmate-ci-deploy` làm forced command của key `github-actions-deploy` (`restrict`), khoá `flock` để mỗi lúc một deploy, dọn image cũ sau mỗi lần. Secret `DEPLOY_SSH_KEY` / `DEPLOY_KNOWN_HOSTS` / `DEPLOY_TARGET` ở cả hai repo; private key không giữ lại trên máy nào khác | Release qua PR như cũ, test xanh rồi mới merge |
| 2026-12-02 | Hoàng + Claude | Thử gọi thật web (máy Mac của Hùng) ↔ Android (Realme của Hoàng): **fe-be PR #142** sửa ba lỗi — ô tên chủ tài khoản ngân hàng nhảy chữ khi gõ tiếng Việt (web); ra màn hình chính lúc đang gọi thì mất hình → cửa sổ PiP như các app gọi video phổ biến; máy khoá/tắt màn thì cuộc gọi đến chỉ rung → màn sáng lên, trả lời ngay trên màn khoá. APK mới `legalmate-server-2026-12-02b-arm64.apk` (đính kèm GitHub Release `v1.0.0`) | Cài APK mới cho các máy demo |
| 2026-12-02 | Hùng + Claude | **Test AI trên server** (55 lượt hỏi qua `/chats/sessions/:id/messages/stream`, tài khoản demo khách + luật sư; bộ ca ở `~/Projects/legalmatevn/ai-live-test/` máy Ubuntu): 53/55 đúng loại trả lời. Lỗi tìm ra → **ai PR #54**: nhận tiêu đề "Điều" không cần dấu chấm nên dòng xuống hàng thành điều mới (luật sửa đổi BLHS 2017 bị gắn "Điều 110/354", AI trả lời theo bản gốc 2015), không timeout cho Gemini, khiếu nại luật sư vào LEGAL, không tìm web khi tài liệu chỉ trùng từ khoá; **fe-be PR #144**: backend bỏ luồng AI im lặng quá `AI_STREAM_IDLE_TIMEOUT_SECONDS` (180 s) | Sau khi release: **upload lại** BLHS 2015 và Luật sửa đổi BLHS 2017 (cắt đoạn lại), chạy lại bộ ca test AI |
| 2026-12-03 | Hoàng + Claude | `deploy.yml` (fe-be PR #148, ai PR #58) ghi mỗi lần deploy thành một **deployment `production`** của GitHub (khung "Deployments" ở trang repo: xanh/đỏ, link tới site và log). Gọi Deployments API vì `environment:` cần gói trả phí khi repo private | Không có |

## 1. Hiện trạng trước khi làm

- Không có CI/CD deploy; CI (`.github/workflows/tests.yml`) chỉ chạy test. Server
  giai đoạn 1 (README "Deployment note") không dùng được cho khoá luận.
- Hai file compose (`fe-be/backend/docker-compose.yml`, `ai/docker-compose.yml`) nối
  nhau qua network ngoài `legalai_net`. `docker-compose.prod.yml` chỉ đè lên những gì
  production khác local (§5).
- `spec-coverage.md` mục "Còn lại": đăng ký webhook PayOS (cần URL công khai) và deploy.

## 2. Hệ thống gồm những gì

| Dịch vụ | Ra internet? | RAM ước tính |
|---|---|---|
| caddy (HTTPS, mới) | **Có**: cổng 80/443 | ~50 MB |
| frontend (Next.js standalone) | qua Caddy (`legalmatevn.id.vn`) | ~150 MB |
| backend (NestJS + LibreOffice) | qua Caddy (`api.`) | ~300 MB, đổi DOCX→PDF thêm vài trăm MB |
| keycloak 26.4.2 | qua Caddy (`auth.`), trừ `/admin` | ~600–800 MB |
| ai-service, elasticsearch 8.15 | Không | ~0,5 GB + ~1,2 GB |
| postgres + pgvector, mongo 7, minio | Không | ~0,6 GB |

Tổng ~4 GB khi chạy → máy **8 GB** + 4 GB swap (cho lúc build image). Cron chạy trong
backend (settle ví, hết hạn lịch hẹn, nhắc lịch…) → **chỉ một bản backend**.

## 3. Đã chốt

### Nơi chạy

Cần một máy Ubuntu 2 vCPU / 8 GB từ khoảng 1/12 tới 23/12 (~23 ngày). Theo thứ tự (cập nhật 2026-11-27):

| | Chi phí ~23 ngày | Tình trạng |
|---|---|---|
| ~~Google Cloud, credit của Hoàng~~ | — | **Không dùng được**: credit $300 (billing account "My Billing Account 6", project `gen-lang-client-0438246962`) còn ~59% nhưng **hết hạn 9/12/2026**, trước 23/12 |
| ~~Azure for Students~~ | — | **Không được**: tài khoản Hoàng bị Microsoft chặn; Hùng cũng không tạo được |
| ~~Google Cloud free trial của Hùng~~ | — | **Không được** (Hùng không tạo được) |
| **✅ VPS Việt Nam** 8 GB RAM | **Bizfly 374.000đ/tháng gồm VAT** (mỗi người ~187k), tiền thật | **Đã chốt (27/11)**; 1/12 chọn Bizfly Cloud loại VPS 2 vCPU / 8 GB / 40 GB SSD, chờ tư vấn trả lời. Cách thuê: §7.2c |

Đã loại: AWS (tài khoản cũ của Hoàng đã đóng, tạo mới không được Free plan; Hùng cũng đã
có AWS; không credit thì ~$95/tháng), Oracle Always Free (thiếu chỗ), Hetzner (xa),
máy ở nhà + Cloudflare Tunnel (phải bật 24/7), **Vercel + Railway** (Vercel Hobby
miễn phí chỉ chạy được frontend; Railway tính theo RAM ~$10/GB/tháng + CPU, stack ~4 GB
→ ~$40–50/tháng, gói free/trial giới hạn 0,5–1 GB mỗi dịch vụ nên Elasticsearch không
chạy nổi; lại phải làm lại toàn bộ phần deploy vì không dùng được Docker Compose một máy).

Đăng ký Azure for Students (cho Hùng, hoặc Hoàng thử lại): `https://aka.ms/azure4students`
→ Start free → đăng nhập tài khoản Microsoft **cá nhân** → khai tên (First name = tên,
Last name = họ), trường **Industrial University of Ho Chi Minh City**, ngày sinh dạng
tháng/ngày/năm, **mail trường** → xác nhận qua mail. Trường chưa được công nhận thì lấy
mã ở ưu đãi Microsoft Azure trong `education.github.com/pack` dán vào ô Verification code.
Không hỏi thẻ; hết credit thì subscription bị tắt, không tính tiền.

### Tên miền: `.id.vn` miễn phí

- Công dân Việt Nam từ đủ 18 đến đủ 23 tuổi, mỗi người một tên miền (Hoàng, Hùng sinh
  2004). Đăng ký qua nhà đăng ký của VNNIC (iNET, BKNS, Tino…) bằng CCCD; xác minh có
  thể mất vài ngày → **đăng ký sớm**. ✅ **Đã đăng ký `legalmatevn.id.vn`** (1/12/2026,
  iNET, Hoàng đứng tên, hết hạn 01/12/2028).
- Ba bản ghi DNS (kiểu **A**) trỏ về IP của máy chủ: `@` (chính `legalmatevn.id.vn`),
  `api`, `auth`.
- Cookie đăng nhập (`HttpOnly; Secure; SameSite=Strict`) cần HTTPS và ba tên chung một
  tên miền gốc — ba subdomain ở trên thoả điều đó (`keycloak-auth.md` "Phiên đăng nhập").

### Gemini: AI Studio mặc định, Vertex lúc chuẩn bị

DB mới có provider mặc định `ai_studio` (migration 021). Hoàng giữ như vậy: hôm demo
nạp tiền AI Studio vì nhanh hơn. Tài khoản AI Studio hiện hết tiền, nên **ngay sau lần
deploy đầu, vào `/admin/ai-management` chọn Vertex AI** (dùng credit GCP) rồi mới upload
kho luật và thử; trước hôm demo nạp tiền và chuyển lại AI Studio. Server cần cả
`GEMINI_API_KEY` lẫn key Vertex.

**Credit GCP (Vertex) của Hoàng hết hạn 9/12/2026.** Sau ngày đó Vertex ngừng chạy →
upload kho luật (cần embedding) **trước 9/12**, hoặc sau đó bằng AI Studio đã nạp tiền.
Từ 9/12 server (và máy local) chỉ còn AI Studio.

### Dữ liệu

- DB sạch: migration tạo admin `admin@gmail.com` / `admin` (đổi mật khẩu ngay).
- Kho văn bản luật **upload lại** qua `/admin/documents` (từng file, giới hạn 10 lần
  upload/phút). Máy Ubuntu của Hoàng chỉ có 1 văn bản (BLHS 100/2015) → **xin Hùng bộ
  file gốc** (PDF/DOCX) kèm số hiệu, ngày ban hành/hiệu lực để nhập lại.
- Tài khoản demo (`seed:demo`, mật khẩu `Demo@123`): nên chạy để có luật sư, dịch vụ,
  lịch hẹn mẫu khi trình bày (§7.6).

## 4. Đã sửa / còn lại trước khi deploy

- ✅ **`TRUST_PROXY`** (`backend/src/common/trust-proxy.ts`, `main.ts`): sau Caddy mọi
  request mang IP của Caddy, `AppThrottlerGuard` đếm theo IP nên cả hệ thống chung một
  hạn mức (5 lần đăng nhập/phút cho **tất cả** mọi người). `TRUST_PROXY=1` → Express lấy
  IP người dùng từ `X-Forwarded-For` mà Caddy đặt. Không đặt (local) thì không tin header
  đó. Test: `trust-proxy.spec.ts`.
- ✅ **Không lộ cổng nội bộ**: compose publish mọi cổng ra `0.0.0.0` và Docker đi vòng
  `ufw`; Elasticsearch không mật khẩu. `docker-compose.prod.yml` bỏ hết cổng của fe-be
  (`ports: !reset []`), chỉ Caddy mở 80/443; `make-env.sh` đặt cổng của ai-service và
  Elasticsearch vào `127.0.0.1`.
- ✅ **Keycloak production**: `start` (không `start-dev`), database `keycloak` riêng trong
  Postgres (deploy.sh tự tạo), `KC_PROXY_HEADERS=xforwarded`, HTTP nội bộ sau Caddy;
  `/admin` của Keycloak bị chặn ở Caddy.
- ✅ **Bí mật mới, ngẫu nhiên** (DB, MinIO, JWT, Keycloak client secret, mật khẩu admin
  Keycloak) do `make-env.sh` sinh ngay trên server; URL công khai suy ra từ tên miền.
- ✅ Frontend chỉ gọi API từ trình duyệt (không có server component nào gọi API), nên
  `NEXT_PUBLIC_API_URL=https://api.…` là đủ; nó được **bake lúc build** — đổi thì build lại.
- ⬜ App mobile bản release trỏ về server (§7.7) — cần tên miền thật.
- ⬜ Webhook PayOS sau khi chạy (§7.6), nếu có khoá PayOS.

## 5. File deploy (nhánh `chore/deploy-prod`)

| File | Làm gì |
|---|---|
| `backend/docker-compose.prod.yml` | Đè lên compose dev: bỏ cổng, tắt Mailpit, Keycloak `start` + Postgres, thêm Caddy. Cần Docker Compose ≥ 2.24 (`!reset`) |
| `backend/deploy/Caddyfile` | HTTPS (Let's Encrypt) cho ba tên; API không nén/đệm để câu trả lời AI stream ra ngay; chặn `/admin` của Keycloak |
| `backend/deploy/server-setup.sh` | Một lần, `sudo`: Docker, swap 4 GB, `vm.max_map_count` cho Elasticsearch, ufw (22/80/443), thư mục `/etc/legalmate` |
| `backend/deploy/make-env.sh` | Một lần: viết `fe-be/backend/.env` và `ai/.env` từ hai `.env.example`, sinh bí mật, điền URL theo tên miền, chừa trống các khoá phải tự điền |
| `backend/deploy/deploy.sh` | Mỗi lần deploy: kiểm tra cấu hình → pull → DB → build lần lượt → migrate → AI + ES → Keycloak, backend, frontend, Caddy |
| `backend/deploy/ci-deploy.sh` | Lệnh duy nhất GitHub Actions chạy được trên server (§7.9): pull fe-be, chạy `deploy.sh`, dọn image cũ; mỗi lúc một lần deploy. Cài ngoài repo ở `~/bin/legalmate-ci-deploy` |
| `.github/workflows/deploy.yml` (cả fe-be và ai) | CD: có code mới vào `main` thì SSH vào server bằng key chỉ chạy được `ci-deploy.sh`; nút "Run workflow" để deploy tay (§7.9) |

## 6. Làm từ máy Windows 11 (máy ở nhà của Hoàng, dùng cả hôm demo)

- Server là máy Ubuntu trên cloud, không phụ thuộc máy cá nhân.
- **Hôm demo** chỉ cần trình duyệt và điện thoại cài APK; máy Windows không chạy Docker
  hay code. Mở sẵn tab, đăng nhập sẵn tài khoản demo, có ảnh chụp/video dự phòng nếu
  mạng ở trường chập chờn.
- **SSH**: PowerShell / Windows Terminal có sẵn `ssh`, `scp`. Mỗi máy một key riêng
  (`ssh-keygen -t ed25519`, nằm ở `C:\Users\<tên>\.ssh\`); không copy private key giữa
  các máy, không commit key.
- **VS Code + Remote - SSH** để sửa `.env`, xem log trên server.
- Clone repo trên Windows (chỉ để đọc tài liệu / sửa nhỏ): đặt
  `git config --global core.autocrlf input` trước, để file `.sh` không bị đổi sang CRLF.

## 7. Các bước

### 7.0 Chuẩn bị trước (GitHub ✅, nơi chạy, tên miền)

**GitHub (`2112pk1z`) — xong**

1. ✅ Deploy key: org mới tạo thì GitHub tắt mặc định ("Disabled by LegalMateVN"); Hoàng
   đã bật ở `github.com/organizations/LegalMateVN/settings/deploy_keys` → Enabled. Repo
   giờ có nút **Add deploy key** (dùng ở §7.3).
2. ✅ GitHub Education: Verified tới 18/03/2028.
3. Khi Hùng sửa lỗi xong: PR `develop` → `main` ở cả hai repo (server deploy `main`).
   Không cần GitHub Actions, secret hay token.

**Nơi chạy: VPS Việt Nam (§7.2c)**. Google Cloud và Azure của cả hai người đều không
dùng được (§3). §7.2a, §7.2b giữ lại để tham khảo.

**Tên miền `.id.vn`** — ✅ xong 1/12/2026

1. ✅ **`legalmatevn.id.vn`**, Hoàng đứng tên, trạng thái "Đang hoạt động", hết hạn
   01/12/2028. Tên nằm trong mọi link và trong APK, không đổi nữa. Quản lý ở
   `portal.inet.vn` → Tên miền → Danh sách. VNNIC trỏ về DNS của iNET
   (`sapa.vclouddns.com`, `laocai.vclouddns.com`); vùng DNS đang trống.
   **Không bấm** "Kích hoạt email miễn phí", "Tạo website OneSite / Tạo website miễn
   phí", "Kích hoạt hosting WordPress miễn phí": chúng tự thêm bản ghi cho `@` (và MX),
   đè lên bản ghi của mình.
2. (Đã làm) Đăng ký ở **iNET** (nhà đăng ký của VNNIC, có hướng dẫn riêng cho `.id.vn`):
   [hướng dẫn đăng ký `.id.vn` tại iNET](https://helpdesk.inet.vn/knowledgebase/huong-dan-cach-dang-ky-ten-mien-idvn-tai-inet).
   Tóm tắt: vào `inet.vn` → gõ tên miền vào ô tìm kiếm, kiểm tra còn trống → tạo tài
   khoản / đăng nhập → **eKYC** (chụp CCCD hai mặt + khuôn mặt; bắt buộc để cấp đúng
   người) → khai thông tin chủ thể **đúng như CCCD** (họ tên, ngày sinh, số CCCD, địa chỉ,
   SĐT, email) → chọn ưu đãi miễn phí cho người 18–23 tuổi → xác nhận. Đăng ký trước
   31/12/2026 được miễn 2 năm (từ 2027 là 3 năm). Thường vài giờ đến 1–2 ngày làm việc.
   Nơi khác nếu iNET trục trặc: [Tino](https://tino.vn/blog/ten-mien-id-vn-la-gi/),
   [BKNS](https://bkns.vn/vi/ten-mien/ten-mien-mien-phi).
3. DNS: chưa làm; có IP máy chủ (§7.2) thì vào iNET → Danh sách → `legalmatevn.id.vn` →
   nút **"Bản ghi"**, thêm ba bản ghi **A** `@`, `api`, `auth` → IP, TTL 300. Không bật
   chuyển hướng / parking.

### 7.1 Gom khoá và file (làm trước khi rời máy Ubuntu / nhắn Hùng)

Ghi vào một ghi chú riêng tư (không commit, không gửi lên nhóm chat công khai):

| Cần | Lấy ở đâu | Điền vào |
|---|---|---|
| Gmail gửi thư + app password | `fe-be/backend/.env` trên máy Ubuntu này (`SMTP_USER`, `SMTP_PASS`), hoặc tạo mới: Google Account → bật xác minh 2 bước → App passwords | `SMTP_USER`, `SMTP_PASS`, `KEYCLOAK_SMTP_USER`, `KEYCLOAK_SMTP_PASSWORD`, `MAIL_FROM="LegalMateVN <gmail đó>"`, `KEYCLOAK_SMTP_FROM=<gmail đó>` |
| `GEMINI_API_KEY` | `ai/.env` trên máy Ubuntu này | `ai/.env` |
| `GCP_PROJECT_ID` | `ai/.env` trên máy Ubuntu này | `ai/.env` |
| Key Vertex (file JSON) | ✅ Đã có: `~/Downloads/gen-lang-client-0438246962-07554a5e3900.json` trên máy Ubuntu (service account `legalmate-vertex`, project của Hoàng, kiểm tra 27/11 vẫn lấy được token; chỉ chạy tới 9/12) → chép sang Windows. Mất thì tạo lại: Google Cloud Console → project `gen-lang-client-0438246962` → IAM & Admin → Service Accounts → `legalmate-vertex` (hoặc Create, vai trò **Vertex AI User**) → tab Keys → Add key → JSON | `/etc/legalmate/gcp-vertex-key.json` trên server |
| Agora (`AGORA_APP_ID`, `AGORA_APP_CERTIFICATE`, `AGORA_CUSTOMER_ID`, `AGORA_CUSTOMER_SECRET`, `AGORA_HINT_SIGNING_KEY`) | Hùng | `fe-be/backend/.env` + `AGORA_ENABLED=true`. Thiếu thì chat vẫn chạy, **không gọi được** |
| `FIREBASE_SERVICE_ACCOUNT_BASE64` | Hùng (project Firebase `legalmatevn`) | `fe-be/backend/.env`. Thiếu thì app không có push |
| `PAYOS_*` | Hùng / my.payos.vn | `fe-be/backend/.env`. Thiếu thì chỉ có MoMo sandbox. Giữ `PAYOS_PAYOUT_ENABLED=true` như file của Hùng: duyệt rút tiền là **chuyển tiền thật** (đã chốt, demo bằng tiền thật) |
| `TAVILY_API_KEY` | ✅ `envai.rtf` Hùng gửi | `ai/.env`. Thiếu thì AI không tìm web |
| `COHERE_API_KEY`, `LANGSMITH_API_KEY` (không bắt buộc) | Máy Windows ở nhà, nếu có | `ai/.env`. Cohere chỉ dùng khi `RERANK_ENABLED=true` (mặc định tắt); LangSmith chỉ cho `evals/`, **không bật trên server** |
| Bộ file văn bản luật | Hùng | Upload ở §7.6 |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (đăng nhập bằng Google, không bắt buộc) | ✅ Đã có: client trong project `gen-lang-client-0438246962` (file `client_secret_….json`, cũng nằm trong `fe-be/backend/.env` máy Ubuntu). Có tên miền thì thêm redirect URI của server vào client này (§7.6 bước 6) | `fe-be/backend/.env`. Thiếu thì trang đăng nhập không có nút Google |
| `INVOICE_SELLER_NAME`, `_TAX_CODE`, `_ADDRESS` (không bắt buộc) | `.env` backend trên máy Windows | `fe-be/backend/.env`. Đã chốt in lên hoá đơn cho giống thật; thiếu thì hoá đơn chỉ ghi tên LegalMateVN |

Nếu Google không cho tạo key service account (policy của tổ chức): trên Windows cài
gcloud, `gcloud auth application-default login`, rồi dùng file
`%APPDATA%\gcloud\application_default_credentials.json` thay cho key (đây là quyền
của tài khoản Google cá nhân — xoá khỏi server sau 23/12).

### 7.2 Tạo máy chủ (khoảng 1/12)

Chung cho mọi nơi: **Ubuntu 24.04 LTS x86_64, 2 vCPU / 8 GB trở lên, ổ ≥ 40 GB, IP tĩnh, mở cổng
22/80/443**, đăng nhập bằng SSH key, tên người dùng `legalmate`. Chưa có SSH key trên
Windows thì trong PowerShell: `ssh-keygen -t ed25519` (Enter hết), key công khai nằm ở
`C:\Users\<tên>\.ssh\id_ed25519.pub`.

#### 7.2a Google Cloud (Compute Engine) — chỉ với trial còn hạn sau 23/12 (của Hùng)

1. `console.cloud.google.com` → chọn **đúng project có credit** →
   menu **Compute Engine → VM instances** (lần đầu bấm Enable API, đợi 1–2 phút) →
   **Create instance**.
2. Name `legalmate-vm`; Region **asia-southeast1 (Singapore)**, zone bất kỳ.
3. Machine configuration: **E2** → **e2-standard-2** (2 vCPU, 8 GB) — ~$0,083/giờ,
   1/12 → 23/12 khoảng $55 kể cả ổ và IP.
4. OS and storage → Change: **Ubuntu**, **Ubuntu 24.04 LTS (x86/64, amd64)**, Boot disk
   type **Balanced persistent disk**, Size **64 GB**.
5. Networking: tick **Allow HTTP traffic** và **Allow HTTPS traffic**. Network interface
   → External IPv4 address → **Reserve static external IP address** (tên `legalmate-ip`).
6. Security → Manage access → **Add manually generated SSH keys** → dán nội dung
   `id_ed25519.pub`, **sửa phần cuối dòng (sau khoảng trắng cuối) thành `legalmate`** —
   Google lấy tên người dùng từ đó.
7. Create. Ghi lại **External IP**.
8. Billing → Budgets & alerts → tạo budget $60 để có email khi tiêu gần hết.

#### 7.2b Azure for Students (nếu ticket được duyệt hoặc dùng subscription của Hùng)

1. portal.azure.com → **Virtual machines → Create → Azure virtual machine**.
2. Resource group mới `legalmate`; tên `legalmate-vm`; Region Southeast Asia (lỗi
   "RequestDisallowedByAzure" thì vùng khác); Image **Ubuntu Server 24.04 LTS - x64 Gen2**;
   Size **Standard_B2ms**.
3. Authentication **SSH public key**, username `legalmate`, *Use existing public key* →
   dán nội dung `id_ed25519.pub`.
4. Inbound ports: **SSH (22), HTTP (80), HTTPS (443)**.
5. Disks: OS disk 64 GB, **Standard SSD**.
6. Networking: Public IP → *Create new* → Assignment **Static**.
7. Review + create. Ghi lại **Public IP**.

#### 7.2c VPS Việt Nam (đã chốt)

**Khi nào thuê.** Gói 1 tháng tính từ ngày mua. Mua từ 24/11 trở đi là đủ tới 23/12, nên
**không phải đợi 1/12**. Thuê khi nhánh deploy đã lên `main` và tên miền đã đăng ký (hoặc
đang chờ duyệt), **trễ nhất khoảng 4/12**: kho luật phải upload bằng Vertex trước 9/12 (§3
"Gemini"). Đã có IP thì DNS mới trỏ về được.

**Yêu cầu của gói** (thiếu một mục là không chạy được):

| Mục | Cần | Vì sao |
|---|---|---|
| RAM | **8 GB** | Stack chạy ~4 GB, lúc build image cần thêm (§2). 4–6 GB là Keycloak/Elasticsearch chết như lúc diễn tập (§8) |
| CPU | 2 vCPU trở lên (4 thì build nhanh hơn) | |
| Ổ | **≥ 40 GB**, nên 50–60 GB, SSD/NVMe | Image ~10 GB + build cache vài GB + swap 4 GB + Ubuntu + dữ liệu |
| Hệ điều hành | **Ubuntu 24.04 LTS** (không có thì 22.04) | Script viết cho Ubuntu |
| Ảo hoá | **KVM** (không lấy OpenVZ / LXC / "container VPS") | Docker và `vm.max_map_count` của Elasticsearch cần kernel riêng |
| IP | **IPv4 riêng**, tĩnh | 3 bản ghi DNS trỏ về IP này |
| Cổng | 22, 80, 443 không bị chặn | Let's Encrypt cấp HTTPS qua cổng 80 |
| Chu kỳ | **1 tháng**, tắt tự gia hạn | Chỉ chạy tới 23/12 |

Không lấy: "VPS giá rẻ" 1–4 GB, hosting / cPanel hosting, gói Windows, gói có GPU.

**Gói phù hợp** (giá xem lại ngày 1/12/2026 trong trang đặt mua; bảng ngày 27/11 ghi sai
giá Vietnix — 420k là gói **2 GB**):

| Nhà cung cấp | Gói | Cấu hình | Giá 1 tháng |
|---|---|---|---|
| **Bizfly Cloud** (✅ đã chọn) | Cloud Server, loại **VPS**, Intel Gen 2 (= Cloud VPS Gói 5) | 2 vCPU, 8 GB, 40 GB SSD, 100 Mbps, 1 IPv4 | **374.000đ đã gồm VAT** (330k vCPU/RAM + 44k ổ) |
| Bizfly Cloud | Cloud VPS Gói 8 | 4 vCPU, 8 GB, 60 GB SSD | 460.000đ + VAT ≈ 500.000đ |
| Vietnix (dự phòng) | VPS NVMe Linux 4 | 4 CPU AMD EPYC, 8 GB, 50 GB NVMe | 920.000đ |
| Vietnix | VPS SSD Linux 4 | 4 vCPU E5 v4, 8 GB, 50 GB SSD | 1.296.000đ / **3 tháng** (không cần) |

Gói dùng thử mặc định của Bizfly chỉ là máy 2 GB trong 3 ngày → không chạy nổi stack.

**Bizfly — đã làm (1/12/2026; server chạy từ chiều 1/12, xem Nhật ký)**

Tài khoản Bizfly của Hoàng đã tạo (`manage.bizflycloud.vn`, số dư 0đ, còn phải bấm
**"Xác thực thông tin"** ở dải vàng trên Dashboard). Đã chọn sẵn trong trang tạo máy
(Cloud Server → Tạo mới) — **chưa bấm tạo**:

| Mục | Chọn |
|---|---|
| Region | Hồ Chí Minh (Hà Nội cũng được) |
| Hệ điều hành | **Ubuntu 24.04 x64** (không lấy 26.04 — script viết cho 24.04) |
| Billing plan | **Subscription**, Chu kỳ **1 tháng** |
| Loại máy chủ | **VPS** (không phải Basic / Premium / Enterprise / Dedicated), CPU Intel Gen 2 |
| Cấu hình | dòng **2 vCPU / 8 GB / 40 GB** — khung bên phải phải hiện **374.000đ (đã gồm VAT)** |
| Mạng | Miễn phí DataTransfer, 1 WAN IPv4 (miễn phí) |
| Sao lưu máy chủ | Tắt, trừ khi tư vấn nói miễn phí (loại Premium thì tính 17.600đ/tháng) |
| SSH key | "Thêm SSH Key" tên `legalmate`, dán `id_ed25519_personal.pub` của máy Ubuntu (máy Windows thêm key của nó sau, §7.2c bước 4) |
| Tên máy chủ | `legalmate-vm` |
| Tự động gia hạn | **Bỏ tick** |

Đã nhắn chat tư vấn (nút tròn góc phải dưới trang quản lý; ticket
`manage.bizflycloud.vn/ticket`, tổng đài HCM 028 7302 8888) hỏi: giá 374k đúng chưa;
KVM + Docker + `vm.max_map_count`; IPv4 tĩnh, không chặn 22/80/443; ổ root
"ephemeral" có mất dữ liệu khi reboot / tắt-bật không; sao lưu có tính phí không; bỏ
tự gia hạn có bị trừ thêm không; và **xin dùng thử miễn phí 24 giờ đúng cấu hình
8 GB**. Bizfly hẹn liên hệ lại.

Tiếp theo:
1. Bizfly trả lời. Nếu KVM/Docker "không" hoặc reboot mất dữ liệu → **không** thuê,
   chuyển Vietnix NVMe Linux 4 (920k).
2. Cho dùng thử 24 giờ → dựng thử ngay trên máy đó (§7.3–§7.5 với tên miền thật) rồi
   mới trả tiền; không cho → xác thực thông tin, nạp 374.000đ (ATM/Internet Banking,
   thẻ, MoMo, ShopeePay), soát lại bảng trên, bấm **"Xác nhận thông tin tạo máy chủ"**.
3. Có IP → bước 3–5 dưới đây, rồi "Sau khi có IP" (3 bản ghi A ở iNET).

**Bước 1 — Hỏi tư vấn trước khi trả tiền** (chat trên web, vài phút). Dán nguyên câu:

> Mình cần thuê VPS 1 tháng, gói 8 GB RAM, để chạy Docker (có Elasticsearch). Cho mình
> hỏi: (1) VPS ảo hoá KVM phải không, chạy được Docker và chỉnh `vm.max_map_count` không?
> (2) Có cài sẵn Ubuntu 24.04 không? (3) Có IPv4 riêng, không chặn cổng 22/80/443 chứ?
> (4) Giá 1 tháng đã gồm VAT chưa? (5) Nếu không chạy được Docker thì có hoàn tiền trong
> mấy ngày đầu không?

Câu (1) hoặc (3) trả lời "không" thì đổi nhà cung cấp.

**Bước 2 — Tạo tài khoản và đặt mua**

1. Vào trang VPS của nhà cung cấp (Vietnix: `vietnix.vn/vps`, Bizfly: `bizflycloud.vn/cloud-vps`)
   → đăng ký tài khoản bằng email + số điện thoại (Bizfly có thể đòi xác minh danh tính).
2. Chọn đúng gói ở bảng trên → **Đặt mua / Đăng ký**.
3. Ở trang cấu hình:
   - **Chu kỳ thanh toán: 1 tháng** (trang thường chọn sẵn 12 tháng hoặc 2 năm để hiện giá
     rẻ, nhớ đổi lại).
   - **Hệ điều hành: Ubuntu 24.04** (64-bit). Không chọn bản có cài sẵn control panel
     (cPanel, aaPanel, CyberPanel…) hay "Docker app", vì script tự cài Docker.
   - **Vị trí:** Hà Nội hay TP.HCM đều được.
   - **Hostname:** `legalmate-vm`. Nếu có ô **SSH key** thì dán nội dung `id_ed25519.pub` (§7.2,
     đoạn đầu); không có thì bỏ qua, bước 4 sẽ chép key.
   - **Bỏ hết dịch vụ thêm**: backup trả phí, thêm IP, license, quản trị server, hoá đơn
     doanh nghiệp. Không cần.
4. Mã giảm giá nếu có (thường là mã sinh viên / đăng ký lần đầu, tìm "mã giảm giá
   <nhà cung cấp>" trước khi trả tiền).
5. Kiểm tra giỏ hàng: đúng gói, **1 tháng**, tổng tiền khớp bảng trên (cộng VAT). Thanh toán
   bằng chuyển khoản / QR ngân hàng (nhanh nhất), MoMo hoặc thẻ. Giữ ảnh chụp hoá đơn để
   chia tiền với Hùng.
6. Sau khi thanh toán, thường vài phút (chuyển khoản có khi 15–30 phút) có email "Thông tin
   VPS" gồm **IP**, user `root`, **mật khẩu root**. Quá 1 tiếng chưa có thì nhắn hỗ trợ kèm mã
   đơn hàng.
7. Trong trang quản lý dịch vụ: **tắt Tự động gia hạn** (nếu có) và ghi lại ngày hết hạn.

**Bước 3 — Đăng nhập lần đầu** (PowerShell trên Windows):

```powershell
ssh root@<IP>
```

Gõ `yes` ở câu hỏi fingerprint, dán mật khẩu root từ email (chuột phải để dán; gõ không hiện
ký tự là bình thường). Vào được thì đổi mật khẩu root ngay rồi kiểm tra đúng cấu hình:

```bash
passwd                                   # mật khẩu mới, ghi vào ghi chú riêng tư
lsb_release -d                           # Ubuntu 24.04...
nproc; free -h; df -h /                  # số CPU, RAM ~7.7Gi, ổ ≥ 40G
systemd-detect-virt                      # phải ra "kvm" (ra openvz/lxc → báo hỗ trợ đổi/hoàn tiền)
apt update && apt -y upgrade && apt -y install ufw git curl
```

**Bước 4 — Tạo user `legalmate` đăng nhập bằng SSH key** (vẫn trong phiên root):

```bash
adduser legalmate                        # đặt mật khẩu (dùng cho sudo), các câu sau Enter
usermod -aG sudo legalmate
mkdir -p /home/legalmate/.ssh
nano /home/legalmate/.ssh/authorized_keys   # dán 1 dòng id_ed25519.pub, Ctrl+O Enter Ctrl+X
chmod 700 /home/legalmate/.ssh && chmod 600 /home/legalmate/.ssh/authorized_keys
chown -R legalmate:legalmate /home/legalmate/.ssh
```

Nếu ở bước 2 đã dán SSH key cho root thì thay hai lệnh `mkdir`/`nano` bằng
`mkdir -p /home/legalmate/.ssh && cp /root/.ssh/authorized_keys /home/legalmate/.ssh/`.

**Giữ cửa sổ root mở**, mở một cửa sổ PowerShell **mới** và thử: `ssh legalmate@<IP>` vào
thẳng không hỏi mật khẩu SSH, `sudo whoami` ra `root`. Được rồi mới tắt đăng nhập bằng mật
khẩu (chặn dò mật khẩu root):

```bash
sudo tee /etc/ssh/sshd_config.d/99-legalmate.conf >/dev/null <<'EOF'
PasswordAuthentication no
PermitRootLogin no
EOF
sudo systemctl restart ssh
```

Thử lại `ssh legalmate@<IP>` ở cửa sổ mới lần nữa rồi mới đóng phiên root. Lỡ tự khoá mình
ở ngoài thì vào **console / VNC** trên trang quản lý VPS để sửa.

**Bước 5 — Firewall của nhà cung cấp.** Trang quản lý có mục Firewall / Security group thì
mở vào 22, 80, 443 (TCP). Không có thì thôi; `server-setup.sh` (§7.4) bật `ufw` chỉ cho
22/80/443.

Xong: có IP → làm "Sau khi có IP" ngay dưới rồi §7.3.

#### Sau khi có IP

Tạo 3 bản ghi **A** `@`, `api`, `auth` → IP (§7.0 Tên miền). Kiểm tra trên Windows:
`nslookup api.legalmatevn.id.vn` ra đúng IP (vài phút đến vài giờ).

### 7.3 Lấy code về server

```powershell
ssh legalmate@<Public IP>
```

Trên server (repo private → mỗi repo một **deploy key** chỉ đọc):

```bash
for repo in fe-be ai; do
  ssh-keygen -t ed25519 -N "" -C "legalmate-server-$repo" -f ~/.ssh/deploy_$repo
  cat >>~/.ssh/config <<EOF
Host github-$repo
  HostName github.com
  User git
  IdentityFile ~/.ssh/deploy_$repo
  IdentitiesOnly yes
EOF
  echo "== $repo:"; cat ~/.ssh/deploy_$repo.pub
done
```

Thêm từng public key vào GitHub: repo `LegalMateVN/fe-be` (rồi `ai`) → Settings →
Deploy keys → Add deploy key (không tick "Allow write access"). Org phải bật deploy key
trước (§7.0). Sau đó:

```bash
mkdir -p ~/legalmate && cd ~/legalmate
git clone -b main git@github-fe-be:LegalMateVN/fe-be.git
git clone -b main git@github-ai:LegalMateVN/ai.git
```

**Dự phòng khi org không bật được deploy key** — token chỉ đọc:
`github.com/settings/personal-access-tokens/new` → Fine-grained token, Resource owner
**LegalMateVN**, hết hạn 31/12/2026, Repository access: chỉ `fe-be` và `ai`, Permissions →
Contents: **Read-only** → Generate (org có thể cần chủ org duyệt token). Trên server:

```bash
git config --global credential.helper store
mkdir -p ~/legalmate && cd ~/legalmate
git clone -b main https://github.com/LegalMateVN/fe-be.git   # Username: 2112pk1z, Password: <token>
git clone -b main https://github.com/LegalMateVN/ai.git
```

Xoá token trên GitHub sau 23/12.

**Nhánh deploy là `main`**: trước đó mở PR `develop` → `main` ở cả hai repo (gộp mọi
thứ Hùng sửa). Muốn deploy thẳng `develop` thì clone `-b develop` và chạy
`BRANCH=develop bash …/deploy.sh`.

### 7.4 Chuẩn bị server (một lần)

```bash
cd ~/legalmate
sudo bash fe-be/backend/deploy/server-setup.sh
exit                                   # đăng nhập lại để dùng docker không cần sudo
```

Từ PowerShell trên Windows, chép key Vertex lên:

```powershell
scp C:\Users\<tên>\Downloads\<file-key>.json legalmate@<Public IP>:/etc/legalmate/gcp-vertex-key.json
```

Rồi trên server:

```bash
cd ~/legalmate
bash fe-be/backend/deploy/make-env.sh legalmatevn.id.vn <gmail nhận thư Let's Encrypt>
nano fe-be/backend/.env     # điền các dòng trống cuối file theo bảng §7.1
nano ai/.env                # GEMINI_API_KEY, GCP_PROJECT_ID, TAVILY_API_KEY
```

Lưu ý: **Keycloak chỉ đọc SMTP và client secret ở lần chạy đầu tiên** (realm import).
`deploy.sh` không chạy khi các dòng SMTP còn trống.

### 7.5 Deploy

```bash
cd ~/legalmate
bash fe-be/backend/deploy/deploy.sh
```

Lần đầu ~15–20 phút (tải image, build LibreOffice, Next.js, Python). Xong thì mở
`https://legalmatevn.id.vn`. Các lần sau: **tự động** khi merge PR release vào `main` (§7.9);
chạy tay đúng lệnh trên vẫn được, khi CD hỏng hoặc cần `NO_PULL=1`.

### 7.6 Sau lần deploy đầu

1. Đăng nhập `https://legalmatevn.id.vn/admin/login` bằng `admin@gmail.com` / `admin` →
   **đổi mật khẩu ngay**.
2. `/admin/ai-management` → chọn **Vertex AI** (AI Studio đang hết tiền). Vertex của Hoàng chỉ chạy tới **9/12** → bước 3 phải xong trước ngày đó, sau đó dùng AI Studio.
   Từ fe-be #136 / ai #50 việc upload văn bản cũng theo lựa chọn này. Server chạy bản cũ hơn thì
   phải đặt thêm `DEFAULT_GEMINI_PROVIDER` trong `ai/.env` cho khớp rồi `cd ~/legalmate/ai &&
   docker compose up -d` (không thì bước 3 lỗi "prepayment credits are depleted").
3. `/admin/documents` → upload kho luật, đợi từng văn bản xong ingestion.
   **Luật sửa đổi** upload thành văn bản riêng (không hợp nhất với luật gốc): chọn "sửa đổi, bổ sung"
   văn bản gốc và **phải nhập ngày có hiệu lực** — thiếu ngày thì AI không thay điều gốc bằng bản
   sửa đổi (log `[retrieve] … has no effective date`). Luật gốc chia nhiều tệp thì khai quan hệ với
   **từng tệp**. Quan hệ khai sau khi upload cũng được. Sau ingestion xem log `[chunker]`: danh sách
   điều được thay toàn bộ / bổ sung / bãi bỏ.
4. Dữ liệu demo:
   ```bash
   cd ~/legalmate/fe-be/backend
   docker compose -f docker-compose.yml -f docker-compose.prod.yml run --rm migrate npm run seed:demo
   ```
5. Có khoá PayOS thì đăng ký webhook:
   ```bash
   docker compose -f docker-compose.yml -f docker-compose.prod.yml run --rm migrate \
     npm run payos:webhook -- https://api.legalmatevn.id.vn/payments/payos/webhook
   ```
6. Đăng nhập bằng Google (không bắt buộc, [`keycloak-auth.md`](./keycloak-auth.md) mục
   "Đăng nhập bằng Google"). Làm ở <https://console.cloud.google.com> bằng tài khoản Google
   của Hoàng. **Client đã có sẵn** trong project `gen-lang-client-0438246962` (tài khoản
   của Hoàng không tạo thêm project được), nên chỉ cần làm bước 2 với client đó: *Clients* →
   mở client → thêm redirect URI của server → Save, rồi bước 3–5. OAuth không tính tiền;
   credit của project hết hạn 9/12 thì sau ngày đó thử lại nút Google một lần cho chắc.
   Các bước dưới là cách tạo từ đầu nếu cần:
   1. *APIs & Services → OAuth consent screen* (Google Auth Platform → Branding):
      tên app `LegalMateVN`, email hỗ trợ, logo tuỳ ý; *Audience*: **External**;
      *Data access*: chỉ `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`.
   2. *Clients → Create client* → loại **Web application**, *Authorized redirect URIs*:
      `https://auth.legalmatevn.id.vn/realms/legalmate/broker/google/endpoint`
      (máy local thêm `http://localhost:8080/realms/legalmate/broker/google/endpoint`).
   3. Chép *Client ID* / *Client secret* vào `fe-be/backend/.env` (`GOOGLE_CLIENT_ID`,
      `GOOGLE_CLIENT_SECRET`) rồi chạy lại `deploy.sh` (tự chạy `npm run keycloak:google`;
      hoặc chạy riêng: `docker compose -f docker-compose.yml -f docker-compose.prod.yml run --rm migrate npm run keycloak:google`).
   4. *Audience → Publish app* (đang *Testing* thì chỉ tài khoản được thêm tay mới đăng
      nhập được). Chỉ xin 3 scope cơ bản nên Google không bắt duyệt.
   5. Thử: `/login` → "Tiếp tục với Google" → chọn tài khoản → vào thẳng trang chủ.
7. Thử tay: đăng ký tài khoản mới (thư xác thực về Gmail thật), đăng nhập web + app,
   hỏi AI, đặt lịch, nạp tiền, chat, gọi (nếu có Agora), upload file.
8. Trước hôm demo: nạp tiền AI Studio → `/admin/ai-management` chọn lại AI Studio.
9. Demo bằng tiền thật: `/admin/settings` hạ **giá dịch vụ tối thiểu** (mặc định 50.000đ)
   rồi cho một luật sư demo tạo dịch vụ 1.000–2.000đ. Mức rút tối thiểu (cùng trang) thấp
   nhất là 10.000đ; nạp tiền tối thiểu 10.000đ (cố định trong code, `MIN_TOPUP_AMOUNT`).

### 7.7 App mobile

Build APK release trỏ về server — cần máy có Flutter + keystore: **nhờ Hùng build** ngay
khi chốt tên miền (máy Windows của Hoàng không có Flutter; máy Ubuntu của Hoàng có Flutter
nhưng không có keystore — ký bằng khoá debug cũng cài được để demo). `mobile-app.md` §6
"APK release":

```bash
cd fe-be/mobile
flutter build apk --release --split-per-abi --target-platform android-arm64 \
  --dart-define=API_BASE_URL=https://api.legalmatevn.id.vn \
  --dart-define=WEB_BASE_URL=https://legalmatevn.id.vn
```

File: `build/app/outputs/flutter-apk/app-arm64-v8a-release.apk`, cài lên điện thoại.

### 7.8 Vận hành

```bash
cd ~/legalmate/fe-be/backend
dc() { docker compose -f docker-compose.yml -f docker-compose.prod.yml "$@"; }
dc ps                         # trạng thái
dc logs -f --tail 100 backend # log (caddy, keycloak, frontend…)
dc restart backend
(cd ~/legalmate/ai && docker compose logs -f --tail 100 ai-service)
free -h; df -h                # RAM, ổ đĩa
```

- Theme Keycloak (`backend/keycloak/themes`) bị bản production cache: `deploy.sh`
  so mã băm của thư mục với `~/legalmate/.keycloak-theme.sha256` và restart
  Keycloak khi khác (lần deploy đầu có bước này cũng restart một lần). Sửa
  theme tay trên server thì `dc restart keycloak`.
- **Tài khoản kế toán** (một người, `phase2-data-model.md` §11): sau lần deploy có
  migration 067, tạo bằng
  `dc run --rm migrate npm run accountant:create -- --email <mail kế toán> --name "<Họ tên>"`.
  Keycloak gửi mail đặt mật khẩu (link 3 ngày) tới đúng địa chỉ đó; kế toán tự đặt rồi
  đăng nhập `https://legalmatevn.id.vn/admin/login`. Đổi người thì thêm `--replace`
  (khoá tài khoản cũ). Mail không tới → kế toán bấm "Quên mật khẩu" ở trang đó.
- **Không bao giờ** `docker compose down -v` hay xoá volume: mất DB, file, tài khoản.
- Caddy báo lỗi chứng chỉ → DNS chưa trỏ đúng; sửa DNS rồi `dc restart caddy`.
- Keycloak lần chạy đầu bị ngắt giữa chừng (thiếu RAM, tắt máy…) thì các lần sau báo
  `relation "…" already exists` và không lên được. **Chỉ khi chưa có tài khoản nào thật**
  (ngay sau lần deploy đầu), làm lại database của nó:
  `dc stop keycloak && dc exec -T db sh -c 'psql -U "$POSTGRES_USER" -c "DROP DATABASE keycloak" -c "CREATE DATABASE keycloak"' && dc start keycloak`.
  Diễn tập đã gặp đúng chuyện này khi máy chỉ có 3,6 GB cho Docker.
- Lỡ chạy Keycloak lần đầu với SMTP sai: sửa `.env` không có tác dụng nữa; mở console
  Keycloak (bỏ hai dòng `@admin` trong `deploy/Caddyfile`, `dc restart caddy`, vào
  `https://auth.legalmatevn.id.vn/admin`, đăng nhập `admin` / `KEYCLOAK_ADMIN_PASSWORD`
  trong `.env`) → realm `legalmate` → Realm settings → Email; xong thì chặn lại.
- Sao lưu trước hôm demo:
  `dc exec -T db pg_dumpall -U postgres | gzip > ~/backup-$(date +%F).sql.gz`.
- **Sau 23/12** (dừng tính tiền): Google Cloud → Compute Engine → xoá VM `legalmate-vm`
  và **release** IP tĩnh `legalmate-ip` (IP giữ mà không gắn máy vẫn tính tiền); Azure →
  Resource groups → `legalmate` → Delete; VPS → không gia hạn. Xoá deploy key trên GitHub,
  ba secret `DEPLOY_*` của hai repo và tắt workflow `deploy` (Actions → deploy → Disable).

### 7.9 Deploy tự động (CD)

Có từ 2/12/2026. CI (`tests.yml`) chạy test ở mọi PR; CD (`deploy.yml`) đưa code lên
server:

1. PR release `develop` → `main` (fe-be hoặc ai), **chờ test xanh rồi mới merge** — repo
   private của org miễn phí không bật được luật "bắt buộc test xanh", nên đây là việc của
   người merge.
2. Merge xong, GitHub Actions chạy workflow **deploy**: SSH vào server, server tự pull
   **cả hai repo** và chạy `deploy.sh` (vài phút; xem log ở tab Actions của repo, hoặc
   `~/deploy-logs/ci-*.log` trên server). Đỏ = deploy lỗi, site vẫn chạy bản cũ cho tới
   bước dừng/khởi động container.
3. Deploy lại không cần code mới: Actions → **deploy** → **Run workflow** (nhánh `main`).
4. Mỗi lần chạy hiện ở khung **Deployments** (trang chính của repo, cột phải) thành một
   deployment `production`: xanh/đỏ theo kết quả, link tới `https://legalmatevn.id.vn` và
   log. Chỉ một môi trường vì chỉ có một server. Workflow tự gọi Deployments API (repo
   private của org miễn phí không dùng được khoá `environment:`); API lỗi thì vẫn deploy.

Không merge vào `main` trong lúc đang demo: deploy khởi động lại container, site gián đoạn
vài giây.

**An toàn.** GitHub giữ một SSH key riêng (secret `DEPLOY_SSH_KEY`, cùng
`DEPLOY_KNOWN_HOSTS` — vân tay server — và `DEPLOY_TARGET` = `user@IP`). Trên server
key đó nằm trong `~/.ssh/authorized_keys` với `restrict,command="…/legalmate-ci-deploy"`:
dù gửi lệnh gì cũng chỉ chạy được script deploy, không mở shell, không chuyển cổng.
Script được **cài ngoài repo** (`~/bin/legalmate-ci-deploy`), nên push code không đổi được
thứ key đó chạy; sửa `backend/deploy/ci-deploy.sh` thì cài lại bằng tay:

```bash
cd ~/legalmate && git -C fe-be pull
install -m 755 fe-be/backend/deploy/ci-deploy.sh ~/bin/legalmate-ci-deploy
```

**Tắt CD:** Actions → deploy → "Disable workflow" (hai repo), hoặc xoá dòng
`github-actions-deploy` trong `~/.ssh/authorized_keys` trên server. **Đổi key:** tạo cặp key
mới, thay dòng đó và `gh secret set DEPLOY_SSH_KEY -R LegalMateVN/<repo> < key` cho cả
hai repo.

## 8. Diễn tập trên máy Ubuntu (2026-11-27)

Chạy trọn `make-env.sh` + `deploy.sh` trên bản sao hai repo ở `~/legalmate-rehearsal`
(tên container/volume/network đổi sang `reh_*` để không đụng dữ liệu dev), tên miền
`legalmate.localhost` (Caddy tự cấp chứng chỉ nội bộ cho `*.localhost`). Kết quả:

- `deploy.sh` chặn đúng khi `.env` thiếu SMTP; build, migrate, khởi động đủ 10 container.
- HTTP → HTTPS (308); web, `api./api/docs` 200; `auth./admin` 404; issuer của Keycloak
  là `https://auth.legalmate.localhost/realms/legalmate`.
- Đăng nhập admin qua API và qua Chromium (desktop + mobile): vào `/admin/dashboard`, tải
  lại trang vẫn đăng nhập; cookie `legalmate_refresh` `Secure; HttpOnly; SameSite=Strict`,
  refresh token không nằm trong body; không lỗi console.
- `TRUST_PROXY`: cùng một IP, lần đăng nhập thứ 6 trong phút bị `429`; IP khác cùng lúc
  vẫn qua → giới hạn tính theo từng người dùng.
- Backend gọi AI service: `/health` 200, `environment: production`.
- Gặp một lỗi: Docker trên máy chỉ có 3,6 GB (đang chạy cả stack dev) → lần chạy đầu của
  Keycloak chết giữa lúc tạo bảng, các lần sau báo `already exists`. Đã sửa `deploy.sh`
  (khởi động và chờ Keycloak trước Elasticsearch/AI, báo lỗi rõ) và ghi cách làm lại DB
  ở §7.8. Server 8 GB không thiếu RAM như vậy.

## Nguồn

- Google Cloud: [Free trial $300, 90 ngày, hết trial thì dừng tài nguyên](https://docs.cloud.google.com/free);
  giá `e2-standard-2` Singapore: [holori](https://calculator.holori.com/gcp/vm/e2-standard-2/asia-southeast1)
- Azure for Students bị chặn "You do not have access": [Microsoft Q&A](https://learn.microsoft.com/en-us/answers/questions/5941663/azure-for-students-you-do-not-have-access-error-af)
- Azure for Students hết credit thì tắt subscription: [Microsoft Learn](https://learn.microsoft.com/en-us/azure/cost-management-billing/manage/azurestudents-subscription-disabled);
  giá `B2ms` Southeast Asia: [azurespeed.com](https://www.azurespeed.com/AzureVmPricing/Regions/southeastasia)
- AWS Free Tier: [AWS Billing docs](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier.html),
  [AWS Builder Center](https://builder.aws.com/content/3Iv9tJEEumjb9aFubl1zmd53SlP/the-aws-free-tier-changed-what-every-new-account-gets-in-2026-and-the-five-things-to-set-up-on-day-one);
  giá EC2 Singapore: [aws-pricing.com](https://aws-pricing.com/m7i-flex.large.html)
- GitHub Student Pack: [perkstack.co](https://perkstack.co/blog/github-student-pack-guide)
- Oracle Free Tier cắt còn 2 OCPU / 12 GB: [InfoQ](https://www.infoq.com/news/2026/07/oracle-cloud-free-tier-limits/)
- VPS Việt Nam (giá xem 27/11/2026): [Vietnix](https://vietnix.vn/vps/), [Bizfly Cloud VPS](https://bizflycloud.vn/cloud-vps)
  (bảng giá chưa VAT), [so sánh của AZDIGI](https://azdigi.com/blog/kien-thuc-vps/bang-gia-thue-vps-viet-nam)
- `.id.vn`: [VJST](https://vjst.vn/chinh-sach-moi-ve-phi-ten-mien-vn-103605.html), [Tino](https://tino.vn/blog/ten-mien-id-vn-la-gi/)
- Docker Compose `!reset` / `!override`: docs.docker.com → Compose file reference → Merge
