import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/account.dart';
import '../../theme/tokens/colors.dart';
import '../ui/menu_tile.dart';

// Where the lawyer's profile review stands (the web's lawyer-status-banner).
class VerificationBanner extends StatelessWidget {
  const VerificationBanner({
    super.key,
    required this.overview,
    required this.onTap,
  });

  final MyLawyerOverview overview;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final (
      title,
      subtitle,
      color,
      icon,
    ) = switch (overview.verificationStatus) {
      VerificationStatus.approved => (
        l10n.profileApproved,
        l10n.profileApprovedHint,
        p.success,
        Icons.verified_rounded,
      ),
      VerificationStatus.pending => (
        l10n.profilePending,
        l10n.profilePendingHint,
        p.warning,
        Icons.hourglass_top_rounded,
      ),
      VerificationStatus.rejected => (
        l10n.profileRejected,
        overview.rejectionReason ?? l10n.profileRejectedHint,
        p.brand,
        Icons.error_outline_rounded,
      ),
      VerificationStatus.draft => (
        l10n.profileDraft,
        l10n.profileDraftHint,
        p.info,
        Icons.edit_note_rounded,
      ),
    };
    return MenuTile(
      key: const Key('lawyer.verification'),
      icon: icon,
      title: title,
      subtitle: subtitle,
      subtitleColor: color,
      onTap: onTap,
    );
  }
}
