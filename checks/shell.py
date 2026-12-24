import json, os, subprocess, sys, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from page import page, picture
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOOR = os.environ.get("DOOR", "http://127.0.0.1:8339")
PLACE = "dream=0&month=7&hour=13&x=-150&y=250&look=2.0"
LAWN = "dream=0&month=7&hour=13&x=-215&y=330&look=1.6"
bad = []
def put(*a):
    r = subprocess.run(["node", "src/shell/put.ts", "--door", DOOR, *a], cwd=HERE, capture_output=True, text=True)
    return (r.stdout or r.stderr).strip()
def city(): return json.load(urllib.request.urlopen(f"{DOOR}/city"))
def check(says, ok, found=""):
    print("ok  " if ok else "BAD ", says, found if not ok else "")
    if not ok: bad.append(says)
def clear():
    for kind, all in city().items():
        for name in all: put(kind, name, "gone")
def asking(g):
    before = g.evaluate("[lab.me.x, lab.me.y]")
    g.mouse.move(760, 520); g.wait_for_timeout(300)
    g.keyboard.press("f"); g.wait_for_timeout(500)
    field = g.get_by_role("textbox", name="What should change here?")
    check("F opens the field, and no f is typed in it", field.is_visible() and field.input_value() == "", field.input_value() if field.is_visible() else "closed")
    check("the field has the keyboard", field.evaluate("e => e === document.activeElement"))
    field.press_sequentially("wasd tram here", delay=30)
    g.mouse.click(420, 560); g.wait_for_timeout(700)
    check("a click moves the pin, nobody walks", max(abs(a - b) for a, b in zip(before, g.evaluate("[lab.me.x, lab.me.y]"))) < .3, g.evaluate("[lab.me.x, lab.me.y]"))
    check("the text stays while the pin moves", field.input_value() == "wasd tram here", field.input_value())
    print(picture(g, "tell-open"))
    g.keyboard.press("Escape"); g.wait_for_timeout(300)
    check("Escape closes and sends nothing", field.count() == 0 and not city()["wish"])
    g.get_by_role("button", name="Ask for a change").click(); g.wait_for_timeout(400)
    field.press_sequentially("Put a bench here", delay=20); g.keyboard.press("Enter")
    g.wait_for_function("() => !document.querySelector('textarea')", timeout=8000); g.wait_for_timeout(500)
    wishes = city()["wish"]; check("Enter sends one wish", len(wishes) == 1, wishes)
    name, w = next(iter(wishes.items())); print(json.dumps(w))
    jpeg = urllib.request.urlopen(f"{DOOR}/city/shot/{name}").read(); open(os.path.join(HERE, ".scratch/wish.jpg"), "wb").write(jpeg)
    check("with a picture that is not black", w["shot"] == name and len(jpeg) > 40000, len(jpeg))
    dot = g.get_by_role("button", name="Put a bench here"); check("it stays as a dot", dot.is_visible())
    print(put("wishes"))
    put("wish", name, "state=doing"); g.wait_for_timeout(300); dot.hover(); g.wait_for_timeout(400)
    check("the dot says it is being worked on", g.get_by_text("Being worked on").is_visible()); print(picture(g, "tell-doing"))
    g.mouse.move(100, 300); g.wait_for_timeout(500)
    put("wish", name, "state=done", "answer=There is a bench now"); g.wait_for_timeout(300); dot.hover(); g.wait_for_timeout(900)
    check("the dot shows the answer", g.get_by_text("There is a bench now").is_visible()); print(picture(g, "tell-done"))
    g.mouse.move(100, 300); g.wait_for_timeout(700)
    check("once read, the dot is gone and the wish is seen", dot.count() == 0 and city()["wish"][name]["state"] == "seen", city()["wish"][name]["state"])
    g.mouse.click(760, 520); g.wait_for_timeout(1500)
    check("a click walks again", max(abs(a - b) for a, b in zip(before, g.evaluate("[lab.me.x, lab.me.y]"))) > 1)
def putting(g):
    put("thing", "seat", "model=kit/bench", "x=-216", "y=337", "turn=-1.5"); g.wait_for_timeout(1500)
    count = "lab.scene.getObjectByName('things').children.reduce((a, m) => a + m.count, 0)"
    check("a bench appears", g.evaluate(count) == 1, g.evaluate(count)); print(picture(g, "bench"))
    put("thing", "seat", "x=-215", "y=330"); g.wait_for_timeout(700)
    check("it is solid: whoever stands in it is moved out", g.evaluate("Math.hypot(lab.me.x + 215, lab.me.y - 330)") > .3, g.evaluate("[lab.me.x, lab.me.y]"))
    put("thing", "seat", "gone"); g.wait_for_timeout(400); check("it goes away again", g.evaluate(count) == 0)
def building(g):
    own = "167464018"
    red = """() => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 64; lab.renderer.render(lab.scene, lab.camera); g.drawImage(lab.renderer.domElement, 0, 0, 64, 64); const d = g.getImageData(0, 0, 64, 64).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k + 2] > d[k] * 1.3 && d[k + 1] < d[k + 2] * 0.8) n += 1; return n; }"""
    solid = "[...Array(9).keys()].some(k => lab.solid(-151 - k * .3, 251 + k * 1.2))"
    was = g.evaluate(red); check("the building is solid", g.evaluate(solid))
    put("building", own, "colour=#1030c0"); g.wait_for_timeout(1500); check("its walls take a colour", g.evaluate(red) > was + 300, [was, g.evaluate(red)]); print(picture(g, "blue"))
    put("building", own, "colour=null", "style=stone"); g.wait_for_timeout(1500); print(picture(g, "stone"))
    put("building", own, "style=null", "name=Test House"); g.wait_for_timeout(1500); check("its name is told beside the map", g.get_by_text("Test House").count() > 0)
    put("building", own, "hidden=true", "name="); g.wait_for_timeout(1500); check("hidden, it is no longer solid", not g.evaluate(solid)); print(picture(g, "hidden"))
    put("building", own, "gone"); g.wait_for_timeout(1500); check("it comes back", g.evaluate(solid)); print(picture(g, "back"))
def values(g):
    put("tune", "light.8.exposure", "to=0.3"); put("tune", "light.7.exposure", "to=0.3"); g.wait_for_timeout(1800); print(picture(g, "dark"))
    check("the light changes", g.evaluate("lab.renderer.toneMappingExposure") < .5, g.evaluate("lab.renderer.toneMappingExposure"))
    put("tune", "light.8.exposure", "gone"); put("tune", "light.7.exposure", "gone"); put("tune", "months.July.snow", "to=1"); g.wait_for_timeout(2500); print(picture(g, "snow"))
    check("and goes back", g.evaluate("lab.renderer.toneMappingExposure") > .8, g.evaluate("lab.renderer.toneMappingExposure"))
    put("tune", "months.July.snow", "gone")
    cars = "lab.wheels ? lab.wheels.rides.filter(r => r.fleet === 'cars').length : -1"
    g.wait_for_function(f"() => ({cars}) > 10", timeout=20000); put("tune", "traffic.cars.most", "to=2"); g.wait_for_timeout(25000)
    check("fewer cars drive", g.evaluate(cars) <= 12, g.evaluate(cars)); print("cars", g.evaluate(cars)); put("tune", "traffic.cars.most", "gone")
if __name__ == "__main__":
    want = sys.argv[1:] or ["asking", "putting", "building", "values"]
    clear()
    for name in want:
        with page("still&" + (LAWN if name == "putting" else PLACE)) as g:
            g.wait_for_timeout(1500)
            g.evaluate("window.mine = 1")
            globals()[name](g)
            check("the page never reloaded", g.evaluate("window.mine") == 1)
            check("the page said nothing wrong", not g.said, g.said)
    sys.exit(len(bad))
