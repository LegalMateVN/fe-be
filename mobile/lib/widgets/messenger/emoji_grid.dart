import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';

// The composer's emoji panel: the same short list as the web's EmojiPicker
// (components/consultation/emoji-picker.tsx) — the common faces and
// gestures a consultation needs, not a searchable catalogue, so no package
// and no extra download.
const emojiGroups = [
  [
    '😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣', '😊', '🙂', //
    '😉', '😍', '🥰', '😘', '😋', '😎', '🤔', '🤨', '😐', '😶',
    '🙄', '😏', '😌', '😔', '😢', '😭', '😤', '😠', '😡', '😱',
    '😨', '😰', '😥', '😓', '🤗', '🤭', '🤫', '😴', '🥺', '😮',
  ],
  [
    '👍', '👎', '👌', '✌️', '🤞', '👏', '🙌', '🙏', '🤝', '💪', //
    '👋', '✋', '☝️', '👉', '👈', '👆', '👇', '✍️', '🫡', '🤷',
  ],
  [
    '❤️', '🧡', '💛', '💚', '💙', '💜', '💯', '✅', '❌', '⚠️', //
    '❓', '❗', '⭐', '🔥', '🎉', '📌', '📎', '📄', '📅', '⏰',
    '⚖️', '🏛️', '💼', '📝', '🔒', '💡', '📞', '✉️', '🏠', '💰',
  ],
];

class EmojiGrid extends StatelessWidget {
  const EmojiGrid({super.key, required this.onPick});

  final ValueChanged<String> onPick;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final all = [for (final group in emojiGroups) ...group];
    return Container(
      key: const Key('chat.emojiPanel'),
      height: 220,
      decoration: BoxDecoration(
        color: p.surface,
        border: Border(top: BorderSide(color: p.border)),
      ),
      child: GridView.builder(
        padding: const EdgeInsets.all(Space.xs),
        gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
          maxCrossAxisExtent: 44,
        ),
        itemCount: all.length,
        itemBuilder: (context, i) => InkWell(
          key: Key('chat.emoji.${all[i]}'),
          borderRadius: BorderRadius.circular(Radii.sm),
          onTap: () => onPick(all[i]),
          child: Center(
            child: Text(all[i], style: const TextStyle(fontSize: 24)),
          ),
        ),
      ),
    );
  }
}
