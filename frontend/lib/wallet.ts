import type { TranslationKey } from "@/lib/i18n/translations";
import type { WalletTransactionType } from "@/types/wallet";

export const WALLET_TRANSACTION_LABEL: Record<
  WalletTransactionType,
  TranslationKey
> = {
  topup: "wallet.typeTopup",
  consultation_hold: "wallet.typeConsultationHold",
  consultation_refund: "wallet.typeConsultationRefund",
  consultation_release: "wallet.typeConsultationRelease",
  platform_fee: "wallet.typePlatformFee",
  earning_settle: "wallet.typeEarningSettle",
  withdrawal_hold: "wallet.typeWithdrawalHold",
  withdrawal_refund: "wallet.typeWithdrawalRefund",
  withdrawal_payout: "wallet.typeWithdrawalPayout",
  account_deletion_refund: "wallet.typeAccountDeletionRefund",
  adjustment: "wallet.typeAdjustment",
  promotion_funding: "wallet.typePromotionFunding",
  promotion_transfer: "wallet.typePromotionTransfer",
  voucher_subsidy: "wallet.typeVoucherSubsidy",
  voucher_subsidy_refund: "wallet.typeVoucherSubsidyRefund",
};
