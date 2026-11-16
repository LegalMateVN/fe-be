import '../models/consultation.dart' show SettlementStatus;
import '../models/earnings.dart';
import 'generated/app_localizations.dart';

// Labels of the Earnings tab's filters and of where a row's money sits
// (the web's lawyerEarnings.tab* / state*).
extension EarningsLabels on AppLocalizations {
  String earningsTabLabel(EarningsTab tab) => switch (tab) {
    EarningsTab.all => lawyerEarningsTabAll,
    EarningsTab.settled => lawyerEarningsTabSettled,
    EarningsTab.released => lawyerEarningsTabReleased,
    EarningsTab.held => lawyerEarningsTabHeld,
    EarningsTab.partiallyRefunded => lawyerEarningsTabDisputed,
  };

  String settlementLabel(SettlementStatus status) => switch (status) {
    SettlementStatus.held => lawyerEarningsStateHeld,
    SettlementStatus.released => lawyerEarningsStateReleased,
    SettlementStatus.settled => lawyerEarningsStateSettled,
    SettlementStatus.refunded => lawyerEarningsStateRefunded,
    SettlementStatus.partiallyRefunded => lawyerEarningsStatePartiallyRefunded,
  };
}
