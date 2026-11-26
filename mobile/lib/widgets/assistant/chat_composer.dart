import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../services/device_input_service.dart';
import '../../state/composer_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../layout/bottom_inset.dart';
import '../layout/keyboard_dismiss.dart';
import '../ui/circle_icon_button.dart';
import '../ui/dialogs.dart';
import '../ui/dictation.dart';
import 'attach_sheet.dart';
import 'composer_attachments.dart';
import 'thinking_level_button.dart';

// The question box pinned under the conversation, with everything the web
// composer has: attachments (documents, photos, camera; uploaded right
// away), the microphone, the thinking level, the 2000-word limit, send and
// stop. It clears the floating tab bar on its own.
// The send button, and one line of the question box beside it.
const _height = 46.0;

class ChatComposer extends ConsumerStatefulWidget {
  const ChatComposer({
    super.key,
    required this.controller,
    required this.sending,
    required this.onSend,
    required this.onStop,
  });

  final TextEditingController controller;
  final bool sending;
  final VoidCallback onSend;
  final VoidCallback onStop;

  @override
  ConsumerState<ChatComposer> createState() => _ChatComposerState();
}

class _ChatComposerState extends ConsumerState<ChatComposer>
    with DictationMixin {
  bool get _listening => listening;

  @override
  void initState() {
    super.initState();
    widget.controller.addListener(_enforceWordLimit);
  }

  @override
  void dispose() {
    widget.controller.removeListener(_enforceWordLimit);
    stopDictation();
    super.dispose();
  }

  void _enforceWordLimit() {
    final text = widget.controller.text;
    if (wordCount(text) > maxQuestionWords) {
      final cut = truncateToWords(text, maxQuestionWords);
      widget.controller.value = TextEditingValue(
        text: cut,
        selection: TextSelection.collapsed(offset: cut.length),
      );
    }
    setState(() {});
  }

  Future<void> _attach() async {
    final l10n = AppLocalizations.of(context);
    final source = await AttachSheet.show(context);
    if (source == null || !mounted) return;
    final picker = ref.read(attachmentPickerProvider);
    final List<PickedFile> files;
    try {
      files = switch (source) {
        AttachSource.documents => await picker.pickDocuments(),
        AttachSource.images => await picker.pickImages(),
        AttachSource.camera => [?await picker.takePhoto()],
      };
    } on Object {
      if (mounted) showToast(context, l10n.attachmentPickError);
      return;
    }
    final left = ref.read(composerProvider.notifier).add(files);
    if (left > 0 && mounted) {
      showToast(context, l10n.attachmentLimitHit(maxAttachments));
    }
  }

  Future<void> _toggleVoice() => toggleDictation(widget.controller);

  void _send() {
    stopDictation();
    widget.onSend();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final attachments = ref.watch(composerProvider);
    final uploading = attachments.any(
      (a) => a.status == AttachmentStatus.uploading,
    );
    final words = wordCount(widget.controller.text);
    final canSend = widget.controller.text.trim().isNotEmpty && !uploading;

    // Taps on the composer's own buttons don't count as tapping outside
    // the question box (see DismissKeyboardOnTapOutside); sending puts the
    // keyboard away itself.
    return SwipeDownToDismissKeyboard(
      child: TextFieldTapRegion(
        child: Container(
          padding: EdgeInsets.fromLTRB(
            Space.page,
            Space.xs,
            Space.page,
            Space.xs + bottomInset(context),
          ),
          decoration: BoxDecoration(
            color: p.background,
            border: Border(top: BorderSide(color: p.border)),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const ComposerAttachments(),
              Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Padding(
                    // Centred on a one-line box: (46 - 40) / 2.
                    padding: const EdgeInsets.only(bottom: 3),
                    child: CircleIconButton(
                      key: const Key('assistant.attach'),
                      icon: Icons.add_rounded,
                      tooltip: l10n.attach,
                      size: 40,
                      onPressed: attachments.length >= maxAttachments
                          ? null
                          : _attach,
                    ),
                  ),
                  const SizedBox(width: Space.xs),
                  Expanded(
                    child: Container(
                      key: const Key('assistant.inputBox'),
                      // One line is exactly as tall as the send button, on
                      // every platform: the field's own default padding
                      // made it taller on Android, sticking up above the
                      // buttons beside it.
                      constraints: const BoxConstraints(minHeight: _height),
                      padding: const EdgeInsets.only(left: Space.md),
                      decoration: BoxDecoration(
                        color: p.surface,
                        borderRadius: BorderRadius.circular(Radii.lg),
                        border: Border.all(
                          color: _listening ? p.brand : p.border,
                        ),
                      ),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.center,
                        children: [
                          Expanded(
                            child: TextField(
                              key: const Key('assistant.input'),
                              controller: widget.controller,
                              minLines: 1,
                              maxLines: 5,
                              textInputAction: TextInputAction.newline,
                              style: theme.textTheme.bodyLarge,
                              decoration: InputDecoration(
                                border: InputBorder.none,
                                isDense: true,
                                // A hint wrapping to two lines (Android's
                                // wider glyphs) made the empty box taller
                                // than the buttons beside it.
                                hintMaxLines: 1,
                                contentPadding: const EdgeInsets.symmetric(
                                  vertical: 10,
                                ),
                                hintText: _listening
                                    ? l10n.voiceListening
                                    : l10n.assistantPlaceholder,
                                hintStyle: theme.textTheme.bodyLarge?.copyWith(
                                  color: p.textSecondary,
                                ),
                              ),
                            ),
                          ),
                          IconButton(
                            key: const Key('assistant.mic'),
                            visualDensity: VisualDensity.compact,
                            tooltip: _listening
                                ? l10n.voiceStop
                                : l10n.voiceStart,
                            onPressed: _toggleVoice,
                            icon: Icon(
                              _listening
                                  ? Icons.stop_circle_rounded
                                  : Icons.mic_none_rounded,
                              color: _listening ? p.brand : p.textSecondary,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(width: Space.xs),
                  widget.sending
                      ? CircleIconButton(
                          key: const Key('assistant.stop'),
                          icon: Icons.stop_rounded,
                          tone: CircleIconTone.dark,
                          tooltip: l10n.stopAnswer,
                          size: _height,
                          onPressed: widget.onStop,
                        )
                      : CircleIconButton(
                          key: const Key('assistant.send'),
                          icon: Icons.arrow_upward_rounded,
                          tone: CircleIconTone.brand,
                          tooltip: l10n.send,
                          size: _height,
                          onPressed: canSend
                              ? _send
                              // Pressed with nothing to send: puts the
                              // keyboard away, like a tap outside.
                              : () => FocusManager.instance.primaryFocus
                                    ?.unfocus(),
                        ),
                ],
              ),
              const SizedBox(height: 6),
              Row(
                children: [
                  const ThinkingLevelButton(),
                  const Spacer(),
                  // Shown once something is typed, like the web's counter.
                  if (words > 0)
                    Text(
                      '$words/$maxQuestionWords',
                      key: const Key('assistant.wordCount'),
                      style: theme.textTheme.labelSmall?.copyWith(
                        color: words >= maxQuestionWords ? p.brand : null,
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 4),
              Text(
                l10n.aiDisclaimer,
                textAlign: TextAlign.center,
                style: theme.textTheme.labelSmall,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
