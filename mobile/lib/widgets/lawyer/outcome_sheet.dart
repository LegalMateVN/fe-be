import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../services/core/api_exception.dart';
import '../../state/lawyer_area_state.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/app_button.dart';
import '../ui/app_text_field.dart';
import '../ui/form_banner.dart';

// The lawyer's "Kết quả tư vấn", the web's OutcomeDialog: all three parts
// are required, and sending it completes the consultation. True once sent.
class OutcomeSheet extends ConsumerStatefulWidget {
  const OutcomeSheet({super.key, required this.slug});

  final String slug;

  // Same limit as SubmitSummaryDto on the backend.
  static const maxFieldLength = 5000;

  static Future<bool> show(BuildContext context, String slug) async =>
      await showModalBottomSheet<bool>(
        context: context,
        useRootNavigator: true,
        isScrollControlled: true,
        builder: (_) => OutcomeSheet(slug: slug),
      ) ??
      false;

  @override
  ConsumerState<OutcomeSheet> createState() => _OutcomeSheetState();
}

class _OutcomeSheetState extends ConsumerState<OutcomeSheet> {
  final _summary = TextEditingController();
  final _legalBasis = TextEditingController();
  final _recommendations = TextEditingController();
  var _submitting = false;
  String? _error;

  @override
  void dispose() {
    _summary.dispose();
    _legalBasis.dispose();
    _recommendations.dispose();
    super.dispose();
  }

  static String _value(TextEditingController controller) {
    final text = controller.text.trim();
    return text.length > OutcomeSheet.maxFieldLength
        ? text.substring(0, OutcomeSheet.maxFieldLength)
        : text;
  }

  Future<void> _submit() async {
    final l10n = AppLocalizations.of(context);
    final parts = [_summary, _legalBasis, _recommendations].map(_value);
    if (parts.any((part) => part.isEmpty)) {
      setState(() => _error = l10n.lawyerOutcomeIncomplete);
      return;
    }
    setState(() {
      _submitting = true;
      _error = null;
    });
    try {
      await ref
          .read(lawyerConsultationProvider(widget.slug).notifier)
          .submitOutcome(
            summary: _value(_summary),
            legalBasis: _value(_legalBasis),
            recommendations: _value(_recommendations),
          );
      if (mounted) Navigator.pop(context, true);
    } on ApiException catch (error) {
      if (mounted) {
        setState(() {
          _submitting = false;
          _error = error.message ?? l10n.lawyerConsultationActionError;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final fields = [
      (
        _summary,
        l10n.consultationOutcomeSummary,
        l10n.lawyerOutcomeSummaryHint,
        'summary',
      ),
      (
        _legalBasis,
        l10n.consultationOutcomeLegalBasis,
        l10n.lawyerOutcomeLegalBasisHint,
        'legalBasis',
      ),
      (
        _recommendations,
        l10n.consultationOutcomeRecommendations,
        l10n.lawyerOutcomeRecommendationsHint,
        'recommendations',
      ),
    ];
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
                l10n.consultationOutcomeTitle,
                style: theme.textTheme.headlineSmall,
              ),
              const SizedBox(height: Space.xs),
              Text(
                l10n.lawyerOutcomeDescription,
                style: theme.textTheme.bodyMedium,
              ),
              for (final (controller, label, hint, key) in fields) ...[
                const SizedBox(height: Space.md),
                AppTextField(
                  controller: controller,
                  fieldKey: Key('outcome.$key'),
                  label: label,
                  hint: hint,
                  required: true,
                  maxLines: 4,
                  textInputAction: TextInputAction.newline,
                  keyboardType: TextInputType.multiline,
                  textCapitalization: TextCapitalization.sentences,
                ),
              ],
              if (_error != null) ...[
                const SizedBox(height: Space.sm),
                FormBanner.error(_error!),
              ],
              const SizedBox(height: Space.md),
              // Stacked: "Gửi và hoàn thành" doesn't fit half a phone.
              AppButton(
                key: const Key('outcome.submit'),
                label: l10n.lawyerOutcomeSubmit,
                icon: Icons.task_alt_rounded,
                variant: AppButtonVariant.brand,
                loading: _submitting,
                onPressed: _submit,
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
