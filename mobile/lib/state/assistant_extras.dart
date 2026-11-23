import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/lawyer.dart';
import '../models/lawyer_query.dart';
import '../services/chat_service.dart';
import 'assistant_state.dart';
import 'lawyer_state.dart';

// Lawyers shown under a "no_context" answer: the best-rated three of the
// area the AI tagged, else of any area (lawyer-suggestions.tsx on the web).
// `area` is null in the result when the fallback was used.
final suggestedLawyersProvider = FutureProvider.autoDispose
    .family<({String? area, List<LawyerSummary> lawyers}), String?>((
      ref,
      area,
    ) async {
      final service = ref.watch(lawyerDirectoryServiceProvider);
      if (area != null) {
        final page = await service.search(
          LawyerQuery(practiceArea: area),
          limit: 3,
        );
        if (page.items.isNotEmpty) return (area: area, lawyers: page.items);
      }
      final page = await service.search(const LawyerQuery(), limit: 3);
      return (area: null, lawyers: page.items);
    });

// The lawyers a "lawyer_info" answer names, by comma-joined slugs (a
// family key must compare by value).
final answerLawyersProvider = FutureProvider.autoDispose
    .family<List<LawyerSummary>, String>(
      (ref, slugs) =>
          ref.watch(lawyerDirectoryServiceProvider).bySlugs(slugs.split(',')),
    );

// Questions to start with, from the AI's corpus; empty when nothing is
// ingested yet.
final legalTopicsProvider = FutureProvider.autoDispose<List<LegalTopic>>(
  (ref) => ref.watch(chatServiceProvider).legalTopics(3),
);

// An image already sent, downloaded through the API (not a
// BACKEND_PUBLIC_URL link, out of a phone's reach on localhost): kept only
// while something shows it.
final attachmentBytesProvider = FutureProvider.autoDispose
    .family<Uint8List, String>(
      (ref, objectKey) =>
          ref.watch(chatServiceProvider).attachmentBytes(objectKey),
    );
