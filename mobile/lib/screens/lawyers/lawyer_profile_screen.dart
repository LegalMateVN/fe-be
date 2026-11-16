import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer.dart';
import '../../services/core/api_exception.dart';
import '../../state/lawyer_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../../widgets/lawyer_page/booking_bar.dart';
import '../../widgets/lawyer_page/experience_list.dart';
import '../../widgets/lawyer_page/lawyer_hero_card.dart';
import '../../widgets/lawyer_page/reviews_card.dart';
import '../../widgets/lawyer_page/service_card.dart';
import '../../widgets/booking/booking_notice.dart';
import '../../widgets/layout/detail_scaffold.dart';
import '../../widgets/layout/hero_scaffold.dart';
import '../../widgets/layout/hero_top_bar.dart';
import '../../widgets/ui/form_banner.dart';
import '../../widgets/ui/info_row.dart';
import '../../widgets/ui/stat_card.dart';
import '../../widgets/ui/state_views.dart';
import '../../widgets/ui/status_pill.dart';
import '../../widgets/ui/titled_card.dart';

// The web's /lawyers/[slug]: who the lawyer is, services and fees,
// experience and reviews, with "Book" pinned at the bottom.
class LawyerProfileScreen extends ConsumerWidget {
  const LawyerProfileScreen({super.key, required this.slug});

  final String slug;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final profile = ref.watch(lawyerProfileProvider(slug));
    final lawyer = profile.value;
    if (lawyer == null && !profile.hasError) {
      // Same red header as the loaded page, so nothing changes look when
      // the profile arrives.
      return HeroScaffold(
        gradientHeight: 240,
        children: [
          HeroTopBar(title: l10n.lawyerProfileTitle),
          const LoadingView(),
        ],
      );
    }
    if (lawyer == null) {
      return DetailScaffold(
        title: l10n.tabLawyers,
        body: profile.hasError
            ? (profile.error is ApiException &&
                      (profile.error! as ApiException).statusCode == 404
                  ? EmptyState(
                      icon: Icons.person_off_outlined,
                      title: l10n.lawyerNotFound,
                    )
                  : ErrorState(
                      error: profile.error,
                      onRetry: () =>
                          ref.invalidate(lawyerProfileProvider(slug)),
                    ))
            : const LoadingView(),
      );
    }
    return LawyerPageBody(
      lawyer: lawyer,
      onRefresh: () =>
          ref.refresh(lawyerProfileProvider(slug).future).then((_) {}),
    );
  }
}

// The page itself, also shown to the lawyer as a preview of their own
// (screens/lawyer/lawyer_preview_screen.dart): `preview` swaps the
// "Book" bar for a note and puts `notice` under the title.
class LawyerPageBody extends ConsumerWidget {
  const LawyerPageBody({
    super.key,
    required this.lawyer,
    required this.onRefresh,
    this.title,
    this.preview = false,
    this.notice,
  });

  final LawyerProfile lawyer;
  final Future<void> Function() onRefresh;
  final String? title;
  final bool preview;
  final Widget? notice;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    const gap = SizedBox(height: Space.md);
    final work = [
      for (final e in lawyer.experiences)
        if (e.type == ExperienceType.work) e,
    ];
    final education = [
      for (final e in lawyer.experiences)
        if (e.type == ExperienceType.education) e,
    ];
    return HeroScaffold(
      gradientHeight: 240,
      bottomBar: preview
          ? BookingNotice(
              key: const Key('preview.bookingNote'),
              message: l10n.lawyerPreviewBookingNotice,
            )
          : BookingBar(lawyer: lawyer),
      onRefresh: onRefresh,
      children: [
        HeroTopBar(title: title ?? l10n.lawyerProfileTitle),
        const SizedBox(height: Space.sm),
        if (notice != null) ...[notice!, const SizedBox(height: Space.sm)],
        LawyerHeroCard(lawyer: lawyer),
        gap,
        Row(
          children: [
            Expanded(
              child: StatCard(
                icon: Icons.workspace_premium_outlined,
                label: l10n.experience,
                value: lawyer.yearsOfExperience == null
                    ? '—'
                    : l10n.yearsValue(lawyer.yearsOfExperience!),
              ),
            ),
            const SizedBox(width: Space.sm),
            Expanded(
              child: StatCard(
                icon: Icons.task_alt_rounded,
                label: l10n.consultationsDone,
                value: '${lawyer.completedCount}',
                color: p.success,
              ),
            ),
          ],
        ),
        if (lawyer.bio?.isNotEmpty ?? false) ...[
          gap,
          TitledCard(
            title: l10n.about,
            child: Text(
              lawyer.bio!,
              style: Theme.of(context).textTheme.bodyMedium,
            ),
          ),
        ],
        gap,
        TitledCard(
          title: l10n.practiceInfo,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              InfoRow(label: l10n.barAssociation, value: lawyer.barAssociation),
              InfoRow(label: l10n.lawFirm, value: lawyer.lawFirm),
              InfoRow(label: l10n.province, value: lawyer.province),
              InfoRow(
                label: l10n.memberSince,
                value: lawyer.memberSince == null
                    ? null
                    : formatDate(lawyer.memberSince!),
              ),
              const SizedBox(height: Space.sm),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: [
                  for (final area in lawyer.practiceAreas)
                    StatusPill(
                      label: area.label(l10n.localeName),
                      tone: StatusTone.brand,
                    ),
                ],
              ),
              const SizedBox(height: Space.sm),
              FormBanner.success(l10n.verifiedNote),
            ],
          ),
        ),
        gap,
        TitledCard(
          title: l10n.services,
          child: lawyer.services.isEmpty
              ? Text(
                  l10n.servicesEmpty,
                  style: Theme.of(context).textTheme.bodySmall,
                )
              : Column(
                  children: [
                    for (final service in lawyer.services) ...[
                      ServiceCard(service: service),
                      if (service != lawyer.services.last)
                        const SizedBox(height: Space.sm),
                    ],
                  ],
                ),
        ),
        if (work.isNotEmpty) ...[
          gap,
          TitledCard(
            title: l10n.work,
            child: ExperienceList(entries: work),
          ),
        ],
        if (education.isNotEmpty) ...[
          gap,
          TitledCard(
            title: l10n.education,
            child: ExperienceList(entries: education),
          ),
        ],
        gap,
        ReviewsCard(lawyer: lawyer),
      ],
    );
  }
}
