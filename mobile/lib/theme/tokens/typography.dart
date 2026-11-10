import 'package:flutter/material.dart';

// Be Vietnam Pro, bundled in assets/fonts so Android and iOS render the
// same Vietnamese glyphs (mobile-app.md §4.2).
abstract final class AppFonts {
  static const family = 'BeVietnamPro';
}

TextTheme buildTextTheme(Color primary, Color secondary) => TextTheme(
  // Large page titles ("Cuộc gọi", "Thiết lập mật khẩu mới").
  displaySmall: TextStyle(
    fontSize: 28,
    height: 1.25,
    fontWeight: FontWeight.w700,
    color: primary,
  ),
  headlineMedium: TextStyle(
    fontSize: 24,
    height: 1.3,
    fontWeight: FontWeight.w700,
    color: primary,
  ),
  // Detail page titles next to the back button.
  headlineSmall: TextStyle(
    fontSize: 22,
    height: 1.3,
    fontWeight: FontWeight.w700,
    color: primary,
  ),
  titleLarge: TextStyle(
    fontSize: 19,
    height: 1.35,
    fontWeight: FontWeight.w700,
    color: primary,
  ),
  // Section headings and card titles.
  titleMedium: TextStyle(
    fontSize: 17,
    height: 1.35,
    fontWeight: FontWeight.w700,
    color: primary,
  ),
  titleSmall: TextStyle(
    fontSize: 15,
    height: 1.35,
    fontWeight: FontWeight.w600,
    color: primary,
  ),
  bodyLarge: TextStyle(fontSize: 16, height: 1.5, color: primary),
  bodyMedium: TextStyle(fontSize: 15, height: 1.5, color: primary),
  bodySmall: TextStyle(fontSize: 13, height: 1.45, color: secondary),
  labelLarge: TextStyle(
    fontSize: 15,
    height: 1.3,
    fontWeight: FontWeight.w600,
    color: primary,
  ),
  labelMedium: TextStyle(
    fontSize: 13,
    height: 1.3,
    fontWeight: FontWeight.w500,
    color: primary,
  ),
  labelSmall: TextStyle(
    fontSize: 12,
    height: 1.3,
    fontWeight: FontWeight.w500,
    color: secondary,
  ),
);
