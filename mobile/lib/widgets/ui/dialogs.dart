import 'package:flutter/material.dart';

import '../../theme/tokens/dimens.dart';
import 'app_button.dart';
import 'app_text_field.dart';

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

// Asks for one line of text (rename...) in a bottom sheet that rises
// with the keyboard. The text, or null when cancelled.
Future<String?> showTextInputSheet(
  BuildContext context, {
  required String title,
  required String label,
  required String initialValue,
  required String confirmLabel,
  Key? fieldKey,
  Key? confirmKey,
}) => showModalBottomSheet<String>(
  context: context,
  useRootNavigator: true,
  isScrollControlled: true,
  builder: (_) => _TextInputSheet(
    title: title,
    label: label,
    initialValue: initialValue,
    confirmLabel: confirmLabel,
    fieldKey: fieldKey,
    confirmKey: confirmKey,
  ),
);

// Owns its text controller, so it lives as long as the sheet (including
// its closing animation).
class _TextInputSheet extends StatefulWidget {
  const _TextInputSheet({
    required this.title,
    required this.label,
    required this.initialValue,
    required this.confirmLabel,
    this.fieldKey,
    this.confirmKey,
  });

  final String title;
  final String label;
  final String initialValue;
  final String confirmLabel;
  final Key? fieldKey;
  final Key? confirmKey;

  @override
  State<_TextInputSheet> createState() => _TextInputSheetState();
}

class _TextInputSheetState extends State<_TextInputSheet> {
  late final _controller = TextEditingController(text: widget.initialValue);

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsets.fromLTRB(
      Space.page,
      0,
      Space.page,
      Space.md + MediaQuery.viewInsetsOf(context).bottom,
    ),
    child: SafeArea(
      top: false,
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              widget.title,
              style: Theme.of(context).textTheme.headlineSmall,
            ),
            const SizedBox(height: Space.md),
            AppTextField(
              controller: _controller,
              fieldKey: widget.fieldKey,
              label: widget.label,
              textInputAction: TextInputAction.done,
              onSubmitted: (value) => Navigator.pop(context, value),
            ),
            const SizedBox(height: Space.md),
            AppButton(
              key: widget.confirmKey,
              label: widget.confirmLabel,
              onPressed: () => Navigator.pop(context, _controller.text),
            ),
          ],
        ),
      ),
    ),
  );
}
