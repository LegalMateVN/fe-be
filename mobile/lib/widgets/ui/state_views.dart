import 'dart:async';

import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../services/core/api_exception.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import 'app_button.dart';

// Empty, error and loading states, centred, with an illustration-sized icon
// in a soft disc, a bold title and a grey line (mobile-app.md §4.1, 13).

class EmptyState extends StatelessWidget {
  const EmptyState({
    super.key,
    required this.title,
    this.message,
    this.icon = Icons.inbox_outlined,
    this.action,
    this.compact = false,
  });

  final String title;
  final String? message;
  final IconData icon;
  final Widget? action;
  // Inside a section instead of filling a page.
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final theme = Theme.of(context);
    return Center(
      child: Padding(
        padding: EdgeInsets.all(compact ? Space.md : Space.xxl),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: compact ? 64 : 112,
              height: compact ? 64 : 112,
              decoration: BoxDecoration(
                color: p.brandSoft,
                shape: BoxShape.circle,
              ),
              child: Icon(icon, size: compact ? 30 : 52, color: p.brand),
            ),
            const SizedBox(height: Space.md),
            Text(
              title,
              textAlign: TextAlign.center,
              style: theme.textTheme.titleMedium,
            ),
            if (message != null) ...[
              const SizedBox(height: Space.xs),
              Text(
                message!,
                textAlign: TextAlign.center,
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: p.textSecondary,
                ),
              ),
            ],
            if (action != null) ...[const SizedBox(height: Space.md), action!],
          ],
        ),
      ),
    );
  }
}

// The backend's translated message, or "can't connect", with a retry.
class ErrorState extends StatelessWidget {
  const ErrorState({
    super.key,
    required this.onRetry,
    this.error,
    this.fallback,
    this.compact = false,
  });

  final VoidCallback onRetry;
  final Object? error;
  final String? fallback;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return EmptyState(
      icon: Icons.cloud_off_outlined,
      compact: compact,
      title: errorMessage(l10n, error, fallback: fallback),
      action: AppButton(
        label: l10n.retry,
        icon: Icons.refresh_rounded,
        variant: AppButtonVariant.outline,
        expand: false,
        compact: true,
        onPressed: onRetry,
      ),
    );
  }
}

String errorMessage(AppLocalizations l10n, Object? error, {String? fallback}) {
  if (error is ApiException) {
    if (error.message != null && error.message!.isNotEmpty) {
      return error.message!;
    }
    if (error.isNetworkError) return l10n.connectionError;
  }
  return fallback ?? l10n.loadError;
}

class LoadingView extends StatelessWidget {
  const LoadingView({super.key, this.compact = false});

  final bool compact;

  // A load faster than this shows no spinner at all, so pages that open
  // with data a moment away don't flash one (the "blink" on fast loads).
  static const delay = Duration(milliseconds: 300);

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsets.all(compact ? Space.md : Space.xxl),
    child: const Center(child: _DelayedSpinner()),
  );
}

class _DelayedSpinner extends StatefulWidget {
  const _DelayedSpinner();

  @override
  State<_DelayedSpinner> createState() => _DelayedSpinnerState();
}

class _DelayedSpinnerState extends State<_DelayedSpinner> {
  bool _show = false;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer(LoadingView.delay, () => setState(() => _show = true));
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedOpacity(
    opacity: _show ? 1 : 0,
    duration: const Duration(milliseconds: 200),
    // Keeps its size while hidden, so nothing moves when it fades in.
    child: const SizedBox.square(
      dimension: 36,
      child: CircularProgressIndicator(strokeWidth: 2.6),
    ),
  );
}
