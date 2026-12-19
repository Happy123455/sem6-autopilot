#!/usr/bin/env python3
"""
USB (or Wi-Fi ADB) sync: when the phone is plugged into the Mac, pull every new
recording straight off it with adb and hand it to lecture_ai for titling.

Runs as a background thread inside server.py (start_usb_watcher), or once from
the command line:  python3 usb_sync.py
"""

import datetime as dt
import shutil
import subprocess
import threading
import time
from pathlib import Path

import lecture_ai

PACKAGE = "com.college.lecturerecorder"
REMOTE_DIR = f"/sdcard/Android/data/{PACKAGE}/files/Lectures"
POLL_SECONDS = 20            # how often to look for a plugged-in phone
RESCAN_WHILE_CONNECTED = 300  # re-check for new files every 5 min while plugged in
SETTLE_SECONDS = 120         # ignore files written in the last 2 min (still recording)

ADB = lecture_ai.find_bin("adb", [
    "/opt/homebrew/share/android-commandlinetools/platform-tools/adb",
    str(Path.home() / "Library/Android/sdk/platform-tools/adb"),
])


def adb(*args, serial=None, timeout=60):
    cmd = [ADB] + (["-s", serial] if serial else []) + list(args)
    return subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)


def connected_devices():
    if not ADB:
        return []
    try:
        out = adb("devices", timeout=15).stdout
    except Exception:
        return []
    return [l.split()[0] for l in out.splitlines()[1:] if l.strip().endswith("\tdevice")]


def remote_files(serial):
    """[(name, size, mtime_epoch)] for every .m4a in the app's Lectures folder."""
    r = adb("shell", f"stat -c '%s %Y %n' {REMOTE_DIR}/*.m4a 2>/dev/null", serial=serial)
    files = []
    for line in r.stdout.splitlines():
        parts = line.strip().split(" ", 2)
        if len(parts) == 3 and parts[0].isdigit():
            files.append((Path(parts[2]).name, int(parts[0]), int(parts[1])))
    return files


def sync_device(serial, wait=False):
    effective = dt.datetime.strptime(lecture_ai.load_timetable()["effective_from"], "%Y-%m-%d").timestamp()
    now = time.time()
    pulled = 0
    for name, size, mtime in remote_files(serial):
        if mtime < effective or size < 5000 or now - mtime < SETTLE_SECONDS:
            continue
        if lecture_ai.already_processed(name):
            continue
        local = lecture_ai.INBOX_DIR / name
        if local.exists() and local.stat().st_size == size:
            continue  # already pulled and waiting in the AI queue
        r = adb("pull", "-a", f"{REMOTE_DIR}/{name}", str(local), serial=serial, timeout=600)
        if r.returncode != 0 or not local.exists() or local.stat().st_size != size:
            lecture_ai.log(f"USB pull failed for {name}: {r.stderr.strip()}")
            local.unlink(missing_ok=True)
            continue
        lecture_ai.log(f"🔌 USB pulled {name} ({size / 1e6:.1f} MB)")
        pulled += 1
        if wait:
            lecture_ai.process_file(local, original_name=name)
        else:
            lecture_ai.enqueue(local, original_name=name)
    return pulled


def _watch():
    last_scan = {}
    while True:
        try:
            live = set(connected_devices())
            # forget unplugged phones so re-plugging triggers an immediate scan
            for s in list(last_scan):
                if s not in live:
                    del last_scan[s]
            for serial in live:
                if time.time() - last_scan.get(serial, 0) >= RESCAN_WHILE_CONNECTED:
                    last_scan[serial] = time.time()
                    n = sync_device(serial)
                    if n:
                        lecture_ai.notify("🔌 Phone connected", f"Pulled {n} new recording(s) over USB – AI is titling them")
        except Exception as e:
            lecture_ai.log(f"USB watcher error: {e}")
        time.sleep(POLL_SECONDS)


def start_usb_watcher():
    if not ADB:
        lecture_ai.log("adb not found – USB sync disabled")
        return None
    t = threading.Thread(target=_watch, daemon=True, name="usb-sync")
    t.start()
    return t


if __name__ == "__main__":
    devs = connected_devices()
    if not devs:
        print("No phone connected over adb.")
    for d in devs:
        print(f"{d}: pulled and processed {sync_device(d, wait=True)} new recording(s)")
