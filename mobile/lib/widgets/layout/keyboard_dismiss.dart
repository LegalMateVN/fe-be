import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';

// iOS-style keyboard handling for the whole app. Flutter only drops a text
// field's focus on a click outside it (mouse); on a phone the keyboard
// stayed up after tapping an empty spot. Here a TAP outside the field puts
// the keyboard away; a drag that starts outside (scrolling the
// conversation to read it) leaves it up. A field's own buttons (send,
// attach, mic) don't count as outside when they sit inside a
// TextFieldTapRegion with the field.
class DismissKeyboardOnTapOutside extends StatelessWidget {
  const DismissKeyboardOnTapOutside({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => Actions(
    actions: {
      EditableTextTapOutsideIntent:
          CallbackAction<EditableTextTapOutsideIntent>(
            onInvoke: (intent) {
              _unfocusOnTap(intent.pointerDownEvent, intent.focusNode);
              return null;
            },
          ),
    },
    child: child,
  );
}

// Follows the pointer that went down outside the field: unfocus when it
// lifts close to where it went down, do nothing once it has moved like a
// drag.
void _unfocusOnTap(PointerDownEvent down, FocusNode focusNode) {
  final router = GestureBinding.instance.pointerRouter;
  late final PointerRoute route;
  route = (event) {
    if (event is PointerMoveEvent) {
      if ((event.position - down.position).distance > kTouchSlop) {
        router.removeRoute(down.pointer, route);
      }
    } else if (event is PointerUpEvent) {
      router.removeRoute(down.pointer, route);
      focusNode.unfocus();
    } else if (event is PointerCancelEvent) {
      router.removeRoute(down.pointer, route);
    }
  };
  router.addRoute(down.pointer, route);
}

// Puts the keyboard away when a finger swipes down over [child] (the chat
// composer, below the line between the conversation and the question
// box), like pulling an iOS keyboard down. A raw pointer listener, so the
// text field's own gestures still work.
class SwipeDownToDismissKeyboard extends StatefulWidget {
  const SwipeDownToDismissKeyboard({super.key, required this.child});

  final Widget child;

  // How far down the finger has to move, mostly vertically.
  static const distance = 24.0;

  @override
  State<SwipeDownToDismissKeyboard> createState() =>
      _SwipeDownToDismissKeyboardState();
}

class _SwipeDownToDismissKeyboardState
    extends State<SwipeDownToDismissKeyboard> {
  final _starts = <int, Offset>{};

  @override
  Widget build(BuildContext context) => Listener(
    behavior: HitTestBehavior.translucent,
    onPointerDown: (event) => _starts[event.pointer] = event.position,
    onPointerMove: (event) {
      final start = _starts[event.pointer];
      if (start == null) return;
      final delta = event.position - start;
      if (delta.dy > SwipeDownToDismissKeyboard.distance &&
          delta.dy > delta.dx.abs() * 2) {
        _starts.remove(event.pointer);
        FocusManager.instance.primaryFocus?.unfocus();
      }
    },
    onPointerUp: (event) => _starts.remove(event.pointer),
    onPointerCancel: (event) => _starts.remove(event.pointer),
    child: widget.child,
  );
}
