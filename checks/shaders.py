import os
import sys

os.environ.setdefault("PAGE", "http://127.0.0.1:8326")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from page import page

VIEWS = {
    "today, afternoon": "dream=0&month=7&hour=15&x=10&y=8&look=0.8",
    "solarpunk, evening": "dream=1&month=7&hour=20.5&x=300&y=600&look=1.2",
    "winter night": "dream=0&month=1&hour=22.5&x=-9&y=178&look=2.1",
    "from the air": "dream=1&month=10&hour=12&x=-300&y=100&look=1.6&lift=160&tilt=-0.4",
}
ASK = """() => { const l = window.lab, p = l.renderer.info.programs; return {
  all: p.length, light: p.filter((q) => q.name === 'traced light').length, left: l.seen.left(),
  dead: p.filter((q) => q.diagnostics && !q.diagnostics.runnable).map((q) => q.name || q.type) }; }"""
bad = 0
for name, query in VIEWS.items():
    with page(f"still&lift=0&{query}", 1280, 720) as g:
        g.wait_for_timeout(5000)
        got = g.evaluate(ASK)
        said = [
            s for s in g.said if "Shader" in s or "program" in s or "GL_" in s or "PAGE" in s or "traced light" in s
        ]
    wrong = (
        [f"dead: {got['dead']}"] * bool(got["dead"]) + said[:3] + ["the light was never traced"] * (got["light"] < 5)
    )
    bad += bool(wrong)
    print(
        "BAD " if wrong else "good",
        name,
        f"{got['all']} programs, {got['light']} for light, {got['left']} rounds left",
        *wrong,
        sep="\n    " if wrong else " | ",
    )
sys.exit(bool(bad))
