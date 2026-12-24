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
def lanes(box):
    P,T,L,Lt,W,Wt=world(); out=[]
    for i in Lt.query(box,predicate="intersects"):
        l,t=L[i]; h=t["highway"]; w={"motorway":3.6,"trunk":3.6,"primary":3.4,"secondary":3.3,"tertiary":3.2}.get(h,3.); n=float(t["lanes"]) if t.get("lanes","").replace(".","",1).isdigit() else 2; half=min(w*n/2,9)
        if h=="cycleway" or t.get("bicycle")=="designated" and h in("path","footway"): out.append((l,2.6 if h=="cycleway" else 2.4,1,t.get("bridge") not in(None,"no"))); continue
        for side,s in(("left",1),("right",-1)):
            v=t.get(f"cycleway:{side}") or t.get("cycleway:both") or (t.get("cycleway") if not(side=="left" and t.get("oneway")=="yes") else None)
            if v in("lane","track","separate") and v!="separate": out.append((l.offset_curve(s*(half-.2)),1.6,0,t.get("bridge") not in(None,"no")))
    return out
if __name__=="__main__":
    t=time.time(); a,T=spots(); print(len(a),"things",round(time.time()-t,1),"s",np.bincount(a[:,2].astype(int)))
    for c in((0,0),(-1,3),(1,1)): b=shapely.box(c[0]*128,c[1]*128,c[0]*128+128,c[1]*128+128); print(c,len(T.query(b)),"things",[(round(l.length),w,k) for l,w,k,_ in lanes(b)][:8])
