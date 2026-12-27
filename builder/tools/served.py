import atexit
import os
import pathlib
import socket
import subprocess
import time

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
LANE = WORKSHOP / "lanes/furniture"


def taken(port):
    with socket.socket() as s:
        return s.connect_ex(("127.0.0.1", port)) == 0


def start():
    out = os.environ.get("SERVE")
    if not out:
        return
    if any(map(taken, (8336, 8342))):
        raise SystemExit("port 8336 or 8342 is taken")
    quiet = {"stdout": subprocess.DEVNULL, "stderr": subprocess.DEVNULL}
    own = [
        subprocess.Popen(
            ["python3", "-m", "http.server", "8342", "--bind", "127.0.0.1"],
            cwd=str(WORKSHOP / f"lanes/furniture-grow/out/{out}"),
            **quiet,
        ),
        subprocess.Popen(
            [
                "node",
                "node_modules/vite/bin/vite.js",
                "--strictPort",
                "--config",
                "vite.furniture.mine.ts",
                "--logLevel",
                "error",
            ],
            cwd=LANE,
            env={**os.environ, "PORT": "8336", "BACK": os.environ.get("BACK", "http://127.0.0.1:8318")},
            **quiet,
        ),
    ]
    atexit.register(lambda: [p.terminate() for p in own])
    for _ in range(60):
        if all(map(taken, (8336, 8342))):
            return time.sleep(1)
        time.sleep(0.3)
    raise SystemExit("the page did not start")
