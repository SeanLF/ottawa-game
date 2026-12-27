"""What the city costs on a real iPhone or iPad, while somebody plays.

    uvx --python 3.13 --from pymobiledevice3 python tools/phone.py [seconds]
    uvx --python 3.13 --from pymobiledevice3 python tools/phone.py sweep
    uvx --python 3.13 --from pymobiledevice3 python tools/phone.py kinds
    uvx --python 3.13 --from pymobiledevice3 python tools/phone.py pairs [part ...]
    uvx --python 3.13 --from pymobiledevice3 python tools/phone.py stay
    uvx --python 3.13 --from pymobiledevice3 python tools/phone.py fresh

The device is paired with this Mac, has Developer Mode and the Web Inspector on, and shows the Ottawa page.
`sweep` leaves out one part of the city after the other, so the picture changes for half a minute.
`kinds` leaves out one kind of material after the other, those with the most triangles first, for a minute.
`pairs` has the whole picture before and after every part it leaves out, because a warm phone gets slower by itself
and a sweep blames that on the parts. The last column is what the part costs: milliseconds of the chip for one frame.
`stay` keeps the screen on as long as the page is open, `fresh` takes the newest version.
It reads the Ottawa page and the two processes of WebKit, and nothing else of the device.
"""

import asyncio
import json
import logging
import statistics as st
import sys
import time

logging.disable(logging.CRITICAL)
from pymobiledevice3.lockdown import create_using_usbmux
from pymobiledevice3.services.webinspector import WebinspectorService

STEPS = ["all", "half", "shade", "crowd", "wheels", "life", "city", "paint", "flat", "all"]
PARTS = ["flat", "tiny", "shade", "crowd", "wheels", "life", "city", "paint"]
CLI, KIT, MB = (
    [sys.executable, "-m", "pymobiledevice3", "developer", "dvt"],
    {"com.apple.WebKit.WebContent": "page", "com.apple.WebKit.GPU": "graphics"},
    2**20,
)
READ = "JSON.stringify({...document.body.dataset,wide:document.querySelector('#view')?.width,seen:document.visibilityState,build:[...document.scripts].map(s=>s.src.split('/').pop()).find(s=>s.startsWith('index-'))})"
# Counts drawn pictures of the city, not turns of the screen: a held game turns 60 times and draws 30. The map has a canvas of its own.
FRAMES = "(()=>{const f=globalThis.__d??={n:0,t:performance.now(),on:0,new:1};if(!f.on){f.on=1;const p=WebGL2RenderingContext.prototype,was=p.drawElements;p.drawElements=function(...a){if(f.new&&!this.canvas.closest?.('.chart')){f.new=0;f.n++}return was.apply(this,a)};const g=()=>{f.new=1;requestAnimationFrame(g)};g()}const n=f.n,s=(performance.now()-f.t)/1000;f.n=0;f.t=performance.now();return s>0.5?n/s:0})()"

STAY = "(()=>{const go=()=>{if(document.visibilityState==='visible')navigator.wakeLock.request('screen').then(()=>{globalThis.__awake='the screen stays on'},e=>{globalThis.__awake=String(e)})};if(!globalThis.__awake)document.addEventListener('visibilitychange',go);go()})()"
FRESH = "(()=>{const b=[...document.querySelectorAll('button')].find(b=>/Update the game/.test(b.textContent+(b.ariaLabel??'')));if(b)b.click();else location.reload()})()"


async def chip(rows):
    p = await asyncio.create_subprocess_exec(
        *CLI, "graphics", stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.DEVNULL
    )
    try:
        async for line in p.stdout:
            if line.startswith(b"{"):
                rows.append((time.time(), json.loads(line)))
    finally:
        if p.returncode is None:
            p.terminate()


async def processes():
    p = await asyncio.create_subprocess_exec(
        *CLI,
        "sysmon",
        "process",
        "single",
        *[a for n in KIT for a in ("-f", f"name={n}")],
        "-k",
        "name",
        "-k",
        "physFootprint",
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.DEVNULL,
    )
    out = (await p.communicate())[0].decode()
    try:
        rows = json.loads(out)
    except json.JSONDecodeError:
        rows = [json.loads(l) for l in out.splitlines() if l.startswith("{")]
    return sorted(
        ((KIT[r["name"]], round((r["physFootprint"] or 0) / MB)) for r in rows if r.get("name") in KIT),
        key=lambda r: -r[1],
    )


async def main():
    kinds = "kinds" in sys.argv
    pairs = "pairs" in sys.argv
    sweep = kinds or pairs or "sweep" in sys.argv
    cost = []
    secs = next((int(a) for a in sys.argv[1:] if a.isdigit()), 20)
    rows = []
    try:
        lockdown = await create_using_usbmux(autopair=False)
    except Exception:
        lockdown = await create_using_usbmux(connection_type="Network", autopair=False)
    inspector = WebinspectorService(lockdown=lockdown)
    await inspector.connect()
    pages = [p for p in await inspector.get_open_application_pages(6) if "ottawa.seanfloyd.dev" in str(p.page)]
    if not pages:
        print("No Ottawa page is open on the device.")
        return
    session = await inspector.inspector_session(pages[0].application, pages[0].page)
    await session.runtime_enable()

    async def ask(js):
        r = await session.send_command(
            "Runtime.evaluate",
            expression=js,
            returnByValue=True,
            objectGroup="phone",
            emulateUserGesture="stay" in sys.argv,
        )
        m = json.loads(r["params"]["message"]) if "params" in r else r
        return m.get("result", m).get("result", m).get("value")

    if "stay" in sys.argv or "fresh" in sys.argv:
        await ask(FRESH if "fresh" in sys.argv else STAY)
        await asyncio.sleep(2)
        print("fresh asked" if "fresh" in sys.argv else await ask("String(globalThis.__awake)"))
        await inspector.close()
        return
    sampler = asyncio.create_task(chip(rows))
    try:
        for _ in range(60):
            if rows:
                break
            await asyncio.sleep(0.5)
        if not rows:
            print("The chip says nothing. Is Developer Mode on?")
            return
        await ask(FRAMES)
        print(
            f"{'':24}{'fps':>6}{'chip %':>8}{'in use MB':>11}{'given MB':>10}{'calls':>7}{'M tris':>8}{'wide':>6}{'tiles':>6}{'shapes':>8}{'pictures':>9}"
        )
        steps = STEPS
        if kinds:
            await ask("dispatchEvent(new CustomEvent('lacks',{detail:'kinds'}))")
            await asyncio.sleep(0.3)
            top = json.loads(await ask("document.body.dataset.kinds"))
            print("triangles:", ", ".join(f"{n} {t // 1000}k x{c}" for n, c, t in top[:20]))
            steps = [
                "all",
                "tiny",
                *[f"kind {n}" for n, _, _ in top[:6]],
                "all",
                *[f"kind {n}" for n, _, _ in top[6:12]],
                "all",
            ]
        if pairs:
            steps = ["all", *[s for part in (sys.argv[sys.argv.index("pairs") + 1 :] or PARTS) for s in (part, "all")]]
        for step in steps if sweep else ["now"] * max(1, secs // 5):
            if sweep:
                await ask(f"dispatchEvent(new CustomEvent('lacks',{{detail:{json.dumps(step)}}}))")
                await asyncio.sleep(1.2)
            await ask(FRAMES)
            since = time.time()
            await asyncio.sleep(2.2 if pairs else 3.2 if sweep else 5)
            fps, d = await ask(FRAMES), json.loads(await ask(READ))
            mine = [r for t, r in rows if t > since] or [rows[-1][1]]
            mid = lambda k: st.median(r[k] for r in mine)
            print(
                f"{step[:24]:24}{fps:6.1f}{mid('Device Utilization %'):8.0f}{mid('In use system memory') / MB:11.0f}{mid('Alloc system memory') / MB:10.0f}{d.get('calls', '-'):>7}{int(d.get('tris', 0)) / 1e6:8.2f}{d['wide']:>6}{d.get('tiles', '-'):>6}{d.get('shapes', '-'):>8}{d.get('pictures', '-'):>9}",
                flush=True,
            )
            cost.append((step, mid("Device Utilization %") * 10 / max(fps, 1)))
        if pairs:
            for k in range(1, len(cost) - 1, 2):
                whole = (cost[k - 1][1] + cost[k + 1][1]) / 2
                print(
                    f"{cost[k][0]:12} whole {whole:5.1f} ms  without {cost[k][1]:5.1f} ms  costs {whole - cost[k][1]:5.1f} ms"
                )
        print(
            "detail", d.get("detail"), "| build", d["build"], "| page", d["seen"], "| processes MB", await processes()
        )
    finally:
        if sweep:
            await ask("dispatchEvent(new CustomEvent('lacks',{detail:'all'}))")
        sampler.cancel()
        await asyncio.gather(sampler, return_exceptions=True)
        await inspector.close()


asyncio.run(main())
