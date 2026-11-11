import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/consultation.dart';
import '../../services/core/api_exception.dart';
import '../../state/consultation_state.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/app_button.dart';
import '../ui/app_text_field.dart';
import '../ui/form_banner.dart';
import 'star_input.dart';

// Writing a review of the consultation, or editing it (`initial`), as the
// web's ReviewForm: 1-5 stars (required), an optional comment, anonymous
// or not.
class ReviewForm extends ConsumerStatefulWidget {
  const ReviewForm({
    super.key,
    required this.slug,
    this.initial,
    this.onCancel,
    this.onSaved,
  });

  final String slug;
  final ConsultationReview? initial;
  // Back to the review as it was (only when editing).
  final VoidCallback? onCancel;
  final VoidCallback? onSaved;

  // Same limit as the backend's review DTO.
  static const maxCommentLength = 1000;

  @override
  ConsumerState<ReviewForm> createState() => _ReviewFormState();
}

class _ReviewFormState extends ConsumerState<ReviewForm> {
  late var _rating = widget.initial?.rating ?? 0;
  late final _comment = TextEditingController(
    text: widget.initial?.comment ?? '',
  );
  late var _anonymous = widget.initial?.isAnonymous ?? false;
  var _saving = false;
  String? _error;

  @override
  void dispose() {
    _comment.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final l10n = AppLocalizations.of(context);
    if (_rating == 0) {
      setState(() => _error = l10n.consultationReviewRatingRequired);
      return;
    }
    final comment = _comment.text.trim();
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await ref
          .read(clientConsultationProvider(widget.slug).notifier)
          .saveReview(
            rating: _rating,
            comment: comment.length > ReviewForm.maxCommentLength
                ? comment.substring(0, ReviewForm.maxCommentLength)
                : comment,
            isAnonymous: _anonymous,
          );
      if (!mounted) return;
      setState(() => _saving = false);
      widget.onSaved?.call();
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
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        StarInput(
          value: _rating,
          onChanged: (rating) => setState(() => _rating = rating),
        ),
        const SizedBox(height: Space.xs),
        AppTextField(
          controller: _comment,
          fieldKey: const Key('review.comment'),
          label: l10n.consultationReviewCommentLabel,
          hint: l10n.consultationReviewCommentHint,
          maxLines: 4,
          clearable: false,
          keyboardType: TextInputType.multiline,
          textInputAction: TextInputAction.newline,
          textCapitalization: TextCapitalization.sentences,
        ),
        const SizedBox(height: Space.xs),
        SwitchListTile.adaptive(
          key: const Key('review.anonymous'),
          contentPadding: EdgeInsets.zero,
          value: _anonymous,
          onChanged: (value) => setState(() => _anonymous = value),
          title: Text(
            l10n.consultationReviewAnonymous,
            style: theme.textTheme.titleSmall,
          ),
          subtitle: Text(
            l10n.consultationReviewAnonymousHint,
            style: theme.textTheme.bodySmall,
          ),
        ),
        if (_error != null) ...[
          const SizedBox(height: Space.xs),
          FormBanner.error(_error!),
        ],
        const SizedBox(height: Space.sm),
        AppButton(
          key: const Key('review.submit'),
          label: widget.initial == null
              ? l10n.consultationReviewSubmit
              : l10n.consultationReviewSave,
          icon: Icons.star_rounded,
          loading: _saving,
          onPressed: _submit,
        ),
        if (widget.onCancel != null)
          AppButton(
            label: l10n.bookingBack,
            variant: AppButtonVariant.ghost,
            onPressed: _saving ? null : widget.onCancel,
          ),
      ],
    );
  }
}
