"""What Apple's picker and the shield would have written down (scripts/ios-simulator.sh).

shield.py <folder> app                  Instagram is chosen
shield.py <folder> tapped <bundle id>   "Take the pause" was tapped on that app's shield
"""
import base64
import json
import pathlib
import sys
import time

folder, what = pathlib.Path(sys.argv[1]), sys.argv[2]
folder.mkdir(parents=True, exist_ok=True)


def change(name, empty, work):
    file = folder / name
    data = json.loads(file.read_text()) if file.exists() else empty
    work(data)
    file.write_text(json.dumps(data))


INSTAGRAM = {
    "id": "com.burbn.instagram",
    "name": "Instagram",
    "bundleId": "com.burbn.instagram",
    # Not a real token: those only come from Apple.
    "token": {"data": base64.b64encode(bytes(range(128))).decode()},
}
if what == "app":
    change("apps.json", [], lambda apps: apps.append(INSTAGRAM))
else:
    # A little ahead: the app only answers a tap of the last two minutes.
    asked = {"id": sys.argv[3], "cover": "pause", "at": time.time() * 1000 + 60_000}
    empty = {"visits": {}, "lifted": {}, "reached": {}, "warnedAt": [], "askedAgain": 0, "alarms": {}}
    change("state.json", empty, lambda state: state.update(asked=asked))
