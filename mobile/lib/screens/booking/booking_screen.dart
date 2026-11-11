import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../common/coming_soon_screen.dart';

// Booking a lawyer (mobile-app.md §8.2, step 4a, Hoàng).
// Placeholder until that step replaces this file's body.
class BookingScreen extends StatelessWidget {
  const BookingScreen({super.key, required this.slug});

  final String slug;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return ComingSoonScreen(
      title: l10n.homeBookTitle,
      icon: Icons.event_available_outlined,
      pushed: true,
    );
  }
}
