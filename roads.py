import functools,pickle,math,numpy as np,cv2,shapely
from scipy.ndimage import gaussian_filter1d,median_filter,map_coordinates
from land import HERE,CELL
SCALE,FAR=32,3.9
@functools.lru_cache(1)
def ground():
    cells,strands=pickle.loads((HERE/"cache/st1_ground.pkl").read_bytes()); lines=[shapely.linestrings(s[:,:2]) for s in strands]; return cells,strands,shapely.STRtree(lines)
@functools.lru_cache(1)
def spines():
    out=[]
    for p in pickle.loads((HERE/"cache/st1_slim.pkl").read_bytes()): out.append(p)
    return out,shapely.STRtree([shapely.linestrings(p["at"]) for p in out])
def area(i,j,k):
    got=ground()[0].get((i,j)); return shapely.from_wkb(got[k]) if got else shapely.Polygon()
def signed(shape,x0,y0,size,step):
    n=int(round(size/step)); m=np.zeros((n,n),np.uint8); at=lambda c: np.round((np.asarray(c)[:,:2]-[x0,y0])/step*16-8).astype(np.int32)
    for q in getattr(shape,"geoms",[shape]):
        if q.geom_type=="Polygon" and not q.is_empty: cv2.fillPoly(m,[at(r.coords) for r in (q.exterior,*q.interiors)],1,shift=4)
    if not m.any(): return np.full((n,n),-60.,np.float32)
    if m.all(): return np.full((n,n),60.,np.float32)
    return (cv2.distanceTransform(m,cv2.DIST_L2,cv2.DIST_MASK_PRECISE)-cv2.distanceTransform(1-m,cv2.DIST_L2,cv2.DIST_MASK_PRECISE))*step
def sheet(i,j,k,step=.125,rim=5.):
    d=signed(area(i,j,k),i*CELL-rim,j*CELL-rim,CELL+2*rim,step); n=int((CELL+2*rim)*2); d=cv2.resize(d,(n,n),interpolation=cv2.INTER_AREA); r=int(rim*2); return cv2.GaussianBlur(d,(0,0),.7)[r:-r,r:-r]
def coded(d,scale=SCALE): return np.clip(np.round(128+d*scale),0,255).astype(np.uint8)
def edge(i,j,x0,y0,n):
    whole=shapely.unary_union([area(i+a,j+b,1).intersection(shapely.box((i+a)*CELL,(j+b)*CELL,(i+a+1)*CELL,(j+b+1)*CELL)) for a in(-1,0,1) for b in(-1,0,1)]).intersection(shapely.box(x0,y0,x0+n,y0+n)); return cv2.resize(signed(whole,x0,y0,n,.5),(n,n),interpolation=cv2.INTER_AREA)
def lanes(i,j,top):
    out=[]; S,T=ground()[1:]; x0,y0=i*CELL,j*CELL
    for k in T.query(shapely.box(x0,y0,x0+CELL,y0+CELL),predicate="intersects"):
        s=S[k]; d=np.r_[0,np.cumsum(np.hypot(*np.diff(s[:,:2],axis=0).T))]; mid=(s[:-1,:2]+s[1:,:2])/2
        for u in np.flatnonzero((mid>=[x0,y0]).all(1)&(mid<[x0+CELL,y0+CELL]).all(1)):
            if s[u,4]==2: continue
            high=[(top(*s[v,:2]) or (float("nan"),))[0] if s[u,4]==1 else float("nan") for v in(u,u+1)]; out.append([*s[u,:2],*s[u+1,:2],float(s[u,2]),2*(s[u,3]>0),d[u],d[u+1],*high])
    return out
def tracks(i,j,lines,edge,x0,y0,top):
    out=[]; box=shapely.box(i*CELL,j*CELL,(i+1)*CELL,(j+1)*CELL); n=edge.shape[0]
    for l,w,kind,high in lines:
        q=l.intersection(box)
        for q in getattr(q,"geoms",[q]):
            if q.geom_type!="LineString" or q.length<1: continue
            p=np.array(q.segmentize(2.5).coords); d=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; z=[(top(*v) or (float("nan"),))[0] if high else float("nan") for v in p]; m=(p[:-1]+p[1:])/2; on=edge[np.clip(m[:,1]-y0,0,n-1).astype(int),np.clip(m[:,0]-x0,0,n-1).astype(int)]>.3
            out+=[[*p[u],*p[u+1],w,kind+(0 if high else 2*on[u]),d[u],d[u+1],z[u],z[u+1]] for u in range(len(p)-1)]
    return out
def marks(i,j):
    M,T=paints(); out=[]; x0,y0=i*CELL,j*CELL; box=shapely.box(x0,y0,x0+CELL,y0+CELL)
    for k in T.query(box,predicate="intersects"):
        kind,wide,at,s,say,high=M[k]; l=shapely.LineString(at)
        if kind>3: c=l.centroid; got=[l] if x0<=c.x<x0+CELL and y0<=c.y<y0+CELL else []
        else: got=[q for q in getattr(l.intersection(box),"geoms",[l.intersection(box)]) if q.geom_type=="LineString" and q.length>.3]
        for q in got:
            c=np.array((q if kind==7 else shapely.segmentize(shapely.simplify(q,.015),8. if kind<4 else 3.)).coords); a=(s+l.project(shapely.Point(c[0])))%9; out+=[kind,round(wide*100),round(a*100),say,len(c),*np.round((c-[x0,y0])*100).astype(int).ravel().tolist()]
    return np.array(out,"<i2").tobytes()
@functools.lru_cache(1)
def paints():
    M=[m for m in pickle.loads((HERE/"cache/st1_marks.pkl").read_bytes()) if m[5]==0]; return M,shapely.STRtree([shapely.LineString(m[2]) for m in M])
def grain(i,j):
    P,T=spines(); a=[]; w=[]
    for k in T.query(shapely.box(i*CELL-10,j*CELL-10,(i+1)*CELL+10,(j+1)*CELL+10),predicate="intersects"):
        p=P[k]; at=p["at"]; m=(at[:-1]+at[1:])/2; on=((m>=[i*CELL-10,j*CELL-10])&(m<[(i+1)*CELL+10,(j+1)*CELL+10])).all(1); v=np.diff(at,axis=0)[on]; a+=np.arctan2(v[:,1],v[:,0]).tolist(); w+=(np.hypot(*v.T)*(.1 if p["small"] else 1)).tolist()
    if not a: return MAIN
    z=np.array(w)@np.exp(4j*np.array(a)); own=float(np.angle(z)/4); return MAIN if abs(math.remainder(own-MAIN,math.pi/2))<math.radians(4) else round(own,4)
MAIN=round(math.radians(30.),4)
def graded(g,x0,y0,pond):
    n=g.shape[0]; box=shapely.box(x0,y0,x0+n,y0+n); P,T=spines(); Z,W,A=(np.zeros((n,n),np.float32) for _ in range(3)); at=lambda p: map_coordinates(g,np.clip(np.c_[p[:,1]-y0-.5,p[:,0]-x0-.5],0,n-1).T,order=1,mode="nearest")
    for k in T.query(box,predicate="intersects"):
        p=P[k]; inside=((p["at"]>=[x0,y0])&(p["at"]<[x0+n,y0+n])).all(1)&(p["place"]==0); e=np.flatnonzero(np.diff(np.r_[False,inside,False].astype(int)))
        for a,b in zip(e[::2],e[1::2]):
            if b-a<4: continue
            c,nr,l,r=p["at"][a:b],p["normal"][a:b],p["left"][a:b],p["right"][a:b]; f=np.array([-.8,-.4,0,.4,.8]); half=(l+r)/2; mid=(l-r)/2; h=np.stack([at(c+nr*(mid+half*v)[:,None]) for v in f],1); soft=lambda v,s: gaussian_filter1d(median_filter(v,5,mode="nearest"),s,mode="nearest"); z=soft(np.median(h,1),2.5); tilt=soft(((h[:,3:]-h[:,1::-1])@(1/np.array([.8,1.6]))/2)/np.maximum(half,1.5),5.); tilt=np.clip(tilt,-.06,.06)
            more=1.2 if p["small"] else 4.; line=shapely.LineString(c); x1,y1,x2,y2=line.buffer(float(max(l.max(),r.max()))+more+2.4).bounds; c0,c1,r0,r1=max(0,int(x1-x0)),min(n,int(x2-x0)+1),max(0,int(y1-y0)),min(n,int(y2-y0)+1)
            if c1<=c0 or r1<=r0: continue
            X,Y=np.meshgrid(np.arange(c0,c1)+x0+.5,np.arange(r0,r1)+y0+.5); pts=shapely.points(X,Y); far=shapely.distance(line,pts); reach=float(max(l.max(),r.max()))+more; on=far<reach+2.4
            if not on.any(): continue
            d=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))]; ends=np.minimum(np.clip(d/10,0,1) if a>0 and p["place"][a-1]==1 else 1.,np.clip((d[-1]-d)/10,0,1) if b<len(p["place"]) and p["place"][b]==1 else np.ones(len(d))); s=shapely.line_locate_point(line,pts[on]); u=np.interp(s,d,np.arange(len(d))); q=np.minimum(u.astype(int),len(d)-1); side=(X[on]-c[q,0])*nr[q,0]+(Y[on]-c[q,1])*nr[q,1]; h1=np.interp(s,d,z)+np.interp(s,d,tilt)*(side-np.interp(s,d,mid)); a1=np.clip((reach+2.4-far[on])/2.4,0,1)*np.interp(s,d,ends); w=a1*(.05 if p["small"] else 1)/(.6+far[on])**2; sl=np.s_[r0:r1,c0:c1]; tz,tw,ta=np.zeros(far.shape,np.float32),np.zeros(far.shape,np.float32),np.zeros(far.shape,np.float32); tz[on]=w*h1; tw[on]=w; ta[on]=a1; Z[sl]+=tz; W[sl]+=tw; A[sl]=np.maximum(A[sl],ta)
    ok=(W>0)&~pond; out=g.copy(); out[ok]=g[ok]*(1-A[ok])+Z[ok]/W[ok]*A[ok]; return out
