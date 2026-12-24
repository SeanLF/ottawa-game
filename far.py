import sys,time,math,json,gzip,pathlib,re,numpy as np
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
LIDAR="https://canelevation-dem.s3.ca-central-1.amazonaws.com/hrdem-mosaic-1m/9_2-mosaic-1m-"; LIMIT=45_000_000; LEVEL=2
SPENT=KEEP/"lidar-bytes-2.txt"
def spent(): return int(SPENT.read_text()) if SPENT.exists() else 0
def relay(url,ready):
    """Stands between GDAL and the lidar server: writes down every byte before it is fetched and refuses to pass the limit."""
    import urllib.request,threading; from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer; one=threading.Lock()
    size=int(urllib.request.urlopen(urllib.request.Request(url,method="HEAD",headers=AGENT),timeout=30).headers["Content-Length"])
    class R(BaseHTTPRequestHandler):
        protocol_version="HTTP/1.1"
        def log_message(self,*a): pass
        def head(self,code,n,**k):
            self.send_response(code); self.send_header("Content-Length",str(n)); self.send_header("Accept-Ranges","bytes"); [self.send_header(q.replace("_","-"),v) for q,v in k.items()]; self.end_headers()
        def do_HEAD(self): self.head(200,size)
        def do_GET(self):
            want=self.headers.get("Range","")
            if not want.startswith("bytes=") or "," in want or want.endswith("-"): return self.head(416,0)
            a,b=map(int,want[6:].split("-")); b=min(b,size-1); n=b-a+1
            with one:
                used=spent(); over=used+n>LIMIT
                if not over: SPENT.write_text(str(used+n))
            if over: print(f"refused: {used/1e6:.1f} MB fetched, {n/1e6:.2f} MB more would pass {LIMIT/1e6:.0f} MB",flush=True); return self.head(403,0)
            with urllib.request.urlopen(urllib.request.Request(url,headers={**AGENT,"Range":f"bytes={a}-{b}"}),timeout=60) as r: d=r.read(n) if r.status==206 else b""
            self.head(206 if d else 502,len(d),Content_Range=f"bytes {a}-{b}/{size}"); self.wfile.write(d)
    s=ThreadingHTTPServer(("127.0.0.1",0),R); ready.put(s.server_port); s.serve_forever()
AGENT={"User-Agent":"map-sketch/1.0"}
def lidar(kind,half=10240):
    """Fetches the 8 m overview block by block: every block once, saved at once, so a stop loses nothing."""
    import rasterio,rasterio.warp,multiprocessing as mp; from rasterio.windows import Window; from land import MX,MY
    home=KEEP/kind; home.mkdir(exist_ok=True); ready=mp.Queue(); helper=mp.Process(target=relay,args=(LIDAR+kind+".tif",ready),daemon=True); helper.start(); port=ready.get(timeout=40)
    try:
        with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",GDAL_CACHEMAX=64,CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif",GDAL_HTTP_MAX_RETRY=0),rasterio.open(f"/vsicurl/http://127.0.0.1:{port}/{kind}.tif",overview_level=LEVEL) as d:
            assert abs(d.res[0]-8)<.1,f"not the 8 m overview: {d.res}"; h,w=d.block_shapes[0]; t=d.transform; (home/"grid.json").write_text(json.dumps([t.a,t.c,t.f,w]))
            e=np.linspace(-half,half,160); X,Y=np.meshgrid(e,e); x,y=rasterio.warp.transform("EPSG:2959",d.crs,(X+MX).ravel(),(Y+MY).ravel()); c,r=~t*(np.array(x),np.array(y)); need=sorted({(int(q)//w,int(v)//h) for q,v in zip(c,r)}); left=[q for q in need if not(home/f"{q[0]}_{q[1]}.npy").exists()]; print(kind,len(need),"blocks,",len(left),"to fetch, spent",round(spent()/1e6,1),"MB",flush=True)
            for q,v in left: m=d.read(1,window=Window(q*w,v*h,w,h),masked=True).astype("f4").filled(np.nan); np.save(home/f"{q}_{v}.npy",m)
            print("done, spent",round(spent()/1e6,1),"MB",flush=True)
    finally: helper.terminate()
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
def index(**new): f=OUT/"index-4.json"; d=json.loads(f.read_text()) if f.exists() else {}; d.update(new); f.write_text(json.dumps(d,separators=(",",":")))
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
def surface(half,step):
    """The lidar's top surface on our own grid, read from the saved blocks."""
    import cv2; from pyproj import Transformer; from land import MX,MY
    a,x0,y0,w=json.loads((KEEP/"dsm/grid.json").read_text()); B={tuple(map(int,f.stem.split("_"))):np.load(f) for f in(KEEP/"dsm").glob("*_*.npy")}; B={k:m for k,m in B.items() if m.size}; q0=min(k[0] for k in B); v0=min(k[1] for k in B); big=np.full(((max(k[1] for k in B)-v0+1)*w,(max(k[0] for k in B)-q0+1)*w),np.nan,"f4")
    for (q,v),m in B.items(): big[(v-v0)*w:(v-v0+1)*w,(q-q0)*w:(q-q0+1)*w]=m
    e=np.linspace(-half,half,193); X,Y=np.meshgrid(e,e); u,v=Transformer.from_crs("EPSG:2959","EPSG:3979",always_xy=True).transform(X+MX,Y+MY); n=int(2*half/step); g=((np.arange(n)+.5)/n*192).astype("f4"); G=np.meshgrid(g,g)
    U,V=(cv2.remap(m.astype("f4"),*G,cv2.INTER_LINEAR) for m in((u-x0)/a-q0*w-.5,(y0-v)/a-v0*w-.5)); return cv2.remap(big,U,V,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT,borderValue=float("nan"))
def fill(polys,half,step):
    import cv2; n=int(2*half/step); m=np.zeros((n,n),np.uint8)
    for p in polys:
        x0,y0,x1,y1=p.bounds
        if x1>-half and y1>-half and x0<half and y0<half: cv2.fillPoly(m,[np.round((np.asarray(r.coords)[:,:2]+half)/step*16-8).astype(np.int32) for r in(p.exterior,*p.interiors)],255,cv2.LINE_AA,4)
    return m
def ground_at(half,step):
    import cv2; G=grids(); n=int(2*half/step); c=((np.arange(n)+.5)*step-half).astype("f4"); at=lambda h,z: cv2.remap(z.astype("f4"),*np.meshgrid((c+h)/(2*h/len(z))-.5,(c+h)/(2*h/len(z))-.5),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    r=np.maximum(np.abs(c)[None],np.abs(c)[:,None]); e=np.clip((r-3700)/300,0,1); return at(*G[0])*(1-e)+at(*G[1])*e
def own_trees(half,step):
    """Trees of the near blocks as discs, so that far and near trees stand in the same places."""
    import cv2,base64; f=newest(); n=int(2*half/step); high=np.zeros((n,n),"f4"); have=np.zeros((n,n),bool); T=[]
    for name in f:
        i,j=map(int,re.match(r".*_(-?\d+)_(-?\d+)\.json$",str(name)).groups()); d=json.loads(pathlib.Path(name).read_text()); t=np.frombuffer(base64.b64decode(d["trees"]),"<f4").reshape(-1,6); T.append(t[t[:,5]<.5]); a=int((i*128+half)/step); b=int((j*128+half)/step); k=int(128/step); have[max(b,0):b+k,max(a,0):a+k]=True
    T=np.vstack(T); T=T[np.argsort(T[:,3])]; print(len(T),"trees of the blocks",flush=True)
    for x,y,_,h,wide,_ in T.tolist(): cv2.circle(high,(int(((x+half)/step-.5)*16),int(((y+half)/step-.5)*16)),max(8,int(wide*.5/step*16)),h,-1,cv2.LINE_8,4)
    return high,have
LEVELS=(0,60,110,155,200,245)
def growth(half,step):
    """Tree height on a fine grid, where nothing may grow, and where that is known."""
    import cv2,shapely; n=int(2*half/step); high=surface(half,step)-ground_at(half,step); W,L=wet(); _,B=shapes("building",lambda r: not r["is_underground"]); house=fill([p for g in B for p in shapely.get_parts(g) if p.geom_type=="Polygon"],half,step); water=fill(W,half,step); road=np.zeros((n,n),np.uint8)
    for l,wide in L: cv2.polylines(road,[np.round((np.asarray(l.coords)[:,:2]+half)/step*16-8).astype(np.int32)],False,255,max(1,round(1.4*wide/step)),cv2.LINE_AA,4)
    rgb=cv2.resize(photo("mid"),(2048,2048)) if half==MID else photo("near"); rgb=cv2.resize(rgb,(n,n),interpolation=cv2.INTER_LINEAR if n>rgb.shape[0] else cv2.INTER_AREA).astype("f4"); lush=(rgb[...,1]>=rgb[...,2]-3)&(rgb[...,1]>=rgb[...,0]-7)&(rgb.mean(-1)<132); shut=(house>110)|(water>90)|(road>110); mine,have=own_trees(half,step); known=np.isfinite(high)|have
    tree=np.where(have,np.where(shut&(house<60),0,mine),np.where(np.isfinite(high)&(high>2.5)&(high<42)&~shut&lush,high,np.where(~known&~shut&lush&(rgb.mean(-1)<92),14,0))).astype("f4"); return tree,shut,known,rgb
def canopy():
    """One byte per 12 m: 0 where nothing may grow, 60 open land, then four heights of trees."""
    import cv2; from PIL import Image
    tree,shut,known,rgb=growth(MID,4); m=2048; cell=lambda a: a.reshape(m,3,m,3).transpose(0,2,1,3).reshape(m,m,9); t=cell(tree); n=(t>0).sum(-1); h=t.sum(-1)/np.maximum(n,1); none=cell(shut).mean(-1); lost=cell(~known).mean(-1)>.5; dark=cell(rgb.mean(-1)).mean(-1); lush=cell((rgb[...,1]>=rgb[...,2]-3)&(rgb[...,1]>=rgb[...,0]-7)).mean(-1)
    soft=cv2.GaussianBlur(np.where(n>1,h,0).astype("f4"),(0,0),1.5)/np.maximum(cv2.GaussianBlur((n>1).astype("f4"),(0,0),1.5),.02); step=np.digitize(soft,(7,11.5,17))+2; code=np.where(n>1,step,np.where(none>.4,0,1)); code=np.where(lost&(none<.4)&(lush>.7)&(dark<92),4,code); a=np.array(LEVELS,np.uint8)[code]
    f=OUT/"canopy.webp"; Image.fromarray(np.dstack([a]*3)).save(f,lossless=True,quality=100,method=6); print("canopy",f.stat().st_size//1000,"kB, no lidar over",round(float(lost.mean()),3),"trees over",[round(float((code==k).mean()),3) for k in range(6)],flush=True); index(canopy=[MID,"canopy"])
def clean(rgb,tree,shut,far=False):
    """Summer colours from the hazy photo: woods, lawns and fields get their green back, streets and lots stay grey."""
    import cv2; c=np.maximum(rgb.astype("f4")-[20,24,34],1)*[1.09,1.11,1.18]; l=(c@np.array([.3,.6,.1],"f4"))/255; v=(c[...,1]-c[...,2])/(c[...,1]+6); red=(c[...,0]-c[...,1])/(c[...,1]+6); ramp=lambda x,a,b: np.clip((x-a)/(b-a),0,1)[...,None]
    wood=np.clip(.62+(l[...,None]/.17)*.38,.45,1.7)*np.array([62,86,36],"f4"); lawn=np.clip(.5+(l[...,None]/.33)*.5,.55,1.5)*np.array([114,132,66],"f4"); soil=np.clip(.4+l[...,None]*1.5,.5,1.35)*np.array([176,164,112],"f4"); town=(l[...,None]*255)*np.array([1.03,1.0,.94],"f4")*.85+c*.15
    grow1=ramp(v,.03,.15)*(1-ramp(l,.55,.75))*(1-cv2.GaussianBlur(shut.astype("f4"),(0,0),.6)[...,None] if shut is not None else 1); field=lawn*(1-ramp(red,.02,.16))+soil*ramp(red,.02,.16); out=town*(1-grow1)+field*grow1; dim=(1-ramp(l,.13,.27))*(1-(cv2.GaussianBlur(shut.astype("f4"),(0,0),.8)[...,None] if shut is not None else 1)); t=np.maximum(tree[...,None],dim*.85); return out*(1-t)+wood*t
def ground_photo():
    import cv2; from PIL import Image
    C={}; wide=photo("wide"); cut=(49152-WORLD)/96; a=int(round(cut)); wide=wide[a:-a,a:-a].astype("f4"); empty=(wide.min(-1)>236)|(wide.max(-1)<6); empty=cv2.dilate(empty.astype(np.uint8),np.ones((5,5)))>0; n=len(wide); cover=lambda name: cv2.resize(dem(name),(1024,1024))[a:-a,a:-a]; z=cover("dtm96"); high=cover("dsm96")-z; print("no photo over",round(float(empty.mean()),2),"of the far ring, woods over",round(float((high>4).mean()),2),flush=True)
    gy,gx=np.gradient(z,96); shade=np.clip(-gx*.6+gy*.4,-.3,.3); grain=np.random.default_rng(3).normal(size=z.shape).astype("f4"); grain=cv2.GaussianBlur(grain,(0,0),2)*1.6+cv2.GaussianBlur(grain,(0,0),7)*5; woods=np.clip((cv2.GaussianBlur(high,(0,0),.6)-2.5)/3.5,0,1); made=np.where(woods[...,None]>.5,np.array([72,80,74],"f4"),np.array([118,120,100],"f4"))*(1+.16*np.clip(grain,-1.5,1.5)+shade)[...,None]; soft=np.clip(1-cv2.distanceTransform((~empty).astype(np.uint8),cv2.DIST_L2,5)/16+grain*.6,0,1)[...,None]; soft=np.where(empty[...,None],1,soft); C["wide"]=(clean(np.where(empty[...,None],0,wide)*(1-soft)+made*soft,woods,None),768,WORLD)
    tree,shut,_,_=growth(MID,4); down=lambda q,k: q.reshape(len(q)//k,k,len(q)//k,k).mean((1,3)).astype("f4"); C["mid"]=(clean(photo("mid"),down(tree>0,3),down(shut,3)),2048,MID)
    tree,shut,_,_=growth(NEAR,2); C["near"]=(clean(photo("near"),cv2.GaussianBlur((tree>0).astype("f4"),(0,0),.7),shut),2048,NEAR); W,L=wet()
    for name,(rgb,n,half) in C.items():
        rgb=np.clip(rgb,0,255).astype(np.uint8); rgb=cv2.resize(rgb,(n,n),interpolation=cv2.INTER_AREA if rgb.shape[0]>n else cv2.INTER_CUBIC) if rgb.shape[0]!=n else rgb; m=mask(W,L,half,n); f=OUT/f"{name}-4.webp"; Image.fromarray(np.dstack([rgb,255-m])).save(f,quality={"near":40,"mid":54,"wide":70}[name],method=6,alpha_quality=100); print(name,n,f.stat().st_size//1000,"kB, water",round(float(m.mean()/255),3),flush=True); Image.fromarray(rgb[::-1]).resize((900,900)).save(KEEP/f"look_{name}.png")
    index(photo=[[C[n][2],f"{n}-4"] for n in("near","mid","wide")])
def ways():
    """One grey sheet from the finished blocks: distance to the road edge (4 m each way) at 2 m, below it lawn and Solarpunk path at 4 m, so that the first ground he sees has clean streets."""
    import cv2,base64; from PIL import Image
    n=NEAR; k=64; m=np.zeros((n,n,3),np.uint8); png=lambda t: cv2.imdecode(np.frombuffer(base64.b64decode(t.split(",")[1]),np.uint8),cv2.IMREAD_COLOR)[...,::-1]; done=0
    for f in newest():
        i,j=map(int,pathlib.Path(f).stem.split("_")[1:]); a=i*k+n//2; b=j*k+n//2
        if min(a,b)<0 or max(a,b)+k>n: continue
        d=json.loads(pathlib.Path(f).read_text()); drive=png(d["drive"]); m[b:b+k,a:a+k]=cv2.resize(np.dstack([drive[...,0],drive[...,1],png(d["mask"])[...,0]]),(k,k),interpolation=cv2.INTER_AREA); done+=1
    half=lambda a: cv2.resize(a,(n//2,n//2),interpolation=cv2.INTER_AREA); road,sod,path=(m[...,q].astype("f4") for q in range(3)); wide=lambda v: np.clip(128+(v-128)*2,0,255); sheet=np.vstack([wide(road),np.hstack([half(np.clip(128+(sod-128)*3,0,255)),half(wide(path))])]).round().astype(np.uint8)
    f=OUT/"ways.webp"; Image.fromarray(sheet).save(f,quality=36,method=6); print("ways",sheet.shape,done,"blocks",f.stat().st_size//1000,"kB",flush=True); index(ways=[NEAR,"ways"])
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
def newest():
    """The block files of the build that covers most of the city."""
    made=max({f.stem.split("_")[0] for f in KEEP.parent.glob("t??_0_0.json")},key=lambda n: (len(list(KEEP.parent.glob(n+"_*.json"))),n)); return sorted(map(str,KEEP.parent.glob(made+"_*.json")))
def roof(g,high,half=MID,step=4):
    """Median height of the lidar surface above the ground inside one outline."""
    import shapely
    x0,y0,x1,y1=g.bounds
    if min(x0,y0)<8-half or max(x1,y1)>half-8: return 0
    a,b,c,d=(int((v+half)//step)+e for v,e in((x0,0),(x1,1),(y0,0),(y1,1))); X,Y=np.meshgrid((np.arange(a,b)+.5)*step-half,(np.arange(c,d)+.5)*step-half); w=high[c:d,a:b]; v=w[shapely.contains_xy(g,X,Y)]; v=v[np.isfinite(v)]; return float(np.median(v)) if len(v)>1 else 0
def houses():
    import shapely,urllib.request; from concurrent.futures import ProcessPoolExecutor; from serve import HOMES,CIVIC; from land import back,MX,MY
    t=time.time(); kinds={int(k):v for k,v in json.loads(urllib.request.urlopen("http://127.0.0.1:8318/kinds",timeout=60).read()).items()}; marks={int(o) for m in json.loads((OUT.parent/"index.json").read_text()) for o in m["own"]}; files=newest(); made=pathlib.Path(files[0]).stem.split("_")[0]; built={tuple(map(int,pathlib.Path(f).stem.split("_")[1:])) for f in files}; rows=[]
    with ProcessPoolExecutor(3) as p:
        for r in p.map(block,files,chunksize=16): rows+=[[*x,kind_of(x[0],kinds.get(x[0],0),x[-1]),1] for x in r if x[0] not in marks]
    print(made,len(files),"blocks",len(rows),"boxes",round(time.time()-t,1),"s",flush=True); G=grids(); guess=seen=0; high=surface(MID,4)-ground_at(MID,4); B=json.loads((KEEP.parent/"ov_building.geojson.state").read_text())["bbox"]
    def level(x,y): half,z=G[0] if max(abs(x),abs(y))<4000 else G[1]; n=len(z); k=2*half/n; return float(z[int(np.clip((y+half)/k,0,n-1)),int(np.clip((x+half)/k,0,n-1))])
    R,P=shapes("building",lambda r: not r["is_underground"]); E=shapely.bounds(P); lo=back.transform(E[:,0]+MX,E[:,1]+MY); hi=back.transform(E[:,2]+MX,E[:,3]+MY); near=(lo[0]<B["xmax"])&(hi[0]>B["xmin"])&(lo[1]<B["ymax"])&(hi[1]>B["ymin"])
    for r,g,known in zip(R,P,near.tolist()):
        for q in shapely.get_parts(g):
            m=q.centroid; i,j=math.floor(m.x/128),math.floor(m.y/128); far=math.hypot(m.x,m.y); a=q.area
            if known and (i,j) in built or a<40: continue
            c=r["class"] or r["subtype"] or ""; h=r["height"] or (r["num_floors"] or 0)*3.2; k=1 if c in HOMES else 5 if c in CIVIC else 6 if c in("apartments","residential","dormitory") else 0
            if not h and a>=220 and (top:=roof(q,high))>2.5: seen+=1; h=min(top,120)
            if not h: guess+=1; h=3. if c in("garage","shed","garages") else 5.5 if k==1 or a<220 else 12. if c in("apartments","dormitory") else 8.
            if far>ALL and a<320 and h<10: continue
            own=-(int(abs(m.x*7.3)+abs(m.y*911.7))%99991)-1; z=level(m.x,m.y); h=round(h*4)/4; rows+=[[own,i if known else 200,j if known else 200,m.x,m.y,*x,round(z*2)/2,0,h,h,kind_of(own,k,h),0] for x in boxes([np.asarray(q.exterior.coords)[:,:2],*(np.asarray(i.coords)[:,:2] for i in q.interiors)],4,a<400)]
    A=np.array(rows,float); x,y=A[:,5],A[:,6]; print(len(A),"boxes, height guessed for",guess,"buildings, from lidar for",seen,round(time.time()-t,1),"s",flush=True)
    inner=np.maximum(np.abs(x),np.abs(y))<5120; g=lambda v,o,s,n: np.clip((v+o)//s,0,n-1).astype(int); sector=np.where(inner,g(x,5120,2560,4)+4*g(y,5120,2560,4),16+g(x,10240,5120,4)+4*g(y,10240,5120,4)); size=np.maximum(np.maximum(A[:,7],A[:,8])*.35,A[:,12]-A[:,11]); rank=sum((size<=v).astype(int) for v in STEPS); order=np.lexsort((morton(np.clip((x+13000)/26,0,1023).astype(int),np.clip((y+13000)/26,0,1023).astype(int)),rank,sector)); A,sector,rank,x,y=A[order],sector[order],rank[order],x[order],y[order]; S=[]
    for k in np.unique(sector):
        at=np.flatnonzero(sector==k); q=A[at]; reach=np.hypot(q[:,7],q[:,8])/2; S.append([int((x[at]-reach).min())-1,int((y[at]-reach).min())-1,int((x[at]+reach).max())+1,int((y[at]+reach).max())+1,int(q[:,10].min())-4,int((q[:,10]+q[:,12]).max())+1,int(at[0]),len(at),[int((rank[at]<=v).sum()) for v in(3,2,1,0)]])
    def col(v,step=False): v=np.round(v).astype(np.int64); v=np.diff(v,prepend=0) if step else v; v=(v&65535).astype("<u2"); return (v&255).astype("u1").tobytes()+(v>>8).astype("u1").tobytes()
    seed=np.array([abs(o*.61803)%1*97 for o in A[:,0]],"<f4"); mine=A[:,15]>0; one=lambda v: v.astype("u1").tobytes(); W=np.where(mine,A[:,7],np.round(A[:,7]*2)/2); D=np.where(mine,A[:,8],np.round(A[:,8]*2)/2)
    raw=b"".join([col(x*2,True),col(y*2,True),col(W*10),col(D*10),col(A[:,10]*20,True),col(A[:,11]*20),col(A[:,12]*20),col((A[:,13]-A[:,12])*20),one(np.round(A[:,9]/math.pi*256).astype(int)&255),one(np.where(np.abs(A[:,1]+.5)<64,A[:,1]+64,255)),one(np.where(np.abs(A[:,2]+.5)<64,A[:,2]+64,255)),one(A[:,14]),one(mine),seed[mine].tobytes()]); pack("houses-4.bin",raw); index(houses=len(A),sectors=S)
if __name__=="__main__":
    t=time.time(); what=sys.argv[1]
    if what=="fetch": f=fetch(sys.argv[2]); print(f.name,f.stat().st_size//1000,"kB",round(time.time()-t,1),"s")
    if what=="photo":
        for n in PHOTOS: a=photo(n); print(n,a.shape,a.mean((0,1)).round(),round(time.time()-t,1),"s",flush=True)
    if what=="ground": ground(); print(round(time.time()-t,1),"s")
    if what=="colour": ground_photo(); print(round(time.time()-t,1),"s")
    if what=="houses": houses(); print(round(time.time()-t,1),"s")
    if what=="ways": ways(); print(round(time.time()-t,1),"s")
    if what=="canopy": canopy(); print(round(time.time()-t,1),"s")
    if what=="lidar": lidar("dsm")
