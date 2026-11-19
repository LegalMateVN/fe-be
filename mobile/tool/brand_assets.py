"""Draws the source image of the native splash.

The mark is the app's own logo (widgets/ui/brand_logo.dart): Material's
`balance_rounded` (Apache 2.0, the MaterialIcons font shipped with Flutter)
in white, shown on LegalMateVN red. flutter_native_splash then cuts it into
every size each platform wants (pubspec.yaml, mobile-app.md §6). The
launcher icon is the LM logo instead, drawn by tool/app_icon.py. Run again
after changing the mark:

    python3 tool/brand_assets.py [path/to/MaterialIcons-Regular.otf]
    dart run flutter_native_splash:create
"""

import os
import sys

from PIL import Image, ImageDraw, ImageFont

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


def main():
    os.makedirs(OUT, exist_ok=True)
    # Splash: the mark alone; Android 12+ shows it inside a 2/3 circle of a
    # 288dp square (1152 px at xxxhdpi), older versions and iOS at 288dp.
    mark(1152, 520).save(os.path.join(OUT, 'splash.png'))


if __name__ == '__main__':
    main()
