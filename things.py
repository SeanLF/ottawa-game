import json,math,sys,time,numpy as np,shapely
from land import *
KIND={"street_lamp":0,"bench":1,"bicycle_parking":2,"waste_basket":3,"fire_hydrant":4,"post_box":5,"drinking_water":6,"bus_stop":7,"artwork":8,"traffic_signals":9,"bollard":10,"picnic_table":11}
@cache
def spots():
    f=HERE/"cache/things.json"
    if not f.exists():
        P,T,L,Lt,W,Wt=world(); out=[]
        for e in json.loads((HERE/"cache/ov_infrastructure.geojson").read_text())["features"]:
            p=e["properties"]; k=KIND.get(p.get("class"))
            if k is None or e["geometry"]["type"]!="Point": continue
            x,y=to.transform(*e["geometry"]["coordinates"][:2]); x-=MX; y-=MY; q=shapely.Point(x,y); tags=dict(p.get("source_tags") or []); near=[L[i] for i in Lt.query(q.buffer(26))]; walk=k in(1,3,11)
            if not walk: near=[n for n in near if n[1]["highway"] not in("footway","path","steps","cycleway","corridor")] or near
            turn=0.
            if near:
                l,t=min(near,key=lambda n:n[0].distance(q)); d=l.project(q); a,b=l.interpolate(max(0,d-1)),l.interpolate(d+1); c=l.interpolate(d); turn=math.atan2(c.y-y,c.x-x) if c.distance(q)>.3 else math.atan2(b.y-a.y,b.x-a.x)+math.pi/2
            if tags.get("direction","").replace(".","",1).isdigit(): turn=math.radians(90-float(tags["direction"]))
            n=int(tags["capacity"]) if tags.get("capacity","").isdigit() else 0; out.append([round(x,2),round(y,2),k,round(turn,3),n,sum(map(ord,p["sources"][0]["record_id"]))%997])
        k=HERE/f"cache/tmp_things_{os.getpid()}"; k.write_text(json.dumps(out)); os.replace(k,f)
    a=np.array(json.loads(f.read_text())); return a,shapely.STRtree(shapely.points(a[:,0],a[:,1]))
WIDE={"motorway":3.6,"trunk":3.6,"primary":3.4,"secondary":3.3,"tertiary":3.2}
def across(t):
    n=float(t["lanes"]) if t.get("lanes","").replace(".","",1).isdigit() else 2; return min(WIDE.get(t["highway"],3.)*n/2,9)
def marked(t,side): return (t.get(f"cycleway:{side}") or t.get("cycleway:both") or (t.get("cycleway") if not(side=="left" and t.get("oneway")=="yes") else None)) in("lane","track")
def chains(pieces,gap=70.,bend=50.):
    key=lambda p: (round(p[0],1),round(p[1],1)); way=lambda c: math.atan2(c[1][1]-c[0][1],c[1][0]-c[0][0]); starts={}
    for k,p in enumerate(pieces): starts.setdefault(key(p["at"][0]),[]).append(k)
    def after(k):
        p=pieces[k]; h=way(p["at"][-2:]); best=None
        for q in starts.get(key(p["at"][-1]),()):
            if q==k or not(p["name"] and pieces[q]["name"]==p["name"]) or not(p["lane"] or pieces[q]["lane"]) or key(pieces[q]["at"][-1])==key(p["at"][0]): continue
            turn=abs(math.remainder(way(pieces[q]["at"][:2])-h,math.tau))
            if turn<math.radians(bend) and (best is None or (not pieces[q]["lane"],turn)<best[0]): best=((not pieces[q]["lane"],turn),q)
        return best and best[1]
    nexts={k:after(k) for k in range(len(pieces))}; taken={}
    for k,q in nexts.items():
        if q is not None and (q not in taken or pieces[k]["lane"]>pieces[taken[q]]["lane"]): taken[q]=k
    nexts={k:q for k,q in nexts.items() if q is not None and taken[q]==k}; heads=[k for k in range(len(pieces)) if k not in nexts.values()]; out=[]; seen=set()
    for k in [*heads,*range(len(pieces))]:
        run=[]
        while k is not None and k not in seen: seen.add(k); run.append(k); k=nexts.get(k)
        while run and not pieces[run[0]]["lane"]: run.pop(0)
        while run and not pieces[run[-1]]["lane"]: run.pop()
        if run: out.append([pieces[k] for k in run])
    return out
def strand(run,step=2.,ease=16.,soft=4.):
    at=[]; half=[]; high=[]
    for p in run:
        l=shapely.LineString(p["at"]); n=max(2,int(l.length/step)+1); q=np.array([l.interpolate(v).coords[0] for v in np.linspace(0,l.length,n)]); at.append(q if not at else q[1:]); half+=[p["half"]]*len(at[-1]) if p["lane"] else [np.nan]*len(at[-1]); high+=[p["high"]]*len(at[-1])
    at=np.concatenate(at); half=np.array(half); ok=~np.isnan(half); half=np.interp(np.arange(len(half)),np.flatnonzero(ok),half[ok]); from scipy.ndimage import gaussian_filter1d as g
    half=g(half,ease/step,mode="nearest"); ends=at[[0,-1]].copy(); pad=int(4*soft/step); wide=np.concatenate([2*at[0]-at[1:pad+1][::-1],at,2*at[-1]-at[-pad-1:-1][::-1]]) if len(at)>pad+1 else at
    even=g(wide,soft/step,axis=0,mode="nearest"); even=even[pad:pad+len(at)] if len(at)>pad+1 else even; d=np.gradient(even,axis=0); d/=np.hypot(*d.T)[:,None]+1e-9
    return even+np.c_[d[:,1],-d[:,0]]*(half-.2)[:,None],np.array(high)
@cache
def strands():
    P,T,L,Lt,W,Wt=world(); pieces=[]
    for l,t in L:
        if t["highway"] in("footway","path","cycleway","steps","service","pedestrian","corridor","elevator") or l.length<.5: continue
        for side in("right","left"):
            lane=marked(t,side)
            if lane or l.length<70: c=list(l.coords); pieces.append({"at":c if side=="right" else c[::-1],"half":across(t),"lane":lane,"high":t.get("bridge") not in(None,"no"),"name":t.get("name")})
    out=[]
    for run in chains(pieces):
        at,high=strand(run); cuts=[0,*(np.flatnonzero(np.diff(high.astype(int)))+1),len(at)]
        for a,b in zip(cuts,cuts[1:]):
            if b-a>1 or b<len(at): out.append((shapely.LineString(at[a:min(b+1,len(at))]),1.6,0,bool(high[a])))
    return out,shapely.STRtree([l for l,*_ in out])
def lanes(box):
    P,T,L,Lt,W,Wt=world(); S,St=strands(); out=[S[i] for i in St.query(box,predicate="intersects")]
    for i in Lt.query(box,predicate="intersects"):
        l,t=L[i]; h=t["highway"]
        if h=="cycleway" or t.get("bicycle")=="designated" and h in("path","footway"): out.append((l,2.6 if h=="cycleway" else 2.4,1,t.get("bridge") not in(None,"no")))
    return out
if __name__=="__main__":
    t=time.time(); a,T=spots(); print(len(a),"things",round(time.time()-t,1),"s",np.bincount(a[:,2].astype(int)))
    for c in((0,0),(-1,3),(1,1)): b=shapely.box(c[0]*128,c[1]*128,c[0]*128+128,c[1]*128+128); print(c,len(T.query(b)),"things",[(round(l.length),w,k) for l,w,k,_ in lanes(b)][:8])
