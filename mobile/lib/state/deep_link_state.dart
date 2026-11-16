import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../router/app_router.dart';
import '../router/routes.dart';
import '../router/routes/deep_link_routes.dart';
import '../services/deep_links.dart';
import 'auth_state.dart';

// Hùng (mobile-app.md §11, step 10): links from outside the app open its
// page for them (router/routes/deep_link_routes.dart).

// Replaced in main() by PlatformDeepLinks; none by default so tests and
// widget previews run without the platform plugin.
final deepLinksProvider = Provider<DeepLinks>((_) => const NoDeepLinks());

// Lives as long as the app (LegalMateApp watches it).
final deepLinkHandlerProvider = Provider<DeepLinkHandler>((ref) {
  final handler = DeepLinkHandler(ref);
  ref.onDispose(handler.dispose);
  return handler;
});

class DeepLinkHandler {
  DeepLinkHandler(this._ref) {
    _subscription = _ref.read(deepLinksProvider).links.listen(_onLink);
    _ref.listen(authControllerProvider, (_, next) {
      if (next is! AuthRestoring) _flush();
    });
  }

  final Ref _ref;
  late final StreamSubscription<Uri> _subscription;
  // The page of the latest link, until the app can show it: the session
  // is still being restored behind the splash screen.
  String? _pending;
  GoRouter? _waitingOn;

  void _onLink(Uri link) {
    final location = deepLinkLocation(link);
    if (location == null) return;
    _pending = location;
    _flush();
  }

  void _flush() {
    final location = _pending;
    if (location == null) return;
    if (_ref.read(authControllerProvider) is AuthRestoring) return;
    final router = _ref.read(routerProvider);
    if (router.currentPath == Routes.splash) {
      _waitPastSplash(router);
      return;
    }
    _pending = null;
    _open(router, location);
  }

  void _open(GoRouter router, String location) {
    final path = Uri.parse(location).path;
    // The "email confirmed" sign-in page is for someone signed out; the
    // web sends a signed-in user on to their home, where they already are.
    if (path == Routes.login && _ref.read(authControllerProvider) is SignedIn) {
      return;
    }
    // The same page on top already (the sign-in screen, a top-up result):
    // shown again with the link's query rather than stacked twice.
    if (router.currentPath == path) {
      router.go(location);
    } else {
      router.push(location);
    }
  }

  // Right after the session is restored the router is still on the splash
  // screen until its redirect runs; the link opens over the page that
  // follows, so back returns there.
  void _waitPastSplash(GoRouter router) {
    if (_waitingOn != null) return;
    _waitingOn = router;
    router.routerDelegate.addListener(_onRouteChanged);
  }

  void _onRouteChanged() {
    final router = _waitingOn;
    if (router == null || router.currentPath == Routes.splash) return;
    _stopWaiting();
    scheduleMicrotask(_flush);
  }

  void _stopWaiting() {
    _waitingOn?.routerDelegate.removeListener(_onRouteChanged);
    _waitingOn = null;
  }

  void dispose() {
    _stopWaiting();
    _subscription.cancel();
  }
}
