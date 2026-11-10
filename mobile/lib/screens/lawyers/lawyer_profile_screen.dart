import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer.dart';
import '../../services/api_exception.dart';
import '../../state/lawyer_state.dart';
import '../../utils/format.dart';
import '../../widgets/async_states.dart';
import '../../widgets/lawyer/availability_badge.dart';
import '../../widgets/lawyer/lawyer_avatar.dart';
import '../../widgets/lawyer/rating_line.dart';
import 'lawyer_reviews_section.dart';

// The web's /lawyers/[slug]: who the lawyer is, their services and prices,
// experience and reviews. Booking comes with the next layer of the app.
class LawyerProfileScreen extends ConsumerWidget {
  const LawyerProfileScreen({super.key, required this.slug});

  final String slug;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final profile = ref.watch(lawyerProfileProvider(slug));
    return Scaffold(
      appBar: AppBar(title: Text(profile.value?.name ?? l10n.tabLawyers)),
      body: profile.when(
        data: (lawyer) => _ProfileBody(lawyer: lawyer),
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, _) => error is ApiException && error.statusCode == 404
            ? EmptyState(
                icon: Icons.person_off_outlined,
                message: l10n.lawyerNotFound,
              )
            : LoadError(
                error: error,
                onRetry: () => ref.invalidate(lawyerProfileProvider(slug)),
              ),
      ),
      bottomNavigationBar: profile.value == null
          ? null
          : _BookingBar(lawyer: profile.value!),
    );
  }
}

class _ProfileBody extends ConsumerWidget {
  const _ProfileBody({required this.lawyer});

  final LawyerProfile lawyer;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final language = l10n.localeName;
    final muted = theme.textTheme.bodySmall?.copyWith(
      color: theme.colorScheme.onSurfaceVariant,
    );
    final work = lawyer.experiences
        .where((e) => e.type == ExperienceType.work)
        .toList();
    final education = lawyer.experiences
        .where((e) => e.type == ExperienceType.education)
        .toList();

    return RefreshIndicator(
      onRefresh: () =>
          ref.refresh(lawyerProfileProvider(lawyer.slug).future).then((_) {}),
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              LawyerAvatar(
                name: lawyer.name,
                avatarUrl: lawyer.avatarUrl,
                radius: 36,
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '${l10n.lawyerPrefix} ${lawyer.name}',
                      style: theme.textTheme.titleLarge?.copyWith(
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 4),
                    AvailabilityBadge(lawyer.availability),
                    const SizedBox(height: 6),
                    RatingLine(
                      rating: lawyer.avgRating,
                      count: lawyer.reviewCount,
                    ),
                    const SizedBox(height: 2),
                    Text(
                      l10n.completedSessions(lawyer.completedCount),
                      style: muted,
                    ),
                  ],
                ),
              ),
            ],
          ),
          if (!lawyer.isAcceptingRequests) ...[
            const SizedBox(height: 12),
            _Note(icon: Icons.pause_circle_outline, text: l10n.notAccepting),
          ],
          if (lawyer.bio?.isNotEmpty ?? false) ...[
            const SizedBox(height: 24),
            SectionTitle(l10n.about),
            const SizedBox(height: 8),
            Text(lawyer.bio!),
          ],
          const SizedBox(height: 24),
          SectionTitle(l10n.practiceInfo),
          const SizedBox(height: 4),
          _InfoRow(l10n.barAssociation, lawyer.barAssociation),
          _InfoRow(l10n.lawFirm, lawyer.lawFirm),
          _InfoRow(l10n.province, lawyer.province),
          _InfoRow(
            l10n.experience,
            lawyer.yearsOfExperience == null
                ? null
                : l10n.yearsValue(lawyer.yearsOfExperience!),
          ),
          _InfoRow(
            l10n.memberSince,
            lawyer.memberSince == null ? null : formatDate(lawyer.memberSince!),
          ),
          const SizedBox(height: 8),
          _Note(icon: Icons.verified_outlined, text: l10n.verifiedNote),
          if (lawyer.practiceAreas.isNotEmpty) ...[
            const SizedBox(height: 24),
            SectionTitle(l10n.practiceAreas),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final area in lawyer.practiceAreas)
                  Chip(label: Text(area.label(language))),
              ],
            ),
          ],
          const SizedBox(height: 24),
          SectionTitle(l10n.services),
          const SizedBox(height: 8),
          if (lawyer.services.isEmpty)
            Text(l10n.servicesEmpty, style: muted)
          else
            for (final service in lawyer.services) ...[
              _ServiceCard(service: service),
              const SizedBox(height: 10),
            ],
          if (work.isNotEmpty) ...[
            const SizedBox(height: 14),
            SectionTitle(l10n.work),
            const SizedBox(height: 4),
            for (final entry in work) _ExperienceTile(entry),
          ],
          if (education.isNotEmpty) ...[
            const SizedBox(height: 14),
            SectionTitle(l10n.education),
            const SizedBox(height: 4),
            for (final entry in education) _ExperienceTile(entry),
          ],
          const SizedBox(height: 24),
          LawyerReviewsSection(lawyer: lawyer),
        ],
      ),
    );
  }
}

class _InfoRow extends StatelessWidget {
  const _InfoRow(this.label, this.value);

  final String label;
  final String? value;

  @override
  Widget build(BuildContext context) {
    if (value == null || value!.isEmpty) return const SizedBox.shrink();
    final theme = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 130,
            child: Text(
              label,
              style: theme.textTheme.bodyMedium?.copyWith(
                color: theme.colorScheme.onSurfaceVariant,
              ),
            ),
          ),
          Expanded(child: Text(value!)),
        ],
      ),
    );
  }
}

class _Note extends StatelessWidget {
  const _Note({required this.icon, required this.text});

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: scheme.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 20, color: scheme.primary),
          const SizedBox(width: 8),
          Expanded(
            child: Text(text, style: Theme.of(context).textTheme.bodySmall),
          ),
        ],
      ),
    );
  }
}

class _ServiceCard extends StatelessWidget {
  const _ServiceCard({required this.service});

  final LawyerService service;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final muted = theme.textTheme.bodySmall?.copyWith(
      color: theme.colorScheme.onSurfaceVariant,
    );
    return Card.outlined(
      margin: EdgeInsets.zero,
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Text(
                    service.name,
                    style: theme.textTheme.titleSmall?.copyWith(
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Text(
                  formatVnd(service.price, l10n.localeName),
                  style: theme.textTheme.titleSmall?.copyWith(
                    color: theme.colorScheme.primary,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 4),
            Text(
              [
                service.practiceArea.label(l10n.localeName),
                l10n.minutes(service.durationMinutes),
                service.allowsCall
                    ? l10n.channelChatAndCall
                    : l10n.channelChatOnly,
              ].join(' · '),
              style: muted,
            ),
            if (service.description?.isNotEmpty ?? false) ...[
              const SizedBox(height: 8),
              Text(service.description!, style: theme.textTheme.bodySmall),
            ],
            if (service.allowInstant) ...[
              const SizedBox(height: 8),
              Row(
                children: [
                  const Icon(Icons.bolt, size: 16, color: Color(0xFF16A34A)),
                  const SizedBox(width: 4),
                  Text(
                    l10n.instantBadge,
                    style: theme.textTheme.labelMedium?.copyWith(
                      color: const Color(0xFF16A34A),
                    ),
                  ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _ExperienceTile extends StatelessWidget {
  const _ExperienceTile(this.entry);

  final LawyerExperience entry;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final from = formatMonthYear(entry.fromDate);
    final to = entry.toDate == null
        ? l10n.present
        : formatMonthYear(entry.toDate);
    return ListTile(
      contentPadding: EdgeInsets.zero,
      leading: Icon(
        entry.type == ExperienceType.work
            ? Icons.work_outline
            : Icons.school_outlined,
      ),
      title: Text(entry.title),
      subtitle: Text(
        [
          entry.organization,
          if (entry.address?.isNotEmpty ?? false) entry.address!,
          if (from.isNotEmpty) '$from – $to',
        ].join('\n'),
        style: theme.textTheme.bodySmall,
      ),
    );
  }
}

// Booking on the app comes with the next layer; until then the button says
// so instead of sending people to a dead end.
class _BookingBar extends StatelessWidget {
  const _BookingBar({required this.lawyer});

  final LawyerProfile lawyer;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    return Material(
      elevation: 8,
      color: theme.colorScheme.surface,
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
          child: Row(
            children: [
              if (lawyer.priceFrom != null)
                Expanded(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        l10n.priceFromLabel,
                        style: theme.textTheme.bodySmall,
                      ),
                      Text(
                        formatVnd(lawyer.priceFrom!, l10n.localeName),
                        style: theme.textTheme.titleMedium?.copyWith(
                          color: theme.colorScheme.primary,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ],
                  ),
                )
              else
                const Spacer(),
              FilledButton.icon(
                key: const Key('profile.book'),
                style: FilledButton.styleFrom(minimumSize: const Size(0, 48)),
                onPressed: () => ScaffoldMessenger.of(context)
                  ..hideCurrentSnackBar()
                  ..showSnackBar(
                    SnackBar(content: Text(l10n.bookingComingSoon)),
                  ),
                icon: const Icon(Icons.event_available),
                label: Text(l10n.bookConsultation),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
