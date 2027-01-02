import json
from pathlib import Path

COURSED, STEP = "sandstone_coursed", 2.0
told = json.loads((Path(__file__).parents[2] / "src/place/ground/stone-paving/coursed-stone.json").read_text())
WIDE, BRIGHT = told["wide"], told["bright"]
