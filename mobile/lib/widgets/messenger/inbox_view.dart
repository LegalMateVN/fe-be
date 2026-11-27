import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../router/routes.dart';
import '../../state/messaging_state.dart';
import '../../state/realtime_state.dart';
import '../../theme/tokens/dimens.dart';
import '../layout/list_page_scaffold.dart';
import '../ui/app_search_bar.dart';
import '../ui/state_views.dart';
import 'thread_tile.dart';
import '../layout/tab_reselect.dart';

// The inbox (the web's MessengerThreads): a search over names, then the
// conversations newest spoken first, a page at a time — the next one loads
// as the list nears its end. The search goes to the server, accents and
// case aside, so it finds threads not loaded yet. Pull down to sync now.
class InboxView extends ConsumerStatefulWidget {
  const InboxView({super.key});

  @override
  ConsumerState<InboxView> createState() => _InboxViewState();
}

class _InboxViewState extends ConsumerState<InboxView> {
  final _scroll = ScrollController();
  final _refreshKey = GlobalKey<RefreshIndicatorState>();
  Timer? _debounce;
  // Whether the list is within 400 px of its end. The next page loads when
  // it comes into that range, like the web's IntersectionObserver — not on
  // every scroll tick inside it, which retried a failed page once per tick.
  bool _nearEnd = false;

  InboxController get _controller => ref.read(inboxProvider.notifier);

  @override
  void initState() {
    super.initState();
    _scroll.addListener(() {
      final nearEnd = _scroll.position.extentAfter < 400;
      if (nearEnd && !_nearEnd) _controller.loadMore();
      _nearEnd = nearEnd;
    });
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _scroll.dispose();
    super.dispose();
  }

  void _onSearchChanged(String text) {
    _debounce?.cancel();
    _debounce = Timer(
      const Duration(milliseconds: 300),
      () => _controller.search(text),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final inbox = ref.watch(inboxProvider);
    // A first page shorter than the screen has no scroll to wait for:
    // check again once it is laid out. Only when the list itself changed
    // (a page arrived): a next page that failed leaves the same threads,
    // and retrying it from here would run once per frame for as long as
    // the list sat at its end — scrolling on tries again instead.
    ref.listen(inboxProvider, (previous, next) {
      if (next.hasMore &&
          !next.loadingMore &&
          !identical(previous?.threads, next.threads)) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (!mounted || !_scroll.hasClients) return;
          if (_scroll.position.extentAfter < 400) _controller.loadMore();
        });
      }
    });
    final threads = inbox.threads;
    // As the lawyer's messages tab.
    return TabReselectListener(
      controller: _scroll,
      refreshKey: _refreshKey,
      onReload: _controller.refresh,
      child: Column(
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
              onChanged: _onSearchChanged,
            ),
          ),
          Expanded(
            child: threads == null
                ? inbox.error != null
                      ? ErrorState(
                          error: inbox.error!,
                          fallback: l10n.chatLoadError,
                          onRetry: _controller.refresh,
                        )
                      : const LoadingView()
                : RefreshIndicator(
                    key: _refreshKey,
                    onRefresh: () async {
                      ref.read(realtimeProvider.notifier).requestSync();
                      await _controller.refresh();
                    },
                    child: threads.isEmpty
                        ? ListView(
                            children: [
                              EmptyState(
                                icon: Icons.chat_bubble_outline_rounded,
                                title: inbox.search.isEmpty
                                    ? l10n.chatInboxEmpty
                                    : l10n.chatNoSearchResults,
                              ),
                            ],
                          )
                        : ListView.builder(
                            key: const Key('inbox.list'),
                            controller: _scroll,
                            // Pull to refresh even when the page fits.
                            physics: const AlwaysScrollableScrollPhysics(),
                            padding: listPadding(context),
                            itemCount: threads.length + (inbox.hasMore ? 1 : 0),
                            itemBuilder: (context, i) {
                              if (i == threads.length) {
                                return const LoadingView(
                                  key: Key('inbox.loadingMore'),
                                  compact: true,
                                );
                              }
                              return ThreadTile(
                                thread: threads[i],
                                onTap: () => context.push(
                                  Routes.conversation(
                                    threads[i].conversationSlug,
                                  ),
                                ),
                              );
                            },
                          ),
                  ),
          ),
        ],
      ),
    );
  }
}
