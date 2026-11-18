import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/chat.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/app_button.dart';
import '../ui/app_chip.dart';

// Same limit as the backend's SetFeedbackDto.
const _maxReasonLength = 1000;

// After a 👎: why, optionally — a preset reason and/or a few words. Pops
// the 👎 with its reason, or null when skipped.
class FeedbackReasonSheet extends StatefulWidget {
  const FeedbackReasonSheet({super.key});

  static Future<MessageFeedback?> show(BuildContext context) =>
      showModalBottomSheet<MessageFeedback>(
        context: context,
        useRootNavigator: true,
        isScrollControlled: true,
        builder: (_) => const FeedbackReasonSheet(),
      );

  @override
  State<FeedbackReasonSheet> createState() => _FeedbackReasonSheetState();
}

class _FeedbackReasonSheetState extends State<FeedbackReasonSheet> {
  final _text = TextEditingController();
  String? _code;

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  String _label(AppLocalizations l10n, String code) => switch (code) {
    'wrong' => l10n.feedbackReasonWrong,
    'outdated' => l10n.feedbackReasonOutdated,
    'incomplete' => l10n.feedbackReasonIncomplete,
    'off_topic' => l10n.feedbackReasonOffTopic,
    'hard_to_read' => l10n.feedbackReasonHardToRead,
    _ => l10n.feedbackReasonOther,
  };

  void _send() {
    final reason = _text.text.trim();
    if (_code == null && reason.isEmpty) {
      Navigator.pop(context);
      return;
    }
    Navigator.pop(
      context,
      MessageFeedback(
        rating: FeedbackRating.down,
        reasonCode: _code,
        reason: reason.isEmpty ? null : reason,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    return SafeArea(
      child: Padding(
        padding: EdgeInsets.fromLTRB(
          Space.page,
          0,
          Space.page,
          Space.md + MediaQuery.viewInsetsOf(context).bottom,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(l10n.feedbackReasonTitle, style: theme.textTheme.titleMedium),
            const SizedBox(height: Space.xxs),
            Text(
              l10n.feedbackReasonDescription,
              style: theme.textTheme.bodySmall,
            ),
            const SizedBox(height: Space.md),
            Wrap(
              spacing: Space.xs,
              runSpacing: Space.xs,
              children: [
                for (final code in feedbackReasonCodes)
                  AppChip(
                    key: Key('feedbackReason.$code'),
                    label: _label(l10n, code),
                    selected: _code == code,
                    onTap: () =>
                        setState(() => _code = _code == code ? null : code),
                  ),
              ],
            ),
            const SizedBox(height: Space.md),
            TextField(
              key: const Key('feedbackReason.text'),
              controller: _text,
              maxLines: 3,
              minLines: 2,
              maxLength: _maxReasonLength,
              textCapitalization: TextCapitalization.sentences,
              decoration: InputDecoration(
                hintText: l10n.feedbackReasonPlaceholder,
                counterText: '',
                border: const OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: Space.md),
            Row(
              children: [
                Expanded(
                  child: AppButton(
                    key: const Key('feedbackReason.skip'),
                    label: l10n.feedbackSkip,
                    variant: AppButtonVariant.outline,
                    compact: true,
                    onPressed: () => Navigator.pop(context),
                  ),
                ),
                const SizedBox(width: Space.sm),
                Expanded(
                  child: AppButton(
                    key: const Key('feedbackReason.send'),
                    label: l10n.feedbackSend,
                    compact: true,
                    onPressed: _send,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
