import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../state/practice_profile_state.dart';
import '../../widgets/booking/booking_notice.dart';
import '../../widgets/layout/detail_scaffold.dart';
import '../../widgets/ui/state_views.dart';
import '../lawyers/lawyer_profile_screen.dart';

// The lawyer's public page exactly as clients get it (mobile-app.md §8.3,
// step 8c), the web's /lawyer/preview: like a social network's "view as",
// before approval too. Booking is replaced by a note; back leaves it.
class LawyerPreviewScreen extends ConsumerWidget {
  const LawyerPreviewScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final preview = ref.watch(myLawyerPreviewProvider);
    final data = preview.value;
    if (data == null) {
      return DetailScaffold(
        title: l10n.lawyerPreviewTitle,
        body: preview.hasError
            ? ErrorState(
                error: preview.error,
                fallback: l10n.lawyerPreviewLoadError,
                onRetry: () => ref.invalidate(myLawyerPreviewProvider),
              )
            : const LoadingView(),
      );
    }
    return LawyerPageBody(
      lawyer: data.lawyer,
      title: l10n.lawyerPreviewTitle,
      preview: true,
      onRefresh: () => ref.refresh(myLawyerPreviewProvider.future).then((_) {}),
      notice: Column(
        key: const Key('preview.banner'),
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          BookingNotice(message: l10n.lawyerPreviewBanner),
          if (!data.isListed) ...[
            const SizedBox(height: 8),
            BookingNotice(
              key: const Key('preview.notListed'),
              message: l10n.lawyerPreviewNotListed,
              tone: NoticeTone.warning,
            ),
          ],
        ],
      ),
    );
  }
}
