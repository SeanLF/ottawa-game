import json,functools,numpy as np,shapely
from land import HERE,heights,local,world
SOFT={"footway","cycleway","path","pedestrian","steps"}
LONG,COVER,REACH,CLEAR,ROOF,STEEP=10,2.,110,2.7,.3,.12
def number(v,least=1.2,most=9.):
    try: x=float(str(v).split(";")[0].split(" ")[0])
    except ValueError: return None
    return x if least<=x<=most else None
def outside(t): return t.get("highway") in SOFT and t.get("indoor") in(None,"no") and not str(t.get("level","0")).startswith("-")
def bored(t): return outside(t) and t.get("tunnel")=="yes" and t.get("highway")!="steps" and t.get("layer","-1")=="-1"
def half(t): return (number(t.get("width")) or (4. if t["highway"]=="cycleway" else 3.))/2
def along(l,step=1.): s=np.unique(np.r_[np.arange(0,l.length,step),l.length]); return s,shapely.get_coordinates(shapely.line_interpolate_point(l,s))
def across(l,s,off): a=shapely.get_coordinates(shapely.line_interpolate_point(l,np.maximum(0,s-.4))); e=shapely.get_coordinates(shapely.line_interpolate_point(l,np.minimum(l.length,s+.4)))-a; e/=np.maximum(np.hypot(*e.T),1e-9)[:,None]; return shapely.get_coordinates(shapely.line_interpolate_point(l,s))+np.c_[-e[:,1],e[:,0]]*off
def laser(p,which=0):
    import soil
    return soil.grid2(p,lambda a,b:(heights(a,b)[which],))
@functools.lru_cache(1)
def ways():
    out=[]
    for x in json.loads((HERE/"cache/osm_inner.json").read_bytes())["elements"]:
        if x["type"]=="way" and "geometry" in x and len(x["geometry"])>1 and outside(x.get("tags",{})): out.append((x["id"],x["tags"],shapely.LineString(np.array(local([[g["lon"],g["lat"]] for g in x["geometry"]])))))
    return out,shapely.STRtree([l for *_,l in out])
@functools.lru_cache(1)
def tunnels():
    """The mapped tunnels for people that really have ground on top: the laser rises above the line from end to end."""
    import bridges
    W,_=ways(); _,Q,QT=bridges.feet(); out=[]
    for k,(i,t,l) in enumerate(W):
        if not bored(t) or l.length<LONG or shapely.unary_union([Q[o] for o in QT.query(l,predicate="intersects")]).intersection(l).length>.5*l.length: continue
        s,p=along(l,2.); g=laser(p)
        if (g-np.linspace(g[0],g[-1],len(g))).max()>=COVER: out.append(k)
    return out
@functools.lru_cache(1)
def ramps():
    """The open ways that lead to those tunnels, as far as REACH metres: way, and its distance from the mouth at either end."""
    W,T=ways(); far={}; todo=[(0.,shapely.Point(W[k][2].coords[e])) for k in tunnels() for e in(0,-1)]; low=set(tunnels())
    while todo:
        d,p=todo.pop(0)
        for k in T.query(p,predicate="dwithin",distance=.3):
            k=int(k); i,t,l=W[k]
            if k in low or t["highway"]=="steps" or t.get("tunnel") not in(None,"no") or t.get("bridge") not in(None,"no") or t.get("covered")=="yes": continue
            e=0 if shapely.Point(l.coords[0]).distance(p)<.3 else -1; was=far.setdefault(k,[1e9,1e9])
            if d<was[e]-1e-6:
                was[e]=d; end=d+l.length; other=-1 if e==0 else 0
                if end<was[other]: was[other]=min(was[other],end)
                if end<REACH: todo.append((end,shapely.Point(l.coords[other])))
        todo.sort(key=lambda v:v[0])
    return far
def reached(k):
    """The part of an open way that lies within REACH of a mouth."""
    l=ways()[0][k][2]; a,b=ramps()[k]; parts=[shapely.ops.substring(l,0,min(l.length,REACH-a)) if a<REACH else None,shapely.ops.substring(l,max(0,l.length-(REACH-b)),l.length) if b<REACH else None]; return [q for q in parts if q is not None and q.length>.5]
@functools.lru_cache(1)
def seen(room=3.5):
    """Where the laser is right although the ground looks like a building pit: on and beside the way down to a tunnel."""
    W,_=ways(); P,PT,*_=world(); open_=shapely.unary_union([q.buffer(half(W[k][1])+room) for k in ramps() for q in reached(k)]); shut=shapely.unary_union([W[k][2].buffer(half(W[k][1])+1.5,cap_style="flat") for k in tunnels()]); return open_.difference(shut)
def settled(s,z,steep=STEEP):
    """The floor of a way down out of the laser: no lamp post or wall smeared into it, so it nowhere rises faster than a path does."""
    return (np.asarray(z)[None]+steep*abs(np.asarray(s)[:,None]-np.asarray(s)[None])).min(1)
def mouthed(s,z,near=4.,look=8.):
    """The laser smears the edge of the roof over the last metres before a mouth (s=0); there the floor goes on as it came."""
    on=s>=near
    if on.sum()<3: return np.full(len(s),float(np.min(z)))
    m=on&(s<=near+look); k,c=np.polyfit(s[m],z[m],1); k=float(np.clip(k,-STEEP,STEEP)); first=float(np.interp(near,s,z)); return np.where(on,z,first+k*(s-near))
def portal(s,room,need=CLEAR+ROOF):
    """How far in from the mouth the ground first lies high enough over the floor for a roof, and stays so to the middle."""
    half_=room[:len(room)//2+1]; low=np.flatnonzero(half_<need); return float(s[min(len(half_)-1,(low[-1]+1) if len(low) else 0)])
def lines():
    """Every way with its floor: open ways after the laser, tunnels straight from mouth to mouth."""
    W,_=ways(); far=ramps(); low=tunnels(); mouth={}; out={}; spot=lambda p: (round(p[0],1),round(p[1],1))
    ends_={spot(W[k][2].coords[e]) for k in low for e in(0,-1)}
    for k in far:
        i,t,l=W[k]; s,p=along(l); z=settled(s,np.median([laser(across(l,s,o)) for o in(-.8,0,.8)],0))
        for e,at in((0,l.coords[0]),(-1,l.coords[-1])):
            if spot(at) in ends_: z=mouthed(s,z) if e==0 else mouthed(l.length-s[::-1],z[::-1])[::-1]; mouth.setdefault(spot(at),[]).append(float(z[e]))
        out[k]=(l,half(t),s,z,None)
    for k in low:
        i,t,l=W[k]; s,p=along(l); around=lambda c: float(laser(np.array(c)+np.array([[a,b] for a in range(-3,4) for b in range(-3,4)])).min()); a,b=(np.mean(mouth[spot(l.coords[e])]) if spot(l.coords[e]) in mouth else around(l.coords[e]) for e in(0,-1)); out[k]=(l,half(t),s,np.linspace(0,1,len(s))*0+np.interp(s,[0,l.length],[a,b]),True)
    return out
def over(p):
    """The ground on top of a tunnel: as it is drawn, and never under the laser where the drawing sagged into the way down."""
    import soil
    return np.maximum(soil.drawn(p),laser(p))
def flat(l,h): return l.buffer(h,cap_style="flat",join_style="mitre",mitre_limit=2.)
def floor_at(L,p):
    """Height of the floor at points: of the nearest way, blended where two ways run side by side."""
    q=shapely.points(p); D=np.stack([np.maximum(0,shapely.distance(l,q)) for l,*_ in L]); Z=np.stack([np.interp(shapely.line_locate_point(l,q),s,z) for l,_,s,z,_ in L]); w=np.where(D<=D.min(0)+2.5,1/(D**2+.02),0); return (w*Z).sum(0)/w.sum(0)
def spread(q,p=2.):
    """A flat shape as triangles, with points along its edge so that heights can follow a bend."""
    T=[shapely.get_coordinates(t)[:3] for part in shapely.get_parts(q) for t in shapely.get_parts(shapely.constrained_delaunay_triangles(shapely.segmentize(part,p)))]; v,i=np.unique(np.round(np.concatenate(T),3),axis=0,return_inverse=True); i=i.reshape(-1,3); a,b,c=v[i[:,0]],v[i[:,1]],v[i[:,2]]; turn=(b[:,0]-a[:,0])*(c[:,1]-a[:,1])-(b[:,1]-a[:,1])*(c[:,0]-a[:,0]); return v,np.where((turn<0)[:,None],i[:,::-1],i)[abs(turn)>1e-6]
def whole(g): return [q for q in shapely.get_parts(g) if q.geom_type=="Polygon" and q.area>.3]
def remains(q):
    """The squares of the ground mesh that an opening touches: which triangles go, and what is left of them, block by block."""
    out={}; x0,y0,x1,y1=q.bounds; shapely.prepare(q)
    for a in range(int(x0//2),int(x1//2)+1):
        for b in range(int(y0//2),int(y1//2)+1):
            for up,c in enumerate(([(0,0),(2,0),(0,2)],[(2,0),(2,2),(0,2)])):
                t=shapely.Polygon([(a*2+x,b*2+y) for x,y in c])
                if not q.intersects(t) or q.intersection(t).area<1e-4: continue
                i,j=a//64,b//64; e=out.setdefault((i,j),{"gone":[],"left":[]}); e["gone"].append(((b-j*64)*64+a-i*64)*2+up)
                for part in whole_small(t.difference(q)): v,k=spread(part,99.); e["left"]+=np.round(v[k].reshape(-1,2)-[i*128,j*128],3).ravel().tolist()
    return out
def whole_small(g): return [q for q in shapely.get_parts(g) if q.geom_type=="Polygon" and q.area>1e-4]
def edge(q,step=2.):
    """The outline of a shape as closed runs of points, anticlockwise, each with the way outwards."""
    for part in whole(q):
        for r in(shapely.geometry.polygon.orient(part).exterior,*shapely.geometry.polygon.orient(part).interiors):
            p=shapely.get_coordinates(shapely.segmentize(shapely.simplify(r,.02),step))[:-1]; e=np.roll(p,-1,0)-p; e/=np.maximum(np.hypot(*e.T),1e-9)[:,None]; n=np.c_[e[:,1],-e[:,0]]; m=n+np.roll(n,1,0); l=np.hypot(*m.T); m=np.where(l[:,None]<.3,n,m/np.maximum(l,1e-9)[:,None]); m*=np.minimum(1.6,1/np.maximum(.2,(m*n).sum(1)))[:,None]; yield p,n,m
def rows(group,top):
    """One underpass out of its ways: floor, roof, walls, portals, and the opening in the ground."""
    tubes,opened=[],[]
    for l,h,s,z,low in group:
        if low:
            room=np.min([top(across(l,s,o)) for o in(-h,0,h)],0)-z; a=portal(s,room); b=l.length-portal((l.length-s)[::-1],room[::-1])
            if b-a<4: continue
            tubes.append(flat(shapely.ops.substring(l,a,b),h)); opened+=[flat(shapely.ops.substring(l,*c),h) for c in((0,a),(b,l.length)) if c[1]-c[0]>.05]+[shapely.Point(l.coords[e]).buffer(h,quad_segs=3) for e in(0,-1)]
    if not tubes: return None
    T=shapely.unary_union(tubes).buffer(1.6,join_style="mitre").buffer(-1.6,join_style="mitre"); near=T.buffer(7.)
    for l,h,s,z,low in group:
        if low: continue
        p=shapely.get_coordinates(shapely.line_interpolate_point(l,s)); off=np.max([abs(top(across(l,s,o),False)-z) for o in(-h,0,h)],0); on=(off>.12)|shapely.intersects_xy(near,p)
        idx=np.flatnonzero(on); cuts=np.flatnonzero(np.diff(idx)>6); runs=[(s[r[0]],s[r[-1]]) for r in np.split(idx,cuts+1) if len(r)>2]
        opened+=[flat(shapely.ops.substring(l,max(0,a-1.),min(l.length,b+1.)),h) for a,b in runs]
    O=shapely.unary_union(opened).difference(T); O=shapely.unary_union([q for q in whole(O) if q.distance(T)<.5]).buffer(.01,join_style="mitre").difference(T); return T,O
@functools.lru_cache(1)
def groups():
    """Ways that belong together: tunnels side by side or joined by the same open way."""
    L=lines(); K=list(L); T=[k for k in K if L[k][4]]; own={k:k for k in K}
    def head(k):
        while own[k]!=k: k=own[k]
        return k
    for a in T:
        for b in K:
            if b!=a and L[a][0].distance(L[b][0])<(5. if L[b][4] else .4): own[head(b)]=head(a)
    out={}; [out.setdefault(head(k),[]).append(k) for k in K]; return {k:v for k,v in out.items() if any(L[q][4] for q in v)},L
def built():
    import soil
    G,L=groups(); W,_=ways(); out=[]
    top=lambda p,laser_=True: over(p) if laser_ else soil.drawn(p)
    for ks in G.values():
        got=rows([L[k] for k in ks],top)
        if got is None: continue
        T,O=got; mine=[L[k] for k in ks]; v,t=spread(shapely.union_all([T,O],grid_size=.001)); z=floor_at(mine,v); free=O.boundary.difference(T.buffer(.05)); tips=[]
        ground=soil.drawn(v); outer=shapely.union_all([T,O],grid_size=.001).buffer(.02)
        # where an open way ends on level ground its floor takes the height of the ground
        r,k=spread(T); zr=floor_at(mine,r); lid=np.minimum(zr+CLEAR,over(r)-ROOF); lid=np.maximum(lid,zr+2.2); walls=[]
        for p,n,m in edge(shapely.union_all([T,O],grid_size=.001)):
            mid=(p+np.roll(p,-1,0))/2; inT=shapely.dwithin(T,shapely.points(mid-n*.1),.02); f=floor_at(mine,p); f2=np.maximum(np.minimum(f+CLEAR,over(p)-ROOF),f+2.2); g=soil.drawn(p+m*.45); kind=np.where(inT,1,0); walls.append((p,m,f,f2,g,kind))
        gates=[]
        shared=shapely.line_merge(shapely.intersection(T.boundary,O.buffer(.03)))
        for s in shapely.get_parts(shared):
            if s.geom_type=="LineString" and s.length>1.: q=shapely.get_coordinates(s); gates.append((q,floor_at(mine,q),over(q)))
        out.append({"ids":[W[q][0] for q in ks if L[q][4]],"T":T,"O":O,"v":v,"t":t,"z":z,"ground":ground,"roof":(r,k,lid),"walls":walls,"gates":gates})
    return out
if __name__=="__main__":
    W,_=ways(); print(len(tunnels()),"tunnels",[(W[k][0],round(W[k][2].length)) for k in tunnels()]); print(len(ramps()),"open ways",round(sum(q.length for k in ramps() for q in reached(k))),"m"); print("seen",round(seen().area),"m2")
