import 'package:flutter/material.dart';

// iOS-style keyboard handling for the whole app. Flutter only drops a text
// field's focus on a tap outside it for mouse clicks; on a phone the
// keyboard stayed up after tapping an empty spot, so it is dropped for
// touches too. A field's own buttons (send, attach, mic) can keep it up by
// sitting inside a TextFieldTapRegion with the field.
class DismissKeyboardOnTapOutside extends StatelessWidget {
  const DismissKeyboardOnTapOutside({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => Actions(
    actions: {
      EditableTextTapOutsideIntent:
          CallbackAction<EditableTextTapOutsideIntent>(
            onInvoke: (intent) {
              intent.focusNode.unfocus();
              return null;
            },
          ),
    },
    child: child,
  );
}

// Dragging a list (the conversation, a form) puts the keyboard away, like
// swiping down in an iOS chat.
class AppScrollBehavior extends MaterialScrollBehavior {
  const AppScrollBehavior();

  @override
  ScrollViewKeyboardDismissBehavior getKeyboardDismissBehavior(
    BuildContext context,
  ) => ScrollViewKeyboardDismissBehavior.onDrag;
}
