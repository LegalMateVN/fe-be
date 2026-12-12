# Kế toán, voucher khách hàng, ưu đãi phí luật sư

Ba tính năng mới chốt ngày 9/12/2026:

1. **Vai kế toán**: chỉ kế toán làm các việc chuyển tiền (chi rút tiền, chi
   hàng loạt, điều chỉnh ví, quỹ khuyến mãi). Mọi thao tác đều ghi nhật ký
   ai làm, lúc nào.
2. **Voucher giảm giá cho khách**: nền tảng chịu tiền giảm, luật sư vẫn nhận
   đủ, nền tảng không bao giờ chi vượt số tiền đã bỏ vào quỹ.
3. **Ưu đãi phí cho luật sư**: luật sư mới chịu phí 7% trong 3 ngày đầu, sau
   này có thêm chương trình giảm phí theo nhóm.

Tài liệu này là nguồn sự thật cho cả ba tính năng. **[Mục 0](#0-chia-việc-hoàng--hùng)
là phần chia việc**: ai làm bước nào, thứ tự, chỗ hai người nối vào nhau. Mỗi
bước xong thì cập nhật bảng ở mục 0 và thêm một dòng trong mục "Tiến độ" của
[`phase2-data-model.md`](./phase2-data-model.md). Phần đã làm của vai kế toán
mô tả ở [§11](./phase2-data-model.md#11-kế-toán) của file đó.

## Quyết định đã chốt (9/12)

| # | Quyết định |
|---|---|
| Phạm vi | Làm **hết**, càng sớm càng tốt, không bỏ phần nào |
| Tài khoản | Chỉ **1 admin + 1 kế toán**. **Không** có trang quản lý nhân viên |
| Chi tiền | **Chỉ kế toán** chi (PayOS, tay, hàng loạt), từ chối lệnh rút, điều chỉnh ví. Admin **chỉ xem** |
| Duyệt ngân sách voucher | **Chỉ kế toán** |
| Trần voucher | Mặc định **tiền giảm ≤ phí nền tảng của phiên**. Kế toán được duyệt chiến dịch tắt trần |
| Quỹ voucher | **Được bỏ tiền túi** vào quỹ, không bắt buộc phải lấy từ doanh thu (§ B2) |
| Luật sư mới | **3 ngày đầu phí 7%**, sau đó về phí chuẩn (hiện 10%), báo rõ trước và khi hết (§ B8) |
| Lệnh rút lớn | Để sau. Hiện duyệt bằng giấy: **kế toán in, admin ký tay**. Hệ thống hỗ trợ in bảng kê (§ A4.4) |
| Khiếu nại có hoàn tiền | Vẫn do **admin** quyết (xét ai đúng ai sai là việc nghiệp vụ, không phải thao tác chi tiền); có ghi nhật ký |

---

## 0. Chia việc Hoàng / Hùng

Chia theo khu vực đã quen từ phase 2:
- **Hùng (khu B)**: ví, rút tiền, PayOS.
- **Hoàng (khu A)**: luật sư, đặt lịch, khách hàng.

Nhật ký thao tác (K2) đi qua mọi khu nên Hoàng làm ngay sau K1 và **chốt
trước chữ ký hàm** (mục 0.3) để Hùng code theo luôn, không phải chờ.

### 0.1. Bảng việc

| Bước | Người | Nội dung | Cần có trước | Trạng thái |
|---|---|---|---|---|
| K1 | Hoàng | Vai kế toán (§ A1, A2) | — | ✅ fe-be PR #164 (migration 067), chờ Hùng xem vì chạm ví / rút tiền |
| K2 | Hoàng | Nhật ký thao tác `AuditLogs` (§ A3): bảng + trigger chỉ thêm, gắn vào mọi thao tác tiền **đang có** (điều chỉnh ví, chi / từ chối lệnh rút, kết quả PayOS, xoá cưỡng bức ghi hoàn, quyết định khiếu nại, đổi cài đặt nền tảng), trang `/admin/audit-logs`, dòng thời gian trong chi tiết lệnh rút | K1 | ✅ fe-be PR #170 (migration 070). Ghi luôn cả các thao tác của K3 và V1 (gửi PayOS hàng loạt, tạo lô, in bảng kê, nạp / chuyển quỹ, tạo / sửa / gửi / duyệt / từ chối / kết thúc chiến dịch) |
| K3 | **Hùng** | Chi hàng loạt qua PayOS (§ A4.1, A4.3, A4.4): checkbox + thanh chọn ở `/admin/withdrawals`, `PayoutBatches`, `payoutMethod`, kiểm số dư ví chi PayOS, nội dung `LMW<id> LEGALMATEVN`, in bảng kê PDF | K1 (K2 để ghi nhật ký, xem 0.3) | ✅ fe-be PR #167 (migration 068). Nhật ký đã gắn trong K2 (PR #170).|
| V1 | **Hùng** | Quỹ khuyến mãi + chiến dịch (§ B2, B3, B4 bước 1–2): ví `PROMOTION`, `PromotionFundings` (PayOS / tay / từ doanh thu), `VoucherCampaigns` (admin tạo, kế toán duyệt / từ chối / kết thúc), bất biến §6 mới, **các hàm ví cho V3** (mục 0.3) | K2 | ✅ fe-be PR #168 (migration 069). Nhật ký đã gắn trong K2 (PR #170).|
| L1 | Hoàng | Ưu đãi luật sư mới 7% / 3 ngày (§ B8 L1): cài đặt, chốt % lúc thuê, 3 mốc thông báo, thẻ đếm ngược web + app, cột "Bạn nhận được", nhãn trên trang thu nhập | K2 | ✅ fe-be PR #171 (migration 071). Thêm luôn `Consultations.standardFeePercent` cho V4 (xem § B8 "Đã làm (L1)") |
| K4 | **Hùng** | Chi tay theo lô (§ A4.2): tạo lô → Excel + VietQR → xác nhận từng dòng / huỷ lô, in bảng kê | K3 | ✅ fe-be PR #179 (không migration). Xem § A4.2 "Đã làm (K4)" |
| V2 | Hoàng | Phát voucher + "Ví voucher" (§ B4 bước 3): `UserVouchers`, nhập mã, phát theo đối tượng, thông báo; web + app | V1 | ✅ fe-be PR #172 (migration 072). Xem § B4 "Đã làm (V2)" |
| V3 | Hoàng | Dùng voucher khi thuê (§ B4 bước 4–5, B5, B6): đặt lịch + tư vấn ngay, trả voucher khi phiên huỷ, hoá đơn có dòng giảm giá; web + app; mở rộng `money-loop.e2e-spec.ts` | V1, V2 |✅ fe-be PR #173 (migration 073). Xem § B4 "Đã làm (V3)" |
| V4 | **Hùng** | Báo cáo voucher + "Phí đã miễn giảm" (§ B7, B8): chi phí theo chiến dịch / tháng, cặp khách–luật sư dùng voucher nhiều, Excel | V3, L1 | ✅ fe-be PR #181 (không migration). Xem § B7 "Đã làm (V4)" |
| L2 | Hoàng | Chương trình phí chọn lọc (§ B8 L2): `LawyerFeePromotions`, lấy % thấp nhất | L1 | ✅ fe-be PR #174 (migration 074). Xem § B8 "Đã làm (L2)" |

Mỗi bước là **một PR vào `develop`**, có migration riêng (nếu cần) và test.
Mở PR thì đổi ⏳ thành "✅ fe-be PR #N" ở bảng trên.

### 0.2. Thứ tự, hai luồng song song

```
Hoàng:  K1 ✅ → K2 → L1 ───────→ V2 → V3 → L2
Hùng:   xem PR #164 → K3 → V1 ──↑ → K4 ✅ → V4 ✅
                              (V2 cần V1 đã merge)
```

- Hùng làm **V1 trước K4** để Hoàng không phải chờ V1 khi tới V2. K4 không
  ai phụ thuộc.
- K3 có thể bắt đầu ngay, trước khi K2 merge: code theo chữ ký `AuditLogService`
  ở mục 0.3, K2 merge rồi thì rebase. Nếu K2 merge trước khi K3 mở PR thì
  không có gì phải sửa.
- V3 cần cả V1 (hàm ví) và V2 (`UserVouchers`). V4 chỉ làm được khi đã có dữ
  liệu dùng voucher (V3) và phí ưu đãi (L1).

### 0.3. Chỗ hai người nối vào nhau

**K2 → mọi bước sau: ghi nhật ký** (Hoàng viết trong K2, chữ ký dự kiến; đổi
thì sửa luôn ở đây):

```ts
// backend/src/modules/audit-log/audit-log.service.ts
await this.auditLog.record(manager, {
  actor,              // AuditActor: { id, role, email } of the staff member,
                      // or SYSTEM_ACTOR for cron / PayOS results
  action: 'withdrawal.paid_manual',   // '<targetType>.<verb>', snake_case
  targetType: 'withdrawal',           // 'withdrawal' | 'payout_batch' | 'wallet'
                                      // | 'promotion_funding' | 'voucher_campaign' | ...
  targetId: withdrawal.id,
  batchId: null,                      // PayoutBatches.id when part of a batch
  data: { amount, from: 'pending', to: 'paid', bankReference },
  request,                            // { ip, userAgent } from the controller, optional
});
```

- Gọi **trong cùng transaction** (`manager`) với thao tác: thao tác thành
  công thì chắc chắn có dòng nhật ký, rollback thì mất cả hai.
- Đã làm (K2, PR #170): `actor` nhận **id nhân viên** (service tự tra vai,
  email, tên và chụp vào dòng) hoặc `SYSTEM_ACTOR`, nên service chỉ cần
  `adminId` / `accountantId` như hiện có. Bỏ `request` thì IP và user agent
  lấy từ request đang chạy (`common/request-context.ts`). Enum ở
  `audit-log/enums/audit-log.enums.ts` đã chia nhóm Hoàng / Hùng; thêm
  `action` mới thì thêm nhãn ở `frontend/lib/audit-log.ts` và
  `auditLog.action.*`. Module `AuditLogModule` không global: import vào
  module của mình (test chỉ dựng một module vẫn chạy).
- `voucher-campaign.service.ts` `update` / `submit` và
  `promotion-fund.service.ts` `cancelPayosFunding` nhận thêm id người làm
  (K2 sửa controller và `promotion.e2e-spec.ts` theo).
- Mỗi người thêm `action` / `targetType` mới vào cuối nhóm của mình trong
  enum, như quy tắc i18n.

**V1 → V3: hàm ví cho voucher** (Hùng viết trong V1, PR #168; test ở
`backend/test/wallet-voucher.e2e-spec.ts` và `promotion.e2e-spec.ts`):

| Hàm | Việc |
|---|---|
| `WalletService.holdVoucherSubsidy(manager, { consultationId, amount })` | `PROMOTION` → `ESCROW`, loại `voucher_subsidy`, khoá `consultation:<id>:subsidy`. Quỹ không đủ → `BadRequestException` (`voucher.fundExhausted`) |
| `WalletService.refundConsultation(manager, { consultationId, userId, amount, subsidy })` | `subsidy` (mới, mặc định 0): ngoài `amount` trả khách, trả `subsidy` từ `ESCROW` về `PROMOTION` (`voucher_subsidy_refund`). Kiểm sổ cái: phần quỹ đã giữ phải đúng bằng `subsidy`, nên phiên có voucher mà quên truyền `subsidy` sẽ bị `LedgerMismatchError` |
| `WalletService.releaseConsultation(...)` | **Chữ ký không đổi.** Kiểm sổ cái: tiền khách + tiền quỹ bù đã giữ = `lawyerEarning + platformFee` |
| `WalletService.refundDisputedConsultation(manager, { …, paidAmount?, discountAmount? })` | Hai trường mới (không truyền = không voucher, như cũ). Khách được hoàn tối đa `paidAmount`; quỹ nhận lại `r × discountAmount` (`splitVoucherDisputeRefund`, § B5). Trả về thêm `toClient`, `toPromotion` |
| `VoucherCampaignService.consumeBudget(manager, campaignId, discount)` | `UPDATE` có điều kiện ở § B2 lớp 2; không cập nhật được dòng nào → `BadRequestException` (`voucher.campaignUnavailable`) |
| `VoucherCampaignService.releaseBudget(manager, campaignId, discount)` | **Mới**: trả lượt và tiền về chiến dịch khi phiên dùng voucher bị hoàn (gọi cùng transaction với `refundConsultation(subsidy)`), bất kể chiến dịch đã kết thúc hay chưa |
| `computeVoucherDiscount(terms, price, platformFee)` (`promotion/voucher.rules.ts`) | **Mới**, hàm thuần: số tiền giảm backend tính lại lúc thuê (% hoặc cố định, `maxDiscount`, ≤ 50% giá, ≤ phí nếu `capAtPlatformFee`, 0 nếu dưới `minPrice`). L1 truyền phí **sau ưu đãi** |

Thứ tự trong transaction lúc thuê (§ B4): giữ voucher → `consumeBudget` →
`holdForConsultation(paidAmount)` → `holdVoucherSubsidy(discountAmount)`.
`VoucherCampaignService` được export từ `PromotionModule`.

Hoàng gọi các hàm này trong `consultation.service.ts` (V3) và không sửa
`wallet.service.ts`. Hùng không sửa `consultation.service.ts`.

**L1 ↔ V3**: trần "giảm ≤ phí" tính theo **phí sau ưu đãi**. Cả hai bước đều
của Hoàng nên tự khớp. Đã làm (L1, PR #171): `createRequest` tính
`hireFee(lawyer, settings.platformFeePercent, now)` rồi `splitPrice` trước
khi lưu phiên, nên V3 truyền `platformFee` của chính phiên đó vào
`computeVoucherDiscount`.

**L1 → V4: "Phí đã miễn giảm"**: mỗi phiên có `platformFeePercent` (đã thu)
và `standardFeePercent` (chuẩn lúc thuê, phiên cũ = bằng nhau). Phần nền tảng
đã miễn của một phiên = `splitPrice(price, standardFeePercent).platformFee −
platformFee`; `platformFeePercent < standardFeePercent` = phiên có ưu đãi.
`feePromotionId` (chương trình nào, có từ L2): phiên ưu đãi mà
`feePromotionId` null là ưu đãi luật sư mới; khác null thì gom theo
`LawyerFeePromotions.name`.

### 0.4. Quy tắc tránh đụng nhau

- **Migration**: số tiếp theo là **075**. Trước khi mở PR, pull `develop` rồi
  đổi số migration của mình thành số trống kế tiếp.
- **File chung**:
  - `global/globalEnum.ts`, `i18n/messages.ts`, `app.module.ts`, messages
    vi/en của frontend, ARB của app: thêm vào **cuối nhóm của mình**.
  - Menu admin (`frontend/lib/portal.ts` và layout admin): mỗi trang mới một
    dòng.
  - `e2e/helpers.ts`: thêm hàm mới ở cuối file.
- **Ai sửa file nào**: `wallet.service.ts`, `withdrawal.service.ts` là của
  Hùng. Ngoại lệ: Hoàng chèn lời gọi `auditLog.record` trong K2. Phần
  `consultation`, `lawyer`, `earnings` là của Hoàng. Sửa file của người kia
  thì ghi trong mô tả PR để người đó xem.
- **Test e2e** (đọc kỹ trước khi viết spec):
  - Kế toán e2e là `ACCOUNTANT` / `accountantSession()` trong
    `e2e/helpers.ts`, đã đăng nhập sẵn ở `global-setup.ts`.
  - **Không đăng nhập lại kế toán trong spec**: mỗi tài khoản chỉ có một
    phiên web (#151), đăng nhập lại sẽ đá phiên của các spec khác.
  - Nạp tiền test dùng `creditWallet(request, userId, amount)`.
  - Mail (mã rút tiền, đặt mật khẩu) phải về **Mailpit**. Backend và realm
    Keycloak local đang gửi bằng Gmail thật thì chuyển SMTP sang
    `mailpit:1025` trước khi chạy, xong thì trả lại.
- Mỗi PR cập nhật bảng 0.1 và mục "Tiến độ" của `phase2-data-model.md`.

### 0.5. K1 đổi gì mà Hùng cần biết

- `Role.ACCOUNTANT`, `STAFF_ROLES` / `isStaffRole` (backend `globalEnum.ts`,
  frontend `lib/portal.ts`).
- Endpoint điều chỉnh ví, chi / chi PayOS / từ chối lệnh rút giờ là
  `@Roles(ACCOUNTANT)`: admin gọi bị 403, giao diện admin chỉ xem.
- `notifyFinanceStaff` gửi thông báo lệnh rút mới và chi PayOS lỗi cho cả
  admin và kế toán.
- Mới có `GET /admin/wallets/owners?search=` và hộp chọn ví
  `WalletOwnerPicker` ở trang Tài chính.
- Admin và kế toán không có ví, không nằm trong danh sách người dùng, không
  xoá được.

### 0.6. Việc ngoài code

| Việc | Ai |
|---|---|
| Sau khi deploy K1: tạo kế toán thật trên server (`deploy.md` §7.8, `npm run accountant:create -- --email … --name "…"`) | ✅ 12/12, sau release fe-be PR #185: `ketoan@demo.legalmate.vn` / "Kế Toán Demo" (dữ liệu giả theo ý Hùng, user id 51). Email này không nhận thư, nên mật khẩu được đặt sẵn bằng `kcadm.sh set-password` và lưu ở `~/accountant-credentials.txt` (chmod 600) trên server. Khi có người thật: chạy lại script với `--replace` |
| Đối chiếu luật trước V3: trần giảm 50% (NĐ 81/2018 sửa bởi NĐ 128/2024, xem NĐ 239/2026 có đổi không); thuế GTGT tính trên giá đã giảm (TT 219/2013 Điều 7 so với hướng dẫn Luật Thuế GTGT 2024); thời hạn lưu chứng từ (Luật Kế toán 2015, NĐ 174/2016) | Hoàng. Trần giảm: Hùng chốt 12/12 **giữ trần 50% như hiện tại** (form chặn `%` > 50, backend kẹp giảm ≤ 50% giá), không đổi theo NĐ 239/2026. **Thuế GTGT** (đối chiếu qua nguồn thứ cấp, chưa đọc bản gốc): NĐ 181/2025 khoản 2 Điều 6, hàng hoá / dịch vụ khuyến mại giảm giá thì giá tính thuế là giá đã giảm, **nếu** chương trình khuyến mại đã đăng ký / thông báo theo luật thương mại; NĐ 144/2026 (hiệu lực 20/6/2026) sửa NĐ 181, chưa xác nhận có chạm điểm này. Hoá đơn hiện tính thuế trên giá đã giảm (`splitDiscountedVat`, V3), nên chiến dịch voucher cần được thông báo khuyến mại theo luật thương mại thì mới khớp; Hùng chốt 12/12: **giữ như kế hoạch** (thuế tính trên giá đã giảm, không sửa code); trước khi chạy một chiến dịch voucher thật, công ty làm thủ tục thông báo khuyến mại theo luật thương mại, ngoài hệ thống. **Lưu chứng từ** (nguồn thứ cấp, chưa đọc bản gốc): Luật Kế toán 2015 + NĐ 174/2016, chứng từ dùng trực tiếp ghi sổ kế toán giữ ít nhất 10 năm; nhật ký thao tác chỉ thêm, giữ ít nhất 10 năm (đã có trong chính sách quyền riêng tư mục 5) nên đáp ứng |
| Thêm một dòng về nhật ký thao tác vào chính sách quyền riêng tư (cùng PR K2) | Hoàng: ✅ fe-be PR #170. Chính sách quyền riêng tư mục 5 "Thời hạn lưu trữ" (`backend/src/modules/legal/content/privacy-policy.vi.md` / `.en.md`) có dòng "Nhật ký thao tác tài chính": ai làm, lúc nào, số tiền, mã giao dịch, lý do; giữ ít nhất 10 năm, không sửa / xoá / ẩn danh hoá. `LEGAL_DOCUMENTS_VERSION` = 2026-12-10. Chi tay theo lô (K4) nằm trong "chi lệnh rút" nên không cần sửa thêm |
| Chọn chữ hiện cho người dùng ở dòng điều chỉnh ví trong lịch sử ví: giữ "Điều chỉnh bởi quản trị viên" hay đổi "Điều chỉnh bởi LegalMateVN" (giờ kế toán điều chỉnh) | Hùng chốt 12/12: ✅ đổi thành **"Điều chỉnh bởi LegalMateVN"** / "Adjusted by LegalMateVN" (web `wallet.typeAdjustment`, app `walletTypeAdjustment`), fe-be PR #183 |
| Kiểm giới hạn ký tự mô tả lệnh chi của PayOS cho `LMW<id> LEGALMATEVN` | Hùng (K3): tài liệu API PayOS (`POST /v1/payouts`) không ghi giới hạn cho `description` (giới hạn 9 ký tự chỉ áp cho link thanh toán). Đã dùng `LMW<id> LEGALMATEVN` và **đã thử thật 10/12** (chi hàng loạt 3 × 2.000đ từ stack local: PayOS nhận nguyên nội dung, cả 3 `SUCCEEDED`, không tính phí) |

---

## Phần A — Vai kế toán

### A1. Quyền

`Role.ACCOUNTANT = 'accountant'`. Kế toán đăng nhập ở `/admin/login` (cùng
cổng với admin), trang mặc định là `/admin/finance`, chỉ thấy menu tài chính.
**Backend chặn bằng `@Roles`**; ẩn menu chỉ để giao diện gọn.

| Khu vực | Admin | Kế toán |
|---|---|---|
| Tổng quan tài chính, sổ cái | 👁 xem | ✅ |
| Rút tiền: chi PayOS, chi tay, chi hàng loạt, lô chi tay, từ chối | 👁 xem | ✅ |
| Điều chỉnh ví (`adjustment`) | 👁 xem | ✅ (bắt buộc ghi lý do) |
| Quỹ khuyến mãi: nạp quỹ, chuyển từ doanh thu | 👁 xem | ✅ |
| Voucher: tạo, sửa nháp, gửi duyệt, phát cho khách | ✅ | 👁 xem |
| Voucher: **duyệt / từ chối ngân sách**, kết thúc sớm | 👁 xem | ✅ |
| Hóa đơn: xem, tải PDF, gửi lại email | ✅ | ✅ |
| Nhật ký thao tác | ✅ tất cả | ✅ tất cả |
| Xuất Excel báo cáo tài chính | ✅ | ✅ |
| Ưu đãi phí luật sư (cài đặt, chương trình) | ✅ | 👁 xem báo cáo |
| Người dùng, luật sư, phiên, khiếu nại, đánh giá, tài liệu, AI, câu hỏi, lĩnh vực, cài đặt nền tảng | ✅ | ❌ |
| Trợ lý AI cho admin | ✅ | ❌ |

- **Thông báo về tiền** (lệnh rút mới, lệnh chi PayOS hỏng, chiến dịch chờ
  duyệt ngân sách) gửi kế toán, admin vẫn nhận để theo dõi. Thông báo khác chỉ
  gửi admin.
- **App mobile:** kế toán không đăng nhập app (giống admin).
- Mỗi loại thiết bị chỉ một phiên đăng nhập (#151): giữ nguyên.

### A2. Tạo tài khoản kế toán (không có trang quản lý)

Chạy một lần trên server:
`npm run accountant:create -- --email <email> --name "<họ tên>"`.

- Script tạo user trong Keycloak (email đã xác thực) và dòng `Users` vai
  `accountant`, rồi gửi mail **tự đặt mật khẩu** (Keycloak
  `execute-actions-email UPDATE_PASSWORD`). Admin không biết mật khẩu kế toán,
  nên nhật ký ghi tên ai thì đúng là người đó làm.
- **Chỉ một kế toán:** đã có kế toán đang hoạt động thì script từ chối. Thêm
  `--replace` để khoá tài khoản cũ khi đổi người. Tài khoản cũ chỉ bị khoá,
  không xoá, để nhật ký vẫn trỏ đúng người.
- Quên mật khẩu: dùng luồng "Quên mật khẩu" sẵn có của Keycloak.

### A3. Nhật ký thao tác (`AuditLogs`): ai làm gì, lúc nào

```
AuditLogs
  id           bigserial PK
  actorId      int FK Users null         -- null = hệ thống (cron, PayOS báo kết quả)
  actorRole    varchar                   -- 'admin' / 'accountant' / 'system', chụp lúc thao tác
  actorEmail   varchar null              -- chụp lúc thao tác
  action       varchar                   -- 'withdrawal.payout_sent', 'withdrawal.paid_manual', ...
  targetType   varchar                   -- 'withdrawal', 'payout_batch', 'voucher_campaign', 'promotion_funding', ...
  targetId     int
  batchId      int null
  data         jsonb                     -- số tiền, trạng thái trước → sau, mã giao dịch, lý do
  ip, userAgent
  createdAt    timestamptz
```

- **Ghi trong cùng transaction với thao tác**: không thể có thao tác thành
  công mà thiếu nhật ký.
- **Chỉ thêm, không sửa, không xoá**: trigger Postgres `BEFORE UPDATE OR
  DELETE … RAISE EXCEPTION`. Không có API sửa.
- **Không ẩn danh hoá**: đây là chứng từ tài chính (Luật Kế toán 2015, NĐ
  174/2016 yêu cầu lưu chứng từ tối thiểu 10 năm; đối chiếu trước khi ghi vào
  báo cáo). Thêm một dòng vào chính sách quyền riêng tư.
- **Ghi lại:**
  - Lệnh rút: gửi PayOS, kết quả PayOS, chi tay, từ chối, tạo / xác nhận /
    huỷ lô, in bảng kê.
  - Điều chỉnh ví.
  - Quỹ khuyến mãi: nạp, chuyển.
  - Chiến dịch voucher: tạo, sửa, gửi duyệt, duyệt, từ chối, phát, kết thúc.
  - Ưu đãi phí luật sư: tạo, sửa.
  - Quyết định khiếu nại có hoàn tiền.
  - Đổi cài đặt nền tảng.
- **Giao diện:**
  - Trang `/admin/audit-logs`: lọc theo người, loại thao tác, ngày; xuất
    Excel.
  - **Dòng thời gian trong chi tiết lệnh rút**, ví dụ: "10:02 Người dùng tạo
    lệnh → 10:15 Kế toán Nguyễn A gửi PayOS → 10:16 PayOS báo FAILED: sai số
    TK → 14:30 Kế toán Nguyễn A chi tay, mã GD FT2634…".

### A4. Chi hàng loạt

**Giao diện chung** (`/admin/withdrawals`, khi kế toán đăng nhập):
- Cột checkbox ở các lệnh `pending`, và nút "Chọn tất cả lệnh chờ".
- Có lệnh được chọn thì một thanh dưới màn hình hiện *"Đã chọn 12 lệnh ·
  8.450.000đ"* cùng hai nút **[Chi tất cả qua PayOS]** và **[Chi tay theo
  lô]**.
- Admin thấy cùng danh sách, không có checkbox và nút nào.

#### A4.1. Chi tất cả qua PayOS

`POST /admin/withdrawals/payouts { ids }` (tối đa 30 lệnh mỗi lần):

1. Hộp xác nhận liệt kê các lệnh sẽ bị bỏ qua: ngân hàng chưa có BIN, hoặc
   lệnh không còn `pending`.
2. Hỏi số dư ví chi PayOS. **Không đủ cho tổng số tiền thì không gửi lệnh
   nào**, báo "Số dư PayOS 5.000.000đ, cần 8.450.000đ".
3. Tạo `PayoutBatches` (method `payos`), rồi **gọi `sendPayout` sẵn có cho
   từng lệnh, lần lượt**. Mỗi lệnh có transaction và idempotency key riêng,
   lệnh này hỏng không làm dừng lệnh khác.
4. Trả về bảng tóm tắt: thành công / PayOS từ chối (kèm lý do) / chưa rõ (cron
   đối soát tiếp).

Đã làm (K3, PR #167):
- `POST /admin/withdrawals/payouts/preview { ids }` cho hộp xác nhận (lệnh sẽ
  gửi, lệnh bỏ qua kèm lý do, tổng tiền, số dư PayOS; không chuyển tiền).
- Lô PayOS tạo ở trạng thái `confirmed` ngay: không còn gì để xác nhận, kết
  quả nằm ở từng lệnh. Lô mà cuối cùng không gửi được lệnh nào (bị lệnh khác
  lấy mất) giữ lại ở trạng thái `cancelled` để mã lô không bị cấp hai lần.
- `payoutBatchId` là lô của **lần chi gần nhất**: lệnh bị PayOS từ chối rồi
  được chi lại ở lô khác hoặc chi tay sẽ rời lô cũ. `itemCount` /
  `totalAmount` của lô là số đã gửi lúc tạo.
- "Chọn tất cả lệnh chờ" chọn các lệnh chờ ở trang đang xem, tối đa 30.
- Gửi tuần tự 30 lệnh vẫn trong một request: Caddy không đặt timeout đọc,
  Node mặc định 300 giây.

Không dùng API chi theo lô của PayOS (`payouts.batch.create`): lô PayOS là
một payout chứa nhiều transaction, có trạng thái duyệt riêng, dùng nó thì phải
viết lại phần đối soát đang chạy ổn. Gọi lần lượt dùng lại toàn bộ code đã
test, và bấm đúp vẫn an toàn nhờ khoá dòng trong `moveOutOfPending`.

#### A4.2. Chi tay theo lô

1. **Tạo lô.** Các lệnh đã chọn chuyển sang `processing`, `payoutMethod =
   manual`, gắn `payoutBatchId`, mã lô dạng `LMB261209-01`. Người dùng không
   huỷ được nữa, không ai chi trùng được, cron PayOS bỏ qua các lệnh này.
2. **Chuyển tiền.** Trang chi tiết lô có:
   - File Excel chuyển lô: STT, ngân hàng, số TK, tên người nhận (IN HOA
     KHÔNG DẤU), số tiền, nội dung CK.
   - **Mã VietQR từng dòng**, sinh ở backend (không gửi số TK ra dịch vụ
     ngoài). Quét bằng app ngân hàng thì số TK, số tiền, nội dung tự điền.
3. **Xác nhận lô.** Kế toán nhập mã giao dịch ngân hàng (chung cho lô hoặc
   riêng từng dòng) và tick từng dòng:
   - Thành công → `paid`, tiền rời `ESCROW`, báo người rút.
   - Thất bại → về `pending`, `payoutError` ghi lý do.
   - "Huỷ lô" khi chưa chuyển gì → mọi lệnh về `pending`.

Nút "Đã chuyển" cho từng lệnh như hiện nay vẫn giữ (chỉ kế toán).

Đã làm (K4):
- Thanh chọn ở `/admin/withdrawals` có thêm **[Chi tay theo lô]**; hộp xác
  nhận nói rõ lệnh sẽ bị giữ. Tạo xong thì mở thẳng trang lô (có lệnh không
  còn chờ thì liệt kê trước).
- Không cần migration: `PayoutBatches` (068) đã có `open`, `bankReference`,
  `confirmedById`, `confirmedAt`.
- Xác nhận làm được **nhiều lần**, mỗi lần vài dòng (chuyển xong tới đâu xác
  nhận tới đó); lô tự chốt khi không còn dòng `processing`. Mã giao dịch
  chung của lô lưu ở `PayoutBatches.bankReference`, dòng có mã riêng thì
  dùng mã riêng.
- Dòng **thất bại** về hàng chờ nhưng vẫn nằm trong danh sách của lô (lần
  chi gần nhất), như lệnh PayOS từ chối ở K3.
- **Huỷ lô** chỉ khi chưa xác nhận dòng nào; đã xác nhận một phần thì đánh
  dấu thất bại các dòng chưa chuyển, để nhật ký ghi đúng từng dòng.
- VietQR sinh ở backend bằng thư viện `qrcode` (MIT), trả SVG trong chi tiết
  lô; trang hiện dưới dạng ảnh. Ngân hàng chưa có BIN thì không có mã, nhập
  tay theo Excel.
- Chưa quét thử mã VietQR bằng app ngân hàng thật (unit test kiểm cấu trúc
  EMVCo và CRC).

Sau K4 (12/12, Hùng chốt):
- **Báo người rút khi chi thất bại**, cả PayOS từ chối / không ghi nhận lẫn
  dòng chi tay đánh dấu thất bại: thông báo `withdrawal_transfer_failed`
  (`{ amount, reason }`, chuông + push nhóm "ví") nói tiền vẫn được giữ,
  yêu cầu vẫn chờ, sai thông tin tài khoản thì huỷ và tạo lại. Nhân viên vẫn
  nhận `withdrawal_payout_failed` như trước.
- **Tổng của lô chỉ cộng dòng đã chi hoặc đang chi** (`countsTowardsBatch`:
  `paid` / `processing`). Dòng không chi được (về hàng chờ, từ chối, huỷ) vẫn
  liệt kê trên bảng kê PDF, in nhạt, trạng thái "Không chi được", không vào
  tổng bằng số / bằng chữ. Áp dụng cho lô PayOS lẫn lô chi tay. API lô trả
  thêm `payoutCount` / `payoutAmount` (trang danh sách và chi tiết lô hiện
  số này); `itemCount` / `totalAmount` giữ số lúc lập lô. `processing` vẫn
  được cộng để bảng kê in trước khi chuyển (để admin ký) không ra tổng 0.

#### A4.3. Nội dung chuyển khoản và mã giao dịch

| | Ai tạo | Giá trị | Dùng để |
|---|---|---|---|
| **Nội dung chuyển khoản** | Hệ thống | `LMW<id> LEGALMATEVN` (vd `LMW123 LEGALMATEVN`) | Người nhận thấy trong SMS ngân hàng; đối soát sao kê |
| **Mã giao dịch** (`payoutReference`) | **Ngân hàng / PayOS** | Chi tay: kế toán nhập mã ngân hàng (vd `FT2634…`). PayOS: `reference` PayOS trả về | Bằng chứng tiền đã đi |

- `LMW<id>` đã là `referenceId` gửi PayOS, nên hai cách chi dùng chung một
  mã. Mã ngắn, ASCII, hợp giới hạn độ dài nội dung của mọi ngân hàng. Người
  dùng thấy "Mã lệnh LMW123" trong lịch sử rút, khớp với SMS ngân hàng.
- Mô tả lệnh chi PayOS đang cố định là `'LegalMate'`, đổi thành
  `LMW<id> LEGALMATEVN` (kiểm tra giới hạn ký tự của PayOS).
- Không tự sinh `payoutReference`: mã do mình đặt không chứng minh được tiền
  đã đi.

#### A4.4. In bảng kê để admin ký (duyệt bằng giấy)

Nút **"In bảng kê chi"** ở chi tiết lô (cả lô PayOS và lô chi tay) và ở từng
lệnh. Hệ thống tạo PDF bằng pdfmake như hóa đơn:

- **Nội dung:** mã lô, ngày, bảng các lệnh (mã LMW, người nhận, ngân hàng, số
  TK che giữa, số tiền, nội dung CK), tổng tiền bằng số và bằng chữ.
- **Ô ký:** "Người lập (Kế toán)" và "Người duyệt (Admin)".
- Mỗi lần in được ghi nhật ký.

Hệ thống không chặn chi khi chưa có chữ ký (theo quyết định để sau).

#### A4.5. Thay đổi dữ liệu

- `WithdrawalRequests` thêm:
  - `payoutMethod` (`payos` / `manual`). Cron `reconcilePayouts` chỉ quét lệnh
    `payos`.
  - `payoutBatchId` (FK tới `PayoutBatches`).
- Bảng mới `PayoutBatches`: `code` UK, `method`, `status` (`open` /
  `confirmed` / `cancelled`), `itemCount`, `totalAmount`, `bankReference`,
  `createdById`, `confirmedById`, `confirmedAt`.
- Thêm giá trị vào enum Postgres mà dùng ngay trong cùng transaction thì
  dựng lại enum (đổi tên → tạo mới → cast cột), không dùng `ADD VALUE`
  (migration 067 làm vậy cho `Users.role`).

---

## Phần B — Voucher giảm giá cho khách

### B1. Các hệ thống lớn làm thế nào

| Hệ thống | Ai chịu tiền giảm | Ghi chú |
|---|---|---|
| Grab / Be / Xanh SM | Nền tảng | Khách dùng mã, tài xế nhận đủ cước; tiền giảm là chi phí marketing có ngân sách |
| Shopee / Lazada / Tiki | Voucher sàn (sàn chịu) / voucher shop (shop chịu) | Nhập mã, "Lưu" voucher, phát riêng; giới hạn lượt, đơn tối thiểu, giảm tối đa |

LegalMateVN theo mô hình Grab: **nền tảng chịu tiền giảm, luật sư nhận đủ**.
Chiến dịch có ngân sách và quota; giảm theo `%` hoặc số tiền cố định, có mức
giảm tối đa; voucher được trả lại khi phiên bị huỷ. Ưu đãi phía luật sư là
một cơ chế riêng (§ B8).

### B2. Dòng tiền: quỹ khuyến mãi, được bỏ tiền túi

Thêm ví hệ thống **`PROMOTION`** (quỹ khuyến mãi), cạnh `ESCROW` và
`PLATFORM_REVENUE`. Phiên dùng voucher vẫn được giữ **đủ giá** trong `ESCROW`:
phần khách không trả do quỹ bù vào ngay lúc thuê. Vì vậy release, settle, thu
nhập luật sư **không phải sửa**.

**Hai cách đưa tiền vào quỹ** (kế toán làm, ở `/admin/finance` → "Quỹ khuyến
mãi"):

| Cách | Bút toán | Khi nào dùng |
|---|---|---|
| **1. Bỏ tiền túi qua PayOS (khuyên dùng)** | ngoài hệ thống → `PROMOTION` (`promotion_funding`) | Kế toán tạo lệnh nạp quỹ → mã QR PayOS → chủ dự án quét và trả. Xác nhận giống nạp ví (webhook + hỏi lại cổng + cron) |
| **1b. Bỏ tiền túi bằng chuyển khoản tay** | như trên, `method = manual` | Tiền đã chuyển vào tài khoản công ty. Kế toán nhập số tiền + **mã giao dịch ngân hàng** + ghi chú (có nhật ký) |
| **2. Lấy từ doanh thu phí đã thu** | `PLATFORM_REVENUE` → `PROMOTION` (`promotion_transfer`) | Khi đã có doanh thu. Không đủ số dư thì không chuyển được |

- Vì sao cách 1 dùng PayOS: tiền voucher cuối cùng thành thu nhập luật sư, và
  luật sư rút ra bằng **tiền thật qua ví chi PayOS**. Nạp quỹ qua PayOS thì
  tiền nằm đúng chỗ sẽ trả ra. Ghi tay (1b) vẫn được, nhưng kế toán phải thật
  sự chuyển tiền vào tài khoản dùng để chi.
- Tiền đã vào quỹ thì không rút ngược ra ngoài (coi như vốn góp cho chi phí
  marketing). Tiền chưa cam kết có thể chuyển về `PLATFORM_REVENUE`.
- Bất biến §6 sửa thành: tổng mọi ví = tổng nạp ví **+ tổng nạp quỹ** + điều
  chỉnh ròng − tổng đã chi rút tiền. "Nạp quỹ" ở đây là tiền **từ ngoài hệ
  thống** (PayOS, chuyển khoản tay, loại `promotion_funding`); chuyển giữa
  quỹ và doanh thu (`promotion_transfer`) nằm trong hệ thống nên không tính.

Đã làm (V1, PR #168):
- Ví hệ thống thứ ba `PROMOTION`; trang `/admin/finance/promotion` (kế toán
  nạp / chuyển, admin chỉ xem): số dư, đã cam kết, còn trống, đã nạp, đã bù
  voucher, các lần nạp, lịch sử quỹ.
- Nạp qua PayOS dùng chung tài khoản và webhook PayOS với nạp ví: webhook đi
  qua `TopupService`, mã đơn không phải nạp ví thì chuyển cho quỹ
  (`PaymentNotificationRegistry`). Xác nhận như nạp ví: webhook, trang kết
  quả hỏi lại 3 giây/lần, cron 5 phút; `paid` thắng mọi trạng thái, số tiền
  lệch → `failed`.
- "Chuyển về doanh thu" chỉ được phần còn trống, quyết dưới khoá ví quỹ (cùng
  khoá với lúc duyệt chiến dịch).
- Duyệt chiến dịch khoá `PLATFORM_REVENUE` + `PROMOTION` theo id tăng dần
  (cùng thứ tự với mọi lần chuyển tiền) rồi mới tính phần còn trống: hai
  chiến dịch duyệt cùng lúc không giành được cùng một khoản (có test).
- Cron mỗi phút kết thúc chiến dịch hết giờ hoặc hết lượt; phần ngân sách
  chưa dùng tự quay về "còn trống".

**Duyệt chiến dịch:** kế toán chỉ duyệt được khi **phần quỹ còn trống** đủ.
- Phần còn trống = số dư `PROMOTION` − Σ phần ngân sách chưa dùng của các
  chiến dịch đang chạy.
- Lúc duyệt có khoá dòng ví `PROMOTION` (`FOR UPDATE`) nên hai chiến dịch
  không giành cùng một khoản tiền.
- Chiến dịch kết thúc thì phần cam kết còn lại tự quay về "còn trống", dùng
  tiếp cho chiến dịch sau.

**Ví dụ:** dịch vụ 500.000đ, phí 10% = 50.000đ, luật sư nhận 450.000đ,
voucher giảm 50.000đ.

| Sự kiện | Chuyển tiền |
|---|---|
| Chủ dự án nạp quỹ 5.000.000đ qua PayOS | ngoài → `PROMOTION` 5.000.000 |
| Kế toán duyệt chiến dịch ngân sách 2.000.000đ | Không chuyển tiền; quỹ còn trống 3.000.000 |
| Khách thuê, dùng voucher | khách → `ESCROW` 450.000 **và** `PROMOTION` → `ESCROW` 50.000 (`voucher_subsidy`) |
| Hoàn thành | Như cũ: `ESCROW` → luật sư `pendingBalance` 450.000, `ESCROW` → `PLATFORM_REVENUE` 50.000 |
| Từ chối / hết hạn / huỷ / luật sư vắng | `ESCROW` → khách 450.000, `ESCROW` → `PROMOTION` 50.000; **voucher trả lại khách** nếu chiến dịch còn hạn |

**Ba lớp bảo vệ** (nền tảng không lỗ ngoài số tiền đã chủ động bỏ ra):

1. **Không hứa vượt số tiền đang có.** Chiến dịch chỉ được duyệt khi quỹ đã
   có tiền thật, dù tiền đó từ doanh thu hay từ túi. Voucher không đụng vào
   `ESCROW`.
2. **Trần ngân sách cứng mỗi chiến dịch:**
   `UPDATE "VoucherCampaigns" SET "spentAmount" = "spentAmount" + :d, "usedCount" = "usedCount" + 1
   WHERE id = :id AND status = 'active' AND now() BETWEEN "startsAt" AND "endsAt"
   AND "usedCount" < quota AND "spentAmount" + :d <= budget`.
   Không cập nhật được dòng nào thì không áp voucher.
3. **Mặc định giảm ≤ phí nền tảng của phiên.** Phiên nào nền tảng cũng thu
   `phí − giảm ≥ 0`. Luật sư thông đồng tạo khách giả để tự thuê mình thì lời
   0 đồng. Với chiến dịch thu hút người dùng bằng tiền túi, kế toán có thể
   **duyệt chiến dịch tắt trần**. Khi đó lớp 1 và 2 vẫn giới hạn tổng tiền
   chi, và form hiện cảnh báo rủi ro thông đồng ngay lúc duyệt.

### B3. Dữ liệu

```
PromotionFundings                     -- mỗi lần đưa tiền vào quỹ
  id, source enum payos / manual / revenue
  amount, status (pending / paid / cancelled / expired / failed)
  orderCode UK null, checkoutUrl, providerPayload   -- khi qua PayOS
  bankReference null, note                           -- khi ghi tay
  createdById, paidAt

VoucherCampaigns
  id, name, description
  code              varchar UK null   -- mã nhập tay, vd LEGAL50K (null = chỉ phát tận tay)
  discountType      enum percent / fixed
  discountValue     int               -- % (1..50) hoặc VND
  maxDiscount       bigint null
  minPrice          bigint
  capAtPlatformFee  bool default true
  appliesTo         enum all / scheduled / instant
  firstBookingOnly  bool
  quota, budget
  usedCount, spentAmount              -- cập nhật có điều kiện
  startsAt, endsAt
  status            enum draft / pending_approval / active / rejected / ended
  rejectReason
  createdById, approvedById, approvedAt, endedById, endedAt

UserVouchers
  id, campaignId FK, userId FK
  status            enum available / used / expired / revoked
  source            enum code / granted
  consultationId FK null, usedAt
  UNIQUE (campaignId, userId)         -- mỗi người 1 lần mỗi chiến dịch

Consultations  (+ cột, chép lúc thuê)
  userVoucherId FK null
  discountAmount bigint default 0
  paidAmount     bigint               -- = price − discountAmount
```

### B4. Luồng

1. **Admin tạo chiến dịch** (`/admin/vouchers`) → `draft` → gửi duyệt →
   `pending_approval`. Kế toán nhận thông báo.
2. **Kế toán duyệt** (kiểm quỹ còn trống) → `active`, hoặc từ chối kèm lý
   do. Kế toán không sửa chiến dịch: muốn đổi thì từ chối, admin sửa rồi gửi
   lại.
3. **Phát voucher:**
   - **Mã công khai:** khách nhập `LEGAL50K` ở bước thanh toán hoặc ở "Ví
     voucher" → "Thêm mã".
   - **Phát tận tay:** admin chọn đối tượng (tất cả khách / đăng ký từ ngày X
     / chưa từng thuê / danh sách email) → tạo `UserVouchers` + thông báo
     chuông + push app.
4. **Khách dùng:**
   - Ở bước xác nhận thuê (web + app) hiện danh sách voucher dùng được kèm số
     tiền giảm tính sẵn, tự gợi ý voucher giảm nhiều nhất.
   - `POST /consultations` nhận `userVoucherId`. Backend **tính lại** số
     giảm, không tin số client gửi.
   - Mỗi phiên dùng một voucher.
5. **Kết thúc:** hết hạn / hết lượt / hết ngân sách → `ended` (cron). Kế toán
   kết thúc sớm được. Voucher chưa dùng của khách → `expired`.

**Đã làm (V2, PR #172, migration 072):**
- Bảng `UserVouchers` (`available` / `used` / `expired`, nguồn `code` /
  `granted`, khoá duy nhất `(campaignId, userId)`). `consultationId` +
  `usedAt` để trống cho V3, CHECK: `used` ⇔ có cả hai. Không có trạng thái
  `revoked` (chưa có chức năng thu hồi).
- Khách (`/vouchers` web, "Ví voucher" trong tab Tài khoản của app):
  `GET /vouchers?status=` (3 tab, voucher sắp hết hạn lên đầu),
  `POST /vouchers/claim` `{ code }` (giới hạn 10 lần/phút,
  `VOUCHER_CODE_THROTTLE_LIMIT`). Mã của chiến dịch nháp / chờ duyệt trả lời
  như mã sai; chiến dịch đã hết → "đã kết thúc"; `firstBookingOnly` mà khách
  đã thuê → từ chối. Chỉ vai khách (luật sư không thuê luật sư).
- Admin (`/admin/vouchers`, nút **Phát voucher** ở chiến dịch đang chạy):
  `POST /admin/voucher-campaigns/:id/grant` với `audience` = `all` /
  `registered_since` (+ `registeredSince`) / `never_hired` / `emails` (tối đa
  500). Một câu `INSERT … SELECT … ON CONFLICT DO NOTHING`, chỉ tài khoản khách
  đang hoạt động; trả `{ granted, alreadyHad, skipped, notFound }`. Mỗi người
  nhận một thông báo `voucher_granted` (chuông + push, nhóm push mới
  `voucher`); ghi nhật ký `voucher_campaign.granted`. Nút **Người nhận** (admin
  và kế toán): `GET /admin/voucher-campaigns/:id/vouchers`.
- "Đã thuê" = có phiên ở `HIRED_CONSULTATION_STATUSES`
  (`promotion/user-voucher.rules.ts`: mọi trạng thái trừ bị từ chối / hết hạn
  / huỷ). V3 dùng lại hằng này để chặn `firstBookingOnly` lúc thuê.
- Hết hạn: cron mỗi phút (`UserVoucherService.expireFinished`) đổi voucher
  chưa dùng của chiến dịch `ended` hoặc quá `endsAt` thành `expired`; trước
  khi cron chạy, danh sách đã hiện nó ở tab "Hết hạn".
- Cho V3: giữ voucher bằng `UPDATE "UserVouchers" SET status='used',
  "consultationId", "usedAt" … WHERE id = … AND "userId" = … AND
  status='available'`; hoàn phiên thì trả về `available` (xoá hai cột) nếu
  chiến dịch còn chạy, không thì `expired`.
- Lưu mã / phát được cả khi chiến dịch đã duyệt mà chưa tới `startsAt` (ví
  hiện "Dùng được từ …"), nên V3 phải kiểm `startsAt <= now` lúc thuê
  (`consumeBudget` cũng chặn).

Cùng một transaction lúc thuê:
1. Giữ voucher: `UPDATE "UserVouchers" … WHERE status='available'`.
2. Trừ ngân sách chiến dịch (lớp 2, `consumeBudget`).
3. Giữ tiền khách: `holdForConsultation(paidAmount)`.
4. Giữ phần quỹ bù: `holdVoucherSubsidy(discountAmount)`.

Một bước hỏng thì rollback tất cả.

**Đã làm (V3, PR #173, migration 073):**
- `Consultations` thêm `userVoucherId` (FK `UserVouchers`, `ON DELETE SET
  NULL`) và `discountAmount` (mặc định 0, CHECK `0 ≤ discountAmount` và
  `2 × discountAmount ≤ price`). **Không** thêm cột `paidAmount`: số khách trả
  luôn là `price − discountAmount` (`paidAmountOf()` trong
  `consultation.entity.ts`), mọi chỗ hoàn tiền / thông báo / hiển thị dùng hàm
  này. `Invoices` thêm `discountAmount` + `discountLabel`.
- `GET /consultations/voucher-options?serviceId=&mode=` (vai khách): mọi
  voucher `available` của khách kèm số giảm tính sẵn theo giá + phí nền tảng
  của chính lần thuê đó (đã tính ưu đãi luật sư mới L1), hoặc lý do không
  dùng được (`over` / `notStarted` / `mode` / `firstBookingOnly` /
  `minPrice`). Dùng được lên trước, giảm nhiều nhất trước; web và app tự chọn
  sẵn voucher đầu tiên, có "Không dùng voucher" và ô nhập mã ngay trong hộp
  thoại xác nhận.
- `POST /consultations` và `POST /consultations/instant` nhận
  `userVoucherId`. `UserVoucherService.reserve` khoá dòng voucher (`FOR
  UPDATE`), kiểm lại mọi điều kiện và **tính lại** số giảm; `spend` đổi sang
  `used` + `consumeBudget`; rồi giữ `paidAmount` của khách và
  `holdVoucherSubsidy(discountAmount)` từ `PROMOTION`, cùng một transaction.
  Hai lần thuê cùng lúc với một voucher: lần sau bị từ chối.
- Hoàn phiên (luật sư từ chối, hết hạn, huỷ, vắng mặt, xoá tài khoản):
  `refundConsultation` trả khách số đã trả và trả phần bù về `PROMOTION`;
  `UserVoucherService.giveBack` trả voucher về `available` nếu chiến dịch còn
  `active` và chưa quá `endsAt`, không thì `expired`, rồi `releaseBudget`.
- Khiếu nại (`/admin/reports`): hoàn tối đa số **đã trả**, chia theo B5 qua
  `refundDisputedConsultation(paidAmount, discountAmount)`; voucher không trả
  lại.
- Hoá đơn: tổng = số đã trả; PDF ghi dòng dịch vụ theo giá trước giảm và dòng
  "Chiết khấu thương mại (Voucher <mã>)" số âm, thuế GTGT tính trên giá đã
  giảm (`splitDiscountedVat`). Trang tra cứu hoá đơn và `/admin/invoices`
  cũng hiện dòng chiết khấu. Hoàn một phần khi khiếu nại: hoá đơn thay thế
  chỉ còn phần giảm giá quỹ chưa lấy lại (`discountAmount − toPromotion`),
  ví dụ giá 500k, voucher 50k, hoàn 225k → tổng 225k, chiết khấu 25k.
- Danh sách voucher lúc thuê coi chiến dịch đã hết lượt (`usedCount ≥
  quota`) hoặc không đủ ngân sách cho số giảm này là "đã kết thúc hoặc hết
  lượt", giống điều kiện của `consumeBudget`, nên không gợi ý voucher sẽ bị
  từ chối.
- Chấp nhận: hai lần thuê **đầu tiên** của cùng một khách gửi cùng lúc đều
  thấy "chưa từng thuê" (không khoá theo khách), nên tối đa thêm một voucher
  `firstBookingOnly` được dùng. Hiếm và thiệt tối đa một lần giảm.
- Cho V4: voucher được trả lại rồi dùng lại thì phiên cũ vẫn giữ
  `userVoucherId` (để tra lịch sử), nên một voucher có thể nối với nhiều
  phiên. Báo cáo "ai dùng voucher nào" phải lấy theo
  `UserVouchers.consultationId` (hoặc phiên có `discountAmount > 0` chưa bị
  hoàn), không đếm mọi phiên có `userVoucherId`.
- Khách thấy giá dịch vụ / giảm giá / đã trả ở danh sách và chi tiết phiên
  (web + app); admin thấy ở chi tiết phiên và trang khiếu nại.
- Test: `voucher-checkout.e2e-spec.ts` (10 ca), `money-loop.e2e-spec.ts` thêm
  vòng có voucher, Playwright `voucher-checkout.spec.ts`, Flutter
  `booking_flow_test.dart`.

### B5. Tranh chấp, hóa đơn, thu nhập luật sư

- **Thu nhập luật sư không đổi**: tính trên giá gốc.
- **Hoàn khi tranh chấp:** khách chỉ được hoàn tối đa số **đã trả**
  (`paidAmount`). Gọi số tiền hoàn là `X`, chia theo tỷ lệ
  `r = X / paidAmount`:
  - Lấy `r × lawyerEarning` từ luật sư và `r × platformFee` từ
    `PLATFORM_REVENUE`.
  - Trả `r × paidAmount` cho khách và `r × discountAmount` về `PROMOTION`.
  - Hoàn toàn bộ (`r = 1`): luật sư mất đủ 450k như hiện nay. Voucher đã dùng
    không trả lại cho khách.
  - `refundDisputedConsultation` phải sửa phần chia (hiện đang chia theo
    `price`).
- **Hóa đơn GTGT:**
  - Lập theo số khách thực trả, có dòng "Giảm giá (voucher LEGAL50K):
    −50.000đ".
  - Thuế GTGT tính trên giá đã giảm (Thông tư 219/2013 Điều 7; đối chiếu với
    văn bản hướng dẫn Luật Thuế GTGT 2024).
  - Hoàn một phần → hóa đơn thay thế cho `paidAmount − X`.

### B6. Luật và chống lạm dụng

- **Giảm tối đa 50% giá dịch vụ** (NĐ 81/2018 sửa bởi NĐ 128/2024; kiểm tra
  NĐ 239/2026; Hùng chốt 12/12 giữ trần 50%). Form chặn `%` > 50, và backend
  luôn kẹp giảm ≤ 50% giá.
  Không có phiên 0 đồng.
- Chỉ tài khoản đã xác thực email; mỗi người dùng 1 lần mỗi chiến dịch.
  `firstBookingOnly` cho chiến dịch thu hút khách mới.
- Luật sư không thuê luật sư được nên không dùng voucher.
- Báo cáo cho kế toán: các cặp khách–luật sư có nhiều phiên dùng voucher (để
  ý thông đồng khi chiến dịch tắt trần). Thu nhập luật sư còn bị giữ 72 giờ,
  đủ thời gian phát hiện trước khi rút được.

### B7. Màn hình

| Ai | Ở đâu | Nội dung |
|---|---|---|
| Admin | `/admin/vouchers` | Tạo/sửa nháp, gửi duyệt, phát tận tay, xem ai đã dùng; xem quỹ (chỉ xem) |
| Kế toán | `/admin/vouchers` (hàng chờ duyệt) + `/admin/finance` → Quỹ khuyến mãi | Duyệt/từ chối/kết thúc chiến dịch. Nạp quỹ (PayOS QR hoặc ghi tay), chuyển từ doanh thu. Xem số dư, đã chi, đang cam kết, còn trống, chi phí theo tháng; xuất Excel |
| Khách (web + app) | "Ví voucher" + bước xác nhận thuê + chi tiết phiên | Voucher còn dùng / đã dùng / hết hạn; nhập mã; chọn voucher; dòng "Giảm giá" |

Đã làm (V4):
- Trang **`/admin/finance/voucher-report`** "Báo cáo khuyến mãi" (admin + kế
  toán, menu ngay dưới "Quỹ khuyến mãi"), chọn khoảng ngày (mặc định 12
  tháng gần nhất, tối đa 2 năm), xuất Excel 5 sheet.
  `GET /admin/promotion-reports?from&to` (`PromotionReportService`, phần tính
  thuần ở `promotion-report.rules.ts`).
- **Chi phí voucher** lấy từ sổ cái ví `PROMOTION` (`voucher_subsidy` trừ
  `voucher_subsidy_refund`, kể cả phần quỹ lấy lại khi khiếu nại), theo
  **tháng của từng bút toán** (giờ Việt Nam: hoàn tiền tháng sau làm giảm chi
  phí tháng sau) và theo chiến dịch (qua `Consultations.userVoucherId` →
  `UserVouchers.campaignId`). Một phiên được đếm khi quỹ còn chịu phần giảm
  của nó (bị hoàn hết thì không đếm). Chiến dịch đã tắt trần theo phí có nhãn
  riêng.
- **Cặp khách–luật sư**: từ 2 phiên dùng voucher (quỹ còn chịu) trở lên trong
  khoảng ngày, nhiều nhất trước, kèm tổng giảm và mã chiến dịch (§ B6).
- **Phí đã miễn giảm**: phiên `platformFeePercent < standardFeePercent` đã
  hoàn thành trong khoảng (`completedAt`) và tiền đã chia (`released` /
  `settled` / `partially_refunded`); phần miễn = `splitPrice(price,
  standardFeePercent).platformFee − platformFee`. Gom theo tháng và theo
  chương trình (`feePromotionId` null = ưu đãi luật sư mới).
- Đã chấp nhận (review #181): phiên khiếu nại **hoàn một phần** vẫn tính phí
  đã miễn trên giá gốc (`price` / `platformFee` của phiên không đổi khi
  `refundDisputedConsultation` chia lại tiền ở ví). Chi phí voucher và số
  phiên tính theo các bút toán nằm **trong** khoảng ngày: phiên được bù trong
  khoảng nhưng hoàn sau khoảng vẫn được đếm; phiên bù trước khoảng mà hoàn
  trong khoảng làm chi phí tháng hoàn tiền âm. Trang và file Excel đều ghi
  hai điều này.

### B8. Ưu đãi phí cho luật sư

Đây là **ưu đãi phí nền tảng**, không phải voucher. `Consultations` đã chép
`platformFeePercent` / `platformFee` / `lawyerEarning` lúc khách thuê, nên ưu
đãi chỉ đổi **con số % được chép**. Release, settle, hoàn khiếu nại, trang thu
nhập không phải sửa.

**L1. Ưu đãi luật sư mới (đã chốt):**

- **Phí 7% trong 3 ngày đầu**, tính từ lúc **hồ sơ được duyệt**
  (`LawyerProfiles.approvedAt`); sau đó về phí chuẩn `platformFeePercent`
  (hiện 10%).
- `PlatformSettings` thêm `newLawyerFeePercent = 7` và
  `newLawyerPromoHours = 72`. Admin đổi được ở trang cài đặt. Con số 10% luôn
  đọc từ cài đặt, không ghi cứng.
- **Chốt lúc khách thuê:** khách thuê lúc còn ưu đãi thì phiên đó tính 7%, kể
  cả khi phiên diễn ra sau 3 ngày.
- Áp dụng cho luật sư được duyệt **sau khi tính năng chạy**. Luật sư cũ không
  được tính lại.
- **Không lỗ:** nền tảng chỉ thu ít đi 3%, không có tiền chi ra.
- **Kết hợp voucher khách:** trần "giảm ≤ phí" tính theo **phí sau ưu đãi**
  (7%).

**Thông báo rõ ràng:**
- Gửi qua chuông + push app + email.
- Cron chạy mỗi phút như các nhắc nhở khác.
- Mỗi mốc có cột `…SentAt` trên `LawyerProfiles` để không gửi lặp.

| Lúc | Nội dung |
|---|---|
| Hồ sơ được duyệt | "Chào mừng! Trong 3 ngày đầu (đến 14:00 12/12), phí nền tảng chỉ 7%. Sau thời điểm đó phí là 10%." |
| Còn 24 giờ | "Ưu đãi phí 7% kết thúc lúc 14:00 12/12. Khách thuê trước thời điểm này vẫn tính 7%; sau đó phí là 10%." |
| Khi hết | "Ưu đãi thành viên mới đã kết thúc. Phí nền tảng từ nay là 10%." |

Trên giao diện:
- **Thẻ cố định** ở `/lawyer` và app trong suốt 3 ngày, đếm ngược.
- Trang dịch vụ, cột "Bạn nhận được": "465.000đ (93%) đến 14:00 12/12, sau đó
  450.000đ (90%)".
- Trang thu nhập ghi phí từng phiên: "7% · ưu đãi thành viên mới".

**L2. Chương trình chọn lọc** (admin tạo, ví dụ "tháng đất đai: phí 5% cho
luật sư lĩnh vực đất đai"):
- Bảng `LawyerFeePromotions`: `feePercent`, thời gian, đối tượng (luật sư
  chọn / lĩnh vực / tất cả), số phiên tối đa mỗi luật sư.
- Có nhiều ưu đãi cùng lúc thì lấy % thấp nhất, không cộng dồn. Luật sư được
  thông báo khi vào chương trình và khi chương trình sắp hết.

**Dữ liệu chung:**
- `Consultations` thêm `standardFeePercent` (% chuẩn lúc thuê) và
  `feePromotionId` null.
- Kế toán xem báo cáo **"Phí đã miễn giảm"**: Σ(phí chuẩn − phí thực thu)
  theo tháng / chương trình.

**Đã làm (L1, PR #171, migration 071):**
- `PlatformSettings.newLawyerFeePercent` / `newLawyerPromoHours` (0 = tắt,
  % không lớn hơn phí chuẩn). `LawyerProfiles.newLawyerFeePercent` +
  `newLawyerFeeEndsAt` chép lúc **duyệt lần đầu** (`LawyerAdminService`), ba
  cột `…SentAt`. Đổi cài đặt sau đó không lấy lại ưu đãi đã báo; phí chuẩn
  hạ xuống dưới ưu đãi thì phí thấp hơn thắng (`lawyer-fee.rules.ts`).
- `Consultations.standardFeePercent` có từ L1 (phiên cũ = `platformFeePercent`);
  `feePromotionId` để L2 thêm cùng bảng `LawyerFeePromotions`.
- Thông báo: `NewLawyerFeeNoticeService` (mỗi phút) gửi `new_lawyer_fee_started`
  / `_ending` / `_ended` vào chuông (push app theo chuông) + email tiếng Việt;
  ưu đãi ≤ 24 giờ thì bỏ mốc "còn 24 giờ"; cron dừng lâu thì chỉ gửi mốc kết thúc.
- API: `GET /lawyers/me/fee`; `rules.newLawyerFee` trong `GET /lawyers/me/services`;
  `platformFeePercent` + `standardFeePercent` trong phiên của luật sư / admin
  và dòng thu nhập.
- Điều khoản luật sư: thêm một câu (`{{newLawyerFeeNote}}`, rỗng khi tắt).
- Playwright `e2e/helpers.ts` `createApprovedLawyer` gỡ ưu đãi của luật sư
  vừa duyệt (trừ `keepNewLawyerFee`), để các spec cũ vẫn tính phí 10%.

**Đã làm (L2, PR #174, migration 074):**
- Bảng `LawyerFeePromotions` (tên, mô tả, `feePercent` 0,01–99,99 và phải
  thấp hơn phí chuẩn lúc tạo, `startsAt` / `endsAt` tối đa 366 ngày, đối tượng
  `all` / `practice_areas` / `lawyers`, `maxConsultationsPerLawyer` null =
  không giới hạn, `endedAt` khi admin kết thúc sớm) +
  `LawyerFeePromotionPracticeAreas` + `LawyerFeePromotionMembers` (thành viên
  + ba cột `…SentAt`). `Consultations.feePromotionId` (SET NULL).
- Trạng thái (sắp chạy / đang chạy / đã kết thúc) tính từ thời gian, không
  lưu. Tạo xong **không sửa được**; chỉ kết thúc sớm (`POST /admin/fee-promotions/:id/end`).
- Thành viên: chương trình theo danh sách email ghi thành viên lúc tạo (chỉ
  luật sư đã duyệt; email không tìm thấy trả về `notFound`, không có ai thì
  400). Chương trình "tất cả" / "theo lĩnh vực" do cron mỗi phút
  (`FeePromotionNoticeService`) kéo luật sư đã duyệt vào khi đang chạy, nên
  luật sư được duyệt giữa chừng cũng vào.
- Thông báo `fee_promotion_joined` / `_ending` (24 giờ trước khi hết; còn dưới
  24 giờ thì gửi cùng lúc vào) / `_ended` (chỉ khi admin kết thúc sớm): chuông
  + push app theo chuông, **không email**. Chương trình theo danh sách chỉ báo
  khi bắt đầu chạy.
- Chọn phí lúc thuê (`hireFee`): lấy % thấp nhất trong phí chuẩn, ưu đãi luật
  sư mới và các chương trình đang chạy còn suất; bằng nhau thì dùng ưu đãi
  luật sư mới để không tốn suất. Suất = số phiên có `feePromotionId` ở trạng
  thái đã thuê (`HIRED_CONSULTATION_STATUSES`); phiên huỷ / từ chối / hết hạn
  trả suất. `createRequest` khoá dòng thành viên (`FOR UPDATE OF m`) nên hai
  khách thuê cùng lúc không vượt suất.
- API admin: `GET /admin/fee-promotions` (lọc trạng thái), `GET /:id`,
  `GET /:id/lawyers` (đã dùng bao nhiêu suất, đã báo chưa) cho admin + kế toán;
  `POST` và `POST /:id/end` chỉ admin. Nhật ký thao tác
  `lawyer_fee_promotion.created` / `.ended`.
- Luật sư: `GET /lawyers/me/fee` + `rules.feePromotions` (thấp nhất trước);
  thẻ chương trình dưới thẻ luật sư mới (web `/lawyer` + trang dịch vụ, app);
  cột "Bạn nhận được" ghi theo phí thấp nhất và phí kế tiếp. Phiên của luật
  sư / admin và dòng thu nhập có `feePromotionName` ("5% · Tháng đất đai").
- Web admin `/admin/fee-promotions` (kế toán xem, không tạo / kết thúc). E2E
  backend `fee-promotion.e2e-spec.ts` không dùng đối tượng "tất cả" để khỏi
  báo cho luật sư thật trong DB.
- Đã chấp nhận: chương trình "tất cả" / "theo lĩnh vực" có hiệu lực với một
  luật sư sau khi cron kéo họ vào (tối đa ~1 phút sau lúc bắt đầu / lúc duyệt /
  lúc thêm lĩnh vực). Đã là thành viên thì giữ tới khi chương trình hết, kể cả
  khi luật sư bỏ lĩnh vực đó. Phí xem trước ở bước xác nhận thuê (không khoá)
  có thể khác lúc thuê thật nếu suất vừa hết / vừa trả (giống mốc hết ưu đãi
  L1); số khách thật sự trả là `paidAmount` của phiên.
- Chỉ dòng thành viên của chương trình **có giới hạn** bị khoá lúc thuê, để
  các lần thuê cùng luật sư không phải xếp hàng khi không cần.
- V4: "Phí đã miễn giảm" theo chương trình = gom `standardFeePercent −
  platformFeePercent` theo `feePromotionId`.

---

## Kiểm tra cho mỗi PR

- **Backend**: jest unit (đặc biệt các hàm ví và `UPDATE` có điều kiện),
  test API e2e. Phần tiền phải chạy `money-loop.e2e-spec.ts` và kiểm bất
  biến §6 bằng 0 sau khi chạy.
- **Frontend**: `tsc --noEmit`, eslint, Playwright cho trang mới.
- **Giao diện**: chụp màn hình desktop + mobile để tự xem.
- **App**: `flutter test` khi có sửa app (V2, V3, L1).
