import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../router/routes.dart';
import '../../state/messaging_state.dart';
import '../../state/realtime_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../layout/list_page_scaffold.dart';
import '../ui/app_search_bar.dart';
import '../ui/state_views.dart';
import 'party_avatar.dart';
import 'thread_tile.dart';

// The inbox (the web's MessengerThreads): a search over names, then every
// conversation, newest spoken first. Pull down to sync now.
class InboxView extends ConsumerStatefulWidget {
  const InboxView({super.key});

  @override
  ConsumerState<InboxView> createState() => _InboxViewState();
}

class _InboxViewState extends ConsumerState<InboxView> {
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final inbox = ref.watch(inboxProvider);
    final needle = stripDiacritics(_query.trim().toLowerCase());
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(
            Space.page,
            Space.xs,
            Space.page,
            Space.xs,
          ),
          child: AppSearchBar(
            key: const Key('inbox.search'),
            hint: l10n.chatSearchPeople,
            onChanged: (value) => setState(() => _query = value),
          ),
        ),
        Expanded(
          child: inbox.when(
            loading: () => const LoadingView(),
            error: (error, _) => ErrorState(
              error: error,
              fallback: l10n.chatLoadError,
              onRetry: () => ref.invalidate(inboxProvider),
            ),
            data: (threads) {
              final shown = needle.isEmpty
                  ? threads
                  : [
                      for (final thread in threads)
                        if (stripDiacritics(
                          partyName(l10n, thread.otherParty).toLowerCase(),
                        ).contains(needle))
                          thread,
                    ];
              return RefreshIndicator(
                onRefresh: () async {
                  ref.read(realtimeProvider.notifier).requestSync();
                  await ref.read(inboxProvider.future);
                },
                child: shown.isEmpty
                    ? ListView(
                        children: [
                          EmptyState(
                            icon: Icons.chat_bubble_outline_rounded,
                            title: threads.isEmpty
                                ? l10n.chatInboxEmpty
                                : l10n.chatNoSearchResults,
                          ),
                        ],
                      )
                    : ListView.builder(
                        key: const Key('inbox.list'),
                        padding: listPadding(context),
                        itemCount: shown.length,
                        itemBuilder: (context, i) => ThreadTile(
                          thread: shown[i],
                          onTap: () => context.push(
                            Routes.conversation(shown[i].conversationSlug),
                          ),
                        ),
                      ),
              );
            },
          ),
        ),
      ],
    );
  }
}
