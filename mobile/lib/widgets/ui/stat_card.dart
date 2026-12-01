import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import 'app_card.dart';

// One of the two-column figure cards: a tinted icon, a label, a big colored
// number and the diagonal arrow (mobile-app.md §4.1, 10).
class StatCard extends StatelessWidget {
  const StatCard({
    super.key,
    required this.icon,
    required this.label,
    required this.value,
    this.color,
    this.onTap,
    this.valueFontSize,
  });

  final IconData icon;
  final String label;
  final String value;
  final Color? color;
  final VoidCallback? onTap;
  // Set by StatCardRow so cards side by side share one number size.
  final double? valueFontSize;

  StatCard _withValueSize(double size) => StatCard(
    key: key,
    icon: icon,
    label: label,
    value: value,
    color: color,
    onTap: onTap,
    valueFontSize: size,
  );

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final tint = color ?? p.brand;
    final theme = Theme.of(context);
    return AppCard(
      onTap: onTap,
      shadow: true,
      bordered: false,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: tint.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(Radii.sm),
            ),
            child: Icon(icon, color: tint, size: 26),
          ),
          const SizedBox(height: Space.sm),
          Text(label, style: theme.textTheme.bodyMedium),
          const SizedBox(height: Space.xxs),
          Row(
            children: [
              // Long amounts ("₫1,250,000") shrink instead of being cut.
              Expanded(
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: Alignment.centerLeft,
                  child: Text(
                    value,
                    maxLines: 1,
                    style: theme.textTheme.headlineSmall?.copyWith(
                      color: tint,
                      fontSize: valueFontSize,
                    ),
                  ),
                ),
              ),
              const SizedBox(width: Space.xs),
              if (onTap != null)
                Container(
                  padding: const EdgeInsets.all(6),
                  decoration: BoxDecoration(
                    color: tint.withValues(alpha: 0.1),
                    shape: BoxShape.circle,
                  ),
                  child: Icon(Icons.north_east_rounded, size: 18, color: tint),
                ),
            ],
          ),
        ],
      ),
    );
  }
}

// Stat cards side by side with their numbers at one size: the largest at
// which the longest still fits. Each card shrinking its own number left a
// long amount small beside a short one big, and the cards different
// heights ("165.978.000 đ" next to "252.000 đ" on a 354dp phone).
class StatCardRow extends StatelessWidget {
  const StatCardRow({super.key, required this.cards});

  final List<StatCard> cards;

  // The diagonal arrow of a tappable card and its gap.
  static const _arrowWidth = Space.xs + 6 * 2 + 18;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, constraints) {
      final style = Theme.of(context).textTheme.headlineSmall!;
      final base = style.fontSize!;
      final cardWidth =
          (constraints.maxWidth - Space.sm * (cards.length - 1)) /
              cards.length -
          Space.md * 2;
      var size = base;
      for (final card in cards) {
        final room = cardWidth - (card.onTap == null ? 0 : _arrowWidth);
        final painter = TextPainter(
          text: TextSpan(text: card.value, style: style),
          textDirection: Directionality.of(context),
          textScaler: MediaQuery.textScalerOf(context),
          maxLines: 1,
        )..layout();
        if (painter.width > room && room > 0) {
          size = math.min(size, base * room / painter.width);
        }
        painter.dispose();
      }
      return Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          for (var i = 0; i < cards.length; i++) ...[
            if (i > 0) const SizedBox(width: Space.sm),
            Expanded(child: cards[i]._withValueSize(size)),
          ],
        ],
      );
    },
  );
}
