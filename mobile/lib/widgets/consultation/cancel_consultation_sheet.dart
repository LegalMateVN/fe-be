import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/consultation.dart';
import '../../services/core/api_exception.dart';
import '../../state/consultation_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/app_button.dart';
import '../ui/app_text_field.dart';
import '../ui/form_banner.dart';

// Confirms cancelling a booking (or withdrawing an instant request), with
// an optional reason for the lawyer, as the web's ReasonDialog. True once
// it is cancelled.
class CancelConsultationSheet extends ConsumerStatefulWidget {
  const CancelConsultationSheet({super.key, required this.consultation});

  final ClientConsultation consultation;

  // Same limit as the backend's reason DTOs.
  static const maxReasonLength = 500;

  static Future<bool> show(
    BuildContext context,
    ClientConsultation consultation,
  ) async =>
      await showModalBottomSheet<bool>(
        context: context,
        useRootNavigator: true,
        isScrollControlled: true,
        builder: (_) => CancelConsultationSheet(consultation: consultation),
      ) ??
      false;

  @override
  ConsumerState<CancelConsultationSheet> createState() =>
      _CancelConsultationSheetState();
}

class _CancelConsultationSheetState
    extends ConsumerState<CancelConsultationSheet> {
  final _reason = TextEditingController();
  var _submitting = false;
  String? _error;

  @override
  void dispose() {
    _reason.dispose();
    super.dispose();
  }

  Future<void> _confirm() async {
    final l10n = AppLocalizations.of(context);
    setState(() {
      _submitting = true;
      _error = null;
    });
    final reason = _reason.text.trim();
    try {
      await ref
          .read(clientConsultationProvider(widget.consultation.slug).notifier)
          .cancel(
            reason: reason.length > CancelConsultationSheet.maxReasonLength
                ? reason.substring(0, CancelConsultationSheet.maxReasonLength)
                : reason,
          );
      if (mounted) Navigator.pop(context, true);
    } on ApiException catch (error) {
      if (mounted) {
        setState(() {
          _submitting = false;
          _error = error.message ?? l10n.consultationCancelError;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final c = widget.consultation;
    final instant = c.mode == ConsultationMode.instant;
    return Padding(
      padding: EdgeInsets.fromLTRB(
        Space.page,
        0,
        Space.page,
        Space.md + MediaQuery.viewInsetsOf(context).bottom,
      ),
      child: SafeArea(
        top: false,
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                instant
                    ? l10n.consultationWithdrawTitle
                    : l10n.consultationCancelTitle,
                style: theme.textTheme.headlineSmall,
              ),
              const SizedBox(height: Space.xs),
              Text(
                l10n.consultationCancelDescription(
                  formatVnd(c.price, l10n.localeName),
                ),
                style: theme.textTheme.bodyMedium,
              ),
              const SizedBox(height: Space.md),
              AppTextField(
                controller: _reason,
                fieldKey: const Key('consultation.cancelReason'),
                label: l10n.consultationReasonLabel,
                maxLines: 3,
                textInputAction: TextInputAction.newline,
                keyboardType: TextInputType.multiline,
              ),
              if (_error != null) ...[
                const SizedBox(height: Space.sm),
                FormBanner.error(_error!),
              ],
              const SizedBox(height: Space.md),
              Row(
                children: [
                  Expanded(
                    child: AppButton(
                      label: l10n.bookingBack,
                      variant: AppButtonVariant.outline,
                      onPressed: _submitting
                          ? null
                          : () => Navigator.pop(context, false),
                    ),
                  ),
                  const SizedBox(width: Space.sm),
                  Expanded(
                    child: AppButton(
                      key: const Key('consultation.cancelConfirm'),
                      label: instant
                          ? l10n.consultationWithdraw
                          : l10n.consultationCancel,
                      variant: AppButtonVariant.brand,
                      loading: _submitting,
                      onPressed: _confirm,
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
