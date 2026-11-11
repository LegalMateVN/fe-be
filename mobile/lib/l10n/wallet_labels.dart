import '../models/topup.dart';
import '../models/wallet.dart';
import '../models/withdrawal.dart';
import 'generated/app_localizations.dart';

// Labels of the wallet's enums (frontend/lib/wallet.ts, topup.ts,
// withdrawal.ts).
extension WalletLabels on AppLocalizations {
  String transactionLabel(WalletTransactionType type) => switch (type) {
    WalletTransactionType.topup => walletTypeTopup,
    WalletTransactionType.consultationHold => walletTypeConsultationHold,
    WalletTransactionType.consultationRefund => walletTypeConsultationRefund,
    WalletTransactionType.consultationRelease => walletTypeConsultationRelease,
    WalletTransactionType.platformFee => walletTypePlatformFee,
    WalletTransactionType.earningSettle => walletTypeEarningSettle,
    WalletTransactionType.withdrawalHold => walletTypeWithdrawalHold,
    WalletTransactionType.withdrawalRefund => walletTypeWithdrawalRefund,
    WalletTransactionType.withdrawalPayout => walletTypeWithdrawalPayout,
    WalletTransactionType.accountDeletionRefund =>
      walletTypeAccountDeletionRefund,
    WalletTransactionType.adjustment => walletTypeAdjustment,
    WalletTransactionType.unknown => walletTypeOther,
  };

  String providerLabel(PaymentProvider provider) => switch (provider) {
    PaymentProvider.payos => topupProviderPayos,
    PaymentProvider.momo => topupProviderMomo,
  };

  String providerHint(PaymentProvider provider) => switch (provider) {
    PaymentProvider.payos => topupPayosHint,
    PaymentProvider.momo => topupMomoHint,
  };

  String topupStatusLabel(TopupStatus status) => switch (status) {
    TopupStatus.pending => topupStatusPending,
    TopupStatus.paid => topupStatusPaid,
    TopupStatus.cancelled => topupStatusCancelled,
    TopupStatus.expired => topupStatusExpired,
    TopupStatus.failed => topupStatusFailed,
  };

  String withdrawalStatusLabel(WithdrawalStatus status) => switch (status) {
    WithdrawalStatus.pending => withdrawStatusPending,
    WithdrawalStatus.processing => withdrawStatusProcessing,
    WithdrawalStatus.paid => withdrawStatusPaid,
    WithdrawalStatus.rejected => withdrawStatusRejected,
    WithdrawalStatus.cancelled => withdrawStatusCancelled,
  };
}
