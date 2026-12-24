import collections,json,os,sys
from land import HERE,ROOT,CELL
import covers,place,signals
NAME="furniture-5.json"; KIT=HERE/"out/models/kit"; SEEN=("name","city","see","near","looks","tints","wear","size","solid","months","rest","glow")
def kept(name,make):
    f=HERE/f"cache/{name}.json"
    if not f.exists() or name in sys.argv or "all" in sys.argv: k=HERE/f"cache/tmp_{name}_{os.getpid()}"; k.write_text(json.dumps(make(),separators=(",",":"))); os.replace(k,f)
    return json.loads(f.read_text())
def write():
    lights=kept("signals",signals.signals); kinds=place.kinds(); index={k["name"]:n for n,k in enumerate(kinds)}; rows=[r for r in kept("rows",place.rows) if r[0] in index]; blocks=collections.defaultdict(list)
    for name,x,y,face,seed,z,size,words in rows: blocks[f"{int(x//CELL)},{int(y//CELL)}"].append([index[name],x,y,face,seed]+([] if z is None and size==1 and not words else [z,size,*words]))
    out={"pack":json.loads((KIT/"furniture-pack.json").read_text())["file"],"signals":lights,"kinds":[{q:k[q] for q in SEEN if q in k} for k in kinds],"rows":dict(sorted(blocks.items()))}|({"covers":covers.blocks(kept("covers",covers.rows))} if "covers" in sys.argv or (HERE/"cache/covers.json").exists() else {})
    k=KIT/f"tmp_{os.getpid()}"; k.write_text(json.dumps(out,separators=(",",":"))); os.replace(k,KIT/NAME); print(len(rows),"things",(KIT/NAME).stat().st_size//1000,"kB")
if __name__=="__main__":
    write()
