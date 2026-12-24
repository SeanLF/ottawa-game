import sys,time,math,json,gzip,pathlib,numpy as np
KEEP=pathlib.Path(__file__).parent/"cache/far"; OUT=pathlib.Path(__file__).parent/"page/models/far"; RELEASE="2026-12-16.0"; MID=12288
WANT={"building":("buildings",["geometry","height","num_floors","class","subtype","is_underground"]),"water":("base",["geometry","subtype","class"]),"segment":("transportation",["geometry","subtype","class"])}
def fetch(kind):
    f=KEEP/f"{kind}.parquet"
    if f.exists(): return f
    import pyarrow.dataset as ds,pyarrow.compute as pc,pyarrow.parquet as pq; from overturemaps import core; from land import back,MX,MY
    c=[back.transform(MX+x,MY+y) for x in(-MID,MID) for y in(-MID,MID)]; box=(min(p[0] for p in c),min(p[1] for p in c),max(p[0] for p in c),max(p[1] for p in c)); files=core._get_files_from_stac(WANT[kind][0],kind,core.BBox(*box),RELEASE); print(kind,len(files),"files",flush=True); b=lambda k: pc.field("bbox",k)
    t=ds.dataset(files,filesystem=core._s3_filesystem(20,60)).to_table(columns=WANT[kind][1],filter=(b("xmin")<box[2])&(b("xmax")>box[0])&(b("ymin")<box[3])&(b("ymax")>box[1])); KEEP.mkdir(exist_ok=True); w=f.with_suffix(".tmp"); pq.write_table(t.replace_schema_metadata(None),w,compression="zstd"); w.replace(f); return f
WORLD=32768
def dem(name): return np.load(KEEP/f"{name}.npy")
PHOTO="https://maps.ottawa.ca/arcgis/rest/services/Basemap_Imagery_2022/MapServer/export?bbox={},{},{},{}&bboxSR=2959&imageSR=2959&size={},{}&format=jpg&f=image"; NEAR=3072; PHOTOS={"near":(NEAR,1536,2),"mid":(MID,2048,1),"wide":(49152,1024,1)}
def photo(name):
    import cv2; from land import get,MX,MY
    half,px,cut=PHOTOS[name]; f=KEEP/f"photo_{name}.png"; w=2*half/cut
    if f.exists(): return cv2.imread(str(f))[::-1,:,::-1]
    KEEP.mkdir(exist_ok=True); rows=[np.hstack([cv2.imdecode(np.frombuffer(get(PHOTO.format(MX-half+a*w,MY-half+b*w,MX-half+(a+1)*w,MY-half+(b+1)*w,px,px)),np.uint8),1) for a in range(cut)]) for b in range(cut)][::-1]
    a=np.vstack(rows); cv2.imwrite(str(f),a); return a[::-1,:,::-1]
def grids():
    import cv2,re; from scipy.ndimage import distance_transform_edt
    k=re.compile(r"h_(-?\d+)_(-?\d+)$"); n=512; near=np.full((n,n),np.nan,"f4"); c=np.arange(n)*16-4096+8; low=dem("dtm32"); u=(c+MID)/32-.5; base=cv2.remap(low,*np.meshgrid(u.astype("f4"),u.astype("f4")),cv2.INTER_LINEAR)
    for f in KEEP.parent.glob("h_*.npz"):
        m=k.match(f.stem)
        if not m or not all(-8<=int(v)<8 for v in m.groups()): continue
        a,b=(int(v)+8 for v in m.groups())
        with np.load(f) as z: near[b*32:b*32+32,a*32:a*32+32]=z["g"][24:536,24:536].reshape(32,16,32,16).mean((1,3))
    have=np.isfinite(near); ease=np.clip(distance_transform_edt(np.pad(have,1))[1:-1,1:-1]/12,0,1); print("own lidar over",round(float(have.mean()),2),"of the middle, step at its edge",round(float(np.nanmedian(np.abs(near-base)[have])),2),"m")
    mid=low.reshape(384,2,384,2).mean((1,3)); w=dem("dtm96"); g=(np.arange(512)*128-WORLD+64+49152)/96-.5; wide=cv2.remap(cv2.GaussianBlur(w,(0,0),.5),*np.meshgrid(g.astype("f4"),g.astype("f4")),cv2.INTER_LINEAR)
    return [(4096,np.where(have,near,0)*ease+base*(1-ease)),(MID,mid),(WORLD,wide)]
def pack(name,raw): OUT.mkdir(parents=True,exist_ok=True); f=OUT/name; w=f.with_suffix(".tmp"); w.write_bytes(gzip.compress(raw,9,mtime=0)); w.replace(f); print(name,f.stat().st_size//1000,"kB",flush=True)
def index(**new): f=OUT/"index-2.json"; d=json.loads(f.read_text()) if f.exists() else {}; d.update(new); f.write_text(json.dumps(d,separators=(",",":")))
def ground():
    G=grids(); raw=b""
    for half,z in G: q=np.round((z-20)*20).clip(0,65535).astype(np.int64); raw+=np.diff(q,axis=1,prepend=0).astype("<i2").tobytes()
    pack("ground.bin",raw); index(ground=[[h,z.shape[0]] for h,z in G])
def shapes(kind,keep):
    import pyarrow.parquet as pq,shapely; from land import to,MX,MY
    t=pq.read_table(fetch(kind)); g=shapely.from_wkb(t["geometry"].to_numpy(zero_copy_only=False)); rows=t.drop_columns(["geometry"]).to_pylist(); at=[k for k,r in enumerate(rows) if keep(r)]
    flat=lambda c: np.c_[to.transform(c[:,0],c[:,1])]-[MX,MY]
    return [rows[k] for k in at],shapely.transform(g[at],flat)
ROADS={"motorway":12,"trunk":11,"primary":10,"secondary":8,"tertiary":7,"standard_gauge":5,"light_rail":6}
def wet():
    import shapely
    _,W=shapes("water",lambda r: r["subtype"] in("river","canal","lake","pond","water","reservoir")); W=[p for g in W for p in shapely.get_parts(g) if p.geom_type=="Polygon"]; R,L=shapes("segment",lambda r: r["class"] in ROADS); return W,[(l,ROADS[r["class"]]) for r,l in zip(R,L)]
def mask(W,L,half,n):
    import cv2; s=2*half/n; m=np.zeros((n,n),np.uint8); q=lambda c: np.round((np.asarray(c)[:,:2]+half)/s*16-8).astype(np.int32)
    for p in W:
        x0,y0,x1,y1=p.bounds
        if x1<-half or y1<-half or x0>half or y0>half or p.area<s*s*4: continue
        cv2.fillPoly(m,[q(p.exterior.coords),*(q(i.coords) for i in p.interiors)],255,cv2.LINE_AA,4)
    if s<=12:
        for l,wide in L:
            c=np.asarray(l.coords)[:,:2]
            if half<=NEAR and np.abs(c).max()<2300: continue
            cv2.polylines(m,[q(c)],False,0,max(1,round(2*wide/s)),cv2.LINE_AA,4)
    return m
def ground_photo():
    import cv2; from PIL import Image
    W,L=wet(); C={}; wide=photo("wide").astype("f4"); cut=(49152-WORLD)/96; a=int(round(cut)); wide=wide[a:-a,a:-a]; empty=(wide.min(-1)>236)|(wide.max(-1)<6); empty=cv2.dilate(empty.astype(np.uint8),np.ones((5,5)))>0; print("no photo over",round(float(empty.mean()),2),"of the far ring")
    z=cv2.resize(grids()[2][1],wide.shape[1::-1]); gy,gx=np.gradient(z,96); green=wide[(~empty)&(wide[...,1]>wide[...,0])&(wide[...,1]>wide[...,2])&(wide.mean(-1)<105)]; tone=np.median(green,0); field=np.random.default_rng(3).normal(size=(2,*z.shape)); grain=cv2.GaussianBlur(field[0],(0,0),2)*2+cv2.GaussianBlur(field[1],(0,0),7)*6; fake=tone*(1+.10*np.clip(grain,-1.5,1.5)+np.clip(-gx*.6+gy*.4,-.3,.3))[...,None]
    soft=np.clip(1-cv2.distanceTransform((~empty).astype(np.uint8),cv2.DIST_L2,5)/16+cv2.GaussianBlur(field[1],(0,0),2)*1.2,0,1)[...,None]; soft=np.where(empty[...,None],1,soft); C["wide"]=(np.where(empty[...,None],0,wide)*(1-soft)+fake*soft,768,WORLD); C["mid"]=(photo("mid"),2048,MID); C["near"]=(photo("near"),3072,NEAR)
    for name,(rgb,n,half) in C.items():
        rgb=np.clip(rgb,0,255).astype(np.uint8); rgb=cv2.resize(rgb,(n,n),interpolation=cv2.INTER_CUBIC) if rgb.shape[0]!=n else rgb; m=mask(W,L,half,n); f=OUT/f"{name}.webp"; Image.fromarray(np.dstack([rgb,255-m])).save(f,quality={"near":52,"mid":58,"wide":70}[name],method=6,alpha_quality=100); print(name,n,f.stat().st_size//1000,"kB, water",round(float(m.mean()/255),3),flush=True)
    index(photo=[[C[n][2],n] for n in("near","mid","wide")])
def largest(m):
    best=(0,0,0,0,0); h=np.zeros(m.shape[1]+1,int); 
    for r in range(m.shape[0]):
        h[:-1]=np.where(m[r],h[:-1]+1,0); stack=[]
        for c,v in enumerate(h.tolist()):
            left=c
            while stack and stack[-1][1]>=v:
                left,t=stack.pop()
                if t*(c-left)>best[0]: best=(t*(c-left),r-t+1,r+1,left,c)
            stack.append((left,v))
    return best
def boxes(rings,most=7,plain=False):
    import cv2
    P=np.vstack(rings); e=np.vstack([np.diff(r,axis=0) for r in rings]); l=np.hypot(*e.T); turn=np.angle(np.sum(l*np.exp(4j*np.arctan2(e[:,1],e[:,0]))))/4; c,q=math.cos(turn),math.sin(turn); T=np.array([[c,-q],[q,c]]); R=[r@T for r in rings]; A=np.vstack(R); lo,hi=A.min(0),A.max(0); size=np.maximum(hi-lo,1)
    area=abs(sum(np.sum(r[:-1,0]*r[1:,1]-r[1:,0]*r[:-1,1])/2 for r in rings)); fill=min(1,area/(size[0]*size[1])); mid=(lo+hi)/2
    if fill>.84 or plain or area<60: k=math.sqrt(max(fill,.4)); return [(*(T@mid),size[0]*k,size[1]*k,turn)]
    s=min(4,max(.75,size.max()/44)); w,h=np.ceil(size/s).astype(int)+2; m=np.zeros((h,w),np.uint8); cv2.fillPoly(m,[np.round(((r-lo)/s+.5)*16).astype(np.int32) for r in R],1,shift=4); m=m>0; whole=m.sum(); out=[]; left=whole
    while len(out)<most and left>.07*whole:
        n,r0,r1,c0,c1=largest(m)
        if n<max(3,.03*whole): break
        m[r0:r1,c0:c1]=False; left-=n; at=lo+np.array([(c0+c1)/2-.5,(r0+r1)/2-.5])*s; out.append((*(T@at),(c1-c0)*s,(r1-r0)*s,turn))
    return out or [(*(T@mid),size[0]*math.sqrt(fill),size[1]*math.sqrt(fill),turn)]
def kind_of(own,c,h): return 1 if c==1 and h<16 else 5 if c==5 and h<45 else (2 if c!=6 and abs(own)%5<2 else 3) if h>27 else 4 if h<13 and c!=6 else 0
def block(f):
    import base64
    d=json.loads(pathlib.Path(f).read_text()); W=np.frombuffer(base64.b64decode(d["walls"]),"<f4").reshape(-1,8).astype(float); out=[]
    for b in np.unique(W[:,7]).astype(int):
        w=W[W[:,7]==b]; own=d["own"][b]; mid=(w[:,0].mean(),w[:,1].mean()); top=float(w[:,5].max()); base=float(w[0,6]); rings=[]; last=None
        for r in w:
            if last is None or r[4]!=last[4] or r[5]!=last[5] or np.hypot(r[0]-last[2],r[1]-last[3])>2: rings.append([r[4],r[5],[r[:2]]])
            rings[-1][2].append(r[2:4]); last=r
        flat={}
        for lo,hi,c in rings:
            c=np.array(c)
            if len(c)>3: flat.setdefault((lo,hi),[]).append(np.vstack([c,c[:1]]))
        for (lo,hi),R in flat.items():
            for x in boxes(R): out.append([own,d["i"],d["j"],mid[0],mid[1],*x,base,lo,hi,top])
    return out
STEPS=(24,12,6,3); ALL=10000
def morton(x,y):
    out=np.zeros(len(x),np.int64)
    for k in range(10): out|=((x>>k)&1)<<(2*k)|((y>>k)&1)<<(2*k+1)
    return out
def houses():
    import shapely,urllib.request; from concurrent.futures import ProcessPoolExecutor; from serve import HOMES,CIVIC; from land import back,MX,MY
    t=time.time(); kinds={int(k):v for k,v in json.loads(urllib.request.urlopen("http://127.0.0.1:8318/kinds",timeout=60).read()).items()}; marks={int(o) for m in json.loads((OUT.parent/"index.json").read_text()) for o in m["own"]}; made=sorted({f.stem.split("_")[0] for f in KEEP.parent.glob("t2?_0_0.json")},key=lambda n: (len(list(KEEP.parent.glob(n+"_*.json"))),n))[-1]; files=sorted(map(str,KEEP.parent.glob(made+"_*.json"))); built={tuple(map(int,pathlib.Path(f).stem.split("_")[1:])) for f in files}; rows=[]
    with ProcessPoolExecutor(3) as p:
        for r in p.map(block,files,chunksize=16): rows+=[[*x,kind_of(x[0],kinds.get(x[0],0),x[-1]),1] for x in r if x[0] not in marks]
    print(made,len(files),"blocks",len(rows),"boxes",round(time.time()-t,1),"s",flush=True); G=grids(); guess=0; B=json.loads((KEEP.parent/"ov_building.geojson.state").read_text())["bbox"]
    def level(x,y): half,z=G[0] if max(abs(x),abs(y))<4000 else G[1]; n=len(z); k=2*half/n; return float(z[int(np.clip((y+half)/k,0,n-1)),int(np.clip((x+half)/k,0,n-1))])
    R,P=shapes("building",lambda r: not r["is_underground"]); E=shapely.bounds(P); lo=back.transform(E[:,0]+MX,E[:,1]+MY); hi=back.transform(E[:,2]+MX,E[:,3]+MY); near=(lo[0]<B["xmax"])&(hi[0]>B["xmin"])&(lo[1]<B["ymax"])&(hi[1]>B["ymin"])
    for r,g,known in zip(R,P,near.tolist()):
        for q in shapely.get_parts(g):
            m=q.centroid; i,j=math.floor(m.x/128),math.floor(m.y/128); far=math.hypot(m.x,m.y); a=q.area
            if known and (i,j) in built or a<40: continue
            c=r["class"] or r["subtype"] or ""; h=r["height"] or (r["num_floors"] or 0)*3.2; k=1 if c in HOMES else 5 if c in CIVIC else 6 if c in("apartments","residential","dormitory") else 0
            if not h: guess+=1; h=3. if c in("garage","shed","garages") else 5.5 if k==1 or a<220 else 12. if c in("apartments","dormitory") else 8.
            if far>ALL and a<320 and h<10: continue
            own=-(int(abs(m.x*7.3)+abs(m.y*911.7))%99991)-1; z=level(m.x,m.y); h=round(h*4)/4; rows+=[[own,i if known else 200,j if known else 200,m.x,m.y,*x,round(z*2)/2,0,h,h,kind_of(own,k,h),0] for x in boxes([np.asarray(q.exterior.coords)[:,:2],*(np.asarray(i.coords)[:,:2] for i in q.interiors)],4,a<400)]
    A=np.array(rows,float); x,y=A[:,5],A[:,6]; print(len(A),"boxes, height guessed for",guess,"buildings",round(time.time()-t,1),"s",flush=True)
    inner=np.maximum(np.abs(x),np.abs(y))<5120; g=lambda v,o,s,n: np.clip((v+o)//s,0,n-1).astype(int); sector=np.where(inner,g(x,5120,2560,4)+4*g(y,5120,2560,4),16+g(x,10240,5120,4)+4*g(y,10240,5120,4)); size=np.maximum(np.maximum(A[:,7],A[:,8])*.35,A[:,12]-A[:,11]); rank=sum((size<=v).astype(int) for v in STEPS); order=np.lexsort((morton(np.clip((x+13000)/26,0,1023).astype(int),np.clip((y+13000)/26,0,1023).astype(int)),rank,sector)); A,sector,rank,x,y=A[order],sector[order],rank[order],x[order],y[order]; S=[]
    for k in np.unique(sector):
        at=np.flatnonzero(sector==k); q=A[at]; reach=np.hypot(q[:,7],q[:,8])/2; S.append([int((x[at]-reach).min())-1,int((y[at]-reach).min())-1,int((x[at]+reach).max())+1,int((y[at]+reach).max())+1,int(q[:,10].min())-4,int((q[:,10]+q[:,12]).max())+1,int(at[0]),len(at),[int((rank[at]<=v).sum()) for v in(3,2,1,0)]])
    def col(v,step=False): v=np.round(v).astype(np.int64); v=np.diff(v,prepend=0) if step else v; v=(v&65535).astype("<u2"); return (v&255).astype("u1").tobytes()+(v>>8).astype("u1").tobytes()
    seed=np.array([abs(o*.61803)%1*97 for o in A[:,0]],"<f4"); mine=A[:,15]>0; one=lambda v: v.astype("u1").tobytes(); W=np.where(mine,A[:,7],np.round(A[:,7]*2)/2); D=np.where(mine,A[:,8],np.round(A[:,8]*2)/2)
    raw=b"".join([col(x*2,True),col(y*2,True),col(W*10),col(D*10),col(A[:,10]*20,True),col(A[:,11]*20),col(A[:,12]*20),col((A[:,13]-A[:,12])*20),one(np.round(A[:,9]/math.pi*256).astype(int)&255),one(np.where(np.abs(A[:,1]+.5)<64,A[:,1]+64,255)),one(np.where(np.abs(A[:,2]+.5)<64,A[:,2]+64,255)),one(A[:,14]),one(mine),seed[mine].tobytes()]); pack("houses-2.bin",raw); index(houses=len(A),sectors=S)
if __name__=="__main__":
    t=time.time(); what=sys.argv[1]
    if what=="fetch": f=fetch(sys.argv[2]); print(f.name,f.stat().st_size//1000,"kB",round(time.time()-t,1),"s")
    if what=="photo":
        for n in PHOTOS: a=photo(n); print(n,a.shape,a.mean((0,1)).round(),round(time.time()-t,1),"s",flush=True)
    if what=="ground": ground(); print(round(time.time()-t,1),"s")
    if what=="colour": ground_photo(); print(round(time.time()-t,1),"s")
    if what=="houses": houses(); print(round(time.time()-t,1),"s")
