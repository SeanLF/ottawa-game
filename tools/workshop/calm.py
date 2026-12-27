import fcntl
import os
import pathlib
import subprocess
import sys
import time

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")

if sys.argv[1:] in (["npm", "test"], ["npx", "tsc", "--noEmit"]) or sys.argv[1:4] == ["npx", "vite", "build"]:
    os.nice(15)
    os.execvp("taskpolicy", ["taskpolicy", "-c", "utility", *sys.argv[1:]])
if any("playwright" in word for word in sys.argv[1:]):
    os.nice(12)
    os.execvp(sys.argv[1], sys.argv[1:])
bank = WORKSHOP / "bank"
line = bank / "line"
os.makedirs(line, exist_ok=True)
mine = f"{time.time():017.3f}-{os.getpid()}"
open(line / mine, "w").close()


def alive(ticket):
    """A process number is given out again: only a process that is this script holds a ticket."""
    pid = ticket.rsplit("-", 1)[1]
    return "calm" in subprocess.run(["ps", "-o", "command=", "-p", pid], capture_output=True, text=True).stdout


def first():
    ahead = [t for t in os.listdir(line) if t < mine]
    return not any(alive(t) for t in ahead)


slots = [open(bank / f"heavy-{k}.lock", "w") for k in range(2)]
try:
    while True:
        for slot in slots if first() else []:
            try:
                fcntl.flock(slot, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except OSError:
                continue
            os.unlink(line / mine)
            os.nice(10)
            sys.exit(subprocess.run(["taskpolicy", "-c", "utility", *sys.argv[1:]]).returncode)
        time.sleep(1)
finally:
    if os.path.exists(line / mine):
        os.unlink(line / mine)
