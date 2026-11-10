import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/chat.dart';
import '../../state/assistant_state.dart';
import '../../state/thinking_level_state.dart';
import '../../theme/tokens/colors.dart';
import '../ui/dialogs.dart';

final _citationMarker = RegExp(r'\[\[\d+\]\]');

// Copy, ask again (last answer only) and the Word file of an answer, as
// the row under each answer on the web.
class AnswerActions extends ConsumerStatefulWidget {
  const AnswerActions({super.key, required this.message, required this.isLast});

  final ChatMessage message;
  final bool isLast;

  @override
  ConsumerState<AnswerActions> createState() => _AnswerActionsState();
}

class _AnswerActionsState extends ConsumerState<AnswerActions> {
  bool _copied = false;
  bool _exporting = false;

  // Without the "[[n]]" markers, which mean nothing outside the app.
  Future<void> _copy() async {
    final text = widget.message.content
        .replaceAll(_citationMarker, '')
        .replaceAll(RegExp(r'[ \t]{2,}'), ' ');
    await Clipboard.setData(ClipboardData(text: text));
    setState(() => _copied = true);
    Future.delayed(const Duration(milliseconds: 1500), () {
      if (mounted) setState(() => _copied = false);
    });
  }

  // "download": the backend forces a file download; "view": the same link
  // through Microsoft's Office viewer, as the web does.
  Future<void> _export({required bool view}) async {
    final l10n = AppLocalizations.of(context);
    final session = ref.read(assistantProvider).session;
    if (session == null) return;
    setState(() => _exporting = true);
    try {
      final url = await ref
          .read(chatServiceProvider)
          .exportUrl(session.id, widget.message.id);
      final target = view
          ? Uri.https('view.officeapps.live.com', '/op/view.aspx', {
              'src': '$url${url.contains('?') ? '&' : '?'}disposition=inline',
            })
          : Uri.parse(url);
      await launchUrl(target, mode: LaunchMode.externalApplication);
    } on Object {
      if (mounted) showToast(context, l10n.exportError);
    } finally {
      if (mounted) setState(() => _exporting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final sending = ref.watch(assistantProvider.select((s) => s.sending));
    // Only saved answers have a Word file.
    final saved = !widget.message.id.startsWith('local-');
    return Row(
      children: [
        _ActionIcon(
          key: Key('answer.copy.${widget.message.id}'),
          icon: _copied ? Icons.check_rounded : Icons.copy_rounded,
          tooltip: l10n.copy,
          onPressed: _copy,
          color: _copied ? p.success : null,
        ),
        if (widget.isLast)
          _ActionIcon(
            key: const Key('answer.retry'),
            icon: Icons.refresh_rounded,
            tooltip: l10n.retry,
            onPressed: sending
                ? null
                : () => ref
                      .read(assistantProvider.notifier)
                      .retryLast(
                        thinkingLevelId: ref
                            .read(thinkingLevelProvider)
                            .selectedId,
                      ),
          ),
        if (saved)
          _exporting
              ? const Padding(
                  padding: EdgeInsets.all(10),
                  child: SizedBox.square(
                    dimension: 16,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  ),
                )
              : PopupMenuButton<bool>(
                  key: Key('answer.more.${widget.message.id}'),
                  tooltip: l10n.moreOptions,
                  icon: Icon(
                    Icons.more_horiz_rounded,
                    size: 20,
                    color: p.textSecondary,
                  ),
                  onSelected: (view) => _export(view: view),
                  itemBuilder: (_) => [
                    PopupMenuItem(
                      key: const Key('answer.exportDownload'),
                      value: false,
                      child: ListTile(
                        leading: const Icon(Icons.download_rounded),
                        title: Text(l10n.exportDownload),
                      ),
                    ),
                    PopupMenuItem(
                      value: true,
                      child: ListTile(
                        leading: const Icon(Icons.open_in_new_rounded),
                        title: Text(l10n.exportView),
                      ),
                    ),
                  ],
                ),
      ],
    );
  }
}

class _ActionIcon extends StatelessWidget {
  const _ActionIcon({
    super.key,
    required this.icon,
    required this.tooltip,
    required this.onPressed,
    this.color,
  });

  final IconData icon;
  final String tooltip;
  final VoidCallback? onPressed;
  final Color? color;

  @override
  Widget build(BuildContext context) => IconButton(
    tooltip: tooltip,
    visualDensity: VisualDensity.compact,
    onPressed: onPressed,
    icon: Icon(icon, size: 18, color: color ?? context.palette.textSecondary),
  );
}
