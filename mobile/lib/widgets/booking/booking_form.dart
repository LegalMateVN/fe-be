import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/booking.dart';
import '../../models/consultation.dart';
import '../../models/lawyer.dart';
import '../../state/booking_state.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/app_button.dart';
import '../ui/app_segmented.dart';
import 'booking_notice.dart';
import 'booking_rules_card.dart';
import 'booking_step.dart';
import 'booking_summary.dart';
import 'booking_time_step.dart';
import 'problem_field.dart';
import 'service_picker.dart';

// The web's LawyerBookingPanel as a page: mode, service and channel, time
// (scheduled) or the lawyer's readiness (instant), the issue, a summary
// and the platform's rules. "Send" is BookingSubmitBar under it.
class BookingForm extends ConsumerWidget {
  const BookingForm({
    super.key,
    required this.lawyer,
    required this.bookingKey,
    required this.view,
  });

  final LawyerProfile lawyer;
  final BookingKey bookingKey;
  final BookingView view;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final state = ref.watch(bookingProvider(bookingKey));
    final controller = ref.read(bookingProvider(bookingKey).notifier);
    final scheduled = state.mode == ConsultationMode.scheduled;
    final service = view.service;
    const gap = SizedBox(height: Space.md);
    return ListView(
      padding: const EdgeInsets.fromLTRB(
        Space.page,
        Space.md,
        Space.page,
        Space.xl,
      ),
      children: [
        if (!lawyer.isAcceptingRequests) ...[
          BookingNotice(
            message: l10n.bookingNotAccepting,
            tone: NoticeTone.warning,
          ),
          gap,
        ],
        if (state.prefill case final prefill?) ...[
          BookingNotice(
            key: const Key('booking.prefilled'),
            message: prefill.origin == PrefillOrigin.rebook
                ? l10n.bookingPrefilledRebook
                : l10n.bookingPrefilledAssistant,
          ),
          gap,
        ],
        AppSegmented<ConsultationMode>(
          options: [
            SegmentOption(
              ConsultationMode.scheduled,
              l10n.bookingModeScheduled,
              icon: Icons.calendar_month_outlined,
            ),
            SegmentOption(
              ConsultationMode.instant,
              l10n.bookingModeInstant,
              icon: Icons.bolt_rounded,
            ),
          ],
          value: state.mode,
          onChanged: (mode) => controller.setMode(mode, lawyer.services),
        ),
        gap,
        BookingStep(
          number: 1,
          title: l10n.bookingStepService,
          child: view.options.isEmpty
              ? Text(
                  scheduled
                      ? l10n.bookingNoScheduledServices
                      : l10n.bookingNoInstantServices,
                  style: Theme.of(context).textTheme.bodySmall,
                )
              : Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    ServicePicker(
                      options: view.options,
                      selectedId: service?.id,
                      onSelect: controller.selectService,
                    ),
                    // Only worth asking when the service offers both.
                    if (service?.allowsCall ?? false) ...[
                      const SizedBox(height: Space.sm),
                      AppSegmented<bool>(
                        options: [
                          SegmentOption(
                            false,
                            l10n.channelChatOnly,
                            icon: Icons.chat_bubble_outline_rounded,
                          ),
                          SegmentOption(
                            true,
                            l10n.channelChatAndCall,
                            icon: Icons.call_outlined,
                          ),
                        ],
                        value: state.wantsCall,
                        onChanged: controller.setWantsCall,
                      ),
                    ],
                  ],
                ),
        ),
        if (service != null) ...[
          gap,
          if (scheduled)
            BookingStep(
              number: 2,
              title: l10n.bookingStepTime,
              child: BookingTimeStep(bookingKey: bookingKey, view: view),
            )
          else
            BookingNotice(
              key: const Key('booking.instantNotice'),
              message: view.instantReady
                  ? l10n.bookingInstantReady(
                      view.rules?.instantResponseMinutes ?? 2,
                    )
                  : l10n.bookingInstantUnavailable,
              tone: view.instantReady ? NoticeTone.success : NoticeTone.muted,
              action: view.instantReady
                  ? null
                  : AppButton(
                      key: const Key('booking.switchToScheduled'),
                      label: l10n.bookingModeScheduled,
                      variant: AppButtonVariant.ghost,
                      compact: true,
                      expand: false,
                      onPressed: () => controller.setMode(
                        ConsultationMode.scheduled,
                        lawyer.services,
                      ),
                    ),
            ),
          gap,
          BookingStep(
            number: scheduled ? 3 : 2,
            title: l10n.bookingStepProblem,
            child: ProblemField(
              value: state.problem,
              onChanged: controller.setProblem,
            ),
          ),
          gap,
          BookingSummary(
            service: service,
            channel: view.channel,
            instant: !scheduled,
            startAt: view.slot,
          ),
        ],
        if (view.rules case final rules?) ...[
          gap,
          BookingRulesCard(rules: rules),
        ],
      ],
    );
  }
}
