import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';

// The input of the design (mobile-app.md §4.1, 7): a rounded block with the
// label inside on top, a red "*" for required fields, a clear button while
// there is text, and an optional trailing action (show/hide password).
class AppTextField extends StatefulWidget {
  const AppTextField({
    super.key,
    required this.controller,
    required this.label,
    this.hint,
    this.required = false,
    this.validator,
    this.keyboardType,
    this.textInputAction = TextInputAction.next,
    this.onSubmitted,
    this.onChanged,
    this.onTap,
    this.autofillHints,
    this.obscureText = false,
    this.readOnly = false,
    this.clearable = true,
    this.trailing,
    this.maxLines = 1,
    this.textCapitalization = TextCapitalization.none,
    this.fieldKey,
  });

  final TextEditingController controller;
  final String label;
  final String? hint;
  final bool required;
  final FormFieldValidator<String>? validator;
  final TextInputType? keyboardType;
  final TextInputAction textInputAction;
  final ValueChanged<String>? onSubmitted;
  final ValueChanged<String>? onChanged;
  final VoidCallback? onTap;
  final Iterable<String>? autofillHints;
  final bool obscureText;
  final bool readOnly;
  final bool clearable;
  final Widget? trailing;
  final int maxLines;
  final TextCapitalization textCapitalization;
  // Key of the inner text field, for tests that type into it.
  final Key? fieldKey;

  @override
  State<AppTextField> createState() => _AppTextFieldState();
}

class _AppTextFieldState extends State<AppTextField> {
  final _focus = FocusNode();

  @override
  void initState() {
    super.initState();
    widget.controller.addListener(_refresh);
    _focus.addListener(_refresh);
  }

  @override
  void didUpdateWidget(AppTextField old) {
    super.didUpdateWidget(old);
    if (old.controller != widget.controller) {
      old.controller.removeListener(_refresh);
      widget.controller.addListener(_refresh);
    }
  }

  @override
  void dispose() {
    widget.controller.removeListener(_refresh);
    _focus.dispose();
    super.dispose();
  }

  void _refresh() => setState(() {});

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final theme = Theme.of(context);
    final showClear =
        widget.clearable &&
        !widget.readOnly &&
        widget.controller.text.isNotEmpty &&
        _focus.hasFocus;

    return FormField<String>(
      initialValue: widget.controller.text,
      validator: (_) => widget.validator?.call(widget.controller.text),
      builder: (field) {
        final error = field.errorText;
        final borderColor = error != null
            ? p.brand
            : _focus.hasFocus
            ? p.textPrimary
            : p.border;
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            GestureDetector(
              behavior: HitTestBehavior.translucent,
              onTap: widget.readOnly ? widget.onTap : _focus.requestFocus,
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 150),
                constraints: const BoxConstraints(minHeight: Sizes.field),
                padding: const EdgeInsets.fromLTRB(
                  Space.md,
                  Space.xs,
                  Space.xs,
                  Space.xs,
                ),
                decoration: BoxDecoration(
                  color: p.surface,
                  borderRadius: Radii.field,
                  border: Border.all(color: borderColor),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text.rich(
                            TextSpan(
                              text: widget.label,
                              children: [
                                if (widget.required)
                                  TextSpan(
                                    text: ' *',
                                    style: TextStyle(color: p.brand),
                                  ),
                              ],
                            ),
                            style: theme.textTheme.labelSmall,
                          ),
                          TextField(
                            key: widget.fieldKey,
                            controller: widget.controller,
                            focusNode: _focus,
                            keyboardType: widget.keyboardType,
                            textInputAction: widget.textInputAction,
                            onSubmitted: widget.onSubmitted,
                            onTap: widget.onTap,
                            onChanged: (value) {
                              field.didChange(value);
                              widget.onChanged?.call(value);
                            },
                            autofillHints: widget.autofillHints,
                            obscureText: widget.obscureText,
                            readOnly: widget.readOnly,
                            maxLines: widget.obscureText ? 1 : widget.maxLines,
                            minLines: 1,
                            textCapitalization: widget.textCapitalization,
                            style: theme.textTheme.bodyLarge,
                            decoration: InputDecoration(
                              isDense: true,
                              hintText: widget.hint,
                              hintStyle: theme.textTheme.bodyLarge?.copyWith(
                                color: p.textSecondary.withValues(alpha: 0.6),
                              ),
                              border: InputBorder.none,
                              contentPadding: const EdgeInsets.only(top: 4),
                            ),
                          ),
                        ],
                      ),
                    ),
                    if (showClear)
                      _ClearButton(
                        onPressed: () {
                          widget.controller.clear();
                          field.didChange('');
                          widget.onChanged?.call('');
                        },
                      ),
                    ?widget.trailing,
                  ],
                ),
              ),
            ),
            if (error != null)
              Padding(
                padding: const EdgeInsets.fromLTRB(Space.md, 6, Space.md, 0),
                child: Text(
                  error,
                  style: theme.textTheme.bodySmall?.copyWith(color: p.brand),
                ),
              ),
          ],
        );
      },
    );
  }
}

class _ClearButton extends StatelessWidget {
  const _ClearButton({required this.onPressed});

  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return IconButton(
      tooltip: MaterialLocalizations.of(context).deleteButtonTooltip,
      onPressed: onPressed,
      icon: Container(
        padding: const EdgeInsets.all(5),
        decoration: BoxDecoration(
          color: p.surfaceMuted,
          shape: BoxShape.circle,
        ),
        child: Icon(Icons.close_rounded, size: 16, color: p.textSecondary),
      ),
    );
  }
}
