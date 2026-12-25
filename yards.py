import collections,functools,json,pickle,numpy as np,shapely
from land import HERE,CELL,local
FILE=HERE/"cache/st1_yards.pkl"; SLABS={"concrete","paving_stones","sett","concrete:plates","concrete:lanes","bricks","cobblestone"}; LOOSE={"gravel","unpaved","dirt","ground","grass","fine_gravel","compacted"}; USUAL=3.4
def wanted(t):
    try: deep=float(t.get("layer",0))<0
    except ValueError: deep=False
    return t.get("highway")=="service" and t.get("service") in("driveway","drive-through") and not deep and all(t.get(k) in(None,"no") for k in("tunnel","covered","indoor","bridge")) and t.get("location")!="underground" and t.get("surface") not in LOOSE
def broad(t):
    try: return float(np.clip(float(t["width"].replace(" m","")),2.4,8.))
    except (KeyError,ValueError): return USUAL
def split(ways,road,walk,houses):
    out=[]
    for slabs in(False,True):
        s=[l.buffer(broad(t)/2,cap_style="square") for l,t in ways if (t.get("surface") in SLABS)==slabs]; s=shapely.union_all(s).buffer(1.2).buffer(-1.2) if s else shapely.Polygon(); out.append(s.difference(houses.buffer(.05)).difference(road).difference(walk).buffer(-.15).buffer(.15))
    out[1]=out[1].difference(out[0]); return out
def built(area):
    from land import world
    H,HT,*_=world(); ways=[]
    for e in json.loads((HERE/"cache/osm_inner.json").read_text())["elements"]:
        g=[(p["lon"],p["lat"]) for p in e.get("geometry") or [] if p]
        if wanted(e.get("tags",{})) and len(g)>1: ways.append((shapely.LineString(local(g)),e["tags"]))
    cells=collections.defaultdict(list); full=0.; out={}
    for w in ways:
        x0,y0,x1,y1=np.floor(np.array(w[0].buffer(5).bounds)/CELL).astype(int)
        for i in range(x0,x1+1):
            for j in range(y0,y1+1): cells[i,j].append(w)
    for (i,j),w in cells.items():
        b=shapely.box(i*CELL-8,j*CELL-8,(i+1)*CELL+8,(j+1)*CELL+8); homes=shapely.union_all([H[k][1] for k in HT.query(b,predicate="intersects")]); a,s=(g.intersection(b) for g in split(w,area(i,j,1),area(i,j,2),homes))
        if a.area+s.area>1: out[i,j]=tuple(shapely.to_wkb(g) for g in(a,s)); full+=shapely.union(a,s).intersection(shapely.box(i*CELL,j*CELL,(i+1)*CELL,(j+1)*CELL)).area
    FILE.write_bytes(pickle.dumps(out)); return len(ways),len(out),round(full)
@functools.lru_cache(1)
def kept(): return pickle.loads(FILE.read_bytes()) if FILE.exists() else {}
def add(i,j,k,shape):
    got=kept().get((i,j)); return shapely.union(shape,shapely.from_wkb(got[k-1])) if got and k in(1,2) else shape
