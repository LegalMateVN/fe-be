import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/consultation.dart';
import '../../services/core/api_exception.dart';
import '../../state/lawyer_area_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../consultation/instant_countdown.dart';
import '../ui/app_button.dart';
import '../ui/form_banner.dart';
import '../ui/info_row.dart';

// How the dialog was closed.
enum InstantRequestAnswer { later, accepted, rejected, gone }

// "Có yêu cầu tư vấn ngay", the web's incoming-instant-request.tsx: who
// asks, the countdown, the service, what the lawyer earns and the issue;
// accept (the consultation starts), decline (the client is refunded) or
// later (still answerable from the bookings tab). Closes by itself with
// `gone` once the request can't be answered any more.
class InstantRequestDialog extends ConsumerStatefulWidget {
  const InstantRequestDialog({super.key, required this.request});

  final LawyerConsultation request;

  @override
  ConsumerState<InstantRequestDialog> createState() =>
      _InstantRequestDialogState();
}

class _InstantRequestDialogState extends ConsumerState<InstantRequestDialog> {
  InstantRequestAnswer? _busy;
  String? _error;
  var _closing = false;

  void _close(InstantRequestAnswer answer) {
    if (_closing || !mounted) return;
    _closing = true;
    Navigator.pop(context, answer);
  }

  Future<void> _answer(InstantRequestAnswer answer) async {
    final l10n = AppLocalizations.of(context);
    final requests = ref.read(instantRequestsProvider.notifier);
    final slug = widget.request.slug;
    setState(() {
      _busy = answer;
      _error = null;
    });
    try {
      if (answer == InstantRequestAnswer.accepted) {
        await requests.accept(slug);
      } else {
        await requests.reject(slug);
      }
      _close(answer);
    } on ApiException catch (error) {
      if (mounted) {
        setState(() {
          _busy = null;
          _error = error.message ?? l10n.lawyerConsultationActionError;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final r = widget.request;
    // Answered on another device, withdrawn, or run out: nothing to do.
    ref.listen(instantRequestsProvider, (_, next) {
      final items = next.value;
      if (_busy == null &&
          items != null &&
          !items.any((item) => item.slug == r.slug)) {
        _close(InstantRequestAnswer.gone);
      }
    });
    final busy = _busy != null;
    final text = theme.textTheme.bodyMedium;
    return AlertDialog(
      key: const Key('instantRequest.dialog'),
      insetPadding: const EdgeInsets.symmetric(
        horizontal: Space.page,
        vertical: Space.lg,
      ),
      contentPadding: const EdgeInsets.fromLTRB(
        Space.lg,
        Space.lg,
        Space.lg,
        0,
      ),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Center(
              child: Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: p.success.withValues(alpha: 0.12),
                  shape: BoxShape.circle,
                ),
                child: Icon(
                  Icons.phone_callback_rounded,
                  color: p.success,
                  size: 28,
                ),
              ),
            ),
            const SizedBox(height: Space.sm),
            Text(
              l10n.lawyerInstantTitle,
              textAlign: TextAlign.center,
              style: theme.textTheme.headlineSmall,
            ),
            const SizedBox(height: Space.xs),
            Text.rich(
              TextSpan(
                text:
                    '${l10n.lawyerInstantDescription(r.client.name ?? l10n.consultationDeletedAccount)} ',
                children: [
                  WidgetSpan(
                    alignment: PlaceholderAlignment.baseline,
                    baseline: TextBaseline.alphabetic,
                    child: InstantCountdown(
                      respondBy: r.respondBy,
                      whenOver: l10n.lawyerInstantTimeUp,
                      style: text,
                    ),
                  ),
                ],
              ),
              textAlign: TextAlign.center,
              style: text,
            ),
            const SizedBox(height: Space.md),
            Container(
              padding: const EdgeInsets.symmetric(
                horizontal: Space.sm,
                vertical: Space.xs,
              ),
              decoration: BoxDecoration(
                color: p.surfaceMuted,
                borderRadius: BorderRadius.circular(Radii.md),
              ),
              child: Column(
                children: [
                  InfoRow(
                    label: l10n.bookingSummaryService,
                    value: r.serviceName,
                  ),
                  InfoRow(
                    key: const Key('instantRequest.earning'),
                    label: l10n.lawyerConsultationEarning,
                    value: formatVnd(r.lawyerEarning, l10n.localeName),
                  ),
                ],
              ),
            ),
            const SizedBox(height: Space.sm),
            Text(
              l10n.lawyerConsultationProblemTitle,
              style: theme.textTheme.titleSmall,
            ),
            const SizedBox(height: 2),
            Text(
              r.problemDescription,
              maxLines: 4,
              overflow: TextOverflow.ellipsis,
              style: theme.textTheme.bodySmall,
            ),
            if (_error != null) ...[
              const SizedBox(height: Space.sm),
              FormBanner.error(_error!),
            ],
            const SizedBox(height: Space.md),
            AppButton(
              key: const Key('instantRequest.accept'),
              label: l10n.lawyerInstantAccept,
              icon: Icons.bolt_rounded,
              variant: AppButtonVariant.brand,
              loading: _busy == InstantRequestAnswer.accepted,
              onPressed: busy
                  ? null
                  : () => _answer(InstantRequestAnswer.accepted),
            ),
            const SizedBox(height: Space.xs),
            Row(
              children: [
                Expanded(
                  child: AppButton(
                    key: const Key('instantRequest.later'),
                    label: l10n.lawyerInstantLater,
                    variant: AppButtonVariant.ghost,
                    onPressed: busy
                        ? null
                        : () => _close(InstantRequestAnswer.later),
                  ),
                ),
                const SizedBox(width: Space.sm),
                Expanded(
                  child: AppButton(
                    key: const Key('instantRequest.reject'),
                    label: l10n.lawyerConsultationReject,
                    variant: AppButtonVariant.outline,
                    loading: _busy == InstantRequestAnswer.rejected,
                    onPressed: busy
                        ? null
                        : () => _answer(InstantRequestAnswer.rejected),
                  ),
                ),
              ],
            ),
            const SizedBox(height: Space.lg),
          ],
        ),
      ),
    );
  }
}
