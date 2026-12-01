import 'package:flutter/widgets.dart';

// Spacing, radii, sizes and shadows (mobile-app.md §4.2).
abstract final class Space {
  static const xxs = 4.0;
  static const xs = 8.0;
  static const sm = 12.0;
  static const md = 16.0;
  static const lg = 20.0;
  static const xl = 24.0;
  static const xxl = 32.0;

  // Side margin of every page.
  static const page = 16.0;
}

abstract final class Radii {
  static const xs = 8.0;
  static const sm = 12.0;
  static const md = 16.0;
  static const lg = 20.0;
  static const xl = 28.0;
  static const pill = 999.0;

  static final card = BorderRadius.circular(lg);
  static final field = BorderRadius.circular(lg);
  static final pillAll = BorderRadius.circular(pill);
}

abstract final class Sizes {
  static const button = 52.0;
  static const field = 60.0;
  static const search = 48.0;
  static const circleButton = 44.0;
  static const navBar = 68.0;
  // A round floating button over the tab bar.
  static const fab = 56.0;
}

abstract final class Shadows {
  static const card = [
    BoxShadow(color: Color(0x0F000000), blurRadius: 16, offset: Offset(0, 4)),
  ];
  static const floating = [
    BoxShadow(color: Color(0x1F000000), blurRadius: 24, offset: Offset(0, 8)),
  ];
}
