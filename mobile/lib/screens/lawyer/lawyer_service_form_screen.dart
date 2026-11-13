import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer_service.dart';
import '../../services/core/api_exception.dart';
import '../../state/lawyer_service_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../../widgets/lawyer/switch_row.dart';
import '../../widgets/layout/detail_scaffold.dart';
import '../../widgets/layout/form_scaffold.dart';
import '../../widgets/ui/app_button.dart';
import '../../widgets/ui/app_chip.dart';
import '../../widgets/ui/app_text_field.dart';
import '../../widgets/ui/form_banner.dart';
import '../../widgets/ui/state_views.dart';

// Same limits as the backend's service DTO.
const _maxNameLength = 150;
const _maxDescriptionLength = 1000;

// Adds a service (serviceId null) or edits one of the lawyer's, as the
// web's LawyerServiceDialog: name, practice area, whether a call is on
// offer, price (with what the lawyer keeps), duration on the step grid,
// how clients book, description.
class LawyerServiceFormScreen extends ConsumerWidget {
  const LawyerServiceFormScreen({super.key, this.serviceId});

  final int? serviceId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final title = serviceId == null
        ? l10n.lawyerServiceAddTitle
        : l10n.lawyerServiceEditTitle;
    final services = ref.watch(myServicesProvider);
    final data = services.value;
    if (data == null) {
      return DetailScaffold(
        title: title,
        body: services.hasError
            ? ErrorState(
                error: services.error,
                fallback: l10n.lawyerServicesLoadError,
                onRetry: () => ref.invalidate(myServicesProvider),
              )
            : const LoadingView(),
      );
    }
    final service = serviceId == null ? null : data.byId(serviceId!);
    if (serviceId != null && service == null) {
      return DetailScaffold(
        title: title,
        body: EmptyState(
          icon: Icons.design_services_outlined,
          title: l10n.lawyerServiceNotFound,
        ),
      );
    }
    return _ServiceForm(title: title, data: data, service: service);
  }
}

class _ServiceForm extends ConsumerStatefulWidget {
  const _ServiceForm({
    required this.title,
    required this.data,
    required this.service,
  });

  final String title;
  final MyServices data;
  final MyLawyerService? service;

  @override
  ConsumerState<_ServiceForm> createState() => _ServiceFormState();
}

class _ServiceFormState extends ConsumerState<_ServiceForm> {
  late final TextEditingController _name;
  late final TextEditingController _price;
  late final TextEditingController _description;
  int? _areaId;
  late bool _allowsCall;
  late int _duration;
  late bool _allowScheduled;
  late bool _allowInstant;
  var _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    final s = widget.service;
    final areas = widget.data.practiceAreas;
    _name = TextEditingController(text: s?.name ?? '');
    _price = TextEditingController(text: s == null ? '' : '${s.price}');
    _description = TextEditingController(text: s?.description ?? '');
    _areaId =
        s?.practiceArea.id ?? (areas.length == 1 ? areas.single.id : null);
    _allowsCall = s?.allowsCall ?? false;
    _duration = s?.durationMinutes ?? widget.data.rules.slotStepMinutes * 2;
    _allowScheduled = s?.allowScheduled ?? true;
    _allowInstant = s?.allowInstant ?? false;
  }

  @override
  void dispose() {
    _name.dispose();
    _price.dispose();
    _description.dispose();
    super.dispose();
  }

  // The digits typed, or null while empty.
  int? get _priceValue {
    final digits = _price.text.replaceAll(RegExp(r'\D'), '');
    return digits.isEmpty ? null : int.tryParse(digits);
  }

  static String _limit(String text, int max) =>
      text.length > max ? text.substring(0, max) : text;

  Future<void> _save() async {
    final l10n = AppLocalizations.of(context);
    final rules = widget.data.rules;
    final name = _limit(_name.text.trim(), _maxNameLength);
    final price = _priceValue;
    final money = l10n.localeName;
    String? error;
    if (name.isEmpty || _areaId == null || price == null) {
      error = l10n.lawyerServiceRequired;
    } else if (!_allowScheduled && !_allowInstant) {
      error = l10n.lawyerServiceModeError;
    } else if (!rules.priceInRange(price)) {
      error = l10n.lawyerServicePriceError(
        formatVnd(rules.minServicePrice, money),
        formatVnd(rules.maxServicePrice, money),
      );
    }
    if (error != null) {
      setState(() => _error = error);
      return;
    }
    final description = _limit(_description.text.trim(), _maxDescriptionLength);
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await ref
          .read(myServicesProvider.notifier)
          .save(
            widget.service?.id,
            LawyerServiceInput(
              practiceAreaId: _areaId!,
              name: name,
              description: description.isEmpty ? null : description,
              allowsCall: _allowsCall,
              durationMinutes: _duration,
              price: price!,
              allowScheduled: _allowScheduled,
              allowInstant: _allowInstant,
            ),
          );
      if (mounted) Navigator.pop(context);
    } on ApiException catch (caught) {
      if (mounted) {
        setState(() {
          _saving = false;
          _error = caught.message ?? l10n.lawyerServiceSaveError;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final rules = widget.data.rules;
    final money = l10n.localeName;
    final price = _priceValue;
    Widget label(String text) => Padding(
      padding: const EdgeInsets.only(bottom: Space.xs),
      child: Text(text, style: theme.textTheme.titleSmall),
    );
    return FormScaffold(
      title: widget.title,
      subheading: l10n.lawyerServiceFormHint,
      // The error sits right above the button the lawyer just pressed,
      // not at the top of a scrolled form.
      submit: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (_error != null) ...[
            FormBanner.error(_error!, key: const Key('serviceForm.error')),
            const SizedBox(height: Space.xs),
          ],
          AppButton(
            key: const Key('serviceForm.save'),
            label: l10n.lawyerServiceSave,
            variant: AppButtonVariant.brand,
            loading: _saving,
            onPressed: _save,
          ),
        ],
      ),
      children: [
        AppTextField(
          controller: _name,
          fieldKey: const Key('serviceForm.name'),
          label: l10n.lawyerServiceName,
          hint: l10n.lawyerServiceNameHint,
          required: true,
          textCapitalization: TextCapitalization.sentences,
        ),
        const SizedBox(height: Space.lg),
        label(l10n.lawyerServiceArea),
        Wrap(
          spacing: Space.xs,
          runSpacing: Space.xs,
          children: [
            for (final area in widget.data.practiceAreas)
              AppChip(
                key: Key('serviceForm.area.${area.id}'),
                label: area.label(money),
                selected: _areaId == area.id,
                onTap: () => setState(() => _areaId = area.id),
              ),
          ],
        ),
        const SizedBox(height: Space.lg),
        label(l10n.lawyerServiceChannel),
        SwitchRow(
          icon: Icons.call_outlined,
          label: l10n.lawyerServiceCall,
          hint: l10n.lawyerServiceCallHint,
          value: _allowsCall,
          switchKey: const Key('serviceForm.call'),
          onChanged: (value) => setState(() => _allowsCall = value),
        ),
        const SizedBox(height: Space.lg),
        AppTextField(
          controller: _price,
          fieldKey: const Key('serviceForm.price'),
          label: l10n.lawyerServicePrice,
          required: true,
          keyboardType: TextInputType.number,
          onChanged: (_) => setState(() {}),
        ),
        const SizedBox(height: Space.xxs),
        Text(
          price != null && price > 0
              ? l10n.lawyerServiceEarningHint(
                  formatVnd(rules.earning(price), money),
                  '${rules.platformFeePercent}',
                )
              : l10n.lawyerServicePriceHint(
                  formatVnd(rules.minServicePrice, money),
                  formatVnd(rules.maxServicePrice, money),
                ),
          key: const Key('serviceForm.priceHint'),
          style: theme.textTheme.bodySmall,
        ),
        const SizedBox(height: Space.lg),
        label(l10n.lawyerServiceDuration),
        Wrap(
          spacing: Space.xs,
          runSpacing: Space.xs,
          children: [
            for (final minutes in rules.durations(
              current: widget.service?.durationMinutes,
            ))
              AppChip(
                key: Key('serviceForm.duration.$minutes'),
                label: l10n.minutes(minutes),
                selected: _duration == minutes,
                onTap: () => setState(() => _duration = minutes),
              ),
          ],
        ),
        const SizedBox(height: Space.lg),
        label(l10n.lawyerServiceModes),
        SwitchRow(
          icon: Icons.calendar_month_outlined,
          label: l10n.lawyerServiceScheduled,
          hint: l10n.lawyerServiceScheduledHint,
          value: _allowScheduled,
          switchKey: const Key('serviceForm.scheduled'),
          onChanged: (value) => setState(() => _allowScheduled = value),
        ),
        const SizedBox(height: Space.xs),
        SwitchRow(
          icon: Icons.bolt_rounded,
          label: l10n.lawyerServiceInstant,
          hint: l10n.lawyerServiceInstantHint,
          value: _allowInstant,
          switchKey: const Key('serviceForm.instant'),
          onChanged: (value) => setState(() => _allowInstant = value),
        ),
        const SizedBox(height: Space.lg),
        AppTextField(
          controller: _description,
          fieldKey: const Key('serviceForm.description'),
          label: l10n.lawyerServiceDescription,
          hint: l10n.lawyerServiceDescriptionHint,
          maxLines: 4,
          keyboardType: TextInputType.multiline,
          textInputAction: TextInputAction.newline,
          textCapitalization: TextCapitalization.sentences,
        ),
      ],
    );
  }
}
