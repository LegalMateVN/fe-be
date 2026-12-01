import 'dart:io' show Platform;

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';

// The user guide (Account → Hướng dẫn sử dụng), as the web's /guide
// (frontend/lib/guide.ts): topics of a few steps, each step a screenshot
// of the app with the places to tap boxed in red and numbered as in its
// sentence. The screenshots are taken by
// integration_test/guide_capture_test.dart (tool/guide_capture.py), on an
// Android phone as assets/guide/<topic>-<step>.jpg and on an iPhone
// simulator as assets/guide/ios/<topic>-<step>.jpg: each platform shows
// its own. The sentences are in l10n/guide_texts.dart.

enum GuideAudience { client, lawyer }

class GuideTopic {
  const GuideTopic(this.slug, this.audience, this.icon, this.steps);

  final String slug;
  final GuideAudience audience;
  final IconData icon;
  final int steps;

  String image(int step) => !kIsWeb && Platform.isIOS
      ? 'assets/guide/ios/$slug-$step.jpg'
      : 'assets/guide/$slug-$step.jpg';
}

const guideTopics = [
  GuideTopic(
    'account',
    GuideAudience.client,
    Icons.person_add_alt_1_outlined,
    5,
  ),
  GuideTopic('assistant', GuideAudience.client, Icons.smart_toy_outlined, 3),
  GuideTopic(
    'topup',
    GuideAudience.client,
    Icons.account_balance_wallet_outlined,
    3,
  ),
  GuideTopic('find-lawyer', GuideAudience.client, Icons.search_rounded, 2),
  GuideTopic('booking', GuideAudience.client, Icons.edit_calendar_outlined, 4),
  GuideTopic('instant', GuideAudience.client, Icons.bolt_rounded, 2),
  GuideTopic('during', GuideAudience.client, Icons.forum_outlined, 5),
  GuideTopic('after', GuideAudience.client, Icons.receipt_long_outlined, 4),
  GuideTopic('withdraw', GuideAudience.client, Icons.payments_outlined, 2),
  GuideTopic(
    'lawyer-signup',
    GuideAudience.lawyer,
    Icons.work_outline_rounded,
    5,
  ),
  GuideTopic(
    'lawyer-services',
    GuideAudience.lawyer,
    Icons.event_available_outlined,
    2,
  ),
  GuideTopic(
    'lawyer-consultations',
    GuideAudience.lawyer,
    Icons.assignment_turned_in_outlined,
    3,
  ),
  GuideTopic(
    'lawyer-earnings',
    GuideAudience.lawyer,
    Icons.savings_outlined,
    3,
  ),
  GuideTopic(
    'lawyer-assistant',
    GuideAudience.lawyer,
    Icons.smart_toy_outlined,
    3,
  ),
];

GuideTopic? findGuideTopic(String slug) {
  for (final topic in guideTopics) {
    if (topic.slug == slug) return topic;
  }
  return null;
}

// The topics a role sees: a lawyer's area has the lawyer topics, the
// client area (and a guest) all of them, as on the web.
List<GuideAudience> guideAudiencesFor({required bool lawyer}) =>
    lawyer ? const [GuideAudience.lawyer] : GuideAudience.values;
