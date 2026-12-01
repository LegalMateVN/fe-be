"""Draws the source images of the native splash.

The mark is the red LM logo (assets/branding/logo_mark.png, cut by
tool/app_icon.py). Red on the red of the splash would vanish, so it sits on
white, the way the launcher icon and the web header show it:

- splash.png (iOS, Android before 12): the mark in a white rounded tile,
  like the app's own wait screen (widgets/ui/brand_logo.dart).
- splash_android12.png: the mark alone. Android 12+ draws the splash icon
  in a circle and paints `icon_background_color` (white, pubspec.yaml)
  behind it, so the circle is the tile there.

flutter_native_splash then cuts both into every size each platform wants
(pubspec.yaml, mobile-app.md §6).

The web takes the same logo from here (frontend/components/brand-mark.tsx):
public/brand/logo-mark.png for the pages, and the browser tab and home
screen icons in app/ that Next.js links by file name (favicon.ico, icon.png,
apple-icon.png). So does the backend's invoice PDF
(backend/src/modules/invoice/assets/). Run again after changing the logo:

    python3 tool/brand_assets.py
    dart run flutter_native_splash:create
"""

import os

from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
BRANDING = os.path.join(ROOT, 'assets', 'branding')
MARK = os.path.join(BRANDING, 'logo_mark.png')
FRONTEND = os.path.join(ROOT, '..', 'frontend')
# Both images are 288dp squares at xxxhdpi (iOS reads them as @4x).
CANVAS = 1152


def scaled(mark, width):
    height = round(mark.height * width / mark.width)
    return mark.resize((width, height), Image.LANCZOS)


def centered(canvas, image):
    canvas.alpha_composite(image, ((canvas.width - image.width) // 2,
                                   (canvas.height - image.height) // 2))


def tile_splash(mark):
    """The mark in a white rounded tile with a soft shadow."""
    scale = 2  # drawn large, then scaled down for smooth corners
    size, side = CANVAS * scale, 540 * scale
    radius = round(side * 0.27)
    box = ((size - side) // 2, (size - side) // 2,
           (size + side) // 2, (size + side) // 2)

    shadow = Image.new('L', (size, size), 0)
    offset = round(side * 0.03)
    ImageDraw.Draw(shadow).rounded_rectangle(
        (box[0], box[1] + offset, box[2], box[3] + offset), radius, fill=70)
    shadow = shadow.filter(ImageFilter.GaussianBlur(side * 0.05))
    image = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    image.putalpha(shadow)

    card = Image.new('L', (size, size), 0)
    ImageDraw.Draw(card).rounded_rectangle(box, radius, fill=255)
    image.paste(Image.new('RGBA', (size, size), (255, 255, 255, 255)),
                (0, 0), card)
    centered(image, scaled(mark, round(side * 0.76)))
    return image.resize((CANVAS, CANVAS), Image.LANCZOS)


def android12_splash(mark):
    """The mark alone, inside the 2/3 circle Android 12+ keeps visible."""
    image = Image.new('RGBA', (CANVAS, CANVAS), (0, 0, 0, 0))
    centered(image, scaled(mark, round(CANVAS * 0.46)))
    return image


def tile_icon(mark, size, radius=0.22, background=(0, 0, 0, 0)):
    """The mark on a white rounded square filling `size`, for browser tabs:
    red alone gets lost on a dark tab strip."""
    scale = 4
    big = size * scale
    image = Image.new('RGBA', (big, big), background)
    card = Image.new('L', (big, big), 0)
    ImageDraw.Draw(card).rounded_rectangle(
        (0, 0, big - 1, big - 1), round(big * radius), fill=255)
    image.paste(Image.new('RGBA', (big, big), (255, 255, 255, 255)),
                (0, 0), card)
    centered(image, scaled(mark, round(big * 0.82)))
    return image.resize((size, size), Image.LANCZOS)


def web(mark):
    public = os.path.join(FRONTEND, 'public', 'brand')
    os.makedirs(public, exist_ok=True)
    # Shown at most about 64 px wide (the sign-in page), so 3x of that.
    scaled(mark, 192).save(os.path.join(public, 'logo-mark.png'),
                           optimize=True)
    app = os.path.join(FRONTEND, 'app')
    tile_icon(mark, 256).save(os.path.join(app, 'favicon.ico'),
                              sizes=[(16, 16), (32, 32), (48, 48)])
    tile_icon(mark, 512).save(os.path.join(app, 'icon.png'), optimize=True)
    # iOS rounds the corners itself and shows any transparency as black.
    tile_icon(mark, 180, radius=0, background=(255, 255, 255, 255)) \
        .convert('RGB').save(os.path.join(app, 'apple-icon.png'),
                             optimize=True)


def invoice(mark):
    """The backend's invoice PDF prints it 46 pt wide: 192 px is ~300 dpi."""
    assets = os.path.join(ROOT, '..', 'backend', 'src', 'modules', 'invoice',
                          'assets')
    os.makedirs(assets, exist_ok=True)
    scaled(mark, 192).save(os.path.join(assets, 'logo-mark.png'),
                           optimize=True)


def main():
    mark = Image.open(MARK).convert('RGBA')
    tile_splash(mark).save(os.path.join(BRANDING, 'splash.png'),
                           optimize=True)
    android12_splash(mark).save(
        os.path.join(BRANDING, 'splash_android12.png'), optimize=True)
    web(mark)
    invoice(mark)


if __name__ == '__main__':
    main()
