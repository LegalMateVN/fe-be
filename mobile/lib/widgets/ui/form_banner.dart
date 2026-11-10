import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';

// An error or success line inside a form, with an optional action under it.
class FormBanner extends StatelessWidget {
  const FormBanner.error(this.message, {super.key, this.action})
    : success = false;

  const FormBanner.success(this.message, {super.key, this.action})
    : success = true;

  final String message;
  final bool success;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final color = success ? p.success : p.brand;
    return Container(
      key: Key(success ? 'form.success' : 'form.error'),
      padding: const EdgeInsets.all(Space.sm),
      decoration: BoxDecoration(
        color: success ? p.successSoft : p.brandSoft,
        borderRadius: BorderRadius.circular(Radii.md),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(
                success ? Icons.check_circle_rounded : Icons.error_rounded,
                color: color,
                size: 20,
              ),
              const SizedBox(width: Space.xs),
              Expanded(
                child: Text(
                  message,
                  style: Theme.of(context).textTheme.bodyMedium
                      ?.copyWith(color: p.textPrimary),
                ),
              ),
            ],
          ),
          if (action != null) ...[const SizedBox(height: Space.sm), action!],
        ],
      ),
    );
  }
}
