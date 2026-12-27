import os
import pathlib
import sys

from playwright.sync_api import sync_playwright

port = os.environ.get("LOOK", "8323")
q = sys.argv[1]
JS = """async()=>{const {renderer:r,scene,tiles,THREE}=window.lab,gl=r.getContext(),px=new Uint8Array(4),cam=window.lab.camera;
const time=(sh)=>{const a=[];for(let k=0;k<9;k++){r.shadowMap.needsUpdate=sh;const t=performance.now();r.render(scene,cam);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);a.push(performance.now()-t)}return a.sort((x,y)=>x-y)[4]};
r.setAnimationLoop(null);await new Promise(d=>setTimeout(d,300));
const kinds=new Map();scene.traverse(o=>{if(!o.isMesh&&!o.isInstancedMesh)return;const m=Array.isArray(o.material)?o.material[0]:o.material,k=(o.isInstancedMesh?'many ':'one ')+(m.name||m.customProgramCacheKey?.().slice(0,28)||m.type);if(!kinds.has(k))kinds.set(k,[]);kinds.get(k).push(o)});
const all=time(true),flat=time(false),out=[['everything',all.toFixed(1),''],['without redrawing shadows',flat.toFixed(1),'']];
for(const [k,l] of kinds){const was=l.map(o=>o.visible);l.forEach(o=>o.visible=false);const s=time(true),n=time(false);l.forEach((o,i)=>o.visible=was[i]);out.push([k+' x'+l.length,(all-s).toFixed(1),(flat-n).toFixed(1)])}
return out.sort((a,b)=>b[1]-a[1])}"""
with sync_playwright() as p:
    b = p.chromium.launch(
        headless=True,
        executable_path=str(
            pathlib.Path.home()
            / "Library/Caches/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-mac-arm64/chrome-headless-shell"
        ),
        args=["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
    )
    g = b.new_page(viewport={"width": 1440, "height": 810})
    g.on("pageerror", lambda e: print("ERROR", e))
    g.goto(f"http://127.0.0.1:{port}/?still&{q}")
    g.wait_for_timeout(11000)
    for r in g.evaluate(JS):
        print(f"{r[0]:52} {r[1]:>6} {r[2]:>6}")
    b.close()
