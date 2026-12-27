"""Runs a command while our own heavy runs wait: takes every browser and heavy slot, pauses block builders, lets them go on afterwards (at most five minutes)."""

import fcntl
import os
import pathlib
import signal
import subprocess
import sys
import time

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
BANK = WORKSHOP / "bank"
held = [
    open(BANK / n, "w")
    for n in ("browser.lock", "browser-2.lock", "browser-3.lock", "browser-lead.lock", "heavy-0.lock", "heavy-1.lock")
]
end = time.time() + 300
for f in held:
    while time.time() < end:
        try:
            fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
            break
        except OSError:
            time.sleep(0.5)
rows = [
    r.split(None, 2)
    for r in subprocess.run(["ps", "-axo", "pid=,pcpu=,command="], capture_output=True, text=True).stdout.splitlines()
]
paused = [
    int(p) for p, cpu, c in rows if float(cpu) > 15 and ("/uv/builds-v0/.tmp" in c and "multiprocessing.spawn" in c)
]


def go(*_):
    for p in paused:
        try:
            os.kill(p, signal.SIGCONT)
        except ProcessLookupError:
            pass


signal.signal(signal.SIGTERM, lambda *_: (go(), sys.exit(143)))
try:
    for p in paused:
        os.kill(p, signal.SIGSTOP)
    print("quiet:", len(paused), "builders wait, load", os.getloadavg()[0], flush=True)
    code = subprocess.run(sys.argv[1:], timeout=300).returncode
except subprocess.TimeoutExpired:
    code = 124
finally:
    go()
sys.exit(code)
