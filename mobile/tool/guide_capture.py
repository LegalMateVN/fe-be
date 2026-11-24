"""Takes the app's user-guide screenshots on a connected phone.

Runs integration_test/guide_capture_test.dart with `flutter drive` against
the local backend (adb reverse tcp:3000), passing it the consultations the web
guide's capture booked (frontend/guide-capture/.scenario.json: run that capture
first), then turns build/screenshots/guide-*.png into assets/guide/*.jpg
(720 px wide). Needs Pillow.

    python tool/guide_capture.py [flutter drive arguments, e.g. -d <serial>]
"""

import json
import pathlib
import subprocess
import sys

from PIL import Image

MOBILE = pathlib.Path(__file__).resolve().parent.parent
SCENARIO = MOBILE.parent / "frontend" / "guide-capture" / ".scenario.json"
SHOTS = MOBILE / "build" / "screenshots"
ASSETS = MOBILE / "assets" / "guide"
WIDTH = 720


def main() -> None:
    scenario = json.loads(SCENARIO.read_text(encoding="utf-8"))
    defines = {
        "API_BASE_URL": "http://localhost:3000",
        "GUIDE_LAWYER": scenario["lawyerSlug"],
        "GUIDE_COMPLETED": scenario["completed"],
        "GUIDE_IN_PROGRESS": scenario["inProgress"],
        "GUIDE_REQUESTED": scenario["requested"],
        "GUIDE_CONVERSATION": scenario["conversationSlug"],
    }
    for old in SHOTS.glob("guide-*.png"):
        old.unlink()
    subprocess.run(["adb", "reverse", "tcp:3000", "tcp:3000"], check=True)
    command = [
        "flutter",
        "drive",
        "--driver=test_driver/integration_test.dart",
        "--target=integration_test/guide_capture_test.dart",
        *[f"--dart-define={key}={value}" for key, value in defines.items()],
        *sys.argv[1:],
    ]
    result = subprocess.run(command, cwd=MOBILE, shell=sys.platform == "win32")

    ASSETS.mkdir(parents=True, exist_ok=True)
    count = 0
    for shot in sorted(SHOTS.glob("guide-*.png")):
        image = Image.open(shot).convert("RGB")
        height = round(image.height * WIDTH / image.width)
        target = ASSETS / f"{shot.stem.removeprefix('guide-')}.jpg"
        image.resize((WIDTH, height), Image.LANCZOS).save(target, quality=82, optimize=True)
        count += 1
    print(f"{count} screenshots in {ASSETS}")
    sys.exit(result.returncode)


if __name__ == "__main__":
    main()
