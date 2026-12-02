import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/conversation.dart';
import '../../state/call_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/dialogs.dart';
import 'call_lifecycle.dart';
import 'call_thumbnail.dart';

// A call shrunk to a small window floating over the app (what is in it:
// CallThumbnail). Dragged,
// it settles in the nearest corner, clear of the status bar and the tab
// bar; a tap opens the call screen again (`onOpen`).
//
// Watching the call is what keeps it going while its screen is closed.
class MiniCallWindow extends ConsumerStatefulWidget {
  const MiniCallWindow({super.key, required this.args, required this.onOpen});

  final CallArgs args;
  final VoidCallback onOpen;

  static const longSide = 160.0;
  // Clear of an app bar at the top and the floating tab bar at the bottom.
  static const clearTop = 56.0;
  static const clearBottom = 96.0;

  @override
  ConsumerState<MiniCallWindow> createState() => _MiniCallWindowState();
}

class _MiniCallWindowState extends ConsumerState<MiniCallWindow> {
  static const _move = Duration(milliseconds: 250);

  Alignment _corner = Alignment.topRight;
  Offset? _drag;

  Rect _area(Size screen, EdgeInsets padding) => Rect.fromLTRB(
    padding.left + Space.page,
    padding.top + MiniCallWindow.clearTop,
    screen.width - padding.right - Space.page,
    screen.height - padding.bottom - MiniCallWindow.clearBottom,
  );

  Offset _clamp(Offset origin, Rect area, Size size) => Offset(
    origin.dx.clamp(area.left, math.max(area.left, area.right - size.width)),
    origin.dy.clamp(area.top, math.max(area.top, area.bottom - size.height)),
  );

  @override
  Widget build(BuildContext context) {
    final provider = callProvider(widget.args);
    final state = ref.watch(provider);
    // The call ended while shrunk: the window goes with it.
    ref.listen(provider.select((s) => s.over), (_, over) {
      if (!over) return;
      ref.read(minimizedCallProvider.notifier).restore(widget.args);
      final l10n = AppLocalizations.of(context);
      final closed =
          ref.read(provider).room?.blockedReason ==
          SendBlockedReason.consultationEnded;
      showToast(context, closed ? l10n.callEndedRoomClosed : l10n.callEnded);
    });
    final room = state.room;
    if (room == null || state.over) return const SizedBox.shrink();
    final media = ref.read(provider.notifier).media;
    final video = media != null && state.remoteVideo;
    final aspect = (video ? state.remoteAspect : null) ?? 3 / 4;
    final shape = aspect.clamp(9 / 16, 16 / 9);
    const long = MiniCallWindow.longSide;
    final size = shape >= 1
        ? Size(long, long / shape)
        : Size(long * shape, long);
    final screen = MediaQuery.sizeOf(context);
    final area = _area(screen, MediaQuery.paddingOf(context));
    final origin = _drag != null
        ? _clamp(_drag!, area, size)
        : Offset(
            _corner.x < 0 ? area.left : area.right - size.width,
            _corner.y < 0 ? area.top : area.bottom - size.height,
          );

    return AnimatedPositioned(
      duration: _drag != null ? Duration.zero : _move,
      curve: Curves.easeOutCubic,
      left: origin.dx,
      top: origin.dy,
      width: size.width,
      height: size.height,
      child: CallLifecycle(
        args: widget.args,
        child: Material(
          key: const Key('call.mini'),
          elevation: 8,
          color: CallColors.tile,
          borderRadius: BorderRadius.circular(Radii.md),
          clipBehavior: Clip.antiAlias,
          child: Stack(
            fit: StackFit.expand,
            children: [
              CallThumbnail(args: widget.args),
              GestureDetector(
                key: const Key('call.miniOpen'),
                behavior: HitTestBehavior.opaque,
                onTap: widget.onOpen,
                onPanStart: (_) => setState(() => _drag = origin),
                onPanUpdate: (details) => setState(
                  () => _drag = _clamp(
                    (_drag ?? origin) + details.delta,
                    area,
                    size,
                  ),
                ),
                onPanEnd: (_) => setState(() {
                  final dropped = (_drag ?? origin) & size;
                  _corner = Alignment(
                    dropped.center.dx < area.center.dx ? -1 : 1,
                    dropped.center.dy < area.center.dy ? -1 : 1,
                  );
                  _drag = null;
                }),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
