import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/auth_user.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/app_avatar.dart';
import '../ui/app_button.dart';
import '../ui/app_card.dart';
import '../ui/status_pill.dart';
import '../ui/verified_badge.dart';

// Tammi's profile card: the avatar rising out of the top, "edit", the name
// in capitals with the check, contact line, role, and a red call to action.
class ProfileCard extends StatelessWidget {
  const ProfileCard({
    super.key,
    required this.user,
    required this.onEdit,
    this.actionLabel,
    this.actionIcon,
    this.onAction,
  });

  final AuthUser user;
  final VoidCallback onEdit;
  final String? actionLabel;
  final IconData? actionIcon;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    return Stack(
      clipBehavior: Clip.none,
      children: [
        Padding(
          padding: const EdgeInsets.only(top: 48),
          child: AppCard(
            bordered: false,
            shadow: true,
            padding: const EdgeInsets.fromLTRB(
              Space.lg,
              52,
              Space.lg,
              Space.lg,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                InkWell(
                  onTap: onEdit,
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        l10n.editProfile,
                        style: theme.textTheme.labelLarge?.copyWith(
                          color: p.info,
                        ),
                      ),
                      const SizedBox(width: 4),
                      Icon(Icons.edit_rounded, size: 16, color: p.info),
                    ],
                  ),
                ),
                const SizedBox(height: Space.sm),
                Row(
                  children: [
                    Flexible(
                      child: Text(
                        user.name.toUpperCase(),
                        key: const Key('account.name'),
                        style: theme.textTheme.titleLarge,
                      ),
                    ),
                    const SizedBox(width: 6),
                    const VerifiedBadge(size: 22),
                  ],
                ),
                const SizedBox(height: 2),
                Text(user.email, style: theme.textTheme.bodyMedium),
                if (user.phone?.isNotEmpty ?? false)
                  Text(user.phone!, style: theme.textTheme.bodySmall),
                const SizedBox(height: Space.sm),
                StatusPill(
                  label: user.role == UserRole.lawyer
                      ? l10n.roleLawyer
                      : l10n.roleClient,
                  tone: StatusTone.brand,
                ),
                if (actionLabel != null) ...[
                  const SizedBox(height: Space.md),
                  AppButton(
                    label: actionLabel!,
                    icon: actionIcon,
                    variant: AppButtonVariant.brand,
                    onPressed: onAction,
                  ),
                ],
              ],
            ),
          ),
        ),
        Positioned(
          left: Space.lg,
          top: 0,
          child: Container(
            padding: const EdgeInsets.all(3),
            decoration: BoxDecoration(color: p.surface, shape: BoxShape.circle),
            child: AppAvatar(
              name: user.name,
              imageUrl: user.avatarUrl,
              size: 92,
              solid: true,
              viewable: true,
            ),
          ),
        ),
      ],
    );
  }
}
