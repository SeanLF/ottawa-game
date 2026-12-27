import os
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = Path(os.environ.get("OTTAWA_WORKSHOP") or Path.home() / "Developer/ottawa-workshop")
DATA = ROOT / "first-site/data"
