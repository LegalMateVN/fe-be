import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer.dart';
import '../../services/core/api_exception.dart';
import '../../state/lawyer_area_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/app_card.dart';

// "Sẵn sàng tư vấn ngay", the web's availability-toggle.tsx. Disabled while
// the lawyer is offline (no device connected yet), with why. Hidden until
// the status is known.
class AvailableNowCard extends ConsumerStatefulWidget {
  const AvailableNowCard({super.key});

  @override
  ConsumerState<AvailableNowCard> createState() => _AvailableNowCardState();
}

class _AvailableNowCardState extends ConsumerState<AvailableNowCard> {
  var _saving = false;
  var _failed = false;

  Future<void> _change(bool next) async {
    setState(() {
      _saving = true;
      _failed = false;
    });
    try {
      await ref.read(availableNowProvider.notifier).set(next);
    } on ApiException {
      if (mounted) setState(() => _failed = true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final status = ref.watch(availableNowProvider).value;
    if (status == null) return const SizedBox.shrink();
    final offline = status == AvailabilityStatus.offline;
    return AppCard(
      key: const Key('lawyer.availableNow'),
      bordered: false,
      shadow: true,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: p.success.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(Radii.sm),
            ),
            child: Icon(Icons.bolt_rounded, color: p.success, size: 24),
          ),
          const SizedBox(width: Space.sm),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  l10n.lawyerAvailableNow,
                  style: theme.textTheme.titleSmall,
                ),
                const SizedBox(height: 2),
                Text(
                  offline
                      ? l10n.lawyerAvailableNowOffline
                      : l10n.lawyerAvailableNowHint,
                  style: theme.textTheme.bodySmall,
                ),
                if (_failed) ...[
                  const SizedBox(height: 4),
                  Text(
                    l10n.lawyerAvailableNowFailed,
                    style: theme.textTheme.bodySmall?.copyWith(color: p.brand),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(width: Space.xs),
          Switch.adaptive(
            key: const Key('lawyer.availableNow.switch'),
            value: status == AvailabilityStatus.availableNow,
            activeTrackColor: p.success,
            onChanged: _saving || offline ? null : _change,
          ),
        ],
      ),
    );
  }
}
