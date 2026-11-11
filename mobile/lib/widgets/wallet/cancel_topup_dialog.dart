import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../ui/dialogs.dart';

// "Cancel this top-up?" The gateway's own back link doesn't always come
// back (MoMo's sandbox only reloads its page), so this is the way out.
Future<bool> confirmCancelTopup(BuildContext context) {
  final l10n = AppLocalizations.of(context);
  return showConfirmDialog(
    context,
    title: l10n.topupCancelDialogTitle,
    message: l10n.topupCancelDialogDesc,
    confirmLabel: l10n.topupCancelOrder,
    cancelLabel: l10n.topupKeepOrder,
    destructive: true,
  );
}
