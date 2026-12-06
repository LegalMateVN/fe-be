import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/chat.dart';
import '../services/core/api_exception.dart';
import '../services/chat_service.dart';
import 'auth_state.dart';

final chatServiceProvider = Provider(
  (ref) => ChatService(ref.watch(apiClientProvider)),
);

class AssistantState {
  const AssistantState({
    this.sessions = const [],
    this.sessionsLoading = false,
    this.sessionsCursor,
    this.loadingMoreSessions = false,
    this.session,
    this.messages = const [],
    this.olderCursor,
    this.messagesLoading = false,
    this.loadingOlder = false,
    this.sending = false,
    this.error,
  });

  // Pinned first, then the latest.
  final List<ChatSession> sessions;
  final bool sessionsLoading;
  // More, older unpinned sessions to load.
  final String? sessionsCursor;
  final bool loadingMoreSessions;
  // The open conversation; null = a new one, created on the first question.
  final ChatSession? session;
  // Oldest first.
  final List<ChatMessage> messages;
  // More, older messages to load.
  final String? olderCursor;
  final bool messagesLoading;
  final bool loadingOlder;
  // An answer is streaming in.
  final bool sending;
  // Loading the conversation failed.
  final ApiException? error;

  AssistantState copyWith({
    List<ChatSession>? sessions,
    bool? sessionsLoading,
    String? Function()? sessionsCursor,
    bool? loadingMoreSessions,
    ChatSession? Function()? session,
    List<ChatMessage>? messages,
    String? Function()? olderCursor,
    bool? messagesLoading,
    bool? loadingOlder,
    bool? sending,
    ApiException? Function()? error,
  }) => AssistantState(
    sessions: sessions ?? this.sessions,
    sessionsLoading: sessionsLoading ?? this.sessionsLoading,
    sessionsCursor: sessionsCursor != null
        ? sessionsCursor()
        : this.sessionsCursor,
    loadingMoreSessions: loadingMoreSessions ?? this.loadingMoreSessions,
    session: session != null ? session() : this.session,
    messages: messages ?? this.messages,
    olderCursor: olderCursor != null ? olderCursor() : this.olderCursor,
    messagesLoading: messagesLoading ?? this.messagesLoading,
    loadingOlder: loadingOlder ?? this.loadingOlder,
    sending: sending ?? this.sending,
    error: error != null ? error() : this.error,
  );
}

final assistantProvider = NotifierProvider<AssistantController, AssistantState>(
  AssistantController.new,
);

// The AI assistant tab, as frontend/store/chat-store.ts: the conversation
// list, the open conversation, and the answer streaming in. Starts over for
// each signed-in user.
class AssistantController extends Notifier<AssistantState> {
  CancelToken? _streaming;
  var _localIds = 0;

  ChatService get _service => ref.read(chatServiceProvider);

  @override
  AssistantState build() {
    final userId = ref.watch(
      authControllerProvider.select(
        (auth) => auth is SignedIn ? auth.user.id : null,
      ),
    );
    ref.onDispose(() => _streaming?.cancel());
    if (userId == null) return const AssistantState();
    Future.microtask(loadSessions);
    return const AssistantState(sessionsLoading: true);
  }

  Future<void> loadSessions() async {
    state = state.copyWith(sessionsLoading: true);
    try {
      final page = await _service.sessions();
      state = state.copyWith(
        sessions: [...page.pinned, ...page.recent],
        sessionsCursor: () => page.nextCursor,
        sessionsLoading: false,
      );
    } on ApiException {
      // The list is a convenience; the conversation still works.
      state = state.copyWith(sessionsLoading: false);
    }
  }

  // The next page of older unpinned conversations.
  Future<void> loadMoreSessions() async {
    final cursor = state.sessionsCursor;
    if (cursor == null || state.loadingMoreSessions) return;
    state = state.copyWith(loadingMoreSessions: true);
    try {
      final page = await _service.sessions(cursor: cursor);
      final known = {for (final s in state.sessions) s.id};
      state = state.copyWith(
        sessions: [
          ...state.sessions,
          for (final s in page.recent)
            if (!known.contains(s.id)) s,
        ],
        sessionsCursor: () => page.nextCursor,
        loadingMoreSessions: false,
      );
    } on ApiException {
      state = state.copyWith(loadingMoreSessions: false);
    }
  }

  // Throws ApiException; the list is only changed once the backend agrees.
  Future<void> renameSession(ChatSession session, String title) async {
    final updated = await _service.renameSession(session.id, title.trim());
    _replaceSession(updated.copyWith(isPinned: session.isPinned));
  }

  // Pinned conversations come first, newest pin on top, like the web.
  Future<void> togglePin(ChatSession session) async {
    final updated = await _service.pinSession(
      session.id,
      pinned: !session.isPinned,
    );
    final others = [
      for (final s in state.sessions)
        if (s.id != session.id) s,
    ];
    state = state.copyWith(
      sessions: [
        if (updated.isPinned) updated,
        ...others.where((s) => s.isPinned),
        if (!updated.isPinned) updated,
        ...others.where((s) => !s.isPinned),
      ],
      session: () => state.session?.id == session.id ? updated : state.session,
    );
  }

  // Moves a conversation within its section (pinned or recent) to `index`
  // of that section, then tells the backend its new neighbours. Put back
  // if the backend refuses.
  Future<void> moveSession(ChatSession session, int index) async {
    final before = state.sessions;
    final section = [
      for (final s in before)
        if (s.isPinned == session.isPinned && s.id != session.id) s,
    ];
    final target = index.clamp(0, section.length);
    section.insert(target, session);
    final previous = target > 0 ? section[target - 1].id : null;
    final next = target < section.length - 1 ? section[target + 1].id : null;
    state = state.copyWith(
      sessions: session.isPinned
          ? [...section, ...before.where((s) => !s.isPinned)]
          : [...before.where((s) => s.isPinned), ...section],
    );
    try {
      await _service.reorderSession(
        session.id,
        previousId: previous,
        nextId: next,
      );
    } on ApiException {
      state = state.copyWith(sessions: before);
      rethrow;
    }
  }

  void _replaceSession(ChatSession updated) {
    state = state.copyWith(
      sessions: [
        for (final s in state.sessions) s.id == updated.id ? updated : s,
      ],
      session: () => state.session?.id == updated.id ? updated : state.session,
    );
  }

  void newChat() {
    _stopStreaming();
    state = state.copyWith(
      session: () => null,
      messages: const [],
      olderCursor: () => null,
      sending: false,
      error: () => null,
    );
  }

  Future<void> openSession(ChatSession session) async {
    _stopStreaming();
    state = state.copyWith(
      session: () => session,
      messages: const [],
      olderCursor: () => null,
      messagesLoading: true,
      sending: false,
      error: () => null,
    );
    try {
      final page = await _service.messages(session.id);
      if (state.session?.id != session.id) return;
      state = state.copyWith(
        messages: page.messages,
        olderCursor: () => page.nextCursor,
        messagesLoading: false,
      );
    } on ApiException catch (error) {
      if (state.session?.id != session.id) return;
      state = state.copyWith(messagesLoading: false, error: () => error);
    }
  }

  // The open AI tab tapped again: the conversation list and the open
  // conversation's latest messages, fetched again without blanking what is
  // shown. An answer still streaming is left alone.
  Future<void> reload() async {
    if (state.sending) return;
    final session = state.session;
    await Future.wait([
      loadSessions(),
      if (session != null) _reloadMessages(session),
    ]);
  }

  Future<void> _reloadMessages(ChatSession session) async {
    try {
      final page = await _service.messages(session.id);
      if (state.session?.id != session.id || state.sending) return;
      state = state.copyWith(
        messages: page.messages,
        olderCursor: () => page.nextCursor,
        messagesLoading: false,
        error: () => null,
      );
    } on ApiException {
      // Keep what is on screen.
    }
  }

  Future<void> loadOlder() async {
    final session = state.session;
    final cursor = state.olderCursor;
    if (session == null || cursor == null || state.loadingOlder) return;
    state = state.copyWith(loadingOlder: true);
    try {
      final page = await _service.messages(session.id, cursor: cursor);
      if (state.session?.id != session.id) return;
      state = state.copyWith(
        messages: [...page.messages, ...state.messages],
        olderCursor: () => page.nextCursor,
        loadingOlder: false,
      );
    } on ApiException {
      state = state.copyWith(loadingOlder: false);
    }
  }

  Future<void> deleteSession(ChatSession session) async {
    await _service.deleteSession(session.id);
    state = state.copyWith(
      sessions: [
        for (final s in state.sessions)
          if (s.id != session.id) s,
      ],
    );
    if (state.session?.id == session.id) newChat();
  }

  // Sends the question, creating the conversation on the first one, and
  // writes the answer in as it streams.
  Future<void> send(
    String text, {
    int? thinkingLevelId,
    List<ChatAttachment> attachments = const [],
  }) async {
    final content = text.trim();
    if (content.isEmpty || state.sending) return;
    final questionId = 'local-${_localIds++}';
    final question = ChatMessage(
      id: questionId,
      role: ChatRole.user,
      content: content,
      createdAt: DateTime.now(),
      attachments: attachments,
    );
    // Becomes the saved message's id once the backend sends it.
    var answerId = 'local-${_localIds++}';
    state = state.copyWith(
      sending: true,
      error: () => null,
      messages: [
        ...state.messages,
        question,
        ChatMessage(
          id: answerId,
          role: ChatRole.assistant,
          content: '',
          createdAt: DateTime.now(),
          pending: true,
        ),
      ],
    );

    final token = _streaming = CancelToken();
    try {
      var session = state.session;
      if (session == null) {
        session = await _service.createSession();
        if (token.isCancelled) return;
        state = state.copyWith(
          session: () => session,
          sessions: [
            ...state.sessions.where((s) => s.isPinned),
            session,
            ...state.sessions.where((s) => !s.isPinned),
          ],
        );
      }
      final sessionId = session.id;
      await for (final event in _service.sendMessage(
        sessionId,
        content,
        thinkingLevelId: thinkingLevelId,
        attachments: attachments,
        cancelToken: token,
      )) {
        if (token.isCancelled) return;
        if (event is StreamAttachments) {
          _updateAnswer(
            questionId,
            (q) => q.copyWith(attachments: event.attachments),
          );
          continue;
        }
        answerId = _apply(answerId, sessionId, event);
        // The answer is complete once it is saved. The stream stays open a
        // little longer for a new session's title, which only the session
        // list waits for, so the next question can be asked meanwhile.
        if (event is StreamSaved) {
          _updateAnswer(answerId, (answer) => answer.copyWith(pending: false));
          state = state.copyWith(sending: false);
        }
      }
    } on ApiException catch (error) {
      if (token.isCancelled) return;
      _updateAnswer(
        answerId,
        (answer) => answer.copyWith(
          content: error.message ?? '',
          status: () => AnswerStatus.error,
          placeholder: false,
        ),
      );
    } finally {
      if (identical(_streaming, token)) {
        _streaming = null;
        _updateAnswer(answerId, (answer) => answer.copyWith(pending: false));
        state = state.copyWith(sending: false);
      }
    }
  }

  // Asks the last question again (the answer's "try again"), with its
  // attachments.
  Future<void> retryLast({int? thinkingLevelId}) async {
    final question = state.messages.lastWhere(
      (m) => m.isUser,
      orElse: () => const ChatMessage(id: '', role: ChatRole.user, content: ''),
    );
    if (question.content.isEmpty) return;
    await send(
      question.content,
      thinkingLevelId: thinkingLevelId,
      attachments: question.attachments,
    );
  }

  // Stops reading the answer; the backend keeps what was written. An
  // answer stopped before any text came in (only "thinking" or a status
  // line) is dropped: it showed as an empty white card, and the backend
  // saves nothing for it either, so a reload doesn't show it.
  void stop() {
    _streaming?.cancel();
    _streaming = null;
    state = state.copyWith(
      sending: false,
      messages: [
        for (final m in state.messages)
          if (!m.pending)
            m
          else if (m.content.trim().isNotEmpty && !m.placeholder)
            m.copyWith(pending: false),
      ],
    );
  }

  void _stopStreaming() {
    if (_streaming != null) stop();
  }

  // Returns the answer's id from now on.
  String _apply(String answerId, int sessionId, ChatStreamEvent event) {
    switch (event) {
      case StreamStatus(:final text):
        _updateAnswer(
          answerId,
          (a) => a.content.isEmpty || a.placeholder
              ? a.copyWith(content: text, placeholder: true)
              : a,
        );
      case StreamCitations(:final citations):
        _updateAnswer(answerId, (a) => a.copyWith(citations: citations));
      case StreamChunk(:final text):
        _updateAnswer(
          answerId,
          (a) => a.copyWith(
            content: a.placeholder ? text : a.content + text,
            placeholder: false,
          ),
        );
      case StreamSaved():
        final savedId = event.messageId.isEmpty ? answerId : event.messageId;
        _updateAnswer(
          answerId,
          (a) => a.copyWith(
            id: savedId,
            status: () => event.status,
            language: () => event.language,
            practiceArea: () => event.practiceArea,
            lawyers: event.lawyers,
            bookingDraft: () => event.bookingDraft,
            links: event.links,
          ),
        );
        return savedId;
      case StreamTitle(:final title):
        state = state.copyWith(
          sessions: [
            for (final s in state.sessions)
              s.id == sessionId ? s.copyWith(title: title) : s,
          ],
          session: () => state.session?.id == sessionId
              ? state.session!.copyWith(title: title)
              : state.session,
        );
      case StreamAttachments():
        // Handled by send(): it belongs to the question.
        break;
      case StreamError(:final message):
        _updateAnswer(
          answerId,
          (a) => a.copyWith(
            content: message,
            status: () => AnswerStatus.error,
            placeholder: false,
          ),
        );
    }
    return answerId;
  }

  // 👍/👎 (null clears): shown at once, put back if the call fails.
  // Returns whether it was saved.
  Future<bool> rateAnswer(String messageId, MessageFeedback? feedback) async {
    final before = state.messages
        .where((m) => m.id == messageId)
        .firstOrNull
        ?.feedback;
    _updateAnswer(messageId, (m) => m.copyWith(feedback: () => feedback));
    try {
      final stored = await _service.setFeedback(messageId, feedback);
      _updateAnswer(messageId, (m) => m.copyWith(feedback: () => stored));
      return true;
    } on Object {
      _updateAnswer(messageId, (m) => m.copyWith(feedback: () => before));
      return false;
    }
  }

  void _updateAnswer(String id, ChatMessage Function(ChatMessage) update) {
    state = state.copyWith(
      messages: [for (final m in state.messages) m.id == id ? update(m) : m],
    );
  }
}
