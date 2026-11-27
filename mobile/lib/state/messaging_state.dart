import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/conversation.dart';
import '../services/conversation_service.dart';
import '../services/core/api_exception.dart';
import '../services/device_input_service.dart';
import '../utils/uuid.dart';
import 'auth_state.dart';
import 'realtime_state.dart';

// Hùng (mobile-app.md §11): the inbox and the chat rooms (step 6). Every
// provider here refetches on realtimeProvider's syncTick.

final conversationServiceProvider = Provider(
  (ref) => ConversationService(ref.watch(apiClientProvider)),
);

// The unread badge: messages, not threads (GET /conversations/unread-count).
final unreadMessagesProvider = FutureProvider.autoDispose<int>((ref) async {
  if (ref.watch(chatUserIdProvider) == null) return 0;
  ref.watch(syncTickProvider);
  return ref.watch(conversationServiceProvider).unreadCount();
});

// What the inbox holds: the threads loaded so far for one search, and
// where the next page starts.
class InboxState {
  const InboxState({
    this.search = '',
    this.threads,
    this.nextCursor,
    this.loadingMore = false,
    this.error,
  });

  final String search;
  // Null until the first page of `search` is in.
  final List<ChatThread>? threads;
  final String? nextCursor;
  final bool loadingMore;
  // Why the first page could not be read; a failed refresh or next page
  // keeps what is shown.
  final ApiException? error;

  bool get hasMore => nextCursor != null;

  InboxState copyWith({
    List<ChatThread>? threads,
    String? Function()? nextCursor,
    bool? loadingMore,
    ApiException? Function()? error,
  }) => InboxState(
    search: search,
    threads: threads ?? this.threads,
    nextCursor: nextCursor != null ? nextCursor() : this.nextCursor,
    loadingMore: loadingMore ?? this.loadingMore,
    error: error != null ? error() : this.error,
  );
}

// A fresh first page laid over what is already loaded. Threads only ever
// move up (a new message), so anything loaded that is not on the fresh
// page still belongs below it, in the order it had, and the next page
// still starts where it did (the web's mergeFirstPage).
List<ChatThread> mergeFirstPage(List<ChatThread> loaded, ChatThreadPage page) {
  final onPage = {for (final thread in page.threads) thread.conversationSlug};
  return [
    ...page.threads,
    for (final thread in loaded)
      if (!onPage.contains(thread.conversationSlug)) thread,
  ];
}

final inboxProvider = NotifierProvider.autoDispose<InboxController, InboxState>(
  InboxController.new,
);

// The inbox (the web's MessengerThreads): a page at a time, the next one
// as the list scrolls to its end, searched on the server. Every sync
// reloads the first page only, keeping the pages scrolled to.
class InboxController extends Notifier<InboxState> {
  // Bumped by a new search: answers for an older one are dropped.
  int _generation = 0;

  ConversationService get _service => ref.read(conversationServiceProvider);

  @override
  InboxState build() {
    if (ref.watch(chatUserIdProvider) == null) {
      return const InboxState(threads: []);
    }
    ref.listen(syncTickProvider, (_, _) => refresh());
    Future.microtask(refresh);
    return const InboxState();
  }

  // A new search replaces the list (spinner until its first page is in).
  Future<void> search(String text) {
    final term = text.trim();
    if (term == state.search) return Future.value();
    _generation++;
    state = InboxState(search: term);
    return refresh();
  }

  // The first page of the current search.
  Future<void> refresh() async {
    if (ref.read(chatUserIdProvider) == null) return;
    final generation = _generation;
    final term = state.search;
    try {
      final page = await _service.threads(q: term.isEmpty ? null : term);
      if (!ref.mounted || generation != _generation) return;
      final loaded = state.threads;
      // Only pages scrolled past the first are worth keeping.
      state =
          loaded != null && loaded.length > ConversationService.inboxPageSize
          ? state.copyWith(
              threads: mergeFirstPage(loaded, page),
              error: () => null,
            )
          : InboxState(
              search: term,
              threads: page.threads,
              nextCursor: page.nextCursor,
            );
    } on ApiException catch (error) {
      if (!ref.mounted || generation != _generation) return;
      if (state.threads == null) state = state.copyWith(error: () => error);
    }
  }

  Future<void> loadMore() async {
    final cursor = state.nextCursor;
    if (cursor == null || state.loadingMore || state.threads == null) return;
    final generation = _generation;
    final term = state.search;
    state = state.copyWith(loadingMore: true);
    try {
      final page = await _service.threads(
        cursor: cursor,
        q: term.isEmpty ? null : term,
      );
      if (!ref.mounted || generation != _generation) return;
      final have = {
        for (final thread in state.threads!) thread.conversationSlug,
      };
      state = state.copyWith(
        threads: [
          ...state.threads!,
          for (final thread in page.threads)
            if (!have.contains(thread.conversationSlug)) thread,
        ],
        nextCursor: () => page.nextCursor,
        loadingMore: false,
      );
    } on ApiException {
      if (!ref.mounted || generation != _generation) return;
      // Scrolling on tries again.
      state = state.copyWith(loadingMore: false);
    }
  }
}

// Asks an open inbox to show what just changed (a message sent, read or
// unsent) without dropping the pages it has scrolled to. Nothing to do
// when no inbox is on screen: the next one starts from the first page.
void refreshInbox(Ref ref) {
  if (ref.read(inboxProvider.exists)) {
    ref.read(inboxProvider.notifier).refresh();
  }
}

// The newest 100 messages of a room, for its details sheet (files and
// links), as the web's details column reads them.
final conversationMediaProvider = FutureProvider.autoDispose
    .family<List<ConversationMessage>, String>((ref, slug) async {
      ref.watch(syncTickProvider);
      final page = await ref
          .watch(conversationServiceProvider)
          .messages(slug, limit: 100);
      return page.messages;
    });

// The files a message can carry (backend MAX_ATTACHMENTS_PER_MESSAGE and
// MAX_CONSULTATION_ATTACHMENT_SIZE).
const maxMessageFiles = 5;
const maxMessageFileBytes = 10 * 1024 * 1024;
const maxMessageLength = 4000;

// Why a picked file was not added.
enum DraftFileError { tooLarge, tooMany, unsupported }

class ConversationState {
  const ConversationState({
    this.room,
    this.messages = const [],
    this.olderCursor,
    this.loading = true,
    this.loadingOlder = false,
    this.sending = false,
    this.drafts = const [],
    this.loadError,
    this.sendError,
    this.draftError,
    this.replyTo,
    this.actionFailed = false,
  });

  final ChatRoom? room;
  // Oldest first, as the thread reads.
  final List<ConversationMessage> messages;
  // Where the history continues above; null at the start of the thread.
  final String? olderCursor;
  final bool loading;
  final bool loadingOlder;
  final bool sending;
  // Picked, not sent yet. They go with the next send, the text as caption.
  final List<PickedFile> drafts;
  final ApiException? loadError;
  final ApiException? sendError;
  final DraftFileError? draftError;
  // The message the next send answers (§3.2), shown above the composer.
  final ConversationMessage? replyTo;
  // Reacting or unsending did not go through.
  final bool actionFailed;

  // The errors are this update's only: copyWith clears them unless given.
  ConversationState copyWith({
    ChatRoom? room,
    List<ConversationMessage>? messages,
    String? Function()? olderCursor,
    bool? loading,
    bool? loadingOlder,
    bool? sending,
    List<PickedFile>? drafts,
    ApiException? loadError,
    ApiException? sendError,
    DraftFileError? draftError,
    ConversationMessage? Function()? replyTo,
    bool? actionFailed,
  }) => ConversationState(
    room: room ?? this.room,
    messages: messages ?? this.messages,
    olderCursor: olderCursor == null ? this.olderCursor : olderCursor(),
    loading: loading ?? this.loading,
    loadingOlder: loadingOlder ?? this.loadingOlder,
    sending: sending ?? this.sending,
    drafts: drafts ?? this.drafts,
    loadError: loadError,
    sendError: sendError,
    draftError: draftError,
    replyTo: replyTo == null ? this.replyTo : replyTo(),
    actionFailed: actionFailed ?? false,
  );
}

// A message read again: the object on screen when nothing the reader sees
// changed, otherwise the new one with the old file links when the files
// are the same (each read mints new links, and replacing them made the
// pictures reload).
ConversationMessage reconcileMessage(
  ConversationMessage? previous,
  ConversationMessage next,
) {
  if (previous == null) return next;
  // An older copy never undoes a newer one: a sync that read the room just
  // before a reaction, an unsend or a read mark can come back after it,
  // and the side that made the change gets no hint to fix it (the web's
  // ChatPanel reconcile). Every change bumps changedAt.
  final shownAt = previous.changedAt;
  final readAt = next.changedAt;
  if (shownAt != null && readAt != null && readAt.isBefore(shownAt)) {
    return previous;
  }
  if (previous.looksLike(next)) return previous;
  return next.keepingFilesOf(previous);
}

// The newest page, fetched again, put after what the reader already has:
// messages already on screen keep their object (each read mints new file
// links, and replacing them made the pictures reload), and anything
// scrolled up for stays above. When the page no longer overlaps what is
// held (more than a page arrived meanwhile) the room starts again from it,
// rather than leave a hole (the web's ChatPanel.load).
//
// `changed` are messages above the newest page that changed since (a
// reaction, a recall), for a room that has scrolled up.
List<ConversationMessage> mergeNewestPage(
  List<ConversationMessage> current,
  List<ConversationMessage> newest, {
  List<ConversationMessage> changed = const [],
}) {
  final seen = {for (final message in current) message.id: message};
  final changedById = {for (final message in changed) message.id: message};
  final fresh = [
    for (final message in newest) reconcileMessage(seen[message.id], message),
  ];
  final older = [
    for (final message in current)
      changedById.containsKey(message.id)
          ? reconcileMessage(message, changedById[message.id]!)
          : message,
  ];
  if (fresh.isEmpty) return current.isEmpty ? fresh : older;
  final overlap = current.indexWhere((message) => message.id == fresh.first.id);
  return overlap == -1 ? fresh : [...older.take(overlap), ...fresh];
}

// The newest changedAt the room holds.
DateTime? newestChange(List<ConversationMessage> messages) {
  DateTime? newest;
  for (final message in messages) {
    final stamp = message.changedAt ?? message.createdAt;
    if (newest == null || stamp.isAfter(newest)) newest = stamp;
  }
  return newest;
}

final conversationProvider = NotifierProvider.autoDispose
    .family<ConversationController, ConversationState, String>(
      ConversationController.new,
    );

// One open room: loads it and the newest page, again on every sync, reads
// back a page at a time, sends text or files, and marks the other side's
// messages read while the room is open.
class ConversationController extends Notifier<ConversationState> {
  ConversationController(this.slug);

  final String slug;

  // Set once an older page is in: from then on a sync must not touch the
  // cursor, or the newest page's cursor would wind the thread back down.
  bool _pagedUp = false;

  ConversationService get _service => ref.read(conversationServiceProvider);

  @override
  ConversationState build() {
    ref.listen(syncTickProvider, (_, _) => _load());
    Future.microtask(() {
      // Entering the room records that we turned up (the no-show check)
      // even before anything is unread.
      _markRead();
      _load();
    });
    return const ConversationState();
  }

  Future<void> reload() => _load();

  Future<void> _load() async {
    try {
      final results = await Future.wait<Object>([
        _service.room(slug),
        _service.messages(slug),
      ]);
      if (!ref.mounted) return;
      final room = results[0] as ChatRoom;
      final page = results[1] as MessagePage;
      // Scrolled up past the newest page: a reaction or an unsend on a
      // message up there only arrives by asking what changed.
      final since = _pagedUp ? newestChange(state.messages) : null;
      var changed = const <ConversationMessage>[];
      if (since != null) {
        try {
          changed = await _service.changes(slug, since);
        } on ApiException {
          // The next sync asks again.
        }
        if (!ref.mounted) return;
      }
      state = state.copyWith(
        room: room,
        messages: mergeNewestPage(
          state.messages,
          page.messages.reversed.toList(),
          changed: changed,
        ),
        olderCursor: _pagedUp ? null : () => page.nextBefore,
        loading: false,
        // A sync must not wipe what the composer is showing.
        sendError: state.sendError,
        draftError: state.draftError,
      );
      // Reading the room while sitting in it.
      if (room.unreadCount > 0) _markRead();
    } on ApiException catch (error) {
      if (!ref.mounted) return;
      state = state.copyWith(
        loading: false,
        loadError: error,
        sendError: state.sendError,
        draftError: state.draftError,
      );
    }
  }

  Future<void> _markRead() async {
    try {
      await _service.open(slug);
    } on ApiException {
      // The next sync tries again.
      return;
    }
    if (!ref.mounted) return;
    ref.invalidate(unreadMessagesProvider);
    refreshInbox(ref);
  }

  // The page above the oldest message shown, when the reader reaches it.
  Future<void> loadOlder() async {
    final cursor = state.olderCursor;
    if (cursor == null || state.loadingOlder || state.loading) return;
    _pagedUp = true;
    state = state.copyWith(loadingOlder: true);
    try {
      final page = await _service.messages(slug, before: cursor);
      if (!ref.mounted) return;
      final have = {for (final message in state.messages) message.id};
      final older = [
        for (final message in page.messages.reversed)
          if (!have.contains(message.id)) message,
      ];
      state = state.copyWith(
        messages: [...older, ...state.messages],
        olderCursor: () => page.messages.isEmpty ? null : page.nextBefore,
        loadingOlder: false,
      );
    } on ApiException {
      if (!ref.mounted) return;
      state = state.copyWith(loadingOlder: false);
    }
  }

  // Adds picked files to the next message: PDF or pictures, 10 MB each,
  // five at most (the web's addFiles).
  void addFiles(List<PickedFile> picked) {
    if (picked.isEmpty) return;
    if (picked.any((file) => file.bytes.length > maxMessageFileBytes)) {
      state = state.copyWith(draftError: DraftFileError.tooLarge);
      return;
    }
    final allowed = [
      for (final file in picked)
        if (messageFileExtensions.contains(
          file.name.split('.').last.toLowerCase(),
        ))
          file,
    ];
    final room = maxMessageFiles - state.drafts.length;
    state = state.copyWith(
      drafts: [...state.drafts, ...allowed.take(room < 0 ? 0 : room)],
      draftError: allowed.length < picked.length
          ? DraftFileError.unsupported
          : allowed.length > room
          ? DraftFileError.tooMany
          : null,
    );
  }

  void removeDraft(int index) =>
      state = state.copyWith(drafts: [...state.drafts]..removeAt(index));

  // Sends the picked files with `text` as their caption, or the text on
  // its own. True when it went, so the composer can clear.
  Future<bool> send(String text) async {
    final content = text.trim();
    if (state.sending) return false;
    final files = state.drafts;
    if (files.isEmpty && content.isEmpty) return false;
    state = state.copyWith(sending: true);
    // Made here, so a retry after a lost answer can't store it twice.
    final clientMessageId = uuidV4();
    final replyToId = state.replyTo?.id;
    try {
      final sent = files.isEmpty
          ? await _service.send(
              slug,
              content,
              clientMessageId,
              replyToId: replyToId,
            )
          : await _service.sendFiles(
              slug,
              files,
              content,
              clientMessageId,
              replyToId: replyToId,
            );
      if (!ref.mounted) return true;
      state = state.copyWith(
        messages: state.messages.any((message) => message.id == sent.id)
            ? state.messages
            : [...state.messages, sent],
        drafts: const [],
        sending: false,
        replyTo: () => null,
      );
      // Nobody hints us about our own message: refresh the inbox preview.
      refreshInbox(ref);
      return true;
    } on ApiException catch (error) {
      if (!ref.mounted) return false;
      state = state.copyWith(sending: false, sendError: error);
      await _load();
      return false;
    }
  }

  // A recorded voice clip, sent as a message of its own.
  Future<bool> sendVoice(
    List<int> bytes,
    int durationMs, {
    List<int> waveform = const [],
  }) async {
    if (state.sending || bytes.isEmpty) return false;
    state = state.copyWith(sending: true);
    try {
      final sent = await _service.sendVoice(
        slug,
        bytes,
        durationMs,
        uuidV4(),
        replyToId: state.replyTo?.id,
        waveform: waveform,
      );
      if (!ref.mounted) return true;
      state = state.copyWith(
        messages: state.messages.any((message) => message.id == sent.id)
            ? state.messages
            : [...state.messages, sent],
        sending: false,
        replyTo: () => null,
      );
      refreshInbox(ref);
      return true;
    } on ApiException catch (error) {
      if (!ref.mounted) return false;
      state = state.copyWith(sending: false, sendError: error);
      return false;
    }
  }

  void startReply(ConversationMessage message) =>
      state = state.copyWith(replyTo: () => message);

  void cancelReply() => state = state.copyWith(replyTo: () => null);

  // One reaction per person: picking mine again takes it off.
  Future<void> react(ConversationMessage message, String? emoji) async {
    try {
      _replace(await _service.react(slug, message.id, emoji));
    } on ApiException {
      if (ref.mounted) state = state.copyWith(actionFailed: true);
    }
  }

  Future<void> recall(ConversationMessage message) async {
    try {
      _replace(await _service.recall(slug, message.id));
      if (!ref.mounted) return;
      if (state.replyTo?.id == message.id) {
        state = state.copyWith(replyTo: () => null);
      }
      refreshInbox(ref);
    } on ApiException {
      if (ref.mounted) state = state.copyWith(actionFailed: true);
    }
  }

  void _replace(ConversationMessage updated) {
    if (!ref.mounted) return;
    state = state.copyWith(
      messages: [
        for (final message in state.messages)
          message.id == updated.id
              ? reconcileMessage(message, updated)
              : message,
      ],
      sendError: state.sendError,
      draftError: state.draftError,
    );
  }
}
