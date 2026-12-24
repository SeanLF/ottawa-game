import base64,functools,json,numpy as np,cv2,shapely
from scipy.ndimage import gaussian_filter
from land import CELL,HERE,rings,local
KINDS=("shrub","lilac","dogwood","column","mound","cedar","box","plume","reed","bloom","cover","climber","sapling","willow")
SHRUB,LILAC,DOGWOOD,COLUMN,MOUND,CEDAR,BOX,PLUME,REED,BLOOM,COVER,CLIMBER,SAPLING,WILLOW=range(14)
BOTH,DREAM,TODAY=0,32,64
ROW=np.dtype([("x","<u2"),("y","<u2"),("high","u1"),("wide","u1"),("deep","u1"),("turn","u1"),("kind","u1")])
TALL={LILAC:(1.8,2.6),SHRUB:(.9,1.5),DOGWOOD:(1.2,1.9),MOUND:(.5,1.),PLUME:(.9,1.6),BLOOM:(.6,1.),COVER:(.22,.38),REED:(1.3,2.1),COLUMN:(1.8,3.2)}
WIDTH={LILAC:.95,SHRUB:1.15,DOGWOOD:1.1,MOUND:1.7,PLUME:.85,BLOOM:1.25,COVER:4.2,REED:.75,COLUMN:.36}
@functools.lru_cache(1)
def tags():
    want={"land":{"scrub":"scrub","shrub":"scrub"},"land_use":{"flowerbed":"bed","garden":"garden"},"infrastructure":{"hedge":"hedge"}}; shape,kind=[],[]
    for name,classes in want.items():
        for e in json.loads((HERE/f"cache/ov_{name}.geojson").read_text())["features"]:
            k=classes.get(e["properties"].get("class")); g=e["geometry"]
            if k=="hedge" and g["type"]=="LineString": shape.append(shapely.LineString(local(g["coordinates"]))); kind.append(k)
            elif k and k!="hedge":
                for r in rings(g): c=[local(q) for q in r]; shape.append(shapely.Polygon(c[0],c[1:]).buffer(0)); kind.append(k)
    return shape,kind,shapely.STRtree(shape)
@functools.lru_cache(1)
def canals(): return [shapely.Polygon(local(r[0])).buffer(3) for e in json.loads((HERE/"cache/ov_water.geojson").read_text())["features"] if e["properties"].get("class")=="canal" for r in rings(e["geometry"])]
@functools.lru_cache(1)
def marks(): return [(m["mx"],m["my"],m["r"]+4) for m in json.loads((HERE/"page/models/index.json").read_text())]
LEAF=(2.197,3.967,-4.161,-15.058,7.774,2.47,1.41,13.241)
def greens(photo,n,pad):
    small=lambda a: cv2.resize(a,(CELL,CELL),interpolation=cv2.INTER_AREA); p=np.flipud(cv2.imdecode(np.frombuffer(photo,np.uint8),cv2.IMREAD_COLOR)).astype(np.float32); m,g=small(p),p.mean(-1); s=m.sum(-1)+6; sd=np.sqrt(np.maximum(small(g*g)-small(g)**2,0))/(s/3)
    G,B,L=m[...,1]/s-1/3,m[...,0]/s-1/3,np.log(s/300); f=np.dstack([np.ones_like(G),G*30,B*30,L,G*30*L,B*30*L,sd*5,L*L])@np.array(LEAF,np.float32); return cv2.copyMakeBorder((1/(1+np.exp(-np.clip(f,-20,20)))).astype(np.float32),pad,pad,pad,pad,cv2.BORDER_REPLICATE)[:n,:n]
def scatter(bush,x0,y0):
    b=np.asarray(bush,float).reshape(-1,4); out=np.stack([(b[:,0]-x0)*2,(b[:,1]-y0)*2,b[:,3]*128],1); return base64.b64encode(np.clip(out,0,255).astype(np.uint8).tobytes()).decode()
def turf(H,tight,photo):
    n=H.shape[0]; m=((gaussian_filter(greens(photo,n,(n-CELL)//2),.7)>.66)&(H<2.6)&~tight).astype(np.uint8); m=cv2.morphologyEx(cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((3,3))),cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7))); parts,info=cv2.connectedComponentsWithStats(m)[1:3]; return (m>0)&(info[:,4][parts]>18)
def plant(i,j,x0,y0,H,tight,wet,edge,df,soft,trees,near,photo):
    n=H.shape[0]; pad=(n-CELL)//2; rng=np.random.default_rng((i+700)*2003+j+700); rows=[]; full=np.zeros((n,n),np.uint8)
    away=lambda m: cv2.distanceTransform((~m).astype(np.uint8),cv2.DIST_L2,5) if m.any() else np.full((n,n),99.,np.float32)
    db,dw=away(tight),away(wet); likely=gaussian_filter(greens(photo,n,pad),.7); leaf=likely>.6; lawn=likely>.66; road=edge>-.5; path=df<1.5; free=~tight&~wet&~road&~path
    boxed=shapely.box(i*CELL,j*CELL,(i+1)*CELL,(j+1)*CELL); stem=np.array([t[:2] for t in trees if t[5]==0]).reshape(-1,2); taste=gaussian_filter(rng.random((n,n)),5); taste=(np.argsort(np.argsort(taste.ravel()))/taste.size).reshape(n,n)
    MARKS=[m for m in marks() if abs(m[0]-x0-n/2)<n+m[2] and abs(m[1]-y0-n/2)<n+m[2]]
    spot=lambda x,y: (int(np.clip(y-y0,0,n-1)),int(np.clip(x-x0,0,n-1)))
    def put(kind,x,y,high,wide,deep=None,turn=None,when=BOTH,gap=.55,force=False):
        if not(i*CELL<=x<(i+1)*CELL and j*CELL<=y<(j+1)*CELL) or any((x-a)**2+(y-b)**2<r*r for a,b,r in MARKS): return False
        v,u=spot(x,y)
        if not force:
            r=max(0,min(3,int(wide*gap)))
            if not free[v,u] or full[max(0,v-r):v+r+1,max(0,u-r):u+r+1].any() or len(stem) and np.hypot(*(stem-[x,y]).T).min()<.7: return False
            full[v,u]=1
        rows.append((min(65535,(x-i*CELL)*512),min(65535,(y-j*CELL)*512),np.clip(high*28,1,255),np.clip(wide*24,1,255),np.clip((deep or wide)*24,1,255),int((rng.random() if turn is None else (turn/(2*np.pi))%1)*256)%256,kind|when)); return True
    def grow(kind,x,y,when=BOTH,size=1.,force=False): a,b=TALL[kind]; h=rng.uniform(a,b)*size; return put(kind,x,y,h,h*WIDTH[kind]*rng.uniform(.88,1.15),None,None,when,force=force)
    def line(a,b,high,thick,kind,when=BOTH,most=3.2):
        a,b=np.asarray(a,float),np.asarray(b,float); long=np.hypot(*(b-a)); many=max(1,round(long/most)); turn=np.arctan2(*(b-a)[::-1])
        for k in range(many):
            q=a+(b-a)*(k+.5)/many; v,u=spot(*q)
            if tight[v,u] or wet[v,u] or road[v,u] or df[v,u]<1.2 or full[v,u]: continue
            if put(kind,*q,high,long/many+.12,thick,turn,when,force=True): cv2.line(full,tuple(int(c) for c in a+(b-a)*k/many-[x0,y0]),tuple(int(c) for c in a+(b-a)*(k+1)/many-[x0,y0]),1,1)
    def by_height(h,t,wetness):
        if wetness<7 and t<.6: return DOGWOOD if t<.38 else SHRUB
        if h>1.75: return (LILAC,DOGWOOD,SHRUB,COLUMN,LILAC)[int(t*4.99)]
        if h>.95: return (SHRUB,DOGWOOD,BLOOM,MOUND,LILAC,SHRUB,PLUME)[int(t*6.99)]
        return (BLOOM,PLUME,MOUND,SHRUB,COVER,BLOOM,PLUME)[int(t*6.99)]
    shape,what,tree=tags(); bank=[c for c in canals() if c.intersects(boxed)]; dug=lambda x,y: any(c.contains(shapely.Point(x,y).buffer(5)) or c.distance(shapely.Point(x,y))<5 for c in bank)
    tagged=[(shape[k],what[k]) for k in tree.query(boxed.buffer(4),predicate="intersects")]
    for g,k in tagged:
        if k=="hedge":
            c=np.array(g.simplify(.3).coords)
            for a,b in zip(c[:-1],c[1:]): line(a,b,1.4,.8,CEDAR)
    halo=cv2.dilate((H>3.).astype(np.uint8),np.ones((3,3)))>0; low=(H>.38)&(H<2.6)&leaf&free&~halo&(db>.9)
    many,mark,stats,_=cv2.connectedComponentsWithStats(low.astype(np.uint8),connectivity=8)
    for c in range(1,many):
        if not 3<=stats[c,4]<=500: continue
        a,b,w,h=stats[c,:4]; vv,uu=np.nonzero(mark[b:b+h,a:a+w]==c); vv+=b; uu+=a; (cx,cy),(rw,rh),angle=cv2.minAreaRect(np.c_[uu,vv].astype(np.float32)); rw+=1; rh+=1; long,short=max(rw,rh),min(rw,rh); high=float(np.percentile(H[vv,uu],80)); way=np.radians(angle+(0 if rw>=rh else 90))
        if long>=5 and short<=3.4 and len(vv)>.5*long*short: d=np.array([np.cos(way),np.sin(way)])*(long-.6)/2; m=np.array([cx+x0+.5,cy+y0+.5]); line(m-d,m+d,np.clip(high*1.08,.7,2.5),np.clip(short*.55,.6,1.5),CEDAR if high>1.15 else BOX); continue
        for k in np.argsort(-H[vv,uu]):
            v,u=vv[k],uu[k]; h=float(np.clip(H[v,u]*1.1,.4,2.7)); kind=by_height(h,taste[v,u],dw[v,u]); r=max(1,int(round(h*WIDTH[kind]*.5)))
            if full[max(0,v-r):v+r+1,max(0,u-r):u+r+1].any(): continue
            h=max(h,TALL[kind][0]*.8); put(kind,x0+u+.3+.4*rng.random(),y0+v+.3+.4*rng.random(),h,h*WIDTH[kind]*rng.uniform(.95,1.2))
    for g,k in tagged:
        if k=="hedge": continue
        area=g.intersection(boxed); step={"scrub":1.7,"bed":.85,"garden":1.5}[k]
        if area.is_empty: continue
        if k=="garden":
            for ring in (r for q in getattr(area.buffer(-.9),"geoms",[area.buffer(-.9)]) if q.geom_type=="Polygon" and not q.is_empty for r in (q.exterior,)):
                for d in np.arange(0,ring.length,step):
                    if rng.random()<.7: q=ring.interpolate(d+rng.uniform(-.3,.3)); v,u=spot(q.x,q.y); grow((BLOOM,SHRUB,PLUME,MOUND,LILAC,BLOOM)[int(taste[v,u]*5.99)],q.x,q.y)
            continue
        a,b,c,d=area.bounds
        for y in np.arange(b,d,step):
            for x in np.arange(a,c,step):
                X,Y=x+rng.uniform(0,step),y+rng.uniform(0,step)
                if area.contains(shapely.Point(X,Y)): v,u=spot(X,Y); grow((BLOOM,PLUME,BLOOM,MOUND)[int(taste[v,u]*3.99)] if k=="bed" else (SHRUB,DOGWOOD,LILAC,DOGWOOD,SHRUB)[int(taste[v,u]*4.99)],X,Y)
    for o,p,t in near:
        dice=np.random.default_rng(abs(int(o))%2**31+7); small=p.area<460; style=int(dice.integers(0,5)); keen,wild,corner,vine=dice.random(4); ring=np.array(shapely.geometry.polygon.orient(p.simplify(.4),1.).exterior.coords)
        for a,b in zip(ring[:-1],ring[1:]):
            long=np.hypot(*(b-a))
            if long<3: continue
            u1=(b-a)/long; out=np.array([u1[1],-u1[0]]); mid=(a+b)/2; look=mid+out*2.2; v,u=spot(*look); street=next((d for d in range(3,24) if edge[spot(*(mid+out*d))]>-.5),99)
            here=[bool(lawn[spot(*(a+u1*d+out*2.))]) for d in np.arange(1,long,1.5)] or [False]; share=float(np.mean(here))
            if street<20 and share>.35 and small and dice.random()<.3:
                deep=next((d for d in np.arange(2.5,street,.5) if not free[spot(*(mid+out*(d+1.)))]),0)
                if deep>=3.5: door=dice.uniform(.3,.7)*long; e0,e1=a+out*(deep-.2),b+out*(deep-.2); line(e0,e0+u1*(door-.9),.85,.6,BOX); line(e0+u1*(door+.9),e1,.85,.6,BOX)
            keep=keen<(.8 if small else .55) if street<26 else keen<.35; d=1.
            if corner<.3 and small and street<26:
                for q in (a+u1*.7,b-u1*.7):
                    s=spot(*(q+out*1.4))
                    if lawn[s]: grow(COLUMN,*(q+out*.9))
            while d<long-.7:
                kind=((BOX,)*3,(SHRUB,BLOOM,MOUND),(BLOOM,PLUME,BLOOM),(MOUND,MOUND,SHRUB),(LILAC,SHRUB,DOGWOOD))[style][int(dice.integers(0,3))]; q=a+u1*d; s=spot(*(q+out*2.))
                if kind==BOX:
                    if keep and lawn[s] and lawn[spot(*(q+u1*2.+out*2.))] and d+2.4<long: line(q+out*.85,q+u1*2.3+out*.85,.75,.7,BOX)
                    d+=2.6; continue
                h=dice.uniform(*TALL[kind])*(.85 if small else 1.1); w=h*WIDTH[kind]; q=q+out*(.45+w/2)
                if keep and lawn[s] and dice.random()<.86: put(kind,*q,h,w)
                elif free[spot(*q)] and edge[spot(*(q+out*1.2))]<-1.2 and dice.random()<.75: put(kind,*q,h,w,None,None,DREAM)
                d+=max(.9,w*.92)
            if long>4.5 and vine<(.10 if small else .05) and street<40: put(CLIMBER,*(a+u1*min(long*.3,2.4)+out*.12),dice.uniform(3.2,5.6),min(4.2,long*.5),.3,np.arctan2(u1[1],u1[0]),BOTH,force=True)
            elif long>4.5 and dice.random()<.4: put(CLIMBER,*(a+u1*long*dice.uniform(.25,.75)+out*.12),dice.uniform(3.,6.),dice.uniform(2.5,4.6),.3,np.arctan2(u1[1],u1[0]),DREAM,force=True)
    for v,u in rng.permutation(np.argwhere(free&(dw<5.5)&(dw>.6)&(db>2)))[:900]:
        x,y=x0+u+rng.random(),y0+v+rng.random(); t=taste[v,u]; near_edge=dw[v,u]<2.6
        if dug(x,y): grow(REED if near_edge and t<.45 else DOGWOOD if t<.62 else PLUME,x,y,DREAM)
        elif leaf[v,u] and rng.random()<.5: grow(REED if near_edge and t<.5 else DOGWOOD if t<.75 else SHRUB,x,y)
    for x,y,z,h,w,made in trees:
        if made or not lawn[spot(x,y)]: continue
        t=rng.random(); when=BOTH if t<.07 else DREAM if t<.6 else None
        if when is None: continue
        kind=(COVER,BLOOM,COVER,PLUME)[int(rng.integers(0,4))]
        for k in range(int(rng.integers(3,7))): a=k*2.4+t*9; r=.95+.5*rng.random(); grow(kind,x+np.cos(a)*r,y+np.sin(a)*r,when)
    plot=lawn&~road&~tight&~wet; inner=cv2.distanceTransform(plot.astype(np.uint8),cv2.DIST_L2,5); count,parts,info,_=cv2.connectedComponentsWithStats(plot.astype(np.uint8),connectivity=4); size=info[:,4][parts]; thick=cv2.dilate(np.where(plot,inner,0).astype(np.float32),np.ones((15,15)))
    strip=plot&free&(thick<3.2)&(size>14)&(edge<-3.2)&(H<2.6)
    for v,u in rng.permutation(np.argwhere(strip))[:700]:
        x,y=x0+u+rng.random(),y0+v+rng.random(); t=taste[v,u]
        if t<.8: grow((PLUME,BLOOM,SHRUB,COVER,MOUND,DOGWOOD,SHRUB,BLOOM)[int(t/.8*7.99)],x,y)
    rim=lawn&free&(inner>.9)&(inner<2.4)&(thick>4)&(edge<-3)&(H<.35)&(dw>4)&(taste>.42)&(taste<.5)
    for v,u in rng.permutation(np.argwhere(rim))[:60]: grow((SHRUB,BLOOM,PLUME,DOGWOOD)[int(taste[v,u]*400)%4],x0+u+.5,y0+v+.5)
    for v,u in rng.permutation(np.argwhere(lawn&free&(inner>2.5)&(db>4)&(edge<-3)&(H<.35)&(taste>.985)))[:3]: put(SAPLING,x0+u+.5,y0+v+.5,rng.uniform(2.9,4.4),1.5)
    for v,u in rng.permutation(np.argwhere(soft&free&(H<3)))[:900]:
        t=taste[v,u]
        if t<.46: grow((PLUME,SHRUB,DOGWOOD,LILAC,BLOOM,PLUME,MOUND,SHRUB)[int(t/.46*7.99)],x0+u+rng.random(),y0+v+rng.random(),DREAM,1.12)
    return base64.b64encode(np.array(rows,ROW).tobytes()).decode()
def read(s): return np.frombuffer(base64.b64decode(s),ROW)
