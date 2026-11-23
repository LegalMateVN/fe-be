import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/legal.dart';
import '../../router/routes.dart';
import '../../theme/tokens/colors.dart';
import 'legal_labels.dart';

// "I have read and agree to the Terms of Use and the Privacy Policy" (and,
// for a lawyer, the Rules for Lawyers) on the sign-up form, as the web's
// RegisterForm. Never ticked in advance: consent has to be the person's own
// act (Luật Bảo vệ dữ liệu cá nhân 91/2025, Điều 9). Each name opens the
// document over the form, which keeps what was typed. The names are text
// spans, not widgets, so a long one wraps with the sentence instead of
// jumping whole to the next line.
class TermsAgreementField extends StatefulWidget {
  const TermsAgreementField({
    super.key,
    required this.value,
    required this.onChanged,
    required this.forLawyer,
    this.enabled = true,
  });

  final bool value;
  final ValueChanged<bool> onChanged;
  final bool forLawyer;
  final bool enabled;

  @override
  State<TermsAgreementField> createState() => _TermsAgreementFieldState();
}

class _TermsAgreementFieldState extends State<TermsAgreementField> {
  final _taps = <LegalSlug, TapGestureRecognizer>{};

  TapGestureRecognizer _tapFor(LegalSlug slug) => _taps.putIfAbsent(
    slug,
    () =>
        TapGestureRecognizer()
          ..onTap = () => context.push(Routes.legalDocument(slug.value)),
  );

  @override
  void dispose() {
    for (final tap in _taps.values) {
      tap.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final p = context.palette;
    final textStyle = theme.textTheme.bodySmall?.copyWith(
      color: p.textSecondary,
      height: 1.45,
    );
    final linkStyle = textStyle?.copyWith(
      color: p.brand,
      fontWeight: FontWeight.w600,
    );
    final slugs = [
      LegalSlug.termsOfUse,
      LegalSlug.privacyPolicy,
      if (widget.forLawyer) LegalSlug.lawyerTerms,
    ];

    // "A and B", or "A, B and C".
    final spans = <InlineSpan>[TextSpan(text: '${l10n.legalAgreePrefix} ')];
    for (var i = 0; i < slugs.length; i++) {
      if (i > 0) {
        spans.add(
          TextSpan(text: i == slugs.length - 1 ? ' ${l10n.legalAnd} ' : ', '),
        );
      }
      spans.add(
        TextSpan(
          text: legalTitle(l10n, slugs[i]),
          style: linkStyle,
          recognizer: _tapFor(slugs[i]),
        ),
      );
    }
    spans.add(const TextSpan(text: '.'));

    return FormField<bool>(
      initialValue: widget.value,
      validator: (_) => widget.value ? null : l10n.legalRequired,
      builder: (field) => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SizedBox.square(
                dimension: 32,
                child: Checkbox(
                  key: const Key('register.acceptTerms'),
                  value: widget.value,
                  onChanged: widget.enabled
                      ? (checked) {
                          widget.onChanged(checked ?? false);
                          field.didChange(checked ?? false);
                        }
                      : null,
                  materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  visualDensity: VisualDensity.compact,
                ),
              ),
              const SizedBox(width: 4),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.only(top: 7),
                  child: Text.rich(
                    TextSpan(children: spans),
                    key: const Key('register.acceptTermsText'),
                    style: textStyle,
                  ),
                ),
              ),
            ],
          ),
          if (field.hasError)
            Padding(
              padding: const EdgeInsets.only(left: 36, top: 2),
              child: Text(
                field.errorText!,
                key: const Key('register.acceptTermsError'),
                style: theme.textTheme.bodySmall?.copyWith(
                  color: theme.colorScheme.error,
                ),
              ),
            ),
        ],
      ),
    );
  }
}
