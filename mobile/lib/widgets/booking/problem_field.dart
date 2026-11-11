import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/booking.dart';
import '../../theme/tokens/colors.dart';
import '../ui/app_text_field.dart';

// The client's description of the issue, at most
// BookingPrefill.maxProblemLength characters. Owns its text controller and
// follows `value` when it changes from outside (a prefill, cleared after
// booking).
class ProblemField extends StatefulWidget {
  const ProblemField({super.key, required this.value, required this.onChanged});

  final String value;
  final ValueChanged<String> onChanged;

  @override
  State<ProblemField> createState() => _ProblemFieldState();
}

class _ProblemFieldState extends State<ProblemField> {
  late final _controller = TextEditingController(text: widget.value);

  @override
  void didUpdateWidget(ProblemField old) {
    super.didUpdateWidget(old);
    if (widget.value != _controller.text) _controller.text = widget.value;
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        AppTextField(
          controller: _controller,
          fieldKey: const Key('booking.problem'),
          label: l10n.bookingProblemLabel,
          hint: l10n.bookingProblemHint,
          required: true,
          maxLines: 5,
          clearable: false,
          keyboardType: TextInputType.multiline,
          textInputAction: TextInputAction.newline,
          textCapitalization: TextCapitalization.sentences,
          onChanged: widget.onChanged,
        ),
        const SizedBox(height: 4),
        Text(
          '${widget.value.length}/${BookingPrefill.maxProblemLength}',
          style: Theme.of(context).textTheme.bodySmall
              ?.copyWith(color: context.palette.textSecondary),
        ),
      ],
    );
  }
}
