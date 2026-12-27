import datetime
import json
import os
import pathlib
import shutil
import sys
import time

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
LOG = WORKSHOP / "grow/cache/perf.jsonl"


def his():
    with open(LOG, "rb") as f:
        f.seek(0, 2)
        f.seek(max(0, f.tell() - 300000))
        lines = f.read().decode(errors="ignore").splitlines()[1:]
    for line in reversed(lines):
        try:
            d = json.loads(line)
        except ValueError:
            continue
        if d.get("browser") == "safari" and d.get("still") is False and d.get("driven") is False:
            return d["fps"], (
                datetime.datetime.now(datetime.UTC) - datetime.datetime.fromisoformat(d["at"].replace("Z", "+00:00"))
            ).total_seconds()
    return 60, 1e9


def short():
    return shutil.disk_usage("/Users").free < 10 * 2**30


def cap(torch, most=5 * 2**30):
    torch.mps.set_per_process_memory_fraction(most / torch.mps.recommended_max_memory())


class Gentle:
    def __init__(self, long=25, rest=10):
        self.long, self.rest, self.slices, self.stopped, self.waited = long, rest, 0, 0, 0.0
        self.begun = self.looked = None

    def go(self):
        start = time.time()
        while True:
            if short():
                print("under 10 GiB of free disk: stopping", self.tell(), flush=True)
                sys.exit(4)
            fps, age = his()
            if fps >= 55 or age > 30:
                break
            time.sleep(5)
        self.waited += time.time() - start
        self.slices += 1
        self.begun = self.looked = time.time()

    def over(self):
        now = time.time()
        if now - self.looked >= 5:
            self.looked = now
            if short():
                return self.rest
            fps, age = his()
            if age > 30:
                self.begun = now
            elif fps < 52:
                self.stopped += 1
                return 60
        return self.rest if now - self.begun > self.long else 0

    def pause(self, seconds):
        time.sleep(seconds)
        self.waited += seconds
        self.go()

    def tell(self):
        return f"{self.slices} slices, {self.stopped} stopped by his frame rate, {self.waited:.0f} s of waiting"
