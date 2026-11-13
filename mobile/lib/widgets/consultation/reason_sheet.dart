import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../services/core/api_exception.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/app_button.dart';
import '../ui/app_text_field.dart';
import '../ui/form_banner.dart';

// Confirms cancelling or rejecting with a reason for the other side, as
// the web's ReasonDialog: optional unless `requiredMessage` is given (what
// to say when it is left empty). True once `onConfirm` went through; a
// refusal from the backend stays on the sheet.
class ReasonSheet extends StatefulWidget {
  const ReasonSheet({
    super.key,
    required this.title,
    required this.description,
    required this.reasonLabel,
    required this.confirmLabel,
    required this.errorFallback,
    required this.onConfirm,
    this.requiredMessage,
    this.fieldKey = const Key('consultation.reason'),
    this.confirmKey = const Key('consultation.reasonConfirm'),
    this.child,
    this.confirmEnabled = true,
  });

  final String title;
  final String description;
  final String reasonLabel;
  final String confirmLabel;
  // Said when the backend refuses without a message.
  final String errorFallback;
  final String? requiredMessage;
  final Future<void> Function(String reason) onConfirm;
  final Key fieldKey;
  final Key confirmKey;
  // Shown above the reason, e.g. what the action will affect.
  final Widget? child;
  // False keeps the confirm button off (the backend would refuse anyway).
  final bool confirmEnabled;

  // Same limit as the backend's reason DTOs.
  static const maxReasonLength = 500;

  Future<bool> show(BuildContext context) async =>
      await showModalBottomSheet<bool>(
        context: context,
        useRootNavigator: true,
        isScrollControlled: true,
        builder: (_) => this,
      ) ??
      false;

  @override
  State<ReasonSheet> createState() => _ReasonSheetState();
}

class _ReasonSheetState extends State<ReasonSheet> {
  final _reason = TextEditingController();
  var _submitting = false;
  String? _error;

  @override
  void dispose() {
    _reason.dispose();
    super.dispose();
  }

  Future<void> _confirm() async {
    final reason = _reason.text.trim();
    if (widget.requiredMessage != null && reason.isEmpty) {
      setState(() => _error = widget.requiredMessage);
      return;
    }
    setState(() {
      _submitting = true;
      _error = null;
    });
    try {
      await widget.onConfirm(
        reason.length > ReasonSheet.maxReasonLength
            ? reason.substring(0, ReasonSheet.maxReasonLength)
            : reason,
      );
      if (mounted) Navigator.pop(context, true);
    } on ApiException catch (error) {
      if (mounted) {
        setState(() {
          _submitting = false;
          _error = error.message ?? widget.errorFallback;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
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
              Text(widget.title, style: theme.textTheme.headlineSmall),
              const SizedBox(height: Space.xs),
              Text(widget.description, style: theme.textTheme.bodyMedium),
              if (widget.child case final child?) ...[
                const SizedBox(height: Space.md),
                child,
              ],
              const SizedBox(height: Space.md),
              AppTextField(
                controller: _reason,
                fieldKey: widget.fieldKey,
                label: widget.reasonLabel,
                required: widget.requiredMessage != null,
                maxLines: 3,
                textInputAction: TextInputAction.newline,
                keyboardType: TextInputType.multiline,
              ),
              if (_error != null) ...[
                const SizedBox(height: Space.sm),
                FormBanner.error(_error!),
              ],
              const SizedBox(height: Space.md),
              // Stacked: labels like "Huỷ 2 lịch hẹn và xoá" don't fit
              // half a phone.
              AppButton(
                key: widget.confirmKey,
                label: widget.confirmLabel,
                variant: AppButtonVariant.brand,
                loading: _submitting,
                onPressed: widget.confirmEnabled ? _confirm : null,
              ),
              const SizedBox(height: Space.xs),
              AppButton(
                label: l10n.bookingBack,
                variant: AppButtonVariant.ghost,
                onPressed: _submitting
                    ? null
                    : () => Navigator.pop(context, false),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
