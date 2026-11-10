import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/validation.dart';

// The live checklist under a new password (mobile-app.md §4.1, 8): each rule
// of the backend's IsStrongPassword turns green as it is met.
class PasswordRules extends StatelessWidget {
  const PasswordRules({super.key, required this.password});

  final String password;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final rules = passwordRuleResults(password);
    return Column(
      key: const Key('password.rules'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (final rule in PasswordRule.values)
          _RuleRow(
            key: Key('rule.${rule.name}.${rules[rule]}'),
            label: _label(l10n, rule),
            met: rules[rule]!,
          ),
      ],
    );
  }

  static String _label(AppLocalizations l10n, PasswordRule rule) =>
      switch (rule) {
        PasswordRule.length => l10n.ruleLength,
        PasswordRule.lowercase => l10n.ruleLowercase,
        PasswordRule.uppercase => l10n.ruleUppercase,
        PasswordRule.digit => l10n.ruleDigit,
        PasswordRule.special => l10n.ruleSpecial,
      };
}

class _RuleRow extends StatelessWidget {
  const _RuleRow({super.key, required this.label, required this.met});

  final String label;
  final bool met;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        children: [
          AnimatedContainer(
            duration: const Duration(milliseconds: 150),
            width: 22,
            height: 22,
            decoration: BoxDecoration(
              color: met ? p.success : p.surfaceMuted,
              shape: BoxShape.circle,
            ),
            child: Icon(
              Icons.check_rounded,
              size: 15,
              color: met ? Colors.white : p.textSecondary,
            ),
          ),
          const SizedBox(width: Space.sm),
          Expanded(
            child: Text(label, style: Theme.of(context).textTheme.bodyMedium),
          ),
        ],
      ),
    );
  }
}
