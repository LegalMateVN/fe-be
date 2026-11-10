import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/chat.dart';
import '../../models/lawyer_query.dart';
import '../../router/routes.dart';
import '../../state/assistant_extras.dart';
import '../../state/lawyer_state.dart';
import '../../theme/tokens/dimens.dart';
import '../lawyers/lawyer_card.dart';
import '../ui/app_button.dart';
import '../ui/section_header.dart';
import 'booking_draft_card.dart';

// What follows an answer, by its status: lawyers who can help when the
// documents don't cover it, the lawyers and the pre-filled booking of a
// question about lawyers.
class AnswerExtras extends StatelessWidget {
  const AnswerExtras({super.key, required this.message});

  final ChatMessage message;

  @override
  Widget build(BuildContext context) {
    final children = [
      if (message.status == AnswerStatus.noContext)
        _SuggestedLawyers(area: message.practiceArea),
      if (message.status == AnswerStatus.lawyerInfo &&
          message.bookingDraft != null)
        BookingDraftCard(draft: message.bookingDraft!),
      if (message.status == AnswerStatus.lawyerInfo &&
          message.lawyers.isNotEmpty)
        _AnswerLawyers(slugs: message.lawyers),
    ];
    if (children.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(top: Space.sm),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: children,
      ),
    );
  }
}

class _SuggestedLawyers extends ConsumerWidget {
  const _SuggestedLawyers({required this.area});

  final String? area;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final result = ref.watch(suggestedLawyersProvider(area)).value;
    final areas = ref.watch(practiceAreasProvider).value ?? const [];
    if (result == null || result.lawyers.isEmpty) return const SizedBox();
    final areaName = areas
        .where((a) => a.slug == result.area)
        .firstOrNull
        ?.label(l10n.localeName);
    return Column(
      key: const Key('answer.suggestions'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SectionHeader(
          title: areaName == null
              ? l10n.suggestTopTitle
              : l10n.suggestAreaTitle(areaName),
        ),
        const SizedBox(height: Space.xs),
        for (final lawyer in result.lawyers) ...[
          LawyerCard(lawyer: lawyer, compact: true),
          const SizedBox(height: Space.xs),
        ],
        AppButton(
          label: areaName == null
              ? l10n.suggestSeeAll
              : l10n.suggestSeeArea(areaName),
          icon: Icons.arrow_forward_rounded,
          variant: AppButtonVariant.ghost,
          compact: true,
          onPressed: () {
            ref
                .read(lawyerSearchProvider.notifier)
                .search(LawyerQuery(practiceArea: result.area));
            context.go(Routes.lawyers);
          },
        ),
      ],
    );
  }
}

class _AnswerLawyers extends ConsumerWidget {
  const _AnswerLawyers({required this.slugs});

  final List<String> slugs;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final lawyers =
        ref.watch(answerLawyersProvider(slugs.join(','))).value ?? const [];
    return Column(
      children: [
        for (final lawyer in lawyers)
          Padding(
            padding: const EdgeInsets.only(top: Space.xs),
            child: LawyerCard(lawyer: lawyer, compact: true),
          ),
      ],
    );
  }
}
