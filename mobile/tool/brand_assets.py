"""Draws the source images of the launcher icon and the native splash.

The mark is the app's own logo (widgets/ui/brand_logo.dart): Material's
`balance_rounded` (Apache 2.0, the MaterialIcons font shipped with Flutter)
in white on LegalMateVN red. flutter_launcher_icons and flutter_native_splash
then cut these into every size each platform wants (pubspec.yaml,
mobile-app.md §6). Run again after changing the mark or the colors:

    python3 tool/brand_assets.py [path/to/MaterialIcons-Regular.otf]
    dart run flutter_launcher_icons && dart run flutter_native_splash:create
"""

import os
import sys

from PIL import Image, ImageDraw, ImageFont

# The red of the hero headers (theme/tokens/colors.dart, headerGradient).
RED_TOP = (0xE5, 0x38, 0x3B)
RED_BOTTOM = (0xC8, 0x10, 0x2E)
BALANCE_ROUNDED = chr(0xF02E0)
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'branding')


def material_font():
    if len(sys.argv) > 1:
        return sys.argv[1]
    flutter = os.path.expanduser('~/development/flutter')
    return os.path.join(
        flutter, 'bin/cache/artifacts/material_fonts/MaterialIcons-Regular.otf'
    )


def mark(canvas, glyph_size, color=(255, 255, 255, 255)):
    """The glyph centered on a transparent square canvas."""
    image = Image.new('RGBA', (canvas, canvas), (0, 0, 0, 0))
    font = ImageFont.truetype(material_font(), glyph_size)
    draw = ImageDraw.Draw(image)
    left, top, right, bottom = draw.textbbox((0, 0), BALANCE_ROUNDED, font=font)
    x = (canvas - (right - left)) / 2 - left
    y = (canvas - (bottom - top)) / 2 - top
    draw.text((x, y), BALANCE_ROUNDED, font=font, fill=color)
    return image


def gradient(size):
    """Diagonal red, lighter at the top left like the headers."""
    image = Image.new('RGB', (size, size))
    pixels = image.load()
    for y in range(size):
        for x in range(size):
            t = (x + y) / (2 * (size - 1))
            pixels[x, y] = tuple(
                round(a + (b - a) * t) for a, b in zip(RED_TOP, RED_BOTTOM)
            )
    return image


def main():
    os.makedirs(OUT, exist_ok=True)
    # Full icon (iOS, Android before 8): no transparency, the mark at about
    # half the width.
    icon = gradient(1024)
    icon.paste(mark(1024, 600), (0, 0), mark(1024, 600))
    icon.save(os.path.join(OUT, 'icon.png'))
    # Adaptive icon layers (Android 8+): the mark inside the 66% safe zone
    # of the 108dp foreground, the background drawn from the same red.
    foreground = mark(1024, 440)
    foreground.save(os.path.join(OUT, 'icon_foreground.png'))
    gradient(1024).save(os.path.join(OUT, 'icon_background.png'))
    # Android 13 themed icons tint this one.
    foreground.save(os.path.join(OUT, 'icon_monochrome.png'))
    # Splash: the mark alone; Android 12+ shows it inside a 2/3 circle of a
    # 288dp square (1152 px at xxxhdpi), older versions and iOS at 288dp.
    mark(1152, 520).save(os.path.join(OUT, 'splash.png'))


if __name__ == '__main__':
    main()
