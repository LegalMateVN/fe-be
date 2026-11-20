import 'dart:math' as math;

import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../router/routes.dart';
import '../../state/preferences_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import 'assistant_avatar.dart';

// Gap between the bubble and the screen sides, and above/below its area.
const _sideGap = Space.md;
const _edgeGap = Space.xs;
// A fling faster than this picks the side it heads to, wherever it ends.
const _flingSpeed = 600.0;
// The light ring around the red mark.
const _ring = 3.0;

// The round red AI bubble over the lawyer tabs (mobile-app.md §4.1,
// staff-ai-assistant.md §8): a tap opens the assistant full screen; it can
// be dragged anywhere, like a chat head, then clings to the nearer side and
// stays there (assistantBubbleProvider). Fills the area AreaShell gives it
// (between the status bar and the tab bar) and lets taps elsewhere through.
// Hidden while the keyboard is up, so it never covers a text field.
class AssistantBubble extends ConsumerStatefulWidget {
  const AssistantBubble({super.key});

  @override
  ConsumerState<AssistantBubble> createState() => _AssistantBubbleState();
}

class _AssistantBubbleState extends ConsumerState<AssistantBubble> {
  // Its top-left corner while a finger moves it; null at rest.
  Offset? _drag;

  @override
  Widget build(BuildContext context) {
    if (MediaQuery.viewInsetsOf(context).bottom > 0) {
      return const SizedBox.shrink();
    }
    final place = ref.watch(assistantBubbleProvider);
    return LayoutBuilder(
      builder: (context, area) {
        final box = _Box(area.biggest);
        final at = _drag ?? box.rest(place);
        return Stack(
          children: [
            AnimatedPositioned(
              // Follows the finger, then glides to its side.
              duration: _drag == null
                  ? const Duration(milliseconds: 280)
                  : Duration.zero,
              curve: Curves.easeOutCubic,
              left: at.dx,
              top: at.dy,
              child: GestureDetector(
                // Counts from where the finger came down, so the bubble
                // stays under it.
                dragStartBehavior: DragStartBehavior.down,
                onPanStart: (_) => setState(() => _drag = at),
                onPanUpdate: (details) => setState(
                  () => _drag = box.clamp((_drag ?? at) + details.delta),
                ),
                onPanEnd: (details) => _settle(box, details.velocity),
                onPanCancel: () => setState(() => _drag = null),
                child: _Face(lifted: _drag != null),
              ),
            ),
          ],
        );
      },
    );
  }

  void _settle(_Box box, Velocity velocity) {
    final at = _drag;
    if (at == null) return;
    final speed = velocity.pixelsPerSecond.dx;
    final right = speed.abs() > _flingSpeed
        ? speed > 0
        : at.dx + Sizes.fab / 2 > box.size.width / 2;
    ref
        .read(assistantBubbleProvider.notifier)
        .place(BubblePlace(right: right, down: box.down(at.dy)));
    setState(() => _drag = null);
  }
}

// Where the bubble may stand inside its area.
class _Box {
  _Box(this.size);

  final Size size;

  double get _left => _sideGap;
  double get _right => math.max(_left, size.width - _sideGap - Sizes.fab);
  double get _top => _edgeGap;
  double get _bottom => math.max(_top, size.height - _edgeGap - Sizes.fab);

  Offset rest(BubblePlace place) => Offset(
    place.right ? _right : _left,
    _top + (_bottom - _top) * place.down,
  );

  Offset clamp(Offset at) => Offset(
    at.dx.clamp(_left, _right).toDouble(),
    at.dy.clamp(_top, _bottom).toDouble(),
  );

  double down(double top) =>
      _bottom == _top ? 1 : ((top - _top) / (_bottom - _top)).clamp(0, 1);
}

// The red mark in a light ring, lifted off the page by a soft brand glow
// under a dark shadow; it grows and rises further while it is being dragged.
class _Face extends StatelessWidget {
  const _Face({required this.lifted});

  final bool lifted;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Semantics(
      button: true,
      label: AppLocalizations.of(context).lawyerAssistantOpen,
      child: AnimatedScale(
        scale: lifted ? 1.1 : 1,
        duration: const Duration(milliseconds: 160),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 160),
          padding: const EdgeInsets.all(_ring),
          decoration: BoxDecoration(
            color: p.surface,
            shape: BoxShape.circle,
            boxShadow: [
              BoxShadow(
                color: p.brand.withValues(alpha: lifted ? 0.45 : 0.32),
                blurRadius: lifted ? 26 : 16,
                offset: Offset(0, lifted ? 10 : 6),
              ),
              BoxShadow(
                color: Colors.black.withValues(alpha: lifted ? 0.22 : 0.14),
                blurRadius: lifted ? 18 : 10,
                offset: Offset(0, lifted ? 8 : 3),
              ),
            ],
          ),
          child: Material(
            key: const Key('lawyer.assistantBubble'),
            type: MaterialType.transparency,
            shape: const CircleBorder(),
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              onTap: () => context.push(Routes.lawyerAssistant),
              child: const AssistantAvatar(size: Sizes.fab - 2 * _ring),
            ),
          ),
        ),
      ),
    );
  }
}
