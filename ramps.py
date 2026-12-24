import functools,numpy as np,shapely,shapely.ops
from scipy.ndimage import gaussian_filter1d,median_filter,map_coordinates,distance_transform_edt
from land import *
import bridges
REACH,CLEAR,FACE=60,1.25,.05
def under(l,t): return t.get("bridge") in(None,"no") and t["highway"] in bridges.KINDS
@functools.lru_cache(None)
def ribbons(k):
    B,G,_=bridges.cover(); L,Lt=world()[2:4]; q=G[k]; grid=B[k]["grid"]; z=np.array(grid["z"]).reshape(-1,grid["n"]); out=[]
    top=lambda p: float(z[int(np.clip((p[1]-grid["y"])/2,0,z.shape[0]-1)),int(np.clip((p[0]-grid["x"])/2,0,z.shape[1]-1))])
    for i in Lt.query(q.buffer(2),predicate="intersects"):
        l,t=L[i]
        if not under(l,t) or l.intersection(q).length>5: continue
        wide=bridges.wide(t)[0]/2+(3 if bridges.KINDS.index(t["highway"])<bridges.CARS else .8); rest=l.difference(q)
        for part in getattr(rest,"geoms",[rest]):
            if part.geom_type!="LineString" or part.length<3 or part.distance(q)>2: continue
            c=np.array(part.coords); part=part if q.distance(shapely.Point(c[0]))<=q.distance(shapely.Point(c[-1])) else part.reverse(); part=shapely.ops.substring(part,0,REACH); d=np.arange(0,part.length+.5,1.); p=shapely.get_coordinates(shapely.line_interpolate_point(part,d)); e=np.gradient(p,axis=0) if len(p)>1 else np.array([[1.,0.]]); e/=np.hypot(*e.T)[:,None]+1e-9; side=np.arange(-.6,.61,.2)*wide
            at=(p[:,None]+np.c_[-e[:,1],e[:,0]][:,None]*side[:,None]).reshape(-1,2); g,s=(v.reshape(len(p),-1) for v in bridges.sample(at)); base=median_filter(np.median(g,1),5,mode="nearest"); first=top(shapely.ops.nearest_points(q,shapely.Point(p[0]))[0].coords[0]); lift=np.minimum.accumulate(np.r_[max(0,first-base[0]),np.maximum(0,np.percentile(s,25,axis=1)-base)[1:]]); low=np.flatnonzero(lift<.12); end=low[0]+1 if len(low) else len(lift)
            if end<2 or first-base[0]>14: continue
            h=(base+lift)[:end]; h[1:]=gaussian_filter1d(h,3,mode="nearest")[1:]; line=shapely.LineString(p[:end]); out.append((line,d[:end],h,wide))
    return out
def joined(g3,g2,s2,x0,y0,raster):
    n=g3.shape[0]; box=shapely.box(x0,y0,x0+n,y0+n); B,G,T=bridges.cover(); L,Lt=world()[2:4]; decks=T.query(box.buffer(REACH),predicate="intersects"); out=g3.copy()
    if not len(decks): return out
    over=np.full((n,n),np.nan,np.float32); below=[]; up,sure=np.zeros((n,n),np.float32),np.zeros((n,n),np.float32)
    for k in decks:
        q=G[k]; grid=B[k]["grid"]; z=np.array(grid["z"]).reshape(-1,grid["n"]); on=raster([q],x0,y0,n,1)
        r,c=np.nonzero(on); h=z[np.clip(((r+y0+.5-grid["y"])/2).astype(int),0,z.shape[0]-1),np.clip(((c+x0+.5-grid["x"])/2).astype(int),0,z.shape[1]-1)]; over[r,c]=np.fmax(over[r,c],h)
        below+=[L[i][0].buffer(bridges.wide(L[i][1])[0]/2+1.5) for i in Lt.query(q.buffer(2),predicate="intersects") if under(*L[i]) and L[i][0].intersection(q).length>5]
        for line,d,h,wide in ribbons(int(k)):
            area=line.buffer(wide+1.5)
            if not area.intersects(box): continue
            x1,y1,x2,y2=area.bounds; c0,c1,r0,r1=max(0,int(x1-x0)),min(n,int(x2-x0)+1),max(0,int(y1-y0)),min(n,int(y2-y0)+1)
            if c1<=c0 or r1<=r0: continue
            X,Y=np.meshgrid(np.arange(c0,c1)+x0+.5,np.arange(r0,r1)+y0+.5); p=shapely.points(X,Y); far=shapely.distance(line,p); a=np.clip((wide+1.5-far)/1.5,0,1); w=np.zeros(far.shape,np.float32); on=a>0; w[on]=np.interp(shapely.line_locate_point(line,p[on]),d,h); s=np.s_[r0:r1,c0:c1]; more=on&(a>=sure[s]-.01)&(w>up[s]); up[s]=np.where(more,w,up[s]); sure[s]=np.maximum(sure[s],a)
    deck=~np.isnan(over)
    if deck.any(): out[deck]=np.minimum(out[deck],over[deck]-CLEAR)
    through=raster([p for p in below if p.intersects(box)],x0,y0,n,1); ok=(sure>0)&~deck&~(through&(up-g2>2)); out[ok]=np.maximum(out[ok],out[ok]*(1-sure[ok])+up[ok]*sure[ok])
    return lipped(out,deck,through,over)
def lipped(out,deck,through,over):
    if not deck.any() or deck.all(): return out
    _,at=distance_transform_edt(~deck,return_indices=True); high=~deck&(out>over[tuple(at)]-1.6)&(out<over[tuple(at)]+1.2)
    if high.any(): lip=deck&~through&(distance_transform_edt(~high)<4.5); out[lip]=over[lip]-FACE*2
    return out
def level(g,x0,y0,pond):
    n=g.shape[0]; box=shapely.box(x0,y0,x0+n,y0+n); L,Lt=world()[2:4]; Z,W,A=(np.zeros((n,n),np.float32) for _ in range(3))
    at=lambda p: map_coordinates(g,np.clip(np.c_[p[:,1]-y0-.5,p[:,0]-x0-.5],0,n-1).T,order=1,mode="nearest")
    for i in Lt.query(box,predicate="intersects"):
        l,t=L[i]
        if not under(l,t) or bridges.KINDS.index(t["highway"])>=bridges.CARS: continue
        half=bridges.wide(t)[0]/2-.6; part=l.intersection(box)
        for q in getattr(part,"geoms",[part]):
            if q.geom_type!="LineString" or q.length<6: continue
            d=np.arange(0,q.length+1,1.); z=gaussian_filter1d(median_filter(at(shapely.get_coordinates(shapely.line_interpolate_point(q,d))),5,mode="nearest"),4,mode="nearest"); x1,y1,x2,y2=q.buffer(half+3).bounds; c0,c1,r0,r1=max(0,int(x1-x0)),min(n,int(x2-x0)+1),max(0,int(y1-y0)),min(n,int(y2-y0)+1)
            if c1<=c0 or r1<=r0: continue
            X,Y=np.meshgrid(np.arange(c0,c1)+x0+.5,np.arange(r0,r1)+y0+.5); p=shapely.points(X,Y); far=shapely.distance(q,p); on=far<half+3; h=np.zeros(far.shape,np.float32); h[on]=np.interp(shapely.line_locate_point(q,p[on]),d,z); a=np.clip((half+3-far)/2.4,0,1)*on; w=a/(.6+far); s=np.s_[r0:r1,c0:c1]; Z[s]+=w*h; W[s]+=w; A[s]=np.maximum(A[s],a)
    ok=(W>0)&~pond; out=g.copy(); out[ok]=g[ok]*(1-A[ok])+Z[ok]/W[ok]*A[ok]; return out
