import 'package:flutter/material.dart';

import '../../theme/tokens/dimens.dart';
import 'app_button.dart';

// A yes/no question with the design's pill buttons. True when confirmed.
Future<bool> showConfirmDialog(
  BuildContext context, {
  required String title,
  required String message,
  required String confirmLabel,
  required String cancelLabel,
  bool destructive = false,
}) async {
  final confirmed = await showDialog<bool>(
    context: context,
    builder: (context) => AlertDialog(
      title: Text(title),
      content: Text(message),
      actionsPadding: const EdgeInsets.fromLTRB(
        Space.lg,
        0,
        Space.lg,
        Space.lg,
      ),
      actions: [
        Row(
          children: [
            Expanded(
              child: AppButton(
                label: cancelLabel,
                variant: AppButtonVariant.outline,
                compact: true,
                onPressed: () => Navigator.pop(context, false),
              ),
            ),
            const SizedBox(width: Space.sm),
            Expanded(
              child: AppButton(
                key: const Key('dialog.confirm'),
                label: confirmLabel,
                variant: destructive
                    ? AppButtonVariant.brand
                    : AppButtonVariant.primary,
                compact: true,
                onPressed: () => Navigator.pop(context, true),
              ),
            ),
          ],
        ),
      ],
    ),
  );
  return confirmed ?? false;
}

// A short message floating over the bottom of the screen.
void showToast(BuildContext context, String message) =>
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(message)));
