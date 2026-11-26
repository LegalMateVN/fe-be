import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/auth_user.dart';
import '../../models/conversation.dart';
import '../../router/routes.dart';
import '../../services/device_input_service.dart';
import '../../services/voice_clip_service.dart';
import '../../state/auth_state.dart';
import '../../state/composer_state.dart';
import '../../state/messaging_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../assistant/attach_sheet.dart';
import '../layout/keyboard_dismiss.dart';
import '../ui/circle_icon_button.dart';
import '../ui/dialogs.dart';
import '../ui/dictation.dart';
import '../ui/state_views.dart';
import 'draft_files.dart';
import 'emoji_grid.dart';
import 'voice_clip_view.dart';

// The room's composer (the web's ChatPanel footer): what the next message
// answers, attach PDF or pictures (gallery or camera, five at most, sent
// with the text as caption), emoji, the 4000-character box with dictation,
// and send — or, with nothing typed, record a voice message. While nobody
// may write, the reason instead.
class MessageComposer extends ConsumerStatefulWidget {
  const MessageComposer({super.key, required this.slug});

  final String slug;

  @override
  ConsumerState<MessageComposer> createState() => _MessageComposerState();
}

class _MessageComposerState extends ConsumerState<MessageComposer>
    with DictationMixin {
  final _text = TextEditingController();
  bool _emojiOpen = false;
  // Recording a voice message: when it started, ticking the timer.
  DateTime? _recordingSince;
  Timer? _recordingTimer;

  ConversationController get _room =>
      ref.read(conversationProvider(widget.slug).notifier);

  @override
  void initState() {
    super.initState();
    _text.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    stopDictation();
    _recordingTimer?.cancel();
    if (_recordingSince != null) ref.read(voiceRecorderProvider).cancel();
    _text.dispose();
    super.dispose();
  }

  void _insertEmoji(String emoji) {
    final value = _text.value;
    final start = value.selection.isValid
        ? value.selection.start
        : value.text.length;
    final end = value.selection.isValid
        ? value.selection.end
        : value.text.length;
    final text = value.text.replaceRange(start, end, emoji);
    if (text.length > maxMessageLength) return;
    _text.value = TextEditingValue(
      text: text,
      selection: TextSelection.collapsed(offset: start + emoji.length),
    );
  }

  Future<void> _startRecording() async {
    final l10n = AppLocalizations.of(context);
    stopDictation();
    final error = await ref.read(voiceRecorderProvider).start();
    if (!mounted) return;
    if (error != null) {
      showToast(
        context,
        error == RecorderError.permissionDenied
            ? l10n.chatVoiceDenied
            : l10n.chatVoiceFailed,
      );
      return;
    }
    setState(() {
      _emojiOpen = false;
      _recordingSince = DateTime.now();
    });
    _recordingTimer = Timer.periodic(const Duration(milliseconds: 250), (_) {
      if (!mounted) return;
      final since = _recordingSince;
      // Past the backend's limit it would be refused: send what we have.
      if (since != null &&
          DateTime.now().difference(since) >= maxVoiceDuration) {
        _finishRecording(send: true);
      } else {
        setState(() {});
      }
    });
  }

  Future<void> _finishRecording({required bool send}) async {
    _recordingTimer?.cancel();
    _recordingTimer = null;
    final recorder = ref.read(voiceRecorderProvider);
    setState(() => _recordingSince = null);
    if (!send) {
      await recorder.cancel();
      return;
    }
    final clip = await recorder.stop();
    if (clip == null || !mounted) return;
    await _room.sendVoice(clip.bytes, clip.duration.inMilliseconds);
  }

  Future<void> _attach() async {
    final l10n = AppLocalizations.of(context);
    final source = await AttachSheet.show(
      context,
      documentsHint: l10n.chatAttachDocumentHint,
    );
    if (source == null || !mounted) return;
    final picker = ref.read(attachmentPickerProvider);
    final List<PickedFile> files;
    try {
      files = switch (source) {
        AttachSource.documents => await picker.pickDocuments(
          extensions: const ['pdf'],
        ),
        AttachSource.images => await picker.pickImages(),
        AttachSource.camera => [?await picker.takePhoto()],
      };
    } on Object {
      if (mounted) showToast(context, l10n.attachmentPickError);
      return;
    }
    _room.addFiles(files);
  }

  Future<void> _send() async {
    stopDictation();
    if (await _room.send(_text.text)) _text.clear();
  }

  String _blockedText(AppLocalizations l10n, ChatRoom room, bool isLawyer) =>
      switch (room.blockedReason) {
        SendBlockedReason.consultationEnded =>
          isLawyer
              ? l10n.chatBlockedConsultationEndedLawyer
              : l10n.chatBlockedConsultationEnded,
        SendBlockedReason.recipientDeleted => l10n.chatBlockedDeleted,
        SendBlockedReason.recipientInactive => l10n.chatBlockedInactive,
        _ => l10n.chatBlockedNoConsultation(room.roomOpensBeforeMinutes),
      };

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final state = ref.watch(conversationProvider(widget.slug));
    final room = state.room;
    if (room == null) return const SizedBox.shrink();
    final draftError = switch (state.draftError) {
      DraftFileError.tooLarge => l10n.chatFileTooLarge,
      DraftFileError.tooMany => l10n.chatTooManyFiles(maxMessageFiles),
      DraftFileError.unsupported => l10n.chatFileUnsupported,
      null => null,
    };
    final sendError = state.sendError == null
        ? null
        : errorMessage(l10n, state.sendError, fallback: l10n.chatSendError);
    final hasContent = _text.text.trim().isNotEmpty || state.drafts.isNotEmpty;
    final canSend = !state.sending && hasContent;
    final replyTo = state.replyTo;
    final partyName = room.otherParty.isDeleted
        ? l10n.chatDeletedAccount
        : room.otherParty.name ?? '';
    final recordingSince = _recordingSince;
    final auth = ref.watch(authControllerProvider);
    final isLawyer = auth is SignedIn && auth.user.role == UserRole.lawyer;
    final ended = room.blockedReason == SendBlockedReason.consultationEnded
        ? room.endedConsultation
        : null;

    // The send and attach buttons keep the keyboard up for the next
    // message (see DismissKeyboardOnTapOutside).
    return SwipeDownToDismissKeyboard(
      child: TextFieldTapRegion(
        child: Container(
          padding: EdgeInsets.fromLTRB(
            Space.page,
            Space.xs,
            Space.page,
            Space.xs + MediaQuery.paddingOf(context).bottom,
          ),
          decoration: BoxDecoration(
            color: p.surface,
            border: Border(top: BorderSide(color: p.border)),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (!room.canSend) ...[
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: Space.xs),
                  child: Text(
                    _blockedText(l10n, room, isLawyer),
                    key: const Key('chat.blocked'),
                    textAlign: TextAlign.center,
                    style: theme.textTheme.bodyMedium?.copyWith(
                      color: p.textSecondary,
                    ),
                  ),
                ),
                // The room closed with the outcome still missing: the
                // lawyer's way to the form that completes the consultation.
                if (isLawyer && ended != null)
                  Padding(
                    padding: const EdgeInsets.only(bottom: Space.xs),
                    child: FilledButton(
                      key: const Key('chat.sendOutcome'),
                      onPressed: () =>
                          context.push(Routes.lawyerConsultation(ended.slug)),
                      child: Text(l10n.chatSendOutcome),
                    ),
                  ),
              ] else ...[
                if (replyTo != null)
                  Container(
                    key: const Key('chat.replyBar'),
                    margin: const EdgeInsets.only(bottom: Space.xs),
                    padding: const EdgeInsets.fromLTRB(
                      Space.sm,
                      Space.xxs,
                      0,
                      Space.xxs,
                    ),
                    decoration: BoxDecoration(
                      color: p.surfaceMuted,
                      borderRadius: BorderRadius.circular(Radii.md),
                      border: Border(
                        left: BorderSide(color: p.brand, width: 3),
                      ),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                replyTo.mine
                                    ? l10n.chatReplyingToSelf
                                    : l10n.chatReplyingTo(partyName),
                                style: theme.textTheme.labelMedium?.copyWith(
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              Text(
                                replyTo.caption.isNotEmpty
                                    ? replyTo.caption
                                    : replyTo.type == MessageType.voice
                                    ? l10n.chatQuoteVoice
                                    : l10n.chatQuoteAttachment,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: theme.textTheme.bodySmall?.copyWith(
                                  color: p.textSecondary,
                                ),
                              ),
                            ],
                          ),
                        ),
                        IconButton(
                          key: const Key('chat.replyCancel'),
                          tooltip: l10n.chatCancelReply,
                          icon: const Icon(Icons.close_rounded, size: 18),
                          onPressed: _room.cancelReply,
                        ),
                      ],
                    ),
                  ),
                if (state.drafts.isNotEmpty)
                  DraftFiles(
                    files: state.drafts,
                    enabled: !state.sending,
                    onRemove: _room.removeDraft,
                  ),
                if (recordingSince != null)
                  Row(
                    key: const Key('chat.recording'),
                    children: [
                      CircleIconButton(
                        key: const Key('chat.recordingCancel'),
                        icon: Icons.delete_outline_rounded,
                        tooltip: l10n.chatVoiceCancel,
                        size: 40,
                        onPressed: () => _finishRecording(send: false),
                      ),
                      const SizedBox(width: Space.sm),
                      Icon(Icons.fiber_manual_record, color: p.brand, size: 14),
                      const SizedBox(width: Space.xs),
                      Expanded(
                        child: Text(
                          '${l10n.chatVoiceRecording} ${formatClipDuration(DateTime.now().difference(recordingSince))}',
                          key: const Key('chat.recordingTime'),
                          style: theme.textTheme.bodyLarge,
                        ),
                      ),
                      CircleIconButton(
                        key: const Key('chat.recordingSend'),
                        icon: Icons.arrow_upward_rounded,
                        tone: CircleIconTone.brand,
                        tooltip: l10n.chatVoiceSend,
                        size: 46,
                        onPressed: () => _finishRecording(send: true),
                      ),
                    ],
                  )
                else
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Padding(
                        padding: const EdgeInsets.only(bottom: 4),
                        child: CircleIconButton(
                          key: const Key('chat.attach'),
                          icon: Icons.add_rounded,
                          tooltip: l10n.attach,
                          size: 40,
                          onPressed:
                              state.sending ||
                                  state.drafts.length >= maxMessageFiles
                              ? null
                              : _attach,
                        ),
                      ),
                      CircleIconButton(
                        key: const Key('chat.emoji'),
                        icon: _emojiOpen
                            ? Icons.keyboard_rounded
                            : Icons.emoji_emotions_outlined,
                        tooltip: l10n.chatEmoji,
                        size: 40,
                        onPressed: () {
                          setState(() => _emojiOpen = !_emojiOpen);
                          if (_emojiOpen) {
                            FocusManager.instance.primaryFocus?.unfocus();
                          }
                        },
                      ),
                      const SizedBox(width: Space.xs),
                      Expanded(
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: Space.md,
                          ),
                          decoration: BoxDecoration(
                            color: p.background,
                            borderRadius: BorderRadius.circular(Radii.lg),
                            border: Border.all(color: p.border),
                          ),
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [
                              Expanded(
                                child: TextField(
                                  key: const Key('chat.input'),
                                  onTap: () {
                                    if (_emojiOpen) {
                                      setState(() => _emojiOpen = false);
                                    }
                                  },
                                  controller: _text,
                                  minLines: 1,
                                  maxLines: 5,
                                  inputFormatters: [
                                    LengthLimitingTextInputFormatter(
                                      maxMessageLength,
                                    ),
                                  ],
                                  textCapitalization:
                                      TextCapitalization.sentences,
                                  textInputAction: TextInputAction.newline,
                                  style: theme.textTheme.bodyLarge,
                                  decoration: InputDecoration(
                                    border: InputBorder.none,
                                    hintText: l10n.chatPlaceholder,
                                    // On a narrow Android screen the hint
                                    // wrapped and the empty box grew taller
                                    // than the buttons beside it.
                                    hintMaxLines: 1,
                                    hintStyle: theme.textTheme.bodyLarge
                                        ?.copyWith(color: p.textSecondary),
                                  ),
                                ),
                              ),
                              IconButton(
                                key: const Key('chat.dictate'),
                                tooltip: listening
                                    ? l10n.voiceStop
                                    : l10n.voiceStart,
                                onPressed: state.sending
                                    ? null
                                    : () => toggleDictation(_text),
                                icon: Icon(
                                  listening
                                      ? Icons.graphic_eq_rounded
                                      : Icons.keyboard_voice_outlined,
                                  color: listening ? p.brand : p.textSecondary,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(width: Space.xs),
                      Padding(
                        padding: const EdgeInsets.only(bottom: 2),
                        child: state.sending
                            ? const SizedBox.square(
                                dimension: 46,
                                child: Padding(
                                  padding: EdgeInsets.all(12),
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2.4,
                                  ),
                                ),
                              )
                            : !hasContent
                            ? CircleIconButton(
                                key: const Key('chat.record'),
                                icon: Icons.mic_none_rounded,
                                tone: CircleIconTone.brand,
                                tooltip: l10n.chatRecordVoice,
                                size: 46,
                                onPressed: _startRecording,
                              )
                            : CircleIconButton(
                                key: const Key('chat.send'),
                                icon: Icons.arrow_upward_rounded,
                                tone: CircleIconTone.brand,
                                tooltip: l10n.send,
                                size: 46,
                                onPressed: canSend
                                    ? _send
                                    // Pressed with nothing to send: puts the
                                    // keyboard away, like a tap outside.
                                    : () => FocusManager.instance.primaryFocus
                                          ?.unfocus(),
                              ),
                      ),
                    ],
                  ),
              ],
              if (_emojiOpen && room.canSend && recordingSince == null)
                EmojiGrid(onPick: _insertEmoji),
              for (final error in [
                ?draftError,
                ?sendError,
                if (state.actionFailed) l10n.chatActionFailed,
              ])
                Padding(
                  padding: const EdgeInsets.only(top: Space.xxs),
                  child: Text(
                    error,
                    key: const Key('chat.error'),
                    style: theme.textTheme.bodySmall?.copyWith(color: p.brand),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
