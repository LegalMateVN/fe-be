import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer_service.dart';
import '../../router/routes.dart';
import '../../services/core/api_exception.dart';
import '../../state/lawyer_service_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../../utils/new_lawyer_fee.dart';
import '../../widgets/booking/booking_notice.dart';
import '../../widgets/lawyer/my_service_tile.dart';
import '../../widgets/layout/detail_scaffold.dart';
import '../../widgets/ui/app_button.dart';
import '../../widgets/ui/circle_icon_button.dart';
import '../../widgets/ui/dialogs.dart';
import '../../widgets/ui/state_views.dart';

// The lawyer's services (mobile-app.md §8.3, step 8b), the web's
// /lawyer/services: the packages clients book, each switched on or off,
// edited or deleted, and the platform's price / duration rules.
class LawyerServicesScreen extends ConsumerStatefulWidget {
  const LawyerServicesScreen({super.key});

  @override
  ConsumerState<LawyerServicesScreen> createState() =>
      _LawyerServicesScreenState();
}

class _LawyerServicesScreenState extends ConsumerState<LawyerServicesScreen> {
  int? _toggling;

  MyServicesController get _controller => ref.read(myServicesProvider.notifier);

  Future<void> _toggle(MyLawyerService service, bool isActive) async {
    final l10n = AppLocalizations.of(context);
    setState(() => _toggling = service.id);
    try {
      await _controller.setActive(service.id, isActive);
    } on ApiException catch (error) {
      // A toast: the list may be scrolled far from its top.
      if (mounted) {
        showToast(context, error.message ?? l10n.lawyerServicesToggleError);
      }
    } finally {
      if (mounted) setState(() => _toggling = null);
    }
  }

  Future<void> _delete(MyLawyerService service) async {
    final l10n = AppLocalizations.of(context);
    final confirmed = await showConfirmDialog(
      context,
      title: l10n.lawyerServiceDeleteTitle,
      message: l10n.lawyerServiceDeleteBody(service.name),
      confirmLabel: l10n.lawyerServiceDeleteConfirm,
      cancelLabel: l10n.cancel,
      destructive: true,
    );
    if (!confirmed || !mounted) return;
    try {
      await _controller.delete(service.id);
    } on ApiException catch (error) {
      // A toast: the list may be scrolled far from its top.
      if (mounted) {
        showToast(context, error.message ?? l10n.lawyerServiceDeleteError);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final services = ref.watch(myServicesProvider);
    final data = services.value;
    final canAdd = data?.canAdd ?? false;
    return DetailScaffold(
      title: l10n.lawyerServicesTitle,
      actions: [
        CircleIconButton(
          key: const Key('services.preview'),
          icon: Icons.visibility_outlined,
          tooltip: l10n.practicePreviewAction,
          onPressed: () => context.push(Routes.lawyerPreview),
        ),
        CircleIconButton(
          key: const Key('services.add'),
          icon: Icons.add_rounded,
          tooltip: l10n.lawyerServicesAdd,
          onPressed: canAdd
              ? () => context.push(Routes.lawyerServiceNew)
              : null,
        ),
      ],
      body: data == null
          ? services.hasError
                ? ErrorState(
                    error: services.error,
                    fallback: l10n.lawyerServicesLoadError,
                    onRetry: () => ref.invalidate(myServicesProvider),
                  )
                : const LoadingView()
          : RefreshIndicator(
              onRefresh: () => ref.refresh(myServicesProvider.future),
              child: ListView(
                key: const Key('services.list'),
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(
                  Space.page,
                  Space.md,
                  Space.page,
                  Space.xl,
                ),
                children: [
                  Text(
                    l10n.lawyerServicesSubtitle,
                    style: Theme.of(context).textTheme.bodyMedium,
                  ),
                  const SizedBox(height: Space.md),
                  if (!data.isListed) ...[
                    BookingNotice(
                      message: l10n.lawyerServicesNotListed,
                      tone: NoticeTone.warning,
                    ),
                    const SizedBox(height: Space.sm),
                  ],
                  if (!canAdd) ...[
                    BookingNotice(
                      key: const Key('services.noAreas'),
                      message: l10n.lawyerServicesNoAreas,
                      tone: NoticeTone.warning,
                    ),
                    const SizedBox(height: Space.sm),
                  ],
                  BookingNotice(
                    message: l10n.lawyerServicesRules(
                      formatVnd(data.rules.minServicePrice, l10n.localeName),
                      formatVnd(data.rules.maxServicePrice, l10n.localeName),
                      data.rules.slotStepMinutes,
                      '${data.rules.platformFeePercent}',
                    ),
                  ),
                  const SizedBox(height: Space.md),
                  if (data.services.isEmpty)
                    EmptyState(
                      icon: Icons.design_services_outlined,
                      title: l10n.lawyerServicesEmpty,
                      action: canAdd
                          ? AppButton(
                              label: l10n.lawyerServicesAdd,
                              icon: Icons.add_rounded,
                              variant: AppButtonVariant.brand,
                              expand: false,
                              onPressed: () =>
                                  context.push(Routes.lawyerServiceNew),
                            )
                          : null,
                    )
                  else
                    for (final service in data.services) ...[
                      MyServiceTile(
                        service: service,
                        youReceive: youReceiveText(
                          l10n,
                          service.price,
                          data.rules,
                        ),
                        busy: _toggling != null,
                        onToggle: (value) => _toggle(service, value),
                        onEdit: () =>
                            context.push(Routes.lawyerServiceEdit(service.id)),
                        onDelete: () => _delete(service),
                      ),
                      const SizedBox(height: Space.sm),
                    ],
                ],
              ),
            ),
    );
  }
}
