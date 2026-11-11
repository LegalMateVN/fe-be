import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/booking.dart';
import '../../state/auth_state.dart';
import '../../state/booking_state.dart';
import '../../state/lawyer_state.dart';
import '../../widgets/auth/sign_in_prompt.dart';
import '../../widgets/booking/booking_form.dart';
import '../../widgets/booking/booking_submit_bar.dart';
import '../../widgets/layout/detail_scaffold.dart';
import '../../widgets/ui/state_views.dart';

// Booking a lawyer (mobile-app.md §8.2, step 4a): the web's booking panel
// of /lawyers/[slug] as its own page, opened from the profile's "Book",
// the AI assistant's draft or "book again" (`prefill`).
class BookingScreen extends ConsumerWidget {
  const BookingScreen({super.key, required this.slug, this.prefill});

  final String slug;
  final BookingPrefill? prefill;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final title = l10n.bookConsultation;
    if (ref.watch(authControllerProvider) is! SignedIn) {
      return DetailScaffold(
        title: title,
        body: SignInPrompt(
          icon: Icons.event_available_outlined,
          message: l10n.bookingSignIn,
        ),
      );
    }
    final key = (slug: slug, prefill: prefill);
    final profile = ref.watch(lawyerProfileProvider(slug));
    final lawyer = profile.value;
    final view = ref.watch(bookingViewProvider(key));
    if (lawyer == null || view == null) {
      return DetailScaffold(
        title: title,
        body: profile.hasError
            ? ErrorState(
                error: profile.error,
                onRetry: () => ref.invalidate(lawyerProfileProvider(slug)),
              )
            : const LoadingView(),
      );
    }
    return DetailScaffold(
      title: title,
      body: BookingForm(lawyer: lawyer, bookingKey: key, view: view),
      bottomBar: BookingSubmitBar(
        bookingKey: key,
        view: view,
        lawyerName: lawyer.name,
      ),
    );
  }
}
