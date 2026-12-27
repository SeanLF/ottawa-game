"""Keeps Sean's own window smooth: closes test slots while it stutters, and lets test browsers give way to it. Opens the slots again when it is smooth or idle."""

import datetime
import fcntl
import json
import os
import pathlib
import statistics
import subprocess
import threading
import time

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
order = ["browser-3", "browser-2"]
wanted, held, waiting = set(), {}, set()
say = lambda *words: print(time.strftime("%H:%M:%S"), *words, flush=True)


def frames():
    with open(WORKSHOP / "grow/cache/perf.jsonl", "rb") as f:
        f.seek(0, 2)
        f.seek(max(0, f.tell() - 60000))
        lines = f.read().decode(errors="ignore").splitlines()[1:]
    now, found = datetime.datetime.now(datetime.UTC), []
    for line in lines:
        try:
            d = json.loads(line)
            age = (now - datetime.datetime.fromisoformat(d["at"].replace("Z", "+00:00"))).total_seconds()
            if (
                d.get("still") is False
                and d.get("driven") is False
                and d.get("browser") == "safari"
                and d.get("build") != "dev"
                and age < 25
            ):
                found.append((d["fps"], d["frame"]["slow1"]))
        except (ValueError, KeyError, TypeError):
            continue
    return [statistics.median(x) for x in zip(*found)] if found else None


def take(name):
    """Waits in the kernel's own queue: a run that only polls for the slot cannot overtake it."""
    f = open(WORKSHOP / "bank" / f"{name}.lock", "a")
    fcntl.flock(f, fcntl.LOCK_EX)
    waiting.discard(name)
    if name in wanted:
        held[name] = f
        say("holds", name)
    else:
        f.close()


def give_way():
    for row in subprocess.run(
        ["ps", "-axo", "pid=,nice=,command="], capture_output=True, text=True
    ).stdout.splitlines():
        pid, nice, command = row.split(None, 2)
        if "/ms-playwright/" in command and int(nice) < 12:
            try:
                os.setpriority(os.PRIO_PROCESS, int(pid), 12)
            except OSError:
                pass


level, calm_since = 0, time.time()
while True:
    seen, before = frames(), level
    if seen is None:
        level = 0
    else:
        give_way()
        fps, slow = seen
        if fps < 50 or slow > 60:
            level, calm_since = min(len(order), level + 1), time.time()
        elif fps > 54 and slow <= 50 and time.time() - calm_since > 30:
            level, calm_since = max(0, level - 1), time.time()
    if level != before:
        say("his page", seen, "slots closed", level)
    wanted.clear()
    wanted.update(order[:level])
    for name in order:
        if name in wanted and name not in held and name not in waiting:
            waiting.add(name)
            threading.Thread(target=take, args=(name,), daemon=True).start()
        elif name not in wanted and name in held:
            held.pop(name).close()
            say("gives back", name)
    time.sleep(5)
