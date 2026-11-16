import 'package:app_links/app_links.dart';

// The links that open the app from outside (an email, the browser): the
// web's URLs on its domain (Android App Links) and the app's own scheme
// legalmate:// (mobile-app.md §7). An interface so tests send links
// without a platform.
abstract interface class DeepLinks {
  // Every link, the one that launched the app first.
  Stream<Uri> get links;
}

class PlatformDeepLinks implements DeepLinks {
  // A singleton in the plugin; links that arrive before the first listen
  // are kept for it.
  final _appLinks = AppLinks();

  @override
  Stream<Uri> get links => _appLinks.uriLinkStream;
}

class NoDeepLinks implements DeepLinks {
  const NoDeepLinks();

  @override
  Stream<Uri> get links => const Stream.empty();
}
