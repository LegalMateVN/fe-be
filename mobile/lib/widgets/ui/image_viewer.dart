import 'package:flutter/material.dart';

// A picture full screen on black, pinch to zoom, a close button. The button
// sits on a dark disc with a light ring, so it stays visible over a white
// screenshot or photo (a bare white X vanished into the user guide's light
// screenshots).
Future<void> showImageViewer(BuildContext context, String url) => _show(
  context,
  Image.network(
    url,
    errorBuilder: (_, _, _) => const Icon(
      Icons.broken_image_outlined,
      color: Colors.white54,
      size: 48,
    ),
  ),
);

// The same for a picture bundled with the app (the user guide's shots).
Future<void> showAssetViewer(BuildContext context, String asset) =>
    _show(context, Image.asset(asset));

Future<void> _show(BuildContext context, Widget image) => showDialog<void>(
  context: context,
  useRootNavigator: true,
  barrierColor: Colors.black87,
  builder: (context) => Dialog.fullscreen(
    backgroundColor: Colors.black,
    child: Stack(
      children: [
        Positioned.fill(
          child: InteractiveViewer(maxScale: 4, child: Center(child: image)),
        ),
        SafeArea(
          child: Align(
            alignment: Alignment.topRight,
            child: Padding(
              padding: const EdgeInsets.all(8),
              child: IconButton(
                key: const Key('imageViewer.close'),
                tooltip: MaterialLocalizations.of(context).closeButtonTooltip,
                onPressed: () => Navigator.pop(context),
                style: IconButton.styleFrom(
                  backgroundColor: Colors.black.withValues(alpha: 0.6),
                  foregroundColor: Colors.white,
                  side: BorderSide(color: Colors.white.withValues(alpha: 0.5)),
                  minimumSize: const Size.square(44),
                ),
                icon: const Icon(Icons.close_rounded),
              ),
            ),
          ),
        ),
      ],
    ),
  ),
);
