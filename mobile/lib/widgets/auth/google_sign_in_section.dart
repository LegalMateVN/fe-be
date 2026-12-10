import 'dart:math';

import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../config/env.dart';
import '../../l10n/generated/app_localizations.dart';
import '../../models/legal.dart';
import '../../router/routes.dart';
import '../../services/core/api_exception.dart';
import '../../state/auth_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../legal/legal_labels.dart';
import '../ui/app_button.dart';
import '../ui/form_banner.dart';

// "or — Continue with Google" under the sign-in and sign-up forms, as the
// web's GoogleSignInButton (keycloak-auth.md, "Đăng nhập bằng Google").
// Nothing at all until Google is set up on the Keycloak side. A first
// sign-in makes a client account straight away, so the line under the
// button says that going on means agreeing to the terms.
//
// `orBelow`: on the sign-up screen the button comes first and "or" leads
// on to the form below it (its own button is pinned at the bottom); on the
// sign-in screen it follows the form's button.
class GoogleSignInSection extends ConsumerStatefulWidget {
  const GoogleSignInSection({super.key, this.orBelow = false});

  final bool orBelow;

  @override
  ConsumerState<GoogleSignInSection> createState() =>
      _GoogleSignInSectionState();
}

class _GoogleSignInSectionState extends ConsumerState<GoogleSignInSection> {
  final _taps = <LegalSlug, TapGestureRecognizer>{};
  bool _busy = false;
  String? _error;

  TapGestureRecognizer _tapFor(LegalSlug slug) => _taps.putIfAbsent(
    slug,
    () =>
        TapGestureRecognizer()
          ..onTap = () => context.push(Routes.legalDocument(slug.value)),
  );

  @override
  void dispose() {
    for (final tap in _taps.values) {
      tap.dispose();
    }
    super.dispose();
  }

  Future<void> _continue() async {
    final config = ref.read(googleSignInConfigProvider).value;
    if (config == null) return;
    final l10n = AppLocalizations.of(context);
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final signedIn = await ref
          .read(authControllerProvider.notifier)
          .loginWithGoogle(config);
      // Off the sign-in screen, like the password sign-in.
      if (signedIn && mounted) context.go(Routes.home);
    } on GoogleSignInFailed {
      _error = l10n.googleSignInFailed;
    } on ApiException catch (error) {
      final data = error.data;
      _error = switch (data is Map ? data['accountRole'] : null) {
        'lawyer' => l10n.googleLawyerUsePassword,
        'admin' ||
        'accountant' => l10n.adminUseWeb('${Env.webBaseUrl}/admin/login'),
        _ => error.message ?? l10n.connectionError,
      };
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final config = ref.watch(googleSignInConfigProvider).value;
    if (config == null) return const SizedBox.shrink();
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final p = context.palette;
    final small = theme.textTheme.bodySmall?.copyWith(
      color: p.textSecondary,
      height: 1.45,
    );
    final link = small?.copyWith(color: p.brand, fontWeight: FontWeight.w600);

    final or = Row(
      children: [
        Expanded(child: Divider(color: p.border)),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: Space.sm),
          child: Text(l10n.authOr, style: small),
        ),
        Expanded(child: Divider(color: p.border)),
      ],
    );

    return Column(
      key: const Key('google.section'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (!widget.orBelow) ...[
          const SizedBox(height: Space.md),
          or,
          const SizedBox(height: Space.md),
        ],
        AppButton(
          key: const Key('google.continue'),
          label: l10n.continueWithGoogle,
          variant: AppButtonVariant.outline,
          leading: const GoogleLogo(),
          loading: _busy,
          onPressed: _continue,
        ),
        const SizedBox(height: Space.sm),
        Text.rich(
          TextSpan(
            children: [
              TextSpan(text: '${l10n.googleTermsPrefix} '),
              TextSpan(
                text: legalTitle(l10n, LegalSlug.termsOfUse),
                style: link,
                recognizer: _tapFor(LegalSlug.termsOfUse),
              ),
              TextSpan(text: ' ${l10n.legalAnd} '),
              TextSpan(
                text: legalTitle(l10n, LegalSlug.privacyPolicy),
                style: link,
                recognizer: _tapFor(LegalSlug.privacyPolicy),
              ),
              const TextSpan(text: '.'),
            ],
          ),
          key: const Key('google.terms'),
          textAlign: TextAlign.center,
          style: small,
        ),
        if (_error != null) ...[
          const SizedBox(height: Space.sm),
          FormBanner.error(_error!),
        ],
        if (widget.orBelow) ...[const SizedBox(height: Space.md), or],
      ],
    );
  }
}

// Google's "G" in its four colours, drawn rather than shipped as an image.
class GoogleLogo extends StatelessWidget {
  const GoogleLogo({super.key, this.size = 20});

  final double size;

  @override
  Widget build(BuildContext context) => SizedBox.square(
    dimension: size,
    child: const CustomPaint(painter: _GoogleLogoPainter()),
  );
}

class _GoogleLogoPainter extends CustomPainter {
  const _GoogleLogoPainter();

  static const _blue = Color(0xFF4285F4);
  static const _green = Color(0xFF34A853);
  static const _yellow = Color(0xFFFBBC05);
  static const _red = Color(0xFFEA4335);

  @override
  void paint(Canvas canvas, Size size) {
    final stroke = size.width * 0.2;
    final rect = Rect.fromLTWH(
      stroke / 2,
      stroke / 2,
      size.width - stroke,
      size.height - stroke,
    );
    double rad(double degrees) => degrees * pi / 180;
    Paint arc(Color color) => Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke;

    // Clockwise from three o'clock; the gap is the upper right.
    canvas
      ..drawArc(rect, rad(215), rad(100), false, arc(_red))
      ..drawArc(rect, rad(145), rad(70), false, arc(_yellow))
      ..drawArc(rect, rad(45), rad(100), false, arc(_green))
      ..drawArc(rect, rad(0), rad(45), false, arc(_blue))
      ..drawRect(
        Rect.fromLTRB(
          size.width / 2,
          size.height / 2 - stroke / 2,
          size.width - stroke / 2,
          size.height / 2 + stroke / 2,
        ),
        Paint()..color = _blue,
      );
  }

  @override
  bool shouldRepaint(_GoogleLogoPainter oldDelegate) => false;
}
