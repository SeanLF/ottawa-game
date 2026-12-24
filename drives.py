import json,math,functools,collections,numpy as np,shapely
from scipy.spatial import cKDTree
from land import HERE,ROOT,local
REACH=2500; REPO=ROOT.parents[1]; SPEED={"motorway":90,"motorway_link":55,"trunk":70,"primary":50,"secondary":50,"tertiary":45,"unclassified":40,"residential":35,"living_street":15}
RANK={"motorway":5,"motorway_link":4,"trunk":5,"primary":4,"secondary":3,"tertiary":2,"unclassified":1,"residential":1,"living_street":0}
def num(v,other):
    try: return float(str(v).split(";")[0].split()[0])
    except (ValueError,IndexError): return other
@functools.lru_cache(1)
def drives():
    ways={}
    for name in ("roads","local"):
        for e in json.loads((REPO/f"data/{name}.json").read_text())["elements"]:
            t=e.get("tags",{}); 
            if e["type"]=="way" and t.get("highway") in SPEED and t.get("tunnel") in(None,"no") and "geometry" in e and t.get("access") not in("no","private"): ways[e["id"]]=e
    used=collections.Counter(); keep=[]
    for e in json.loads((REPO/"data/paths.json").read_text())["elements"]:
        t=e.get("tags",{})
        if e["type"]=="way" and "geometry" in e and e["id"] not in ways and t.get("tunnel") in(None,"no") and (t.get("highway")=="cycleway" or t.get("highway")=="path" and t.get("bicycle") in("designated","yes")): ways[e["id"]]=e
    for e in ways.values():
        xy=np.array(local([[g["lon"],g["lat"]] for g in e["geometry"]])); near=np.hypot(*xy.T)<REACH
        if near.sum()<2: continue
        a,b=np.flatnonzero(near)[[0,-1]]; keep.append((e,xy[a:b+1],e["nodes"][a:b+1]))
        for k,n in enumerate(e["nodes"][a:b+1]): used[n]+=2 if 0<k<b-a else 1
    ids={}; out=[]; half=collections.defaultdict(float); arms=collections.defaultdict(list); spot={}
    for e,xy,nodes in keep:
        t=e["tags"]
        if t["highway"] in("cycleway","path"):
            track=t.get("oneway")=="yes"; cut=[0]+[k for k in range(1,len(nodes)-1) if used[nodes[k]]>2]+[len(nodes)-1]
            for i,j in zip(cut,cut[1:]):
                p=np.array(shapely.LineString(xy[i:j+1]).simplify(.2).coords) if j-i>1 else xy[i:j+1]
                if np.hypot(*np.diff(p,axis=0).T).sum()<1: continue
                A,B=(ids.setdefault(nodes[k],len(ids)) for k in (i,j)); spot[A],spot[B]=p[0],p[-1]
                out.append([A,B,1,0 if track else 1,1.4,17,-1,int(t.get("bridge") not in(None,"no")),2,*[round(float(v),1) for v in p.ravel()]])
            continue
        one=t.get("oneway") in("yes","1","true","-1") or t.get("highway")=="motorway" or t.get("junction")=="roundabout"
        if t.get("oneway")=="-1": xy,nodes=xy[::-1],nodes[::-1]
        lanes=max(1,int(num(t.get("lanes"),1 if one or RANK[t["highway"]]<2 else 2))); f=int(num(t.get("lanes:forward"),lanes if one else max(1,math.ceil(lanes/2)))); b=0 if one else int(num(t.get("lanes:backward"),max(1,lanes-f))); wide=3.1 if RANK[t["highway"]]<4 else 3.4
        if not one and lanes<2: f=b=1; wide=2.9
        cut=[0]+[k for k in range(1,len(nodes)-1) if used[nodes[k]]>2]+[len(nodes)-1]
        for i,j in zip(cut,cut[1:]):
            p=np.array(shapely.LineString(xy[i:j+1]).simplify(.2).coords) if j-i>1 else xy[i:j+1]
            if np.hypot(*np.diff(p,axis=0).T).sum()<1: continue
            A,B=(ids.setdefault(nodes[k],len(ids)) for k in (i,j)); w=(f+b)*wide/2
            for n,q,o in((A,p[0],p[1]),(B,p[-1],p[-2])): half[n]=max(half[n],w); arms[n].append((math.atan2(*(o-q)[::-1]),w)); spot[n]=q
            limit=num(t.get("maxspeed"),SPEED[t["highway"]]); bike=0 if t["highway"].startswith(("motor","trunk")) or t.get("bicycle")=="no" else 1
            out.append([A,B,f,b,wide,min(limit,SPEED[t["highway"]]+10),RANK[t["highway"]],int(t.get("bridge") not in(None,"no")),bike,*[round(float(v),1) for v in p.ravel()]])
    n=len(ids); trim=[0 if len(arms[k])<3 and not(len(arms[k])==2 and abs(math.cos(arms[k][0][0]-arms[k][1][0]))<.7) else round(min(16,half[k]+2.5),1) for k in range(n)]; trim=[t if arms[k] else 0 for k,t in enumerate(trim)]
    lamps=np.array([local([f["geometry"]["coordinates"]])[0] for f in json.loads((HERE/"cache/ov_infrastructure.geojson").read_text())["features"] if f["properties"].get("class")=="traffic_signals" and f["geometry"]["type"]=="Point"]); lamps=lamps[np.hypot(*lamps.T)<REACH]
    cross=[k for k in range(n) if len(arms[k])>=3 or trim[k]]; tree=cKDTree(np.array([spot[k] for k in cross])); far,which=tree.query(lamps); lit={cross[w] for f,w in zip(far,which) if f<28}
    points=np.array([spot[k] for k in lit]); group=np.arange(len(points))
    for a,b in cKDTree(points).query_pairs(26): group[group==group[b]]=group[a]
    lights=[]; nodes=list(lit)
    for g in set(group):
        mine=[nodes[k] for k in np.flatnonzero(group==g)]; c=points[group==g].mean(0); allarm=[x for k in mine for x in arms[k]]; main=max(allarm,key=lambda x:x[1])[0]; r=max(np.hypot(*(points[group==g]-c).T).max(),0)+max(half[k] for k in mine)+2
        lights.append([round(float(c[0]),1),round(float(c[1]),1),round(float(min(r,30)),1),round(main%math.pi,3)])
    return json.dumps({"ways":out,"trim":trim,"lights":lights},separators=(",",":")).encode()
if __name__=="__main__":
    b=drives(); d=json.loads(b); print(len(d["ways"]),"ways",len(d["trim"]),"nodes",len(d["lights"]),"lit crossings",round(len(b)/1e6,2),"MB"); L=collections.Counter(w[6] for w in d["ways"]); print(L, "bridges",sum(w[7] for w in d["ways"]),"one way",sum(w[3]==0 for w in d["ways"]))
