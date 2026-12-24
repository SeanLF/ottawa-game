import json,functools,os,numpy as np,shapely,shapely.ops
from scipy.spatial import cKDTree
from land import *
from bridges import sample,cover
from shapes import fill
REACH=2300
@functools.lru_cache(1)
def water():
    f=HERE/"cache/water6.json"
    if not f.exists():
        W=world()[4]; whole=shapely.unary_union([w.buffer(.05) for w in W]).intersection(shapely.box(-REACH,-REACH,REACH,REACH)); B,G,GT=cover(); decks=shapely.unary_union([g.buffer(1) for g in G]); shapely.prepare(decks); lines=[]
        for e in json.loads((HERE/"cache/ov_water.geojson").read_text())["features"]:
            if e["geometry"]["type"]=="LineString" and e["properties"].get("subtype")=="canal":
                l=shapely.LineString(local(e["geometry"]["coordinates"])).intersection(shapely.box(-REACH,-REACH,REACH,REACH))
                lines+=[k for k in getattr(l,"geoms",[l]) if k.geom_type=="LineString" and k.length>1]
        gates=[]; m=shapely.line_merge(shapely.MultiLineString(lines))
        for l in getattr(m,"geoms",[m]):
            if l.length<20: continue
            d=np.arange(0,l.length,1.); p=np.array([l.interpolate(v).coords[0] for v in d]); g=sample(p)[0]; bad=shapely.contains_xy(decks,p[:,0],p[:,1])|~shapely.contains_xy(whole,p[:,0],p[:,1]); ok=np.flatnonzero(~bad)
            if len(ok)<12: continue
            jump=np.zeros(len(ok)); q=g[ok]
            for i in range(4,len(ok)-4): jump[i]=np.median(q[max(0,i-9):i-1])-np.median(q[i+2:i+10])
            while True:
                i=int(np.argmax(np.abs(jump)))
                if abs(jump[i])<1.1: break
                near=np.abs(np.arange(len(ok))-i)<9; w=np.arange(max(1,i-6),min(len(ok)-1,i+7)); j=int(w[np.argmax(np.abs(q[w+1]-q[w-1]))]); k=ok[j]; u=p[min(len(p)-1,k+3)]-p[max(0,k-3)]; u=u/np.hypot(*u); hi,lo=np.median(q[max(0,j-9):j-1]),np.median(q[j+2:j+10])
                if hi<lo: hi,lo,u=lo,hi,-u
                gates.append([*p[k],*(-u),float(hi),float(lo)]); jump[near]=0
        cuts=[]; out=[]; lone=[]
        for q in sorted(gates,key=lambda q:-abs(q[4]-q[5])):
            if all(np.hypot(q[0]-o[0],q[1]-o[1])>24 for o in lone if q[4]-1<o[4]+3 and abs(q[4]-o[4])<2.6 or np.hypot(q[0]-o[0],q[1]-o[1])<7) : lone.append(q)
        for q in list(lone):
            o=next((o for o in lone if o is not q and np.hypot(q[0]-o[0],q[1]-o[1])<34 and q[2]*o[2]+q[3]*o[3]<-.5),None)
            if q in lone and o: lone.remove(o); lone.remove(q); k=min((q,o),key=lambda g:g[5]); lone.append([*k[:4],min(q[5],o[5])+1.3,min(q[5],o[5])])
        gates=lone
        for x,y,ux,uy,hi,lo in gates:
            c=shapely.LineString([(x-uy*18,y+ux*18),(x+uy*18,y-ux*18)]).intersection(whole); c=min(getattr(c,"geoms",[c]),key=lambda s:s.distance(shapely.Point(x,y)))
            if c.geom_type!="LineString" or c.length<3: continue
            a,b=c.coords[0],c.coords[-1]; cuts.append(shapely.LineString([a,b]).buffer(.2,cap_style="square")); out.append([a[0],a[1],b[0],b[1],ux,uy,round(hi,2),round(lo,2)])
        pieces=[]; rest=whole.difference(shapely.unary_union(cuts)) if cuts else whole
        for q in getattr(rest,"geoms",[rest]):
            if q.area<4: continue
            x1,y1,x2,y2=q.bounds; s=max(1.,(q.area/900)**.5); g=np.stack(np.meshgrid(np.arange(x1+s/2,x2,s),np.arange(y1+s/2,y2,s)),-1).reshape(-1,2); c=q.buffer(-1.2); c=c if c.area>2 else q; g=g[shapely.contains_xy(c,g[:,0],g[:,1])]; free=g[~shapely.contains_xy(decks,g[:,0],g[:,1])] if len(g) else g; level=None
            if len(free)>2:
                z=sample(free)[0]; lo,md,hi=np.percentile(z,[20,40,75])
                if hi-lo<.7 or q.area<30000 and hi-lo<2 or q.distance(shapely.MultiLineString(lines))<1 and q.area>5000: level=round(float(md),2)
            elif len(g): level="near"
            pieces.append([shapely.to_wkt(q,rounding_precision=2),level])
        k=HERE/f"cache/tmp_water_{os.getpid()}"; k.write_text(json.dumps([pieces,out,shapely.to_wkt(shapely.MultiLineString(lines),rounding_precision=1)])); os.replace(k,f)
    pieces,gates,canal=json.loads(f.read_text()); Q=[shapely.from_wkt(p) for p,_ in pieces]; V=[v for _,v in pieces]; flat=[k for k,v in enumerate(V) if isinstance(v,float)]
    for k,v in enumerate(V):
        if v=="near": V[k]=V[min(flat,key=lambda o:Q[o].distance(Q[k]))]
    whole=shapely.unary_union(Q); canal=shapely.from_wkt(canal).buffer(45); shapely.prepare(whole); shapely.prepare(canal); return Q,V,shapely.STRtree(Q),gates,whole,canal
def level(p):
    p=np.asarray(p,float).reshape(-1,2); Q,V,T=water()[:3]; z=np.full(len(p),np.nan)
    if not len(p): return z
    i,k=T.query(shapely.points(p),predicate="dwithin",distance=.6); rough=[]
    for a,b in zip(i,k):
        if V[b] is not None: z[a]=V[b] if np.isnan(z[a]) else min(z[a],V[b])
        elif np.isnan(z[a]): rough.append(a)
    if rough:
        rough=np.unique(rough); o=np.array([(a,b) for a in(-6,-3,0,3,6) for b in(-6,-3,0,3,6)]); q=(p[rough][:,None]+o).reshape(-1,2); z[rough]=np.percentile(sample(q)[0].reshape(len(rough),-1),30,axis=1)
    return z
def pool(cell):
    Q,V,T=water()[:3]; at,tri=[],[]; n=0
    for k in T.query(cell,predicate="intersects"):
        q=Q[k].intersection(cell)
        for q in getattr(q,"geoms",[q]):
            if q.geom_type!="Polygon" or q.area<.5: continue
            v,t=fill(q,16.,16.,3.) if q.area>60 else fill(q,16.,50.,3.); z=np.full(len(v),V[k]) if V[k] is not None else level(v); z=np.where(np.isnan(z),np.nanmedian(z) if np.isfinite(z).any() else 40,z); at.append(np.c_[v,z]); tri.append(t+n); n+=len(v)
    return np.vstack(at) if at else np.zeros((0,3)),np.vstack(tri) if tri else np.zeros((0,3),int)
def banks(cell):
    Q,_,T,gates,whole,canal=water(); out=[]
    for k in T.query(cell,predicate="intersects"):
        for r in (Q[k].exterior,*Q[k].interiors):
            e=r.intersection(cell)
            for s in getattr(e,"geoms",[e]):
                if s.geom_type!="LineString" or s.length<.2: continue
                c=np.array(shapely.segmentize(s,4.).coords); d=np.diff(c,axis=0); l=np.hypot(*d.T); ok=l>.05; a,b,d,l=c[:-1][ok],c[1:][ok],d[ok],l[ok]; m=(a+b)/2; n=np.c_[d[:,1],-d[:,0]]/l[:,None]; inside=shapely.contains_xy(whole,*(m+n*.6).T); n[inside]*=-1; both=shapely.contains_xy(whole,*(m+n*.6).T)
                stone=shapely.contains_xy(canal,*m.T); far=np.r_[0,np.cumsum(l)]
                for i in np.flatnonzero(~both): out.append([*a[i],*b[i],*n[i],far[i],stone[i]])
    return np.array(out).reshape(-1,8),[g for g in gates if cell.contains(shapely.Point((g[0]+g[2])/2,(g[1]+g[3])/2))]
if __name__=="__main__":
    import time; t=time.time(); Q,V,T,g=water()[:4]; print(len(Q),"waters",len(g),"gates",round(time.time()-t,1),"s"); print(sorted([(round(x[6],1),round(x[7],1),round(np.hypot(x[2]-x[0],x[3]-x[1]),1)) for x in g if abs(x[0])<400 and 300<x[1]<900],reverse=True)); print("levels",[(round(q.area),v,[round(c) for c in q.centroid.coords[0]]) for q,v in zip(Q,V)][:24])
