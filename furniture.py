import json,os,shutil,sys
from land import HERE,ROOT
import signals
KIT=HERE/"out/models/kit"
def write():
    f=HERE/"cache/signals.json"
    if not f.exists() or "signals" in sys.argv: f.write_text(json.dumps(signals.signals(),separators=(",",":")))
    out={"pack":json.loads((KIT/"furniture-pack.json").read_text())["file"],"signals":json.loads(f.read_text())}; k=KIT/f"tmp_{os.getpid()}"; k.write_text(json.dumps(out,separators=(",",":"))); os.replace(k,KIT/"furniture.json"); print((KIT/"furniture.json").stat().st_size//1000,"kB")
def publish():
    live=ROOT/"grow/page/models/kit"; pack=json.loads((KIT/"furniture.json").read_text())["pack"]
    for n in(pack,"furniture.json"): shutil.copyfile(KIT/n,live/f"tmp_{n}"); os.replace(live/f"tmp_{n}",live/n)
    print("published",pack)
if __name__=="__main__":
    write()
    if "publish" in sys.argv: publish()
