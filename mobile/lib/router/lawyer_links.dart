import 'package:flutter/widgets.dart';
import 'package:go_router/go_router.dart';

import 'routes.dart';

// Where a web path of the lawyer portal opens in the app: a tab of the
// lawyer area (gone to, it replaces the page on top) or a page pushed over
// the current one (back returns to it).
class LawyerAppRoute {
  const LawyerAppRoute.tab(this.location) : isTab = true;
  const LawyerAppRoute.page(this.location) : isTab = false;

  final String location;
  final bool isTab;

  @override
  bool operator ==(Object other) =>
      other is LawyerAppRoute &&
      other.location == location &&
      other.isTab == isTab;

  @override
  int get hashCode => Object.hash(location, isTab);

  @override
  String toString() => '${isTab ? 'tab' : 'page'} $location';

  void open(BuildContext context) =>
      isTab ? context.go(location) : context.push(location);
}

const _tabs = {
  '/lawyer': Routes.lawyerHome,
  '/lawyer/consultations': Routes.lawyerConsultations,
  '/lawyer/messages': Routes.lawyerMessages,
  '/lawyer/earnings': Routes.lawyerEarnings,
  '/lawyer/account': Routes.lawyerAccount,
};

const _pages = {
  '/lawyer/wallet': Routes.wallet,
  '/lawyer/withdraw': Routes.withdraw,
  '/lawyer/services': Routes.lawyerServices,
  '/lawyer/schedule': Routes.lawyerSchedule,
  '/lawyer/profile': Routes.lawyerPractice,
  '/lawyer/preview': Routes.lawyerPreview,
};

// The app's screen for a web path of the lawyer portal — the "Xem chi
// tiết" cards of the lawyer's AI assistant and the links in its answers
// carry the web's paths (backend chat-links.ts) — or null when the app has
// none. The query (a list filter on the web) is dropped.
LawyerAppRoute? lawyerAppRouteFor(String href) {
  final uri = Uri.tryParse(href);
  if (uri == null || uri.hasScheme || uri.hasAuthority) return null;
  final path = uri.path.length > 1 && uri.path.endsWith('/')
      ? uri.path.substring(0, uri.path.length - 1)
      : uri.path;

  final tab = _tabs[path];
  if (tab != null) return LawyerAppRoute.tab(tab);
  final page = _pages[path];
  if (page != null) return LawyerAppRoute.page(page);

  final segments = uri.pathSegments.where((s) => s.isNotEmpty).toList();
  if (segments.length == 3 && segments[0] == 'lawyer') {
    final slug = segments[2];
    return switch (segments[1]) {
      'consultations' => LawyerAppRoute.page(Routes.lawyerConsultation(slug)),
      'messages' => LawyerAppRoute.page(Routes.conversation(slug)),
      _ => null,
    };
  }
  return null;
}
