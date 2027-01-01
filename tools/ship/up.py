"""up.py: starts what the private link needs and is not running, detached from this terminal, and says what answers.
8318 city data, 8402 houses page, 8403 the link itself, 8477 the build that ship.sh tries. Logs and process numbers: run/"""

import json
import os
import socket
import subprocess
import time
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
asked = subprocess.run(["sh", str(HERE / "settings.sh"), "SHIP_LINK_PORT"], capture_output=True, text=True)
if asked.returncode:
    raise SystemExit(asked.stderr.strip())
LINK_PORT = asked.stdout.strip()
W = Path(os.environ.get("OTTAWA_WORKSHOP") or Path.home() / "Developer/ottawa-workshop")
RUN = W / "run"
(RUN / "dist-try").mkdir(parents=True, exist_ok=True)
host = json.loads(subprocess.check_output(["tailscale", "status", "--json"]))["Self"]["DNSName"].rstrip(".")
preview = ["npx", "vite", "preview", "--bypass-lock", "--logLevel", "error", "--outDir"]
SERVERS = [
    (
        8318,
        W / "lanes/link",
        [
            "node",
            "--watch",
            "--watch-preserve-output",
            "src/server/serve.ts",
            str(W / "grow"),
            str(W / "lanes/edges/dist/index.html"),
            "8318",
        ],
        "/kinds",
    ),
    (8402, W / "trials/nordic/page", ["python3", "-m", "http.server", "8402", "--bind", "127.0.0.1"], "/"),
    (8403, W / "lanes/link", [*preview, str(W / "lanes/edges/dist")], "/"),
    (8477, W / "lanes/gpu", [*preview, str(RUN / "dist-try")], None),
]


def listens(port):
    with socket.socket() as s:
        s.settimeout(1)
        return s.connect_ex(("127.0.0.1", port)) == 0


def answers(url):
    try:
        return urllib.request.urlopen(url, timeout=5).status
    except OSError as wrong:
        return wrong


for port, folder, command, _ in SERVERS:
    if listens(port):
        continue
    with open(RUN / f"{port}.log", "w") as log:
        one = subprocess.Popen(
            command,
            cwd=folder,
            env={**os.environ, "PORT": str(port), "ALSO": host},
            stdin=subprocess.DEVNULL,
            stdout=log,
            stderr=log,
            start_new_session=True,
        )
    (RUN / f"{port}.pid").write_text(str(one.pid))
bad = 0
for port, _, _, path in SERVERS:
    end = time.time() + 30
    while not listens(port) and time.time() < end:
        time.sleep(0.3)
    said = answers(f"http://127.0.0.1:{port}{path}") if path and listens(port) else listens(port)
    bad |= said not in (200, True)
    print(port, said)
link = answers(f"https://{host}:{LINK_PORT}/")
print("link", link)
raise SystemExit(1 if bad or link != 200 else 0)
