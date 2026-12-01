"""Takes the app's user-guide screenshots on a connected phone or simulator.

Runs integration_test/guide_capture_test.dart with `flutter drive` against
the local backend, passing it the consultations the web guide's capture
booked (frontend/guide-capture/.scenario.json: run that capture first), then
turns build/screenshots/guide-*.png into assets/guide/*.jpg (720 px wide).
Needs Pillow.

On Android the phone reaches the backend through `adb reverse` of the port
of API_BASE_URL (default http://localhost:3000). With --ios it runs on an
iPhone simulator instead, which reaches the Mac's localhost directly, and
writes assets/guide/ios/*.jpg: the screenshots the guide shows on iOS.

The call step rings the lawyer for real, so the test asks for the microphone
first: a native dialog it can't tap, so this script answers it from outside,
tapping "Allow" over adb on Android (`pm grant` is refused on some phones)
and granting it with `xcrun simctl privacy` before the run on the simulator
(where the app must be installed already: on a fresh simulator, run twice).

    python tool/guide_capture.py [--ios] [flutter drive arguments, e.g. -d <id>]
    API_BASE_URL=http://localhost:23000 python tool/guide_capture.py --ios -d <simulator id>
"""

import json
import os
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
BUNDLE_ID = "vn.legalmate.legalmate"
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
        package = shell("dumpsys", "package", BUNDLE_ID)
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


def allow_microphone_ios(device: str) -> None:
    """Grants the simulator's app the microphone, before the run.

    Done once, ahead of `flutter drive`: changing a privacy grant kills the
    running app (exit reason tcc), and reinstalling keeps the grant. On the
    first run the app is not installed yet, so the prompt shows: run again.
    """
    subprocess.run(
        ["xcrun", "simctl", "privacy", device, "grant", "microphone", BUNDLE_ID],
        capture_output=True,
    )


def main() -> None:
    args = sys.argv[1:]
    ios = "--ios" in args
    if ios:
        args.remove("--ios")
    assets = ASSETS / "ios" if ios else ASSETS
    api_base = os.environ.get("API_BASE_URL", "http://localhost:3000")
    scenario = json.loads(SCENARIO.read_text(encoding="utf-8"))
    defines = {
        "API_BASE_URL": api_base,
        "GUIDE_LAWYER": scenario["lawyerSlug"],
        "GUIDE_COMPLETED": scenario["completed"],
        "GUIDE_IN_PROGRESS": scenario["inProgress"],
        "GUIDE_REQUESTED": scenario["requested"],
        "GUIDE_CONVERSATION": scenario["conversationSlug"],
    }
    for old in SHOTS.glob("guide-*.png"):
        old.unlink()
    if not ios:
        port = api_base.rsplit(":", 1)[-1].split("/")[0]
        subprocess.run(["adb", "reverse", f"tcp:{port}", f"tcp:{port}"], check=True)
    command = [
        "flutter",
        "drive",
        "--driver=test_driver/integration_test.dart",
        "--target=integration_test/guide_capture_test.dart",
        *[f"--dart-define={key}={value}" for key, value in defines.items()],
        *args,
    ]
    # The device flutter drive is given (-d <serial>), for adb and simctl too.
    device = args[args.index("-d") + 1] if "-d" in args[:-1] else None
    stop = threading.Event()
    if ios:
        allow_microphone_ios(device or "booted")
    else:
        serial = ["-s", device] if device else []
        threading.Thread(
            target=allow_permissions, args=(serial, stop), daemon=True
        ).start()
    try:
        result = subprocess.run(command, cwd=MOBILE, shell=sys.platform == "win32")
    finally:
        stop.set()

    assets.mkdir(parents=True, exist_ok=True)
    count = 0
    for shot in sorted(SHOTS.glob("guide-*.png")):
        image = Image.open(shot).convert("RGB")
        height = round(image.height * WIDTH / image.width)
        target = assets / f"{shot.stem.removeprefix('guide-')}.jpg"
        image.resize((WIDTH, height), Image.LANCZOS).save(target, quality=82, optimize=True)
        count += 1
    print(f"{count} screenshots in {assets}")
    sys.exit(result.returncode)


if __name__ == "__main__":
    main()
