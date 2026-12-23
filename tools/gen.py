"""Runs gen/*.py, which read osm/, dem/ and net.py and write site3/ relative to where they run."""

import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STAGE = ROOT / "build" / "gen"
LINKS = {"city.py": "gen/city.py", "net.py": "gen/net.py", "hills.py": "gen/hills.py"}
LINKS |= {"osm": "data", "dem": "data", "site3": "site/data"}

shutil.rmtree(STAGE, ignore_errors=True)
STAGE.mkdir(parents=True)
for name, target in LINKS.items():
    (STAGE / name).symlink_to(ROOT / target)
for script in ("city.py", "hills.py"):
    subprocess.run([sys.executable, "-u", script], cwd=STAGE, check=True)
