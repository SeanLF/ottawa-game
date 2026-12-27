import json
import pathlib
import sys

GROW = pathlib.Path(__file__).resolve().parents[2] / "builder"
sys.path.insert(0, str(GROW))
import folk

WHO = "Female_Child_01 Female_Child_02 Male_Child_01 Male_Child_02".split()
made = [folk.made(name) for name in WHO]
(folk.PAGE / "young.json").write_text(json.dumps(made))
for m in made:
    print(m["id"], m["tall"], m["points"], m["bones"], m["frames"], m["acts"]["walk"])
