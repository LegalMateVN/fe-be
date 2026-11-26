import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/consultation.dart';
import '../../router/routes.dart';
import '../../state/lawyer_area_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/booking_slots.dart';
import '../ui/titled_card.dart';

// The overview's "Việc cần làm": requests to answer, running consultations
// waiting for their outcome, what's accepted and the next one. Each line
// opens the bookings tab on the right filter, the next one its page.
class LawyerTodoCard extends ConsumerWidget {
  const LawyerTodoCard({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final todo = ref.watch(lawyerTodoProvider);
    void openTab(LawyerConsultationTab tab) {
      ref.read(lawyerConsultationsTabProvider.notifier).select(tab);
      context.go(Routes.lawyerConsultations);
    }

    final value = todo.value;
    final Widget body;
    if (value == null) {
      body = Text(
        todo.hasError ? l10n.lawyerTodoLoadError : '…',
        style: theme.textTheme.bodySmall,
      );
    } else if (value.isEmpty) {
      body = Row(
        children: [
          Icon(Icons.check_circle_outline_rounded, color: p.success, size: 20),
          const SizedBox(width: Space.xs),
          Expanded(
            child: Text(
              l10n.lawyerTodoEmpty,
              style: theme.textTheme.bodyMedium,
            ),
          ),
        ],
      );
    } else {
      final next = value.next;
      body = Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (value.requests > 0)
            _TodoLine(
              key: const Key('lawyer.todo.requests'),
              icon: Icons.mark_email_unread_outlined,
              color: p.warning,
              label: l10n.lawyerTodoRequests(value.requests),
              onTap: () => openTab(LawyerConsultationTab.requests),
            ),
          if (value.awaitingOutcome > 0)
            _TodoLine(
              key: const Key('lawyer.todo.outcome'),
              icon: Icons.assignment_outlined,
              color: p.brand,
              label: l10n.lawyerTodoOutcome(value.awaitingOutcome),
              onTap: () => openTab(LawyerConsultationTab.awaitingSummary),
            ),
          if (value.upcoming > 0)
            _TodoLine(
              key: const Key('lawyer.todo.upcoming'),
              icon: Icons.event_available_outlined,
              color: p.info,
              label: l10n.lawyerTodoUpcoming(value.upcoming),
              onTap: () => openTab(LawyerConsultationTab.upcoming),
            ),
          if (next != null)
            _TodoLine(
              key: const Key('lawyer.todo.next'),
              icon: Icons.schedule_rounded,
              color: p.textSecondary,
              label:
                  '${l10n.lawyerTodoNext}: '
                  '${next.client.name ?? l10n.consultationDeletedAccount} · '
                  '${formatConsultationTime(next.startAt, next.endAt, l10n.localeName)}',
              onTap: () => context.push(Routes.lawyerConsultation(next.slug)),
            ),
        ],
      );
    }
    return TitledCard(
      key: const Key('lawyer.todo'),
      title: l10n.lawyerTodoTitle,
      child: body,
    );
  }
}

class _TodoLine extends StatelessWidget {
  const _TodoLine({
    super.key,
    required this.icon,
    required this.color,
    required this.label,
    required this.onTap,
  });

  final IconData icon;
  final Color color;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(Radii.sm),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: Space.xs),
        child: Row(
          children: [
            Icon(icon, color: color, size: 20),
            const SizedBox(width: Space.sm),
            Expanded(
              child: Text(label, style: Theme.of(context).textTheme.bodyMedium),
            ),
            Icon(Icons.chevron_right_rounded, color: p.textSecondary),
          ],
        ),
      ),
    );
  }
}
