import 'package:flutter/material.dart';

import '../../theme/tokens/dimens.dart';
import '../ui/app_avatar.dart';
import '../ui/circle_icon_button.dart';

// Tammi's home top row on the red: the user's round avatar (or a sign-in
// button), a pill search that opens the lawyer search, the bell.
class HomeTopBar extends StatelessWidget {
  const HomeTopBar({
    super.key,
    required this.searchHint,
    required this.onSearch,
    required this.onAvatar,
    this.userName,
    this.avatarUrl,
    this.unread = 0,
    this.onBell,
    this.unreadMessages = 0,
    this.onMessages,
  });

  // Null when signed out: a person icon instead of initials.
  final String? userName;
  // The signed-in user's photo, when they have one.
  final String? avatarUrl;
  final String searchHint;
  final VoidCallback onSearch;
  final VoidCallback onAvatar;
  final int unread;
  final VoidCallback? onBell;
  // The inbox, with its unread count (mobile-app.md §8.4: messages open
  // from the header, the tabs stay as they are).
  final int unreadMessages;
  final VoidCallback? onMessages;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Row(
      children: [
        GestureDetector(
          key: const Key('home.avatar'),
          onTap: onAvatar,
          child: Container(
            padding: const EdgeInsets.all(2),
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              border: Border.all(color: Colors.white.withValues(alpha: 0.6)),
            ),
            child: userName == null
                ? const CircleAvatar(
                    radius: 21,
                    backgroundColor: Colors.white24,
                    child: Icon(
                      Icons.person_outline_rounded,
                      color: Colors.white,
                    ),
                  )
                : AppAvatar(name: userName!, imageUrl: avatarUrl, size: 42),
          ),
        ),
        const SizedBox(width: Space.sm),
        Expanded(
          child: Material(
            color: Colors.white.withValues(alpha: 0.92),
            shape: const StadiumBorder(),
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              key: const Key('home.search'),
              onTap: onSearch,
              child: SizedBox(
                height: 46,
                child: Row(
                  children: [
                    const SizedBox(width: Space.md),
                    Icon(
                      Icons.auto_awesome,
                      color: theme.colorScheme.primary,
                      size: 20,
                    ),
                    const SizedBox(width: Space.xs),
                    Expanded(
                      child: Text(
                        searchHint,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: theme.textTheme.bodyMedium?.copyWith(
                          color: theme.colorScheme.onSurfaceVariant,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
        if (onMessages != null) ...[
          const SizedBox(width: Space.sm),
          CircleIconButton(
            key: const Key('home.messages'),
            icon: Icons.chat_bubble_outline_rounded,
            tone: CircleIconTone.light,
            badge: unreadMessages,
            onPressed: onMessages,
          ),
        ],
        if (onBell != null) ...[
          const SizedBox(width: Space.sm),
          CircleIconButton(
            key: const Key('home.bell'),
            icon: Icons.notifications_none_rounded,
            tone: CircleIconTone.light,
            badge: unread,
            onPressed: onBell,
          ),
        ],
      ],
    );
  }
}
