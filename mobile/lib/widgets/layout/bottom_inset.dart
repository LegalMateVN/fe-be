import 'package:flutter/widgets.dart';

// How much of the bottom of the screen a page must leave free: the floating
// tab bar inside a role's area, the home indicator elsewhere. AreaShell
// provides it; pages read it with bottomInset().
class BottomInset extends InheritedWidget {
  const BottomInset({super.key, required this.value, required super.child});

  final double value;

  @override
  bool updateShouldNotify(BottomInset old) => old.value != value;
}

double bottomInset(BuildContext context) =>
    context.dependOnInheritedWidgetOfExactType<BottomInset>()?.value ??
    MediaQuery.paddingOf(context).bottom;
