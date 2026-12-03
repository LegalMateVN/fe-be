import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/app_button.dart';

// Says why the app signed itself out (another phone signed in to the
// account, the session expired, the account was locked), in the middle of
// whatever screen is open. Only its red button closes it; the router then
// opens the sign-in screen (routerProvider, signedOutWithNotice).
Future<void> showSignedOutDialog(
  BuildContext context, {
  required String title,
  required String message,
  required String signInLabel,
}) => showDialog<void>(
  context: context,
  barrierDismissible: false,
  builder: (context) {
    final palette = context.palette;
    final textTheme = Theme.of(context).textTheme;
    return PopScope(
      canPop: false,
      child: Dialog(
        insetPadding: const EdgeInsets.symmetric(horizontal: Space.xl),
        shape: RoundedRectangleBorder(borderRadius: Radii.card),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            Space.lg,
            Space.xl,
            Space.lg,
            Space.lg,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 64,
                height: 64,
                decoration: BoxDecoration(
                  color: palette.brandSoft,
                  shape: BoxShape.circle,
                ),
                child: Icon(
                  Icons.logout_rounded,
                  size: 32,
                  color: palette.brand,
                ),
              ),
              const SizedBox(height: Space.md),
              Text(
                title,
                textAlign: TextAlign.center,
                style: textTheme.titleLarge?.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: Space.xs),
              Text(
                message,
                textAlign: TextAlign.center,
                style: textTheme.bodyMedium?.copyWith(
                  color: palette.textSecondary,
                  height: 1.4,
                ),
              ),
              const SizedBox(height: Space.lg),
              AppButton(
                key: const Key('signedOut.signIn'),
                label: signInLabel,
                variant: AppButtonVariant.brand,
                onPressed: () => Navigator.pop(context),
              ),
            ],
          ),
        ),
      ),
    );
  },
);
