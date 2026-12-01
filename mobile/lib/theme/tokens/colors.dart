import 'package:flutter/material.dart';

// The app's colors (mobile-app.md §4.2): LegalMateVN red used the way
// Viettel Tammi uses its red, on light grey with white cards. Read through
// `context.palette`, never as raw hex in screens or feature widgets.
@immutable
class AppPalette extends ThemeExtension<AppPalette> {
  const AppPalette({
    required this.brand,
    required this.brandDark,
    required this.brandSoft,
    required this.onBrand,
    required this.background,
    required this.surface,
    required this.surfaceMuted,
    required this.textPrimary,
    required this.textSecondary,
    required this.border,
    required this.ink,
    required this.onInk,
    required this.success,
    required this.successSoft,
    required this.warning,
    required this.warningSoft,
    required this.info,
    required this.infoSoft,
    required this.star,
    required this.headerGradient,
  });

  // The web's --primary (red-600 / red-400 in dark mode).
  final Color brand;
  final Color brandDark;
  // Tinted backgrounds: selected chips, icon wells, soft banners.
  final Color brandSoft;
  final Color onBrand;
  final Color background;
  final Color surface;
  final Color surfaceMuted;
  final Color textPrimary;
  final Color textSecondary;
  final Color border;
  // The black pill of primary actions ("Hoàn thành").
  final Color ink;
  final Color onInk;
  final Color success;
  final Color successSoft;
  final Color warning;
  final Color warningSoft;
  final Color info;
  final Color infoSoft;
  final Color star;
  // Hero headers: deep red at the top fading into the page background.
  final List<Color> headerGradient;

  static const light = AppPalette(
    brand: Color(0xFFDC2626),
    brandDark: Color(0xFFB91C1C),
    brandSoft: Color(0xFFFDECEC),
    onBrand: Color(0xFFFFFFFF),
    background: Color(0xFFF4F4F6),
    surface: Color(0xFFFFFFFF),
    surfaceMuted: Color(0xFFF0F0F3),
    textPrimary: Color(0xFF1C1C1E),
    textSecondary: Color(0xFF6B6B70),
    border: Color(0xFFE6E6EA),
    ink: Color(0xFF1C1C1E),
    onInk: Color(0xFFFFFFFF),
    success: Color(0xFF1E9E50),
    successSoft: Color(0xFFE6F6EC),
    warning: Color(0xFFD97706),
    warningSoft: Color(0xFFFEF3E2),
    info: Color(0xFF2563EB),
    infoSoft: Color(0xFFE8EFFD),
    star: Color(0xFFF5A524),
    headerGradient: [
      Color(0xFFC8102E),
      Color(0xFFE5383B),
      Color(0xFFF59FA3),
      Color(0xFFF4F4F6),
    ],
  );

  static const dark = AppPalette(
    brand: Color(0xFFF87171),
    brandDark: Color(0xFFEF4444),
    brandSoft: Color(0xFF3A1A1C),
    onBrand: Color(0xFF1C1C1E),
    background: Color(0xFF111113),
    surface: Color(0xFF1C1C1F),
    surfaceMuted: Color(0xFF26262A),
    textPrimary: Color(0xFFF4F4F5),
    textSecondary: Color(0xFFA1A1A8),
    border: Color(0xFF2E2E33),
    ink: Color(0xFFF4F4F5),
    onInk: Color(0xFF111113),
    success: Color(0xFF4ADE80),
    successSoft: Color(0xFF12301F),
    warning: Color(0xFFFBBF24),
    warningSoft: Color(0xFF33270F),
    info: Color(0xFF60A5FA),
    infoSoft: Color(0xFF14233D),
    star: Color(0xFFF5A524),
    headerGradient: [
      Color(0xFF7F1D1D),
      Color(0xFF991B1B),
      Color(0xFF3B1517),
      Color(0xFF111113),
    ],
  );

  @override
  AppPalette copyWith() => this;

  @override
  AppPalette lerp(AppPalette? other, double t) =>
      other == null || t < 0.5 ? this : other;
}

extension PaletteContext on BuildContext {
  AppPalette get palette => Theme.of(this).extension<AppPalette>()!;
}

// The payment gateways' own brand colours, for their wordmark tiles
// (widgets/wallet/provider_logo.dart, like the web's payment-logo.tsx).
// The same in both themes: they are the gateways' marks, not ours.
abstract final class ProviderColors {
  // payOS green (the web's emerald-600).
  static const payos = Color(0xFF059669);
  static const momo = Color(0xFFA50064);
  static const onProvider = Color(0xFFFFFFFF);
}

// The call screens (widgets/call/): dark in both themes, as a phone's call
// screen is, with white text and controls over the pictures.
abstract final class CallColors {
  // Behind everything, and the bands around a picture shown whole.
  static const stage = Color(0xFF111113);
  // A tile whose camera is off.
  static const tile = Color(0xFF1E2329);
  // Under text and icons laid over a picture.
  static const scrim = Color(0x8A000000);
  static const scrimClear = Color(0x00000000);
  // Over the blurred copy of a picture around the picture itself.
  static const blurTint = Color(0x59000000);
  // The "could not use the microphone / camera" banner.
  static const problem = Color(0xE6B42318);
  // The last minutes of the consultation, a weak connection.
  static const warning = Color(0xFFFBBF24);
}
