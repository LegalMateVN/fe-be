import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/legal.dart';
import '../services/legal_service.dart';
import 'auth_state.dart';
import 'preferences_state.dart';

final legalServiceProvider = Provider(
  (ref) => LegalService(ref.watch(apiClientProvider)),
);

// One document, read again when the language in Settings changes (the
// backend answers in the request's language).
final legalDocumentProvider = FutureProvider.autoDispose
    .family<LegalDocument, LegalSlug>((ref, slug) {
      ref.watch(settingsProvider.select((s) => s.languageCode));
      return ref.watch(legalServiceProvider).document(slug);
    });
