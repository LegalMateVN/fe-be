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
        sessionsLoading: false,
      );
    } on ApiException {
      // The list is a convenience; the conversation still works.
      state = state.copyWith(sessionsLoading: false);
    }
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
        messages: page.messages.reversed.toList(),
        olderCursor: () => page.nextCursor,
        messagesLoading: false,
      );
    } on ApiException catch (error) {
      if (state.session?.id != session.id) return;
      state = state.copyWith(messagesLoading: false, error: () => error);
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
        messages: [...page.messages.reversed, ...state.messages],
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
  Future<void> send(String text) async {
    final content = text.trim();
    if (content.isEmpty || state.sending) return;
    final question = ChatMessage(
      id: 'local-${_localIds++}',
      role: ChatRole.user,
      content: content,
      createdAt: DateTime.now(),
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
        cancelToken: token,
      )) {
        if (token.isCancelled) return;
        answerId = _apply(answerId, sessionId, event);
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

  // Stops reading the answer; the backend keeps what was written.
  void stop() {
    _streaming?.cancel();
    _streaming = null;
    state = state.copyWith(
      sending: false,
      messages: [
        for (final m in state.messages)
          m.pending ? m.copyWith(pending: false, placeholder: false) : m,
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
            practiceArea: () => event.practiceArea,
            lawyers: event.lawyers,
            bookingDraft: () => event.bookingDraft,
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

  void _updateAnswer(String id, ChatMessage Function(ChatMessage) update) {
    state = state.copyWith(
      messages: [for (final m in state.messages) m.id == id ? update(m) : m],
    );
  }
}
