import 'package:flutter/material.dart';

// The web's palette (frontend/app/globals.css): --primary is red-600 in the
// light theme and red-400 in the dark one.
abstract final class AppTheme {
  static const _primaryLight = Color(0xFFDC2626);
  static const _primaryDark = Color(0xFFF87171);

  static ThemeData light() => _build(
    ColorScheme.fromSeed(
      seedColor: _primaryLight,
      primary: _primaryLight,
      onPrimary: Colors.white,
      surface: Colors.white,
    ),
  );

  static ThemeData dark() => _build(
    ColorScheme.fromSeed(
      seedColor: _primaryLight,
      brightness: Brightness.dark,
      primary: _primaryDark,
      onPrimary: const Color(0xFF1F1F1F),
      surface: const Color(0xFF171717),
    ),
  );

  static ThemeData _build(ColorScheme scheme) => ThemeData(
    colorScheme: scheme,
    scaffoldBackgroundColor: scheme.surface,
    inputDecorationTheme: InputDecorationTheme(
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size.fromHeight(48),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        minimumSize: const Size.fromHeight(48),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      ),
    ),
  );
}
