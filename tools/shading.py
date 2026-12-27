"""Which material costs the most to shade, on the chip of this Mac.

    LOOK=8395 uv run --no-project --python 3.13 --with playwright==1.66.1 python tools/shading.py "at=0,0&look=1" [low|high]

One still picture is drawn so large that shading is nearly all of the work. Then each kind of material is left out in turn,
and the whole is measured again before and after, so a chip that warms up does not count against anybody.
"""

import os
import pathlib
import sys

from playwright.sync_api import sync_playwright

PORT, WHERE, DETAIL = os.environ.get("LOOK", "8395"), sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "low"
CHROME = os.environ.get(
    "CHROME",
    str(
        pathlib.Path.home()
        / "Library/Caches/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-mac-arm64/chrome-headless-shell"
    ),
)
JS = """async()=>{const {renderer:r,scene,camera:cam,THREE}=window.lab,gl=r.getContext(),px=new Uint8Array(4);
r.setAnimationLoop(null);r.setPixelRatio(4);await new Promise(d=>setTimeout(d,400));
const once=()=>{r.shadowMap.needsUpdate=false;const t=performance.now();r.render(scene,cam);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return performance.now()-t};
const mid=(n)=>{const a=[];for(let k=0;k<n;k++)a.push(once());return a.sort((x,y)=>x-y)[n>>1]};
const kinds=new Map();scene.traverse(o=>{if(!o.isMesh&&!o.isPoints&&!o.isLine)return;const m=Array.isArray(o.material)?o.material[0]:o.material;let k=m.name||'';if(!k){const c=m.customProgramCacheKey?.()??'';k=c.length&&c.length<40?c:m.type+' '+(o.name||o.parent?.name||'')}if(!kinds.has(k))kinds.set(k,[]);kinds.get(k).push(o)});
for(let k=0;k<25;k++)once();
const all=mid(9),out=[];const flat=new THREE.MeshBasicMaterial();scene.overrideMaterial=flat;for(let k=0;k<4;k++)once();const plain=mid(7);scene.overrideMaterial=null;
for(const [k,l] of kinds){const live=l.filter(o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true});if(!live.length)continue;const a=mid(3);live.forEach(o=>o.visible=false);const b=mid(3);live.forEach(o=>o.visible=true);const c=mid(3);out.push([k,live.length,(a+c)/2-b])}
return {all,plain,size:[r.domElement.width,r.domElement.height],out:out.sort((a,b)=>b[2]-a[2]).slice(0,16)}}"""
with sync_playwright() as p:
    b = p.chromium.launch(
        headless=True, executable_path=CHROME, args=["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"]
    )
    g = b.new_context(viewport={"width": 852, "height": 393}, device_scale_factor=1).new_page()
    g.add_init_script(
        f"localStorage.setItem('ease',JSON.stringify({{...JSON.parse(localStorage.getItem('ease')||'{{}}'),detail:'{DETAIL}'}}))"
    )
    g.goto(f"http://127.0.0.1:{PORT}/?still&{WHERE}")
    g.wait_for_timeout(14000)
    t = g.evaluate(JS)
    print(f"{WHERE} {DETAIL} {t['size']} whole {t['all']:.1f} ms, in one plain colour {t['plain']:.1f} ms")
    for k, n, ms in t["out"]:
        print(f"  {ms:6.1f} ms  {ms / t['all'] * 100:4.0f}%  {k[:60]} x{n}")
    b.close()
