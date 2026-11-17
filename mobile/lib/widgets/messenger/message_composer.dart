import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/conversation.dart';
import '../../services/device_input_service.dart';
import '../../state/composer_state.dart';
import '../../state/messaging_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../assistant/attach_sheet.dart';
import '../layout/keyboard_dismiss.dart';
import '../ui/circle_icon_button.dart';
import '../ui/dialogs.dart';
import '../ui/state_views.dart';
import 'draft_files.dart';

// The room's composer (the web's ChatPanel footer): attach PDF or pictures
// (gallery or camera, five at most, sent with the text as caption), the
// 4000-character box, send. While nobody may write, the reason instead.
class MessageComposer extends ConsumerStatefulWidget {
  const MessageComposer({super.key, required this.slug});

  final String slug;

  @override
  ConsumerState<MessageComposer> createState() => _MessageComposerState();
}

class _MessageComposerState extends ConsumerState<MessageComposer> {
  final _text = TextEditingController();

  ConversationController get _room =>
      ref.read(conversationProvider(widget.slug).notifier);

  @override
  void initState() {
    super.initState();
    _text.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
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
    if (await _room.send(_text.text)) _text.clear();
  }

  String _blockedText(AppLocalizations l10n, ChatRoom room) =>
      switch (room.blockedReason) {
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
    final canSend =
        !state.sending &&
        (_text.text.trim().isNotEmpty || state.drafts.isNotEmpty);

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
              if (!room.canSend)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: Space.xs),
                  child: Text(
                    _blockedText(l10n, room),
                    key: const Key('chat.blocked'),
                    textAlign: TextAlign.center,
                    style: theme.textTheme.bodyMedium?.copyWith(
                      color: p.textSecondary,
                    ),
                  ),
                )
              else ...[
                if (state.drafts.isNotEmpty)
                  DraftFiles(
                    files: state.drafts,
                    enabled: !state.sending,
                    onRemove: _room.removeDraft,
                  ),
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
                        child: TextField(
                          key: const Key('chat.input'),
                          controller: _text,
                          minLines: 1,
                          maxLines: 5,
                          inputFormatters: [
                            LengthLimitingTextInputFormatter(maxMessageLength),
                          ],
                          textCapitalization: TextCapitalization.sentences,
                          textInputAction: TextInputAction.newline,
                          style: theme.textTheme.bodyLarge,
                          decoration: InputDecoration(
                            border: InputBorder.none,
                            hintText: l10n.chatPlaceholder,
                            hintStyle: theme.textTheme.bodyLarge?.copyWith(
                              color: p.textSecondary,
                            ),
                          ),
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
              for (final error in [?draftError, ?sendError])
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
