import json,functools,os,numpy as np,shapely
from scipy.ndimage import percentile_filter,gaussian_filter,distance_transform_edt
from land import *
from shapes import fill
KINDS=("motorway","trunk","primary","secondary","tertiary","residential","unclassified","motorway_link","trunk_link","primary_link","secondary_link","tertiary_link","pedestrian","cycleway","footway","path"); CARS=12
LANES={"motorway":3,"trunk":3,"primary":3,"secondary":3,"tertiary":2,"residential":2,"unclassified":2}
def sample(pts):
    pts=np.asarray(pts,float); g,s=np.zeros(len(pts)),np.zeros(len(pts)); a=np.floor(pts/CHUNK).astype(int)
    for q in np.unique(a,axis=0):
        k=(a==q).all(1); G,S=heights(*map(int,q)); u=(pts[k]-q*CHUNK+PAD).astype(int); g[k],s[k]=G[u[:,1],u[:,0]],S[u[:,1],u[:,0]]
    return g,s
def wide(t):
    h=t["highway"]
    if KINDS.index(h)>=CARS: return 4.5,0
    n=float(t["lanes"]) if str(t.get("lanes","")).replace(".","",1).isdigit() else 1 if "link" in h else LANES[h]
    return round(n*3.6+(4.4 if h in("motorway","trunk") else 3.4 if "link" not in h else 2.6),1),n
def longer(l):
    c=np.array(l.coords); out=[]
    for end,to in((c[0],c[0]-c[1]),(c[-1],c[-1]-c[-2])):
        to=to/(np.hypot(*to) or 1); far=np.arange(0,31,2.); p=end+to*far[:,None]; g,s=sample(p); low=np.flatnonzero(s-g<.45); out.append(tuple(end+to*(far[low[0]] if len(low) else 0)))
    return shapely.remove_repeated_points(shapely.LineString([out[0],*map(tuple,c),out[1]]),.05)
def axis(q):
    c=np.array(q.minimum_rotated_rectangle.exterior.coords)[:4]; e=[np.hypot(*(c[(k+1)%4]-c[k])) for k in range(4)]; k=int(np.argmax(e)); return c[k],(c[(k+1)%4]-c[k])/e[k],e[k]
def spine(q,p,s,step=5.,reach=6.):
    o,u,long=axis(q)
    if long<25 or long*long/q.area<3: return None
    d=(p-o)@u; mid=np.arange(step/2,long,step); lo=np.array([np.percentile(s[abs(d-m)<reach],8) if (abs(d-m)<reach).sum()>12 else np.nan for m in mid]); hi=np.array([np.percentile(s[abs(d-m)<reach],97) if (abs(d-m)<reach).sum()>12 else np.nan for m in mid]); ok=~np.isnan(lo)
    if ok.sum()<4: return None
    grade=.09 if q.area/long>8 else .05; ends=[o+u*t for t in(-3.,long+3.)]; eg,es=sample(ends)
    lo,hi=np.interp(mid,mid[ok],lo[ok]),np.interp(mid,mid[ok],hi[ok]); lo=percentile_filter(lo,50,size=3); lo=(lo[None]+grade*abs(mid[:,None]-mid[None])).min(1)
    for t,z0,z1 in zip((-3.,long+3.),eg,es):
        if z1-z0<.8 and lo.min()-z0<2: lo=np.minimum(lo,np.maximum(z0+.1,lo.min())+grade*abs(mid-t))
    return o,u,mid,gaussian_filter(lo,1.),hi
def crown(q):
    x1,y1,x2,y2=q.bounds; x0,y0=np.floor(x1)-6,np.floor(y1)-6; n,m=int(x2-x0)+8,int(y2-y0)+8; yy,xx=np.mgrid[0:m,0:n]; p=np.c_[xx.ravel()+x0+.5,yy.ravel()+y0+.5]; g,s=(a.reshape(m,n) for a in sample(p)); core=q.buffer(-.8); core=core if core.area>8 else q; ok=shapely.contains_xy(core,p[:,0],p[:,1]).reshape(m,n)
    if not ok.any(): return None
    line=spine(q,p[ok.ravel()],s[ok])
    if line: road=np.interp((p-line[0])@line[1],line[2],line[3]).reshape(m,n); s=np.where(s>road+.6,road,s)
    near=distance_transform_edt(~ok,return_indices=True)[1]; z=percentile_filter(s[tuple(near)],25,size=7); w=gaussian_filter(ok.astype(float),2.); z=np.where(w>.02,gaussian_filter(np.where(ok,z,0),2.)/np.maximum(w,1e-6),z[tuple(near)]); return x0,y0,z,g,ok
STEEL=("Alexandra","Chef-William","Chief William","Minto")
def truss(q):
    x1,y1,x2,y2=q.bounds; yy,xx=np.mgrid[y1+.5:y2,x1+.5:x2]; p=np.c_[xx.ravel(),yy.ravel()]; p=p[shapely.contains_xy(q.buffer(-.4),p[:,0],p[:,1])]; g,s=sample(p); line=spine(q,p,s)
    if not line: return []
    o,u,mid,lo,hi=line; v=np.array([-u[1],u[0]]); d,w=(p-o)@u,(p-o)@v; high=s>np.interp(d,mid,lo)+4
    if high.mean()<.12: return []
    a,b=np.percentile(w[high],[4,96]); at=np.arange(mid[0],mid[-1],9.); top=np.array([np.percentile(s[(abs(d-m)<5)&(w>a-1)&(w<b+1)],96) if ((abs(d-m)<5)&(w>a-1)&(w<b+1)).sum()>8 else 0 for m in at]); base=np.interp(at,mid,lo)
    return [[*np.round([*(o+u*m+v*a),*(o+u*m+v*b),z0,max(z1,z0)],2).tolist()] for m,z0,z1 in zip(at,base,top)]
def at(c,p): x0,y0,z=c[:3]; p=np.asarray(p); return z[np.clip((p[:,1]-y0).astype(int),0,z.shape[0]-1),np.clip((p[:,0]-x0).astype(int),0,z.shape[1]-1)]
def spans():
    f=HERE/"cache/bridges10.json"
    if f.exists(): return f.read_bytes()
    P,T,L,Lt,W,Wt=world(); old=json.loads((HERE/"cache/bridges3.json").read_text()); reach=lambda g: abs(g.centroid.x)<2700 and abs(g.centroid.y)<2700; wet=shapely.STRtree(W)
    ways=[(l,t) for l,t in L if t.get("bridge") not in(None,"no") and t["highway"] in KINDS and l.length>5 and reach(l)]; shapes=[]
    for e in json.loads((HERE/"cache/ov_infrastructure.geojson").read_text())["features"]:
        if e["geometry"]["type"] in("Polygon","MultiPolygon") and str(e["properties"].get("subtype"))=="bridge":
            for r in rings(e["geometry"]):
                q=shapely.Polygon(local(r[0]),[local(h) for h in r[1:]]).buffer(0)
                if q.geom_type=="Polygon" and q.area>12 and reach(q): shapes.append((q,(e["properties"].get("names") or {}).get("primary") or ""))
    T1=shapely.STRtree([q for q,_ in shapes]); items=[(q,n) for q,n in shapes]
    for l,t in ways:
        have=[shapes[k][0] for k in T1.query(l,predicate="intersects")]
        if have and shapely.unary_union(have).intersection(l).length>.6*l.length: continue
        items.append((longer(l).buffer(wide(t)[0]/2,cap_style="flat"),t.get("name","")))
    tops=[crown(q) for q,_ in items]; mid=[None if c is None else float(np.median(c[2][c[4]])) for c in tops]; group=list(range(len(items)))
    def head(k):
        while group[k]!=k: k=group[k]
        return k
    T2=shapely.STRtree([q for q,_ in items])
    for k,(q,_) in enumerate(items):
        for o in T2.query(q,predicate="intersects"):
            if o>k and mid[k] is not None and mid[o] is not None:
                both=q.intersection(items[o][0])
                if both.area>4:
                    c=np.array([both.representative_point().coords[0]])
                    if abs(at(tops[k],c)[0]-at(tops[o],c)[0])<1.: group[head(o)]=head(k)
    sets={}
    for k in range(len(items)):
        if mid[k] is not None: sets.setdefault(head(k),[]).append(k)
    decks=[]; WT=shapely.STRtree([l for l,_ in ways])
    for ks in sets.values():
        whole=shapely.unary_union([items[k][0].buffer(.15,join_style="mitre") for k in ks]).simplify(.2)
        for q in getattr(whole,"geoms",[whole]):
            if q.area<14: continue
            q=shapely.Polygon(q.exterior,[h for h in q.interiors if shapely.Polygon(h).area>6]); c=crown(q)
            if c is None: continue
            over=c[2]-c[3]
            if np.percentile(over[c[4]],90)<2 and not len(wet.query(q,predicate="intersects")): continue
            v,t=fill(q,3.,5.,4.4,3.)
            if not len(t): continue
            rim=shapely.distance(q.boundary,shapely.points(v)); z=at(c,v); g=[]
            for r in (q.exterior,*q.interiors):
                b=np.array(shapely.segmentize(r,3.).coords); g.append(np.round(np.c_[b,at(c,b)],2).tolist())
            roads=[]
            for i in WT.query(q,predicate="intersects"):
                part=ways[i][0].intersection(q.buffer(.5))
                for s in getattr(part,"geoms",[part]):
                    if s.geom_type=="LineString" and s.length>6: b=np.array(shapely.segmentize(s,3.).coords); w,n=wide(ways[i][1]); roads.append({"line":np.round(np.c_[b,at(c,b)],2).tolist(),"wide":w,"lanes":n,"way":ways[i][1]["highway"]})
            y,x=c[2].shape; decks.append({"truss":truss(q) if any(w in next((items[k][1] for k in ks if items[k][1]),"") for w in STEEL) else [],"name":next((items[k][1] for k in ks if items[k][1]),""),"dry":int(not len(wet.query(q,predicate="intersects"))),"rings":g,"v":np.round(np.c_[v,z,rim],2).ravel().tolist(),"t":t.ravel().tolist(),"grid":{"x":float(c[0]),"y":float(c[1]),"n":len(range(0,x,2)),"z":np.round(c[2][::2,::2],2).ravel().tolist()},"roads":roads})
    d=json.dumps({"decks":decks,"spans":old},separators=(",",":")).encode(); k=HERE/f"cache/tmp_bridges_{os.getpid()}"; k.write_bytes(d); os.replace(k,f); return d
@functools.lru_cache(1)
def cover():
    B=json.loads(spans())["decks"]; G=[shapely.Polygon([p[:2] for p in b["rings"][0]],[[p[:2] for p in r] for r in b["rings"][1:]]) for b in B]; return B,G,shapely.STRtree(G)
def top(x,y):
    B,G,T=cover(); best=None
    for k in T.query(shapely.Point(x,y),predicate="intersects"):
        g=B[k]["grid"]; z=g["z"][min(len(g["z"])//g["n"]-1,int((y-g["y"])/2))*g["n"]+min(g["n"]-1,int((x-g["x"])/2))]; best=(z,B[k]["dry"]) if best is None or z>best[0] else best
    return best
@functools.lru_cache(1)
def served():
    d=json.loads(spans()); P,T,*_=world()
    for b in d["decks"]:
        r=np.array(b["rings"][0]); q=shapely.Polygon(r[:,:2]); high=float(np.median(r[:,2]-sample(r[:,:2])[0])); near=[int(k) for k in T.query(q.buffer(2.),predicate="intersects") if P[k][1].area>150 and not P[k][1].buffer(2).contains(q)]
        b["closed"]=int(b["dry"] and high>6 and q.area<1200 and not any(x["lanes"] for x in b["roads"]) and len(near)>1)
        for k,ring in enumerate(b["rings"]):
            a=np.array(ring)[:,:3]; b["rings"][k]=np.round(np.c_[a,sample(a[:,:2])[0]],2).tolist()
    return d
if __name__=="__main__":
    import time; t=time.time(); b=spans(); d=json.loads(b)["decks"]; print(len(d),"decks",round(len(b)/1e6,2),"MB",round(time.time()-t,1),"s",sum(x["dry"] for x in d),"over streets"); [print(x["name"],len(x["v"])//4,"points",len(x["roads"]),"roads") for x in sorted(d,key=lambda x:-len(x["v"]))[:12]]
