import 'package:flutter/material.dart';

import '../../theme/tokens/dimens.dart';

class PromoAction {
  const PromoAction(this.label, this.onTap, {this.key});

  final String label;
  final VoidCallback onTap;
  final Key? key;
}

// One banner of the home deck: a pastel picture filling the card (its
// subject on the right), the promise in dark text on its empty left side,
// and pill shortcuts in the banner's own colour.
class HomeBanner {
  const HomeBanner({
    required this.title,
    required this.subtitle,
    required this.image,
    required this.color,
    required this.background,
    required this.actions,
    this.imageAlignment = Alignment.centerRight,
  });

  final String title;
  final String subtitle;
  final String image;
  // The shortcuts' colour.
  final Color color;
  // The picture's own pastel background, for the card around it.
  final Color background;
  // Which part of the picture stays in view: its subject, away from the text.
  final Alignment imageAlignment;
  final List<PromoAction> actions;
}

// The big card on the home header (Tammi's "Giải trí đã đời"): the deck in
// HomeBannerDeck stacks several of these.
class HomePromoCard extends StatelessWidget {
  const HomePromoCard({super.key, required this.banner});

  final HomeBanner banner;

  static const height = 232.0;

  // Dark text on the art's pastel background, as in Tammi.
  static const _ink = Color(0xFF1C1B29);

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final c = banner.color;
    return Container(
      height: height,
      decoration: BoxDecoration(
        color: banner.background,
        borderRadius: BorderRadius.circular(Radii.xl),
        border: Border.all(color: Colors.white.withValues(alpha: 0.8)),
        boxShadow: Shadows.floating,
      ),
      clipBehavior: Clip.antiAlias,
      child: Stack(
        fit: StackFit.expand,
        children: [
          // The picture on the right part only, its left edge melting
          // into the card, which is painted in the picture's own background.
          Positioned(
            top: 0,
            bottom: 0,
            right: 0,
            left: 0,
            child: FractionallySizedBox(
              alignment: Alignment.centerRight,
              widthFactor: 0.54,
              child: ShaderMask(
                blendMode: BlendMode.dstIn,
                shaderCallback: (rect) => const LinearGradient(
                  colors: [Colors.transparent, Colors.black],
                  stops: [0, 0.16],
                ).createShader(rect),
                child: Image.asset(
                  banner.image,
                  fit: BoxFit.cover,
                  alignment: banner.imageAlignment,
                ),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(Space.lg, Space.lg, 0, Space.md),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // The title may reach over the picture's faded edge, as in
                // Tammi; the smaller text stays clear of it.
                FractionallySizedBox(
                  widthFactor: 0.64,
                  child: Text(
                    banner.title,
                    style: theme.textTheme.headlineSmall?.copyWith(color: _ink),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
                const SizedBox(height: Space.xs),
                FractionallySizedBox(
                  widthFactor: 0.5,
                  child: Text(
                    banner.subtitle,
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: _ink.withValues(alpha: 0.72),
                    ),
                    maxLines: 3,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
                const Spacer(),
                // No scrolling here (a sideways drag swipes the deck): the
                // row shrinks to fit when its pills are wider than the card.
                Padding(
                  padding: const EdgeInsets.only(right: Space.lg),
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    alignment: Alignment.centerLeft,
                    child: Row(
                      children: [
                        for (var i = 0; i < banner.actions.length; i++) ...[
                          if (i > 0) const SizedBox(width: Space.xs),
                          _GlassChip(
                            key: banner.actions[i].key,
                            label: banner.actions[i].label,
                            primary: i == 0,
                            color: c,
                            onTap: banner.actions[i].onTap,
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

// A pill on the picture: the first one solid in the banner's colour, the
// rest frosted white.
class _GlassChip extends StatelessWidget {
  const _GlassChip({
    super.key,
    required this.label,
    required this.primary,
    required this.color,
    required this.onTap,
  });

  final String label;
  final bool primary;
  final Color color;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Material(
    color: primary ? color : Colors.white.withValues(alpha: 0.8),
    shape: StadiumBorder(
      side: BorderSide(
        color: primary ? color : Colors.white.withValues(alpha: 0.9),
      ),
    ),
    clipBehavior: Clip.antiAlias,
    child: InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: Space.md, vertical: 9),
        child: Text(
          label,
          style: Theme.of(context).textTheme.labelMedium?.copyWith(
            color: primary ? Colors.white : HomePromoCard._ink,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
    ),
  );
}
