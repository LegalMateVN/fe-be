import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'l10n/generated/app_localizations.dart';
import 'router/app_router.dart';
import 'state/deep_link_state.dart';
import 'state/preferences_state.dart';
import 'theme/app_theme.dart';
import 'widgets/call/call_pip_layer.dart';
import 'widgets/call/incoming_call_overlay.dart';
import 'widgets/call/lock_screen_call.dart';
import 'widgets/call/mini_call_overlay.dart';
import 'widgets/layout/keyboard_dismiss.dart';
import 'widgets/messenger/realtime_scope.dart';

class LegalMateApp extends ConsumerWidget {
  const LegalMateApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final settings = ref.watch(settingsProvider);
    // Links from outside the app (emails, the gateways) open their page.
    ref.watch(deepLinkHandlerProvider);
    return MaterialApp.router(
      title: 'LegalMateVN',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light(),
      darkTheme: AppTheme.dark(),
      themeMode: settings.themeMode,
      routerConfig: ref.watch(routerProvider),
      // Chat's realtime connection lives as long as the app does, and an
      // incoming call rings over whatever screen is open; a call left on
      // the home screen fills the system's floating window, and a locked
      // phone shows the app only while a call needs it. A tap outside a
      // text field puts the keyboard away.
      builder: (_, child) => DismissKeyboardOnTapOutside(
        child: RealtimeScope(
          child: LockScreenCall(
            child: CallPipLayer(
              child: IncomingCallOverlay(child: MiniCallOverlay(child: child!)),
            ),
          ),
        ),
      ),
      // The language chosen in Settings, else the phone's: English if it is
      // English, else Vietnamese (the web's default). Requests carry the
      // same language, so the backend's messages match.
      locale: settings.languageCode == null
          ? null
          : Locale(settings.languageCode!),
      supportedLocales: AppLocalizations.supportedLocales,
      localizationsDelegates: const [
        AppLocalizations.delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      localeResolutionCallback: (locale, _) => locale?.languageCode == 'en'
          ? const Locale('en')
          : const Locale('vi'),
    );
  }
}
