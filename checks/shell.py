import json
import math
import os
import re
import subprocess
import sys
import time
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from page import page, picture

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOOR = os.environ.get("DOOR", "http://127.0.0.1:8339")
PLACE = "dream=0&month=7&hour=13&x=-150&y=250&look=2.0"
SHOPS = "dream=0&month=7&hour=13&x=10&y=8&look=-2.61"
LAWN = "dream=0&month=7&hour=13&x=-215&y=330&look=1.6"
bad = []


def put(*a):
    r = subprocess.run(
        ["node", "src/interface/app/city-edit-cli.ts", "--door", DOOR, *a], cwd=HERE, capture_output=True, text=True
    )
    return (r.stdout or r.stderr).strip()


def city():
    return json.load(urllib.request.urlopen(f"{DOOR}/city"))


def check(says, ok, found=""):
    print("ok  " if ok else "BAD ", says, found if not ok else "")
    if not ok:
        bad.append(says)


def clear():
    for kind, all in city().items():
        for name in all:
            put(kind, name, "gone")


def asking(g):
    before = g.evaluate("[lab.me.x, lab.me.y]")
    g.mouse.move(760, 520)
    g.wait_for_timeout(300)
    g.keyboard.press("f")
    g.wait_for_timeout(500)
    field = g.get_by_role("textbox", name="Report a problem or suggest an idea")
    check(
        "F opens the field, and no f is typed in it",
        field.is_visible() and field.input_value() == "",
        field.input_value() if field.is_visible() else "closed",
    )
    check("the field has the keyboard", field.evaluate("e => e === document.activeElement"))
    field.press_sequentially("wasd tram here", delay=30)
    g.mouse.click(420, 560)
    g.wait_for_timeout(700)
    check(
        "a click moves the pin, nobody walks",
        max(abs(a - b) for a, b in zip(before, g.evaluate("[lab.me.x, lab.me.y]"))) < 0.3,
        g.evaluate("[lab.me.x, lab.me.y]"),
    )
    check("the text stays while the pin moves", field.input_value() == "wasd tram here", field.input_value())
    print(picture(g, "tell-open"))
    g.keyboard.press("Escape")
    g.wait_for_timeout(300)
    check("Escape closes and sends nothing", field.count() == 0 and not city()["wish"])
    g.get_by_role("button", name="Finish your note").click()
    g.wait_for_timeout(400)
    check("the text he did not send is there again", field.input_value() == "wasd tram here", field.input_value())
    g.get_by_role("button", name="Delete", exact=True).click()
    g.wait_for_timeout(150)
    print(picture(g, "tell-delete"))
    check("one click deletes nothing", field.input_value() == "wasd tram here")
    g.get_by_role("button", name="Press again to delete").click()
    g.wait_for_timeout(150)
    check("the second does", field.input_value() == "", field.input_value())
    field.press_sequentially("Put a bench here", delay=20)
    g.keyboard.press("Enter")
    g.wait_for_function("() => !document.querySelector('textarea')", timeout=8000)
    g.wait_for_timeout(500)
    wishes = city()["wish"]
    check("Enter sends one wish", len(wishes) == 1, wishes)
    name, w = next(iter(wishes.items()))
    print(json.dumps(w))
    jpeg = urllib.request.urlopen(f"{DOOR}/city/shot/{name}").read()
    open(os.path.join(HERE, ".scratch/wish.jpg"), "wb").write(jpeg)
    check("with a picture that is not black", w["shot"] == name and len(jpeg) > 40000, len(jpeg))
    dot = g.get_by_role("button", name="Put a bench here")
    check("it stays as a dot", dot.is_visible())
    print(put("wishes"))
    put("wish", name, "state=doing")
    g.wait_for_timeout(300)
    dot.hover()
    g.wait_for_timeout(400)
    check("the dot says it is being worked on", g.get_by_text("Being worked on").is_visible())
    print(picture(g, "tell-doing"))
    g.mouse.move(100, 300)
    g.wait_for_timeout(500)
    put("wish", name, "state=done", "answer=There is a bench now")
    g.wait_for_timeout(300)
    dot.hover()
    g.wait_for_timeout(900)
    check("the dot shows the answer", g.get_by_text("There is a bench now").is_visible())
    print(picture(g, "tell-done"))
    g.mouse.move(100, 300)
    g.wait_for_timeout(700)
    check(
        "once read, the dot is gone and the wish is seen",
        dot.count() == 0 and city()["wish"][name]["state"] == "seen",
        city()["wish"][name]["state"],
    )
    g.mouse.click(760, 520)
    g.wait_for_timeout(1500)
    check("a click walks again", max(abs(a - b) for a, b in zip(before, g.evaluate("[lab.me.x, lab.me.y]"))) > 1)


def putting(g):
    put("thing", "seat", "model=kit/bench", "x=-216", "y=337", "turn=-1.5")
    g.wait_for_timeout(1500)
    count = "lab.scene.getObjectByName('things').children.reduce((a, m) => a + m.count, 0)"
    check("a bench appears", g.evaluate(count) == 1, g.evaluate(count))
    print(picture(g, "bench"))
    put("thing", "seat", "x=-215", "y=330")
    g.wait_for_timeout(700)
    check(
        "it is solid: whoever stands in it is moved out",
        g.evaluate("Math.hypot(lab.me.x + 215, lab.me.y - 330)") > 0.3,
        g.evaluate("[lab.me.x, lab.me.y]"),
    )
    put("thing", "seat", "gone")
    g.wait_for_timeout(400)
    check("it goes away again", g.evaluate(count) == 0)


def building(g):
    own = "167464018"

    def put_and_see(*a):
        put("building", own, *a)
        start = time.monotonic()
        b = city()["building"].get(own)
        look = (
            ""
            if not b or not (b["hidden"] or b["style"] or b["colour"])
            else f"{own} {str(b['hidden']).lower()} {b['style'] or 'null'} {b['colour'] or 'null'}"
        )
        g.wait_for_function(
            "([own, look]) => { const t = [...lab.tiles.values()].find(b => b.own.includes(own)); return t && t.look === look && t.roof !== undefined; }",
            arg=[int(own), look],
            timeout=20000,
        )
        print(f"     seen after {time.monotonic() - start:.1f} s")
        g.wait_for_timeout(300)

    red = """() => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 64; lab.renderer.render(lab.scene, lab.camera); g.drawImage(lab.renderer.domElement, 0, 0, 64, 64); const d = g.getImageData(0, 0, 64, 64).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k + 2] > d[k] * 1.3 && d[k + 1] < d[k + 2] * 0.8) n += 1; return n; }"""
    solid = "[...Array(9).keys()].some(k => lab.solid(-151 - k * .3, 251 + k * 1.2))"
    was = g.evaluate(red)
    check("the building is solid", g.evaluate(solid))
    put_and_see("colour=#1030c0")
    check("its walls take a colour", g.evaluate(red) > was + 300, [was, g.evaluate(red)])
    print(picture(g, "blue"))
    put_and_see("colour=null", "style=stone")
    print(picture(g, "stone"))
    put_and_see("style=null", "name=Test House")
    check("its name is told beside the map", g.get_by_text("Test House").count() > 0)
    put_and_see("hidden=true", "name=")
    check("hidden, it is no longer solid", not g.evaluate(solid))
    print(picture(g, "hidden"))
    put_and_see("gone")
    check("it comes back", g.evaluate(solid))
    print(picture(g, "back"))


def naming(g):
    says = lambda: g.locator("[aria-label='Send feedback'][role=dialog] [role=status]").inner_text()
    seen = """() => { const V = lab.camera.position.constructor, out = []; for (const [what, list] of [["Car", (lab.wheels?.rides ?? []).filter(r => r.fleet === "cars")], ["Person", lab.crowd?.people ?? []]]) for (const r of list) { const far = Math.hypot(r.x - lab.me.x, r.y - lab.me.y), at = new V(r.x, r.z + .9, -r.y).project(lab.camera); if (far < 60 && at.z < 1 && Math.abs(at.x) < .8 && Math.abs(at.y) < .5) out.push([what, (at.x + 1) * 720, (1 - at.y) * 405, far]); } return out.sort((a, b) => a[3] - b[3]); }"""
    g.wait_for_function("() => lab.wheels && lab.wheels.rides.length > 5 && lab.crowd", timeout=20000)
    g.wait_for_timeout(1500)
    g.mouse.move(700, 700)
    g.keyboard.press("f")
    g.wait_for_timeout(400)
    names = [says()]
    for x, y in [(300, 380), (500, 380), (900, 380), (1050, 440), (1300, 400), (300, 150), (720, 60)]:
        g.mouse.click(x, y)
        g.wait_for_timeout(250)
        names.append(says())
    print(names)
    check("the street is named", "Street" in names[0], names[0])
    check("a wall is named", any("Street" not in n and "\u00b7" in n for n in names[1:-1]), names)
    print(picture(g, "name"))
    for what, x, y, far in g.evaluate(seen)[:12]:
        g.mouse.click(x, y)
        g.wait_for_timeout(120)
        print(what, round(far), says())
    print(picture(g, "name-body"))
    g.keyboard.press("Escape")


def guided(g):
    guide, field = (
        g.get_by_role("region", name="Guide"),
        g.get_by_role("textbox", name="Report a problem or suggest an idea"),
    )
    check("the guide is there", guide.is_visible())
    step = guide.inner_text()
    g.mouse.move(760, 620)
    g.keyboard.press("f")
    g.wait_for_timeout(500)
    check("while asking, the guide is away", field.is_visible() and guide.count() == 0)
    print(picture(g, "guide-away"))
    g.keyboard.press("Escape")
    g.wait_for_timeout(500)
    check(
        "then it is back at its step",
        guide.count() == 1 and guide.inner_text() == step,
        guide.inner_text() if guide.count() else "none",
    )

    def push(k, ms=80):
        g.evaluate("k => { window.pad.buttons[k] = { pressed: true, value: 1 }; }", k)
        g.wait_for_timeout(ms)
        g.evaluate("k => { window.pad.buttons[k] = { pressed: false, value: 0 }; }", k)
        g.wait_for_timeout(120)

    def hold(k, v):
        g.evaluate("([k, v]) => { window.pad.buttons[k] = { pressed: v > .5, value: v }; }", [k, v])
        g.wait_for_timeout(120)

    def ask():
        push(9)
        g.wait_for_timeout(500)
        push(5)
        g.wait_for_timeout(500)

    push(5, 900)
    check("riding, R1 opens nothing, also when held", field.count() == 0)
    push(9)
    g.wait_for_timeout(500)
    check("the menu says how to ask", g.get_by_role("button", name="Send feedback").last.is_visible())
    print(picture(g, "pad-menu"))
    hold(6, 0.2)
    hold(7, 1)
    push(5)
    g.wait_for_timeout(500)
    check(
        "the menu button and then R1 open the field",
        field.is_visible() and g.get_by_role("dialog", name="Controls").count() == 0,
    )
    hold(6, 1)
    hold(7, 0.6)
    hold(7, 1)
    check("triggers that were already pressed type nothing", field.input_value() == "", field.input_value())
    hold(6, 0)
    hold(7, 0)
    for k in [6, 7]:
        push(k)
    check("let go once, they type", field.input_value() == "fj", field.input_value())
    push(9)
    g.wait_for_timeout(1500)
    check("two letters are not sent", field.is_visible() and not city()["wish"])
    for k in [0, 6, 6, 2]:
        push(k)
    check("Cross is space, Square deletes", field.input_value() == "fj f", field.input_value())
    pin = "() => document.querySelector('i.size-6').getBoundingClientRect().x"
    was = g.evaluate(pin)
    push(14, 500)
    check("the direction buttons move the pin", g.evaluate(pin) < was - 60, [was, g.evaluate(pin)])
    print(picture(g, "pad"))
    push(3)
    g.wait_for_timeout(800)
    check("Triangle sends nothing", field.is_visible() and not city()["wish"])
    check(
        "how to send and how to keep it stay in view",
        g.get_by_text("Send", exact=True).is_visible() and g.get_by_text("Keep for later").is_visible(),
    )
    push(1)
    g.wait_for_timeout(300)
    check("Circle closes and sends nothing", field.count() == 0 and not city()["wish"])
    check("the note button shows that one waits", g.get_by_role("button", name="Finish your note").count() >= 1)
    print(picture(g, "draft-dot"))
    ask()
    check("the text is there again", field.input_value() == "fj f", field.input_value())
    print(picture(g, "draft-back"))
    push(3)
    check(
        "one press on Triangle only asks",
        field.input_value() == "fj f" and g.get_by_text("Press again to delete").is_visible(),
    )
    print(picture(g, "draft-delete"))
    push(3)
    check("the second deletes", field.input_value() == "", field.input_value())
    for k in [6, 7, 6]:
        push(k)
    push(9)
    g.get_by_text("Sent", exact=True).wait_for(timeout=4000)
    check("it says Sent", g.get_by_text("Sent", exact=True).is_visible())
    print(picture(g, "sent"))
    g.wait_for_timeout(2500)
    all = [w["text"] for w in city()["wish"].values()]
    check("the menu button sends", all == ["fjf"] and field.count() == 0, all)
    find = g.get_by_placeholder("Search")
    hold(7, 1)
    push(8)
    g.wait_for_timeout(500)
    hold(7, 0.5)
    hold(7, 1)
    check("the same for the search", find.input_value() == "", find.input_value())
    hold(7, 0)
    push(3)
    check("Triangle does not travel", g.evaluate("document.activeElement === document.querySelector('[cmdk-input]')"))
    push(9)
    g.wait_for_timeout(500)
    check("the menu button does", g.evaluate("document.activeElement !== document.querySelector('[cmdk-input]')"))


def keeping(g):
    field = g.get_by_role("textbox", name="Report a problem or suggest an idea")

    def ask(words):
        g.mouse.move(420, 560)
        g.keyboard.press("f")
        g.wait_for_timeout(400)
        field.press_sequentially(words, delay=10)
        g.keyboard.press("Enter")
        g.wait_for_timeout(1500)

    g.route(
        "**/city",
        lambda r: (
            r.fulfill(status=422, body='{"why":["Unrecognized key"]}') if r.request.method == "POST" else r.continue_()
        ),
    )
    ask("one bench")
    check(
        "a refused note stays in the field, and he is told why",
        g.get_by_text("are different versions").is_visible()
        and field.input_value() == "one bench"
        and not city()["wish"],
    )
    print(picture(g, "kept"))
    g.keyboard.press("Escape")
    g.unroute("**/city")
    g.reload()
    g.wait_for_function("() => Number(document.body.dataset.tiles) >= 9", timeout=60000)
    g.wait_for_timeout(4000)
    check(
        "after a reload it goes out by itself",
        [w["text"] for w in city()["wish"].values()] == ["one bench"],
        city()["wish"],
    )
    g.route("**/city", lambda r: r.abort() if r.request.method == "POST" else r.continue_())
    ask("two benches")
    check("so is one that nobody answers", g.get_by_text("Nothing answers at the other end").is_visible())
    g.keyboard.press("Escape")
    g.wait_for_timeout(300)
    check("it stays as a dot", g.get_by_role("button", name="two benches").count() == 1)
    g.unroute("**/city")
    g.reload()
    g.wait_for_function("() => Number(document.body.dataset.tiles) >= 9", timeout=60000)
    g.wait_for_timeout(3000)
    g.evaluate("window.mine = 1")
    sent = city()["wish"].values()
    check(
        "after a reload it goes out too, with its picture",
        sorted(w["text"] for w in sent) == ["one bench", "two benches"] and all(w["shot"] for w in sent),
        list(sent),
    )
    check("and none is left waiting", g.evaluate("localStorage.getItem('unsent notes')") == "[]")
    g.said = [s for s in g.said if "refused" not in s and "Failed to load" not in s]


def values(g):
    put("tune", "light.8.exposure", "to=0.3")
    put("tune", "light.7.exposure", "to=0.3")
    g.wait_for_timeout(1800)
    print(picture(g, "dark"))
    check(
        "the light changes",
        g.evaluate("lab.renderer.toneMappingExposure") < 0.5,
        g.evaluate("lab.renderer.toneMappingExposure"),
    )
    put("tune", "light.8.exposure", "gone")
    put("tune", "light.7.exposure", "gone")
    put("tune", "months.July.snow", "to=1")
    g.wait_for_timeout(2500)
    print(picture(g, "snow"))
    check(
        "and goes back",
        g.evaluate("lab.renderer.toneMappingExposure") > 0.8,
        g.evaluate("lab.renderer.toneMappingExposure"),
    )
    put("tune", "months.July.snow", "gone")
    cars = "lab.wheels ? lab.wheels.rides.filter(r => r.fleet === 'cars').length : -1"
    g.wait_for_function(f"() => ({cars}) > 10", timeout=20000)
    put("tune", "traffic.cars.most", "to=2")
    g.wait_for_timeout(25000)
    check("fewer cars drive", g.evaluate(cars) <= 12, g.evaluate(cars))
    print("cars", g.evaluate(cars))
    put("tune", "traffic.cars.most", "gone")


def searching(g):
    find, empty = g.get_by_placeholder("Search"), g.get_by_text("Nothing found")
    late = []
    g.route("**/models/finds-names-*.json", lambda r: late.append(r))
    g.reload()
    g.wait_for_function("() => window.lab && document.querySelector('[cmdk-input]')", timeout=60000)
    g.wait_for_timeout(3000)
    g.evaluate("window.mine = 1")
    at = lambda: g.evaluate("[lab.me.x, lab.me.y].map(Math.round)")
    start = at()
    g.keyboard.press("/")
    find.press_sequentially("chapel hill south", delay=10)
    g.wait_for_timeout(700)
    check(
        "while the names load, it never says Nothing found",
        empty.count() == 0 and g.locator("[cmdk-list] [data-slot=skeleton]").count() > 5,
    )
    print(picture(g, "search-loading"))
    g.keyboard.press("Enter")
    g.wait_for_timeout(300)
    check("Enter waits for the names", at() == start, at())
    for r in late:
        r.continue_()
    g.unroute("**/models/finds-names-*.json")
    g.wait_for_function("() => Math.hypot(lab.me.x - 13109, lab.me.y - 2340) < 60", timeout=20000)
    check("and then it goes to Chapel Hill South", True)
    g.keyboard.press("/")
    find.fill("rideau centre")
    g.wait_for_timeout(500)
    g.keyboard.press("Enter")
    g.wait_for_function("() => lab.me.indoors === 0 && !lab.walker.trip()", timeout=60000)
    g.wait_for_timeout(1500)
    check(
        "Rideau Centre ends inside it",
        math.dist(at(), (383, 577)) < 40 and g.evaluate("lab.me.indoors") == 0,
        [at(), g.evaluate("lab.me.indoors")],
    )
    g.keyboard.press("/")
    find.fill("apple")
    g.wait_for_timeout(700)
    check(
        "inside, its own shops come first",
        g.locator("[cmdk-item]").first.inner_text().startswith("Apple Store"),
        g.locator("[cmdk-item]").first.inner_text(),
    )
    g.keyboard.press("Enter")
    g.wait_for_timeout(6000)
    check(
        "and the way there ends on their floor",
        math.dist(at(), (489, 516)) < 12 and g.evaluate("lab.me.indoors") == 1,
        [at(), g.evaluate("lab.me.indoors")],
    )
    g.keyboard.press("/")
    find.fill("national gallery")
    g.wait_for_timeout(700)
    inn = at()
    g.keyboard.press("Enter")
    way = []
    for _ in range(80):
        g.wait_for_timeout(250)
        way.append(at())
    check(
        "the National Gallery is seen from the street before it",
        math.dist(way[-1], (-177, 910)) < 15 and g.evaluate("lab.me.indoors ?? null") is None,
        way[-1],
    )
    check(
        "and nowhere else on the way there",
        not [p for p in way if math.dist(p, inn) > 5 and math.dist(p, (-177, 910)) > 90],
        way,
    )
    print(picture(g, "search-gallery"))
    g.keyboard.press("/")
    find.fill("zzqq")
    g.wait_for_timeout(500)
    check("a word that is nowhere is said so", empty.is_visible())
    first = lambda q: (
        find.fill(q),
        g.wait_for_timeout(900),
        g.locator("[cmdk-item]").first.inner_text().split("\n")[0],
    )[2]
    for q, want in (
        ("287 maclaren st", "287 MacLaren Street"),
        ("25 rue laurier", "25 Rue Laurier"),
        ("99999 orleans blvd", "Orléans Boulevard"),
    ):
        check(f"{q} is found", first(q) == want, first(q))
    print(picture(g, "search-address"))
    find.fill("chaple hil")
    g.wait_for_timeout(500)
    check(
        "typing errors are forgiven",
        empty.count() == 0 and "Chapel Hill" in g.locator("[cmdk-item]").first.inner_text(),
    )
    print(picture(g, "search-typo"))


def pointing(g):
    g.context.grant_permissions(["clipboard-read", "clipboard-write"])
    find = g.get_by_placeholder("Search")
    at = lambda: g.evaluate("[lab.me.x, lab.me.y].map(Math.round)")
    heavy = []
    g.on("request", lambda r: heavy.append(r.url) if "finds-homes" in r.url else None)
    go = lambda text: (
        g.keyboard.press("/"),
        find.fill(text),
        g.wait_for_timeout(500),
        g.keyboard.press("Enter"),
        g.wait_for_timeout(4000),
    )
    go("C8C5+QR Ottawa")
    check("a short Plus Code leads to its own corner", math.dist(at(), (492, 136)) < 60, at())
    [(g.keyboard.press("n"), g.wait_for_timeout(500)) for _ in range(2)]
    here = at()
    took = []
    for name, form in (
        ("Copy latitude and longitude", r"^45\.\d{6}, -75\.\d{6}$"),
        ("Copy the Plus Code", r"^87Q6C8C5\+\w\w$"),
    ):
        one = g.get_by_role("button", name=name)
        one.click()
        g.wait_for_timeout(400)
        took.append(g.evaluate("navigator.clipboard.readText()"))
        check(f"{name}: one click does it", re.match(form, took[-1]) is not None, took[-1])
    wide = g.get_by_role("region", name="Statistics").evaluate(
        "e => [...e.querySelectorAll('div, button')].filter(c => c.scrollWidth > c.clientWidth + 1).map(c => c.textContent)"
    )
    check("nothing in the numbers panel is cut", not wide, wide)
    print(picture(g, "point-panel"))
    go("0, 0")
    check("our own metres lead there", math.dist(at(), (0, 0)) < 60, at())
    go(took[0])
    check("what was copied leads back", math.dist(at(), here) < 60, [at(), here])
    g.keyboard.press("/")
    find.fill("43.6532, -79.3832")
    g.wait_for_timeout(500)
    check(
        "a place in Toronto is said to be outside",
        g.get_by_text("That place is outside the map").is_visible() and g.locator("[cmdk-item]").count() == 0,
    )
    print(picture(g, "point-outside"))
    before = at()
    g.keyboard.press("Enter")
    g.wait_for_timeout(800)
    check("and Enter goes nowhere", at() == before, at())
    find.fill("45.421928, -75.690428")
    g.wait_for_timeout(500)
    print(picture(g, "point-found"))
    check("numbers of a place never load the house numbers", not heavy, heavy)


def sharing(g):
    may = ["clipboard-read", "clipboard-write"]
    g.context.grant_permissions(may)
    others = []

    def link(p):
        p.evaluate("navigator.clipboard.writeText('nothing')")
        p.keyboard.press("l")
        p.wait_for_timeout(500)
        return p.evaluate("navigator.clipboard.readText()")

    def visit(url, **more):
        c = g.context.browser.new_context(viewport={"width": 1000, "height": 640}, permissions=may, **more)
        others.append(c)
        p = c.new_page()
        p.add_init_script("navigator.getGamepads = () => [];")
        p.goto(url, wait_until="domcontentloaded")
        p.wait_for_function("() => Number(document.body.dataset.tiles) >= 9", timeout=90000)
        p.wait_for_timeout(3000)
        return p

    spots = {
        "high above": "Object.assign(lab.me, { look: 9.1, tilt: -0.42, lift: 31.5 })",
        "with his nose at a wall": "Object.assign(lab.me, { x: 10, y: 8, look: -0.4, tilt: 0.1, lift: 0 })",
        "inside the mall": "Object.assign(lab.me, { x: 470, y: 480, look: 0.5, tilt: 0, lift: 0, indoors: 1 })",
    }
    for name, put_there in spots.items():
        g.evaluate(f"() => {{ {put_there}; }}")
        g.wait_for_timeout(1500)
        if "nose" in name:
            g.keyboard.down("w")
            g.wait_for_timeout(5000)
            g.keyboard.up("w")
            g.wait_for_timeout(800)
        url = link(g)
        check(f"L copies a link, {name}", url.startswith("http") and g.get_by_text("Link copied").is_visible(), url)
        there = visit(url)
        back = link(there)
        check("it opens exactly there, for somebody who was never here", back == url, [url, back])
        print(picture(there, f"link-{name.split()[-1]}"))
        check(
            "and the address is clean again", there.evaluate("location.search") == "", there.evaluate("location.href")
        )
        if "above" in name:
            there.keyboard.down("w")
            there.wait_for_timeout(1500)
            there.keyboard.up("w")
            there.wait_for_timeout(5000)
            moved = link(there)
            there.reload()
            there.wait_for_function("() => Number(document.body.dataset.tiles) >= 9", timeout=90000)
            there.wait_for_timeout(2500)
            again = link(there)
            check(
                "after a reload he is where he went, not at the link",
                moved != url and again == moved,
                [url, moved, again],
            )
        others.pop().close()
    print(picture(g, "link-copied"))
    hand = visit(g.url.replace("still&", ""), has_touch=True, is_mobile=True)
    hand.get_by_role("button", name="Controls").tap()
    hand.wait_for_timeout(600)
    one = hand.get_by_role("button", name="Copy a link")
    check("with a finger the sheet has a button for it", one.is_visible())
    print(picture(hand, "link-touch"))
    one.tap()
    hand.wait_for_timeout(500)
    check("and it copies", "x=" in hand.evaluate("navigator.clipboard.readText()"))
    others.pop().close()


def hands(g):
    BOXES = """() => Object.fromEntries([...document.querySelectorAll('button, [role=search], [role=search] kbd, [data-map]')].filter((e) => e.checkVisibility()).map((e, n) => { const b = e.getBoundingClientRect(); return [`${n} ${e.getAttribute('aria-label') ?? e.textContent}`, [b.x, b.y, b.width, b.height].map((v) => Math.round(v * 100) / 100)]; }))"""
    PAD = """window.pad = { id: "DualSense Wireless Controller", index: 0, connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [window.pad];"""
    hand = lambda p: p.evaluate("document.documentElement.dataset.device")

    def press(p, n):
        p.evaluate("n => { pad.buttons[n] = { pressed: true, value: 1 }; }", n)
        p.wait_for_timeout(150)
        p.evaluate("n => { pad.buttons[n] = { pressed: false, value: 0 }; }", n)
        p.wait_for_timeout(150)

    def shake(p, by, times=1):
        for n in range(times):
            p.mouse.move(420 + by * (n % 2), 420)
            p.wait_for_timeout(260)

    for wide, high, look in ((1280, 720, "light"), (1280, 720, "dark"), (390, 844, "light"), (390, 844, "dark")):
        c = g.context.browser.new_context(viewport={"width": wide, "height": high}, color_scheme=look)
        p = c.new_page()
        p.add_init_script(PAD)
        p.goto(g.url.replace("still&", ""), wait_until="domcontentloaded")
        p.wait_for_function("() => Number(document.body.dataset.tiles) >= 9", timeout=90000)
        p.wait_for_timeout(1500)
        name = f"{wide} {look}"
        p.keyboard.press("Escape")
        p.mouse.move(200, 420)
        p.mouse.move(420, 420, steps=4)
        p.wait_for_timeout(3200)
        was = p.evaluate(BOXES)
        print(picture(p, f"hands-mouse-{wide}-{look}"))
        check(f"{name}: it starts with the mouse", hand(p) == "mouse")
        press(p, 6)
        check(f"{name}: a button takes over at once", hand(p) == "pad")
        p.wait_for_timeout(3200)
        now = p.evaluate(BOXES)
        print(picture(p, f"hands-pad-{wide}-{look}"))
        moved = {k: [was.get(k), now.get(k)] for k in was.keys() | now.keys() if was.get(k) != now.get(k)}
        check(f"{name}: {len(was)} boxes, none moves or grows", not moved and len(was) > 5, moved)
        shake(p, 8, 6)
        check(f"{name}: nudges of 8 px change nothing", hand(p) == "pad")
        p.mouse.move(340, 470, steps=4)
        p.wait_for_timeout(100)
        check(f"{name}: a real movement gives it to the mouse", hand(p) == "mouse")
        if (wide, look) == (1280, "light"):
            press(p, 6)
            p.mouse.click(700, 300)
            check("a click gives it to the mouse", hand(p) == "mouse")
            p.evaluate("pad.axes[1] = -1")
            p.wait_for_timeout(200)
            p.mouse.move(300, 300)
            p.mouse.move(500, 400, steps=4)
            check("while he walks with the stick the mouse is not heard", hand(p) == "pad")
            p.evaluate("pad.axes[1] = 0")
            p.wait_for_timeout(300)
            press(p, 9)
            p.wait_for_timeout(900)
            check(
                "the drawing has no line for the touchpad with 17 buttons",
                p.get_by_role("img", name="Touchpad").count() == 0 and p.get_by_role("img", name="Options").count() > 0,
                [p.get_by_role("img", name=n).count() for n in ("Touchpad", "Options")],
            )
            print(picture(p, "hands-sheet"))
            press(p, 1)
            p.wait_for_timeout(500)
            press(p, 13)
            p.wait_for_timeout(1200)
            large = p.evaluate(BOXES)
            print(picture(p, "hands-map-pad"))
            p.mouse.move(200, 200)
            p.mouse.move(420, 260, steps=4)
            p.wait_for_timeout(500)
            after = p.evaluate(BOXES)
            print(picture(p, "hands-map-mouse"))
            moved = {
                k: [large.get(k), after.get(k)] for k in large.keys() | after.keys() if large.get(k) != after.get(k)
            }
            check("large map: nothing moves or grows", not moved, moved)
        c.close()


def feats(g):
    card = g.get_by_role("status", name="Achievement")
    happen = lambda *a: g.evaluate("(a) => lab.happen(...a)", list(a))
    boxes = lambda: g.evaluate(
        "() => [...document.querySelectorAll('[role=search], [data-map]')].map((e) => { const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; })"
    )
    g.keyboard.press("Escape")
    g.wait_for_timeout(400)
    was = boxes()
    happen("caught")
    happen("asked")
    g.wait_for_timeout(700)
    print(picture(g, "feats-card"))
    check(
        "one card at a time, the first one first",
        card.count() == 1 and "Apprehended, Politely" in card.inner_text(),
        card.all_inner_texts(),
    )
    b = card.bounding_box()
    size = g.viewport_size
    check(
        "it stays above the middle and leaves the search alone",
        b["y"] + b["height"] < size["height"] / 2 - 40 and b["x"] + b["width"] <= was[0][0] and boxes() == was,
        [b, was],
    )
    g.wait_for_timeout(5000)
    check("then the next", "Strongly Worded" in card.inner_text(), card.all_inner_texts())
    g.wait_for_timeout(5400)
    check("then none", card.count() == 0)
    happen("caught")
    g.wait_for_timeout(500)
    check("nothing is won twice", card.count() == 0)
    g.keyboard.press("h")
    g.wait_for_timeout(500)
    print(picture(g, "feats-sheet"))
    g.get_by_role("button", name="Achievements").click()
    g.wait_for_timeout(600)
    roll = g.get_by_role("dialog")
    words = roll.inner_text()
    print(picture(g, "feats-list"))
    check(
        "the list shows what he has, and hides the rest",
        "Apprehended, Politely" in words and "They Do Not Always" not in words and words.count("???") >= 8,
        words[:300],
    )
    g.keyboard.press("Escape")
    g.wait_for_timeout(400)
    check("Escape closes it", g.get_by_role("dialog").count() == 0)
    c = g.context.browser.new_context(viewport={"width": 390, "height": 844}, color_scheme="dark")
    p = c.new_page()
    p.add_init_script("navigator.getGamepads = () => [];")
    p.goto(g.url, wait_until="domcontentloaded")
    p.wait_for_function("() => Number(document.body.dataset.tiles) >= 9", timeout=90000)
    p.wait_for_timeout(2500)
    p.keyboard.press("Escape")
    p.evaluate("lab.happen('high', '', 400)")
    p.wait_for_timeout(700)
    print(picture(p, "feats-card-390"))
    b = p.get_by_role("status", name="Achievement").bounding_box()
    check("on 390 px it fits below the bar", b["x"] >= 0 and b["x"] + b["width"] <= 390 and b["y"] >= 46, b)
    p.wait_for_timeout(5500)
    p.reload()
    p.wait_for_function("() => Number(document.body.dataset.tiles) >= 9", timeout=90000)
    p.wait_for_timeout(2000)
    p.keyboard.press("h")
    p.wait_for_timeout(500)
    p.get_by_role("button", name="Achievements").click()
    p.wait_for_timeout(500)
    check("a reload keeps it", "Refusal of the Ground" in p.get_by_role("dialog").inner_text())
    print(picture(p, "feats-list-390"))
    c.close()


def noticed(g):
    def tap(k):
        g.evaluate("k => { window.pad.buttons[k] = { pressed: true, value: 1 }; }", k)
        g.wait_for_timeout(140)
        g.evaluate("k => { window.pad.buttons[k] = { pressed: false, value: 0 }; }", k)
        g.wait_for_timeout(400)

    g.context.grant_permissions(["clipboard-read", "clipboard-write"])
    g.set_viewport_size({"width": 1000, "height": 720})
    g.keyboard.press("Escape")
    g.wait_for_timeout(6500)
    card, note = g.get_by_role("status", name="Achievement"), g.get_by_role("status").filter(has_text="Link copied")
    g.keyboard.press("l")
    card.wait_for(timeout=4000)
    g.wait_for_timeout(400)
    a, b = card.bounding_box(), note.bounding_box()
    print(picture(g, "feats-notice"))
    check("a key he pressed is announced", "Come and Look at This" in card.inner_text(), card.all_inner_texts())
    check("below the notice, not on it", a["y"] >= b["y"] + b["height"], [a, b])
    g.wait_for_timeout(5500)
    tap(9)
    tap(12)
    g.wait_for_timeout(500)
    roll = g.get_by_role("dialog")
    words = roll.inner_text()
    check("the controller opens the list", "Achievements" in words and "Come and Look at This" in words, words[:200])
    check("the place he stands at was noticed by itself", "Higher Education, Exterior" in words, words[:400])
    top = lambda: roll.evaluate("e => Math.max(...[...e.querySelectorAll('div')].map((d) => d.scrollTop))")
    g.evaluate("window.pad.axes[1] = 1")
    g.wait_for_timeout(700)
    g.evaluate("window.pad.axes[1] = 0")
    check("the left stick scrolls it", top() > 150, top())
    print(picture(g, "feats-list-pad"))
    tap(1)
    check("the round button closes it", g.get_by_role("dialog").count() == 0)


def chased(g):
    g.keyboard.press("Escape")
    g.evaluate(
        """() => { window.heard = []; window.cards = []; lab.onHappen((e) => heard.push([e.what, e.kind, e.much])); let on = ''; setInterval(() => { const t = document.querySelector('[aria-label=Achievement] .font-semibold')?.textContent ?? ''; if (t && t !== on) cards.push(t); on = t; }, 80); }"""
    )
    heard = lambda what: [e for e in g.evaluate("heard") if e[0] == what]
    cards = lambda: g.evaluate("cards")
    ride = lambda: g.evaluate("lab.world.get().ride")
    leaves = lambda: g.get_by_role("img", name=re.compile("^[1-9] of . maple leaves")).count() > 0

    def until(done, seconds):
        for _ in range(int(seconds * 4)):
            if done():
                return True
            g.wait_for_timeout(250)
        return False

    def steal():
        until(lambda: g.evaluate("(lab.traffic()?.parked.length ?? 0) > 0"), 60)
        for k in range(12):
            if not g.evaluate(
                """k => { const { me } = lab, all = [...(lab.traffic()?.parked ?? [])].sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y)), one = all[k]; if (!one) return false; for (let t = 0; t < 6.28; t += 0.4) { const x = one.x + Math.cos(t) * 1.7, y = one.y + Math.sin(t) * 1.7; if (lab.solid(x, y)) continue; Object.assign(me, { x, y, lift: 0, look: Math.atan2(one.y - y, one.x - x), tilt: -0.2 }); return true; } return false; }""",
                k,
            ):
                continue
            if not until(
                lambda: g.get_by_role("status").filter(has_text=re.compile("the .*bike", re.I)).count() > 0, 4
            ):
                continue
            was = len(heard("took"))
            g.keyboard.press("e")
            if until(lambda: ride() != "walk" and len(heard("took")) > was, 3):
                return True
        return False

    def wanted():
        for _ in range(5):
            if steal() and until(leaves, 2):
                return True
            if ride() != "walk":
                g.keyboard.press("r")
                until(lambda: ride() == "walk", 3)
        return False

    check(
        "he takes a bike that stands there", steal(), g.evaluate("[lab.traffic()?.parked.length, lab.me.x, lab.me.y]")
    )
    g.wait_for_timeout(1200)
    print(picture(g, "feats-stolen"))
    check("one stolen bike is told once", len(heard("took")) == 1, heard("took"))
    check("somebody sees him do it", leaves() or wanted(), heard("took"))
    check("the leaf is told", len(heard("wanted")) >= 1, heard("wanted"))
    check("they catch him when he stands still", until(lambda: heard("caught"), 180), g.evaluate("heard").__len__())
    g.wait_for_timeout(700)
    print(picture(g, "feats-caught"))
    until(lambda: not leaves(), 20)
    g.wait_for_timeout(9000)
    check(
        "an arrest is told once and is no lost chase",
        len(heard("caught")) == 1 and not heard("lost"),
        [heard("caught"), heard("lost")],
    )
    check("wanted again", wanted(), heard("took"))
    g.evaluate("() => { lab.me.x -= 420; lab.me.y -= 380; }")
    check("far away they lose him", until(lambda: heard("lost"), 150), heard("caught"))
    g.wait_for_timeout(900)
    print(picture(g, "feats-lost"))
    g.wait_for_timeout(6500)
    check(
        "a lost chase is told once",
        len(heard("lost")) == 1 and len(heard("caught")) == 1,
        [heard("lost"), heard("caught")],
    )
    check(
        "theft, arrest and lost chase have one card each",
        all(
            cards().count(t) == 1
            for t in ("Temporary Ownership", "Apprehended, Politely", "They Do Not Always Get Their Man")
        ),
        cards(),
    )
    print("took", heard("took"), "cards", cards())


def panel(g):
    kept = lambda: g.evaluate("JSON.parse(localStorage.getItem('world') ?? '{}')")
    sheet, menu = g.get_by_role("dialog", name="World"), g.locator("[data-slot=select-content]")
    travel = g.get_by_role("combobox", name="Travel")

    def tap(k):
        g.evaluate("k => { window.pad.buttons[k] = { pressed: true, value: 1 }; }", k)
        g.wait_for_timeout(140)
        g.evaluate("k => { window.pad.buttons[k] = { pressed: false, value: 0 }; }", k)
        g.wait_for_timeout(260)

    here = lambda: g.evaluate(
        "() => { const e = document.querySelector('[data-here]'); return e && (e.getAttribute('aria-label') ?? e.textContent); }"
    )
    g.keyboard.press("Escape")
    g.wait_for_timeout(400)
    g.keyboard.press("o")
    travel.click()
    g.wait_for_timeout(500)
    lefts = g.locator("[data-slot=select-item] > div:not([aria-hidden])").evaluate_all(
        "l => [...new Set(l.map(e => Math.round(e.getBoundingClientRect().left)))]"
    )
    check("every ride in the menu starts at the same edge", len(lefts) == 1, lefts)
    print(picture(g, "panel-menu"))
    rides = lambda: g.locator("[data-slot=select-item]").evaluate_all(
        "l => l.filter(e => e.offsetParent).map(e => e.textContent)"
    )
    check(
        "in July no ride that needs snow is offered, skates stay",
        not [r for r in rides() if re.match("Dogsled|Skis|Snowmobile", r)]
        and any(r.startswith("Skates") for r in rides()),
        rides(),
    )
    g.keyboard.press("Escape")
    g.wait_for_timeout(500)
    check("Escape closes the menu and leaves the panel", not menu.is_visible() and sheet.is_visible())
    travel.click()
    g.wait_for_timeout(400)
    g.keyboard.press("h")
    g.keyboard.press("Enter")
    g.wait_for_timeout(500)
    check(
        "a letter and Enter choose a ride, and no key of the page answers",
        kept()["ride"] == "horse" and sheet.is_visible(),
        kept()["ride"],
    )
    was = kept()["month"]
    g.keyboard.press("Escape")
    g.wait_for_timeout(300)
    [(g.keyboard.press("y"), g.wait_for_timeout(120)) for _ in range(6)]
    g.wait_for_timeout(1500)
    g.keyboard.press("o")
    g.wait_for_timeout(400)
    travel.click()
    g.wait_for_timeout(500)
    check(
        "in January the winter rides stand below a line",
        rides()[-3:] == ["Dogsled", "Skis", "Snowmobile"] and g.locator("[data-slot=select-separator]").is_visible(),
        rides(),
    )
    box = menu.bounding_box()
    check("and the menu stays in the window", box["y"] >= 0 and box["y"] + box["height"] <= 810, box)
    print(picture(g, "panel-winter"))
    g.keyboard.press("Escape")
    g.wait_for_timeout(300)
    g.keyboard.press("Escape")
    g.wait_for_timeout(300)
    [(g.keyboard.press("y"), g.wait_for_timeout(120)) for _ in range(6)]
    check("and it is the same month again", kept()["month"] == was, [was, kept()["month"]])
    g.keyboard.press("o")
    g.wait_for_timeout(500)
    g.get_by_role("button", name="Cars").click()
    check(
        "a pill turns one thing off",
        kept()["layers"]["today"] == {"transit": True, "cars": False, "bikes": True, "people": True},
        kept()["layers"]["today"],
    )
    g.keyboard.press("Escape")
    g.wait_for_timeout(500)
    check("Escape closes the panel", not sheet.is_visible())
    tap(9)
    tap(2)
    g.wait_for_timeout(400)
    [tap(12) for _ in range(8)]
    [tap(13) for _ in range(4)]
    first = here()
    tap(15)
    check("the controller stops at each pill", [first, here()] == ["Transit", "Cars"], [first, here()])
    tap(0)
    check("its button turns the pill on", kept()["layers"]["today"]["cars"] is True)
    print(picture(g, "panel-pad"))
    tap(13)
    tap(13)
    tap(14)
    check("left goes one ride back", here() == "Travel" and kept()["ride"] == "monowheel", [here(), kept()["ride"]])


if __name__ == "__main__":
    QUERY = {
        "putting": "still&" + LAWN,
        "naming": "still&" + SHOPS,
        "guided": "guide=1&" + SHOPS,
        "panel": SHOPS,
        "chased": "still&x=396&y=700&look=1.2&month=7&hour=13",
        "noticed": "x=872&y=372&look=1.57&month=7&hour=12",
    }
    want = sys.argv[1:] or [
        "asking",
        "keeping",
        "putting",
        "building",
        "values",
        "naming",
        "guided",
        "searching",
        "pointing",
        "sharing",
        "hands",
        "feats",
        "noticed",
        "chased",
        "panel",
    ]
    clear()
    for name in want:
        with page(QUERY.get(name, "still&" + PLACE), pad=name in ("guided", "panel", "noticed")) as g:
            g.wait_for_timeout(1500)
            g.evaluate("window.mine = 1")
            globals()[name](g)
            check("the page never reloaded", g.evaluate("window.mine") == 1)
            check("the page said nothing wrong", not g.said, g.said)
        clear()
    sys.exit(len(bad))
