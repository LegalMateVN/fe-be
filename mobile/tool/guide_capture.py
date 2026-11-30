"""Takes the app's user-guide screenshots on a connected phone.

Runs integration_test/guide_capture_test.dart with `flutter drive` against
the local backend (adb reverse tcp:3000), passing it the consultations the web
guide's capture booked (frontend/guide-capture/.scenario.json: run that capture
first), then turns build/screenshots/guide-*.png into assets/guide/*.jpg
(720 px wide). Needs Pillow.

The call step rings the lawyer for real, so the test asks for the microphone
first: a native dialog it can't tap, so this script taps "Allow" on it over
adb (`pm grant` is refused on some phones).

    python tool/guide_capture.py [flutter drive arguments, e.g. -d <serial>]
"""

import json
import pathlib
import re
import subprocess
import sys
import threading

from PIL import Image

MOBILE = pathlib.Path(__file__).resolve().parent.parent
SCENARIO = MOBILE.parent / "frontend" / "guide-capture" / ".scenario.json"
SHOTS = MOBILE / "build" / "screenshots"
ASSETS = MOBILE / "assets" / "guide"
WIDTH = 720
ALLOW_BUTTONS = (
    "permission_allow_foreground_only_button",
    "permission_allow_one_time_button",
    "permission_allow_button",
)


def allow_permissions(serial: list[str], stop: threading.Event) -> None:
    """Taps "Allow" on the microphone prompt, then stops.

    Done once the app has the microphone: reading the screen with uiautomator
    turns accessibility on, and the test fails a test that ends while it is.
    """

    def shell(*args: str) -> str:
        return subprocess.run(
            ["adb", *serial, "shell", *args], capture_output=True, text=True
        ).stdout

    while not stop.wait(1.5):
        package = shell("dumpsys", "package", "vn.legalmate.legalmate")
        if "RECORD_AUDIO: granted=true" in package:
            return
        if "RECORD_AUDIO" not in package:
            continue  # not installed yet
        shell("uiautomator", "dump", "/sdcard/guide-ui.xml")
        screen = shell("cat", "/sdcard/guide-ui.xml")
        if "permissioncontroller" not in screen and "packageinstaller" not in screen:
            continue
        for button in ALLOW_BUTTONS:
            found = re.search(
                rf'resource-id="[^"]*{button}"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',
                screen,
            )
            if found:
                left, top, right, bottom = map(int, found.groups())
                shell("input", "tap", str((left + right) // 2), str((top + bottom) // 2))
                break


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
    # The device flutter drive is given (-d <serial>), for adb too.
    args = sys.argv[1:]
    serial = ["-s", args[args.index("-d") + 1]] if "-d" in args[:-1] else []
    stop = threading.Event()
    watcher = threading.Thread(target=allow_permissions, args=(serial, stop), daemon=True)
    watcher.start()
    try:
        result = subprocess.run(command, cwd=MOBILE, shell=sys.platform == "win32")
    finally:
        stop.set()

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
