import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../theme/tokens/dimens.dart';
import 'call_video_tile.dart';

// Whose picture.
enum CallFeed { local, remote }

// One side's picture, as the stage lays it out.
class CallFeedView {
  const CallFeedView({
    required this.video,
    required this.aspect,
    required this.cameraOn,
    required this.placeholder,
    this.backdrop,
    this.badge,
    this.label,
  });

  final Widget video;
  // The same picture again, blurred around it when it is shown whole.
  final Widget? backdrop;
  // Width / height, null until known.
  final double? aspect;
  final bool cameraOn;
  final Widget Function(double size) placeholder;
  final Widget? badge;
  // Read out for screen readers ("You", the other side's name).
  final String? label;
}

// The pictures of a video call, laid out the way phone video calls do:
//
// - The other side fills the screen and we sit in a small window in a
//   corner. Tapping the small window swaps the two; dragging it moves it,
//   and on release it settles in the nearest corner, between the top bar
//   and the controls (`pipInsets`).
// - Swiping down puts the two one above the other (ourselves on top, or on
//   the left when the phone is sideways), each at the height its shape
//   needs across the full width, so nothing is cut and no band sits
//   between them. Swiping down again is `onMinimize` (the call shrinks to a
//   window over the app); swiping up goes back.
// - A double tap on a big picture shows it whole or filling its space. By
//   default a picture fills a space of its own shape and is shown whole in
//   one of the other shape (a wide web camera on an upright phone).
// - Before the other side is there (ringing out with the camera on), we
//   fill the screen, as a mirror.
//
// A tap anywhere else is `onTap` (the call screen shows or hides its
// controls).
class CallVideoStage extends StatefulWidget {
  const CallVideoStage({
    super.key,
    required this.local,
    required this.remote,
    required this.remotePresent,
    required this.pipInsets,
    required this.onTap,
    required this.onMinimize,
  });

  final CallFeedView local;
  final CallFeedView remote;
  final bool remotePresent;
  // Where the small window may go, from the edges of the stage.
  // It changes with the controls: hidden, the window may go right into
  // the corners; shown again, it moves out of their way.
  final EdgeInsets pipInsets;
  final VoidCallback onTap;
  final VoidCallback onMinimize;

  // The long side of the small window, before it is fitted to the screen.
  static const pipLongSide = 168.0;
  // The shape of the small window while its camera is off.
  static const pipDefaultAspect = 3 / 4;

  @override
  State<CallVideoStage> createState() => _CallVideoStageState();
}

class _CallVideoStageState extends State<CallVideoStage> {
  static const _move = Duration(milliseconds: 250);
  // How fast a vertical swipe must be to change the layout (logical px/s).
  static const _swipeSpeed = 300.0;

  bool _swapped = false;
  bool _stacked = false;
  Alignment _corner = Alignment.topRight;
  // The small window's top-left while it is being dragged.
  Offset? _drag;
  // Pictures shown the other way from their default (whole / filling).
  final Set<CallFeed> _flipped = {};

  CallFeedView _view(CallFeed feed) =>
      feed == CallFeed.local ? widget.local : widget.remote;

  BoxFit _fitFor(CallFeed feed, Size tile) {
    final aspect = _view(feed).aspect;
    if (aspect == null) return BoxFit.cover;
    final sameShape = (aspect >= 1) == (tile.width >= tile.height);
    final fit = sameShape ? BoxFit.cover : BoxFit.contain;
    if (!_flipped.contains(feed)) return fit;
    return fit == BoxFit.cover ? BoxFit.contain : BoxFit.cover;
  }

  Size _pipSize(Size stage, CallFeedView view) {
    final aspect = view.cameraOn ? view.aspect : null;
    final shape = (aspect ?? CallVideoStage.pipDefaultAspect).clamp(
      9 / 16,
      16 / 9,
    );
    final long = math.min(
      CallVideoStage.pipLongSide,
      stage.shortestSide * 0.42,
    );
    return shape >= 1 ? Size(long, long / shape) : Size(long * shape, long);
  }

  Rect _pipArea(Size stage, Size tile) {
    final insets = widget.pipInsets;
    final area = Rect.fromLTRB(
      insets.left,
      insets.top,
      stage.width - insets.right,
      stage.height - insets.bottom,
    );
    // A short screen (sideways) may leave no room between the bars.
    if (area.width < tile.width || area.height < tile.height) {
      return Offset.zero & stage;
    }
    return area;
  }

  Offset _clamp(Offset origin, Rect area, Size tile) => Offset(
    origin.dx.clamp(area.left, math.max(area.left, area.right - tile.width)),
    origin.dy.clamp(area.top, math.max(area.top, area.bottom - tile.height)),
  );

  Rect _pipRect(Size stage, CallFeedView view) {
    final tile = _pipSize(stage, view);
    final area = _pipArea(stage, tile);
    final drag = _drag;
    if (drag != null) return _clamp(drag, area, tile) & tile;
    return Offset(
          _corner.x < 0 ? area.left : area.right - tile.width,
          _corner.y < 0 ? area.top : area.bottom - tile.height,
        ) &
        tile;
  }

  void _swipe(DragEndDetails details) {
    final speed = details.primaryVelocity ?? 0;
    if (speed > _swipeSpeed) {
      if (_stacked) {
        widget.onMinimize();
      } else {
        setState(() => _stacked = true);
      }
    } else if (speed < -_swipeSpeed && _stacked) {
      setState(() => _stacked = false);
    }
  }

  // The two pictures one after the other along the long side of the
  // stage: each as long as its shape needs across the short side, the pair
  // centred. When both do not fit, a wide picture keeps its size (up to
  // half) and the other takes the rest, filled.
  (Rect, Rect) _stackRects(Size stage) {
    final wide = stage.width > stage.height;
    final along = wide ? stage.width : stage.height;
    final across = wide ? stage.height : stage.width;
    double? natural(CallFeedView view) {
      final aspect = view.cameraOn ? view.aspect : null;
      if (aspect == null || aspect <= 0) return null;
      return wide ? across * aspect : across / aspect;
    }

    final local = natural(widget.local);
    final remote = natural(widget.remote);
    final half = along / 2;
    final double first;
    final double second;
    if (local != null && remote != null && local + remote <= along) {
      (first, second) = (local, remote);
    } else if (remote != null && remote <= half) {
      (first, second) = (along - remote, remote);
    } else if (local != null && local <= half) {
      (first, second) = (local, along - local);
    } else {
      (first, second) = (half, half);
    }
    final start = (along - first - second) / 2;
    Rect span(double from, double length) => wide
        ? Rect.fromLTWH(from, 0, length, across)
        : Rect.fromLTWH(0, from, across, length);
    return (span(start, first), span(start + first, second));
  }

  void _flip(CallFeed feed) => setState(
    () => _flipped.contains(feed) ? _flipped.remove(feed) : _flipped.add(feed),
  );

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final stage = constraints.biggest;
        final full = Offset.zero & stage;
        final List<Widget> tiles;
        if (!widget.remotePresent) {
          tiles = [_big(CallFeed.local, full)];
        } else if (_stacked) {
          final (first, second) = _stackRects(stage);
          tiles = [_big(CallFeed.local, first), _big(CallFeed.remote, second)];
        } else {
          final big = _swapped ? CallFeed.local : CallFeed.remote;
          final small = _swapped ? CallFeed.remote : CallFeed.local;
          tiles = [_big(big, full), _small(small, stage)];
        }
        // The same keys whatever the layout, so a picture moves (and its
        // native view stays) rather than being built again.
        return Stack(children: tiles);
      },
    );
  }

  Widget _place(
    CallFeed feed,
    Rect rect, {
    required Widget gestures,
    required bool small,
  }) {
    final view = _view(feed);
    return AnimatedPositioned(
      key: ValueKey(feed),
      duration: small && _drag != null ? Duration.zero : _move,
      curve: Curves.easeOutCubic,
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      child: Semantics(
        label: view.label,
        child: Stack(
          fit: StackFit.expand,
          children: [
            CallVideoTile(
              video: view.video,
              aspect: view.aspect,
              fit: small ? BoxFit.cover : _fitFor(feed, rect.size),
              cameraOn: view.cameraOn,
              placeholder: view.placeholder,
              backdrop: small ? null : view.backdrop,
              badge: view.badge,
              radius: small ? Radii.sm : 0,
            ),
            // Over the native view, so the touches are Flutter's.
            gestures,
          ],
        ),
      ),
    );
  }

  Widget _big(CallFeed feed, Rect rect) => _place(
    feed,
    rect,
    small: false,
    gestures: GestureDetector(
      key: Key('call.tile.${feed.name}'),
      behavior: HitTestBehavior.opaque,
      onTap: widget.onTap,
      onDoubleTap: () => _flip(feed),
      onVerticalDragEnd: widget.remotePresent ? _swipe : null,
    ),
  );

  Widget _small(CallFeed feed, Size stage) {
    final view = _view(feed);
    final rect = _pipRect(stage, view);
    final area = _pipArea(stage, rect.size);
    return _place(
      feed,
      rect,
      small: true,
      gestures: GestureDetector(
        key: Key('call.tile.${feed.name}'),
        behavior: HitTestBehavior.opaque,
        onTap: () => setState(() => _swapped = !_swapped),
        onPanStart: (_) => setState(() => _drag = rect.topLeft),
        onPanUpdate: (details) => setState(
          () => _drag = _clamp(
            (_drag ?? rect.topLeft) + details.delta,
            area,
            rect.size,
          ),
        ),
        // From the drag itself: the last move may not have been laid out
        // yet when the finger lifts.
        onPanEnd: (_) => setState(() {
          final dropped = (_drag ?? rect.topLeft) & rect.size;
          _corner = Alignment(
            dropped.center.dx < area.center.dx ? -1 : 1,
            dropped.center.dy < area.center.dy ? -1 : 1,
          );
          _drag = null;
        }),
      ),
    );
  }
}
