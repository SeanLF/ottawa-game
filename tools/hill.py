import base64,json,pathlib
import cv2,numpy as np
from scipy import ndimage as nd
from skimage.restoration import inpaint_biharmonic

PLAN=json.loads((pathlib.Path(__file__).parent/"hill.json").read_text())
X0,Y0,X1,Y1,STEP,CELL=-512.,256.,128.,768.,.25,128
W,H=int((X1-X0)/STEP),int((Y1-Y0)/STEP)
PNG="data:image/png;base64,"
FLAT=(112,116,118)

def game(points):
    p=PLAN["photo"]; return np.array(points,float)/[p["per_metre"],-p["per_metre"]]+[p["x"],p["y"]]
def pixels(points): return np.round((game(points)-[X0,Y0])/STEP*16).astype(np.int32)
def areas(shapes):
    m=np.zeros((H,W),np.uint8)
    for s in shapes: cv2.fillPoly(m,[pixels(s)],1,shift=4)
    return m>0
def lines(rows):
    m=np.zeros((H,W),np.uint8)
    for row in rows: cv2.polylines(m,[pixels(row["at"])],False,1,int(round(row["width"]/STEP)),shift=4)
    return m>0
def layers():
    whole=areas([PLAN["lawns_and_drives"]]); island=areas(PLAN["lawn_islands"])
    road=(areas(PLAN["drive_areas"])|lines(PLAN["drive_lines"]))&~island&whole
    walk=(areas(PLAN["walk_areas"])|lines(PLAN["walks"]))&~island&~road&whole
    return whole,road,walk,whole&~road&~walk
def signed(m):
    far=lambda a: cv2.distanceTransform(a.astype(np.uint8),cv2.DIST_L2,5)
    return cv2.resize((far(m)-far(~m))*STEP,(W//2,H//2),interpolation=cv2.INTER_AREA)

def smoothed(ground,solid,works):
    """Heights on the 2 m grid: the works ground filled from its rim and from the sound feet of the buildings."""
    near=nd.binary_dilation(solid,iterations=1)
    parts,count=nd.label(solid,np.ones((3,3))); foot=np.zeros(ground.shape,bool); low=ground<79.5
    for k in range(1,count+1):
        mine=parts==k; ring=nd.binary_dilation(mine,iterations=2)&~solid&~low
        if ring.sum()<20: continue
        a,b=np.percentile(ground[ring],(10,95)); foot|=ring&nd.binary_dilation(mine,iterations=2)&(ground>=a-.3)&(ground<=b)
    unknown=works&~(foot&~solid)&~nd.binary_dilation(low,iterations=3)
    unknown|=works&near&solid&~nd.binary_dilation(low,iterations=3)
    out=inpaint_biharmonic(np.nan_to_num(ground,nan=80.).astype(float),unknown)
    return np.where(unknown,out,ground).astype("f4"),foot&works

def image(text): return cv2.imdecode(np.frombuffer(base64.b64decode(text.split(",")[-1]),np.uint8),cv2.IMREAD_UNCHANGED)
def url(a): return PNG+base64.b64encode(cv2.imencode(".png",a)[1]).decode()
def code(d,scale): return np.clip(np.round(128+d*scale),0,255).astype(np.uint8)

def lay(blocks):
    keys=[(i,j) for i in range(int(X0//CELL),int(X1//CELL)) for j in range(int(Y0//CELL),int(Y1//CELL)) if blocks(i,j)]
    nx,ny=int((X1-X0)/2)+1,int((Y1-Y0)/2)+1
    ground=np.full((ny,nx),np.nan,"f4"); solid=np.zeros((ny,nx),bool)
    fine=np.zeros((int(Y1-Y0),int(X1-X0)),bool)
    corner=lambda i,j: (int((j*CELL-Y0)/2),int((i*CELL-X0)/2))
    for i,j in keys:
        r,c=corner(i,j); ground[r:r+65,c:c+65]=blocks(i,j)["ground"]
        fine[r*2:r*2+CELL,c*2:c*2+CELL]=blocks(i,j)["solid"]>0
    solid[:-1,:-1]=fine[::2,::2]|fine[1::2,::2]|fine[::2,1::2]|fine[1::2,1::2]
    works=areas([PLAN["works"]])[::8,::8]; works=np.pad(works,((0,1),(0,1)))&np.isfinite(ground)
    made,foot=smoothed(ground,solid,works)
    feet=np.abs(made-ground)[foot]
    whole,road,walk,lawn=layers()
    inside,road_d,walk_d,lawn_d=(signed(m) for m in (whole,road,walk,lawn))
    taken=cv2.dilate((road|walk).astype(np.uint8),np.ones((9,9),np.uint8))>0
    clear=taken|areas([PLAN["works"]])
    at=lambda m,x,y: m[np.clip(((y-Y0)/STEP).astype(int),0,H-1),np.clip(((x-X0)/STEP).astype(int),0,W-1)]
    for i,j in keys:
        b=blocks(i,j); d=dict(b["d"]); r,c=corner(i,j); was=b["ground"]; now=made[r:r+65,c:c+65].copy()
        b["was"]=was
        if not np.array_equal(was,now,equal_nan=True): d["ground"]=base64.b64encode(now.astype("<f4").tobytes()).decode(); b["ground"]=now
        u,v=int((i*CELL-X0)*2),int((j*CELL-Y0)*2); cut=np.s_[v:v+256,u:u+256]; here=inside[cut]>0
        if here.any():
            mask,drive,pave=image(d["mask"]),image(d["drive"]),image(d["pave"])
            mask[...,2][here]=0
            drive[...,2][here]=code(road_d[cut],32)[here]; drive[...,1][here]=code(lawn_d[cut],16)[here]; drive[...,0][here]=0
            (pave if pave.ndim==2 else pave[...,0])[here]=code(walk_d[cut],64)[here]
            d["mask"],d["drive"],d["pave"]=url(mask),url(drive),url(pave)
            b["off"]={"road":(drive[...,2]-128.)/16,"way":(mask[...,2]-128.)/16,"wet":(mask[...,0]-128.)/16,"pave":((pave if pave.ndim==2 else pave[...,0])-128.)/64}
        for name,size,unit in (("shrubs",9,512),("scatter",3,2)):
            raw=np.frombuffer(base64.b64decode(d.get(name) or ""),np.uint8).reshape(-1,size)
            if not len(raw): continue
            xy=raw[:,:4].copy().view("<u2") if size==9 else raw[:,:2].astype(float)
            x,y=i*CELL+xy[:,0]/unit,j*CELL+xy[:,1]/unit
            keep=~at(clear,x,y)
            if not keep.all(): d[name]=base64.b64encode(raw[keep].tobytes()).decode()
        things=np.frombuffer(base64.b64decode(d.get("things") or ""),"<f4").reshape(-1,7).copy()
        if len(things):
            x,y=things[:,0].astype(float),things[:,1].astype(float); keep=~at(road,x,y)
            u2,v2=np.clip((x-i*CELL)/2,0,63.999),np.clip((y-j*CELL)/2,0,63.999); a,k=u2.astype(int),v2.astype(int); s,t=u2-a,v2-k
            on=lambda g: (g[k,a]*(1-s)+g[k,a+1]*s)*(1-t)+(g[k+1,a]*(1-s)+g[k+1,a+1]*s)*t
            shift=on(now)-on(was); moved=np.abs(shift)>.01
            if moved.any() or not keep.all():
                things[moved,2]+=shift[moved].astype("f4"); d["things"]=base64.b64encode(things[keep].astype("<f4").tobytes()).decode()
        b["new"]=d; b["air"]=None
        name=f"a_{i}_{j}.jpg"; photo=blocks.first/name if (blocks.first/name).exists() else blocks.home/name
        if here.any() and photo.exists():
            a=cv2.imread(str(photo)); side=a.shape[0]
            bare=cv2.resize(((inside[cut]>0)&~(b["solid"].repeat(2,0).repeat(2,1)>0)).astype(np.uint8)[::-1],(side,side),interpolation=cv2.INTER_NEAREST)>0
            if bare.any(): a[bare]=FLAT; b["air"]=cv2.imencode(".jpg",a,[cv2.IMWRITE_JPEG_QUALITY,88])[1].tobytes()
    note={"ground_nodes_changed":int((np.abs(made-ground)>.02).sum()),"most_raised":float(np.nanmax(made-ground)),"most_lowered":float(np.nanmin(made-ground)),"sound_feet":int(foot.sum()),"sound_feet_most_off":float(feet.max(initial=0))}
    return keys,whole,note
