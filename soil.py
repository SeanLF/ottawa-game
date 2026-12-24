import functools,os,sys,time,numpy as np,cv2,shapely
from scipy.ndimage import distance_transform_edt,median_filter
from land import CELL,CHUNK,HERE,PAD,heights,world
VERSION,REACH=3,104
WALL,ROOFED,CALM,SHORE=2.2,1.5,.08,1.3
def raster(polys,x0,y0,n):
    m=np.zeros((n,n),np.uint8); q=lambda c: np.round((np.asarray(c)[:,:2]-[x0,y0])*16).astype(np.int32)
    for p in polys: cv2.fillPoly(m,[q(r.coords) for r in(p.exterior,*p.interiors)],1,shift=4)
    return m>0
def away(m): return cv2.distanceTransform((~m).astype(np.uint8),cv2.DIST_L2,5) if m.any() else np.full(m.shape,99.,np.float32)
CROSS=np.array([[0,.25,0],[.25,0,.25],[0,.25,0]],np.float32)
def fill(g,ok,turns=40):
    if ok.all() or not ok.any(): return g.astype(np.float32)
    h,w=g.shape; known=np.where(ok,g,0).astype(np.float32)
    if min(h,w)<9: out=np.full(g.shape,known.sum()/ok.sum(),np.float32)
    else:
        size=((w+1)//2,(h+1)//2); pad=((0,size[1]*2-h),(0,size[0]*2-w)); q=lambda v: np.pad(v,pad,mode="edge").reshape(size[1],2,size[0],2).mean((1,3)); share=q(ok.astype(np.float32)); half=np.where(share>0,q(known)/np.maximum(share,1e-6),0); out=cv2.resize(fill(half,share>0,turns),(size[0]*2,size[1]*2),interpolation=cv2.INTER_LINEAR)[:h,:w]
    lost=(~ok).astype(np.float32); keep=np.where(ok,g,0).astype(np.float32); out=keep+out*lost
    for _ in range(turns): out=keep+cv2.filter2D(out,-1,CROSS,borderType=cv2.BORDER_REPLICATE)*lost
    return out
def patch(x0,y0,n):
    G,S=(np.empty((n,n),np.float32) for _ in range(2))
    for a in range(x0//CHUNK,(x0+n-1)//CHUNK+1):
        for b in range(y0//CHUNK,(y0+n-1)//CHUNK+1):
            g,s=heights(a,b); c0,c1=max(x0,a*CHUNK),min(x0+n,(a+1)*CHUNK); r0,r1=max(y0,b*CHUNK),min(y0+n,(b+1)*CHUNK); to=np.s_[r0-y0:r1-y0,c0-x0:c1-x0]; at=np.s_[r0-b*CHUNK+PAD:r1-b*CHUNK+PAD,c0-a*CHUNK+PAD:c1-a*CHUNK+PAD]; G[to]=g[at]; S[to]=s[at]
    return G,S
def roofs(G,S):
    calm=cv2.blur(np.abs(S-cv2.blur(S,(3,3))),(3,3))<CALM; flat=((median_filter(S-G,3)>ROOFED)&calm).astype(np.uint8); return cv2.dilate(cv2.morphologyEx(flat,cv2.MORPH_OPEN,np.ones((5,5))),np.ones((5,5)))>0
def trusted(G,S,built): return (away(built)>WALL)&(away(roofs(G,S))>WALL)
def shape(x0,y0,n):
    import bridges,ramps,water
    P,T,L,Lt,W,Wt=world(); box=shapely.box(x0,y0,x0+n,y0+n); G,S=patch(x0,y0,n); built=raster([P[k][1] for k in T.query(box,predicate="intersects")],x0,y0,n); pond=raster([W[k] for k in Wt.query(box,predicate="intersects")],x0,y0,n); B,D,DT=bridges.cover(); decks=raster([D[k] for k in DT.query(box,predicate="intersects") if not B[k]["dry"]],x0,y0,n); shore=away(pond)
    g=fill(G,trusted(G,S,built)&(shore>SHORE)&~decks); g=cv2.GaussianBlur(g,(7,7),.9); g=ramps.joined(g,G,S,x0,y0,lambda p,a,b,m,_: raster(p,a,b,m)); lev=np.full((n,n),np.nan,np.float32)
    if pond.any():
        v,u=np.nonzero(pond); lev[v,u]=water.level(np.c_[u+x0+.5,v+y0+.5]); lost=pond&np.isnan(lev); lev[lost]=(lev[tuple(distance_transform_edt(np.isnan(lev),return_indices=True)[1])] if np.isfinite(lev).any() else G)[lost]; near=lev[tuple(distance_transform_edt(~pond,return_indices=True)[1])]
        path=decks&~pond&(shore<14); g[path]=near[path]+1.3; low=~pond&(shore<4); g[low]=np.maximum(g[low],near[low]+.25); g=ramps.level(g,x0,y0,pond); deep=distance_transform_edt(pond); g=np.where(pond,np.where(deep<24,g[tuple(distance_transform_edt(pond,return_indices=True)[1])],lev-1),g)
    else: g=ramps.level(g,x0,y0,pond)
    return g.astype(np.float32),lev
KEEP={}
def chunk(a,b):
    if (a,b) in KEEP: return KEEP[a,b]
    f=HERE/f"cache/soil{VERSION}_{a}_{b}.npz"
    if not f.exists():
        g,lev=(v[REACH:-REACH,REACH:-REACH] for v in shape(a*CHUNK-PAD-REACH,b*CHUNK-PAD-REACH,CHUNK+2*(PAD+REACH))); k=HERE/f"cache/tmp_soil_{os.getpid()}_{a}_{b}.npz"; np.savez_compressed(k,g=np.round(g*100).astype(np.int32),lev=np.nan_to_num(np.round(lev*100),nan=-1e6).astype(np.int32)); os.replace(k,f)
    with np.load(f) as z: g,lev=z["g"].astype(np.float32)/100,z["lev"].astype(np.float32)/100
    lev[lev<-999]=np.nan; KEEP[a,b]=g,heights(a,b)[1],lev
    if len(KEEP)>14: KEEP.pop(next(iter(KEEP)))
    return KEEP[a,b]
def drawn(p):
    p=np.asarray(p,float).reshape(-1,2); out=np.empty(len(p)); at=np.floor(p/CHUNK).astype(int)
    for q in np.unique(at,axis=0):
        k=(at==q).all(1); g=chunk(*map(int,q))[0][PAD:PAD+CHUNK+2:2,PAD:PAD+CHUNK+2:2]; u=(p[k]-q*CHUNK)/2; a=u.astype(int); f=u-a; r,c=a[:,1],a[:,0]; out[k]=(g[r,c]*(1-f[:,0])+g[r,c+1]*f[:,0])*(1-f[:,1])+(g[r+1,c]*(1-f[:,0])+g[r+1,c+1]*f[:,0])*f[:,1]
    return out
def floors(a,b,most=.25,least=3.):
    a,b=np.asarray(a,float),np.asarray(b,float); long=float(np.hypot(*(b-a))); u=(b-a)/long; d=np.linspace(0,long,max(2,int(long*2)+1)); run=drawn(a+u*d[:,None]+np.array([u[1],-u[0]])*.6)
    for parts in range(1,max(1,int(long/least))+1):
        cut=np.linspace(0,long,parts+1); step=[np.r_[np.interp([p,q],d,run),run[(d>p)&(d<q)]] for p,q in zip(cut,cut[1:])]
        if all(np.ptp(s)<=most for s in step): break
    return [(a+u*p,a+u*q,float(s.max()),bool(np.ptp(s)>most)) for p,q,s in zip(cut,cut[1:],step)]
if __name__=="__main__":
    t=time.time(); g,s,lev=chunk(int(sys.argv[1]),int(sys.argv[2])); print("soil",g.shape,round(time.time()-t,1),"s",g.min(),g.max(),"water",round(float(np.isfinite(lev).mean()),2))
