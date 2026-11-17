"""Cuts the app icon and the notification icon out of the LegalMateVN logo.

The logo is the red "LM" mark (a pillar and an M inside a swoosh), kept in
assets/branding/logo_mark.png on a transparent background. Every launcher
icon size and the Android notification icon are drawn from it here, so the
platform folders need no other tool:

    python3 tool/app_icon.py                      # redraw every size
    python3 tool/app_icon.py --from-artwork a.png # first cut the mark out of
                                                  # a red-on-white artwork

- iOS: the full icon on white without transparency (the App Store refuses
  alpha); iOS rounds the corners itself. iOS notifications show this icon.
- Android 7 (minSdk 24): a white rounded square on a transparent canvas.
- Android 8+: adaptive icon, white background and the mark as foreground
  (mipmap-anydpi-v26/ic_launcher.xml insets it by 16%), plus the monochrome
  layer Android 13 tints for themed icons.
- Android notifications: ic_notification, the mark as a white silhouette on
  transparent, as the status bar requires (services/push_notifier.dart).
"""

import argparse
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
BRANDING = os.path.join(ROOT, 'assets', 'branding')
MARK = os.path.join(BRANDING, 'logo_mark.png')
RES = os.path.join(ROOT, 'android', 'app', 'src', 'main', 'res')
IOS = os.path.join(ROOT, 'ios', 'Runner', 'Assets.xcassets',
                   'AppIcon.appiconset')

WHITE = (255, 255, 255)
DENSITIES = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
IOS_SIZES = {
    '20x20@1x': 20, '20x20@2x': 40, '20x20@3x': 60,
    '29x29@1x': 29, '29x29@2x': 58, '29x29@3x': 87,
    '40x40@1x': 40, '40x40@2x': 80, '40x40@3x': 120,
    '60x60@2x': 120, '60x60@3x': 180,
    '76x76@1x': 76, '76x76@2x': 152, '83.5x83.5@2x': 167,
    '1024x1024@1x': 1024,
}


def cut_mark(artwork):
    """The red mark of a red-on-white artwork, on transparent."""
    rgb = np.asarray(Image.open(artwork).convert('RGB')).astype(float)
    r, g = rgb[..., 0], rgb[..., 1]
    # Only the mark is this red: the artwork's frame, shadow and glow are
    # pale pink at most.
    ys, xs = np.where(r - g > 120)
    pad = 16
    top, bottom = ys.min() - pad, ys.max() + pad + 1
    left, right = xs.min() - pad, xs.max() + pad + 1
    rgb = rgb[top:bottom, left:right]
    g = rgb[..., 1]
    # The mark's red keeps green below 40 and the paper is near 254: green
    # alone gives the coverage of each edge pixel.
    alpha = np.clip((250 - g) / 210, 0, 1)
    alpha[alpha < 0.05] = 0
    safe = np.maximum(alpha, 1e-6)[..., None]
    color = np.clip((rgb - (1 - alpha[..., None]) * 254) / safe, 0, 255)
    out = np.dstack([color, alpha * 255]).round().astype(np.uint8)
    mark = Image.fromarray(out, 'RGBA')
    return mark.crop(mark.getbbox())


def placed(mark, size, width, color=None):
    """The mark `width` (fraction of `size`) wide, centered on transparent."""
    w = round(size * width)
    h = round(mark.height * w / mark.width)
    scaled = mark.resize((w, h), Image.LANCZOS)
    if color is not None:
        solid = Image.new('RGBA', scaled.size, color + (255,))
        solid.putalpha(scaled.getchannel('A'))
        scaled = solid
    canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    canvas.alpha_composite(scaled, ((size - w) // 2, (size - h) // 2))
    return canvas


def full_icon(mark, size):
    """iOS: the mark on white, edge to edge, no alpha."""
    icon = Image.new('RGBA', (size, size), WHITE + (255,))
    icon.alpha_composite(placed(mark, size, 0.76))
    return icon.convert('RGB')


def rounded_icon(mark, size):
    """Android 7: a white rounded square with a faint shadow."""
    scale = 4  # drawn large, then scaled down for smooth corners
    big = size * scale
    inset, radius = round(big * 0.06), round(big * 0.2)
    box = (inset, inset, big - inset, big - inset)
    shadow = Image.new('L', (big, big), 0)
    ImageDraw.Draw(shadow).rounded_rectangle(
        (box[0], box[1] + big * 0.012, box[2], box[3] + big * 0.012),
        radius, fill=60)
    shadow = shadow.filter(ImageFilter.GaussianBlur(big * 0.015))
    icon = Image.new('RGBA', (big, big), (0, 0, 0, 0))
    icon.putalpha(shadow)
    card = Image.new('L', (big, big), 0)
    ImageDraw.Draw(card).rounded_rectangle(box, radius, fill=255)
    white = Image.new('RGBA', (big, big), WHITE + (255,))
    icon.paste(white, (0, 0), card)
    icon.alpha_composite(placed(mark, big, 0.66))
    return icon.resize((size, size), Image.LANCZOS)


def save(image, *path):
    full = os.path.join(*path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    image.save(full, optimize=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--from-artwork')
    args = parser.parse_args()
    if args.from_artwork:
        save(cut_mark(args.from_artwork), MARK)
    mark = Image.open(MARK).convert('RGBA')

    # Sources kept for flutter_launcher_icons (pubspec.yaml).
    save(full_icon(mark, 1024), BRANDING, 'icon.png')
    save(Image.new('RGB', (1024, 1024), WHITE), BRANDING,
         'icon_background.png')
    # 0.74 of the layer, inset 16% by ic_launcher.xml: about half of the
    # 108dp icon, inside the 66dp safe circle every launcher mask keeps.
    save(placed(mark, 1024, 0.74), BRANDING, 'icon_foreground.png')
    save(placed(mark, 1024, 0.74, WHITE), BRANDING, 'icon_monochrome.png')

    for name, pixels in IOS_SIZES.items():
        save(full_icon(mark, pixels), IOS, f'Icon-App-{name}.png')

    for density, factor in DENSITIES.items():
        layer = round(108 * factor)
        save(rounded_icon(mark, round(48 * factor)),
             RES, f'mipmap-{density}', 'ic_launcher.png')
        save(Image.new('RGB', (layer, layer), WHITE),
             RES, f'drawable-{density}', 'ic_launcher_background.png')
        save(placed(mark, layer, 0.74),
             RES, f'drawable-{density}', 'ic_launcher_foreground.png')
        save(placed(mark, layer, 0.74, WHITE),
             RES, f'drawable-{density}', 'ic_launcher_monochrome.png')
        # 24dp with the mark in the 22dp live area.
        save(placed(mark, round(24 * factor), 22 / 24, WHITE),
             RES, f'drawable-{density}', 'ic_notification.png')


if __name__ == '__main__':
    main()
