import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/consultation.dart';
import '../../services/core/api_exception.dart';
import '../../state/consultation_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/app_button.dart';
import '../ui/app_chip.dart';
import '../ui/app_text_field.dart';
import '../ui/form_banner.dart';
import 'report_tile.dart';

// Reporting the lawyer (pick what it's about) or disputing the
// consultation, as the web's ReportDialog. True once it is filed.
class ReportSheet extends ConsumerStatefulWidget {
  const ReportSheet({
    super.key,
    required this.consultation,
    required this.dispute,
  });

  final ClientConsultation consultation;
  final bool dispute;

  // Same limits as the backend's CreateReportDto.
  static const minLength = 20;
  static const maxLength = 2000;

  static Future<bool> show(
    BuildContext context,
    ClientConsultation consultation, {
    required bool dispute,
  }) async =>
      await showModalBottomSheet<bool>(
        context: context,
        useRootNavigator: true,
        isScrollControlled: true,
        builder: (_) =>
            ReportSheet(consultation: consultation, dispute: dispute),
      ) ??
      false;

  @override
  ConsumerState<ReportSheet> createState() => _ReportSheetState();
}

class _ReportSheetState extends ConsumerState<ReportSheet> {
  static const _categories = [
    ReportCategory.misconduct,
    ReportCategory.quality,
    ReportCategory.other,
  ];

  late ReportCategory? _category = widget.dispute
      ? ReportCategory.disputeRefund
      : null;
  final _text = TextEditingController();
  var _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _text.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final l10n = AppLocalizations.of(context);
    final text = _text.text.trim();
    final category = _category;
    if (category == null) {
      setState(() => _error = l10n.consultationReportCategoryRequired);
      return;
    }
    if (text.length < ReportSheet.minLength) {
      setState(
        () => _error = l10n.consultationReportTooShort(ReportSheet.minLength),
      );
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await ref
          .read(clientConsultationProvider(widget.consultation.slug).notifier)
          .report(
            category: category,
            description: text.length > ReportSheet.maxLength
                ? text.substring(0, ReportSheet.maxLength)
                : text,
          );
      if (mounted) Navigator.pop(context, true);
    } on ApiException catch (error) {
      if (mounted) {
        setState(() {
          _saving = false;
          _error = error.message ?? l10n.consultationCancelError;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final dispute = widget.dispute;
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
                dispute
                    ? l10n.consultationDisputeTitle
                    : l10n.consultationReportTitle,
                style: theme.textTheme.headlineSmall,
              ),
              const SizedBox(height: Space.xs),
              Text(
                dispute
                    ? l10n.consultationDisputeDescription(
                        formatVnd(
                          widget.consultation.paidAmount,
                          l10n.localeName,
                        ),
                      )
                    : l10n.consultationReportDescription,
                style: theme.textTheme.bodyMedium,
              ),
              if (!dispute) ...[
                const SizedBox(height: Space.md),
                Text(
                  l10n.consultationReportCategoryLabel,
                  style: theme.textTheme.titleSmall,
                ),
                const SizedBox(height: Space.xs),
                Wrap(
                  spacing: Space.xs,
                  runSpacing: Space.xs,
                  children: [
                    for (final category in _categories)
                      AppChip(
                        key: Key('report.category.${category.value}'),
                        label: reportCategoryLabel(l10n, category),
                        selected: _category == category,
                        onTap: () => setState(() => _category = category),
                      ),
                  ],
                ),
              ],
              const SizedBox(height: Space.md),
              AppTextField(
                controller: _text,
                fieldKey: const Key('report.description'),
                label: dispute
                    ? l10n.consultationDisputeLabel
                    : l10n.consultationReportDetailsLabel,
                required: true,
                maxLines: 5,
                clearable: false,
                keyboardType: TextInputType.multiline,
                textInputAction: TextInputAction.newline,
                textCapitalization: TextCapitalization.sentences,
              ),
              const SizedBox(height: 4),
              Text(
                '${_text.text.trim().length}/${ReportSheet.maxLength}',
                textAlign: TextAlign.end,
                style: theme.textTheme.bodySmall?.copyWith(
                  color: context.palette.textSecondary,
                ),
              ),
              if (_error != null) ...[
                const SizedBox(height: Space.xs),
                FormBanner.error(_error!),
              ],
              const SizedBox(height: Space.md),
              AppButton(
                key: const Key('report.submit'),
                label: dispute
                    ? l10n.consultationDisputeSubmit
                    : l10n.consultationReportSubmit,
                variant: dispute
                    ? AppButtonVariant.brand
                    : AppButtonVariant.primary,
                loading: _saving,
                onPressed: _submit,
              ),
              AppButton(
                label: l10n.bookingBack,
                variant: AppButtonVariant.ghost,
                onPressed: _saving ? null : () => Navigator.pop(context, false),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
