import sys

from playwright.sync_api import sync_playwright

BAD = ("exceeds the maximum", "Invalid ", "pipeline creation failed", "Uncaptured WebGPU")
bad = set()


def heard(message):
    if any(word in message.text for word in BAD):
        bad.add(message.text[:220])


with sync_playwright() as p:
    flags = ["--enable-unsafe-webgpu", "--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"]
    browser = p.chromium.launch(headless=True, channel="chromium", args=flags)
    page = browser.new_page(viewport={"width": 960, "height": 540})
    page.add_init_script("""window.late=new Set();const make=GPUDevice.prototype.createShaderModule;
GPUDevice.prototype.createShaderModule=function(d){const at=d.code.indexOf('fn main'),set=d.code.indexOf('varyings.vBatchColor =',at),read=d.code.search(/varyings\\.vBatchColor(\\.|;| \\))/);
if(d.code.includes('@vertex')&&set>0&&read>0&&read<set)late.add(d.label||'a shader');return make.call(this,d)}""")
    page.on("console", heard)
    page.on("pageerror", lambda e: bad.add(str(e)[:220]))
    page.goto(f"{sys.argv[1]}/?still&style=today&hour=12&month=6&x=-311&y=441&lift=12&look=2.3", timeout=30000)
    try:
        page.wait_for_function("document.documentElement.dataset.open !== undefined", timeout=40000)
    except Exception:
        print("the city did not say that it is open within 40 s")
    page.wait_for_timeout(6000)
    drawn = page.evaluate("Boolean(window.lab?.scene?.children.length)")
    for style in ("solarpunk", "nordic") if drawn else ():
        page.evaluate("style => window.lab.world.set({ style })", style)
        page.wait_for_timeout(7000)
    for name in page.evaluate("[...window.late]"):
        bad.add(f"reads a vehicle's row before it is there: {name}")
    browser.close()
for text in bad:
    print("the graphics card refused:", text)
if not drawn:
    print("the city did not open")
sys.exit(1 if bad or not drawn else 0)
