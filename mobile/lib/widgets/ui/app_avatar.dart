import 'package:flutter/material.dart';

import '../../config/env.dart';
import '../../l10n/generated/app_localizations.dart';
import '../../theme/tokens/colors.dart';
import '../../utils/format.dart';
import 'image_viewer.dart';

// A round photo, or the initials on a soft brand disc. Photo links the
// local backend built (localhost) are pointed where this device reaches it.
// [viewable]: a tap opens the photo full screen (profiles, the account
// page, a consultation's other party), as on the web.
class AppAvatar extends StatelessWidget {
  const AppAvatar({
    super.key,
    required this.name,
    this.imageUrl,
    this.size = 48,
    this.solid = false,
    this.viewable = false,
  });

  final String name;
  final String? imageUrl;
  final double size;
  // Brand red disc with white initials (the profile header).
  final bool solid;
  final bool viewable;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final url = imageUrl;
    final avatar = CircleAvatar(
      radius: size / 2,
      backgroundColor: solid ? p.brand : p.brandSoft,
      // Decoded at the size it is drawn: a phone photo (3000 × 4000) was
      // decoded in full for a 56 dp circle, so the lawyer list showed the
      // initials long before (or instead of) the photo.
      foregroundImage: url == null || url.isEmpty
          ? null
          : ResizeImage(
              NetworkImage(Env.reachable(url)),
              width: (size * MediaQuery.devicePixelRatioOf(context)).ceil(),
            ),
      // A photo that fails to load leaves the initials showing.
      onForegroundImageError: url == null || url.isEmpty ? null : (_, _) {},
      child: Text(
        nameInitials(name),
        style: TextStyle(
          color: solid ? p.onBrand : p.brand,
          fontWeight: FontWeight.w700,
          fontSize: size * 0.36,
        ),
      ),
    );
    if (!viewable || url == null || url.isEmpty) return avatar;
    final label = '${AppLocalizations.of(context).viewPhoto}: $name';
    return Semantics(
      button: true,
      label: label,
      child: Tooltip(
        message: label,
        child: InkWell(
          key: const Key('avatar.view'),
          customBorder: const CircleBorder(),
          onTap: () => showImageViewer(context, Env.reachable(url)),
          child: avatar,
        ),
      ),
    );
  }
}
