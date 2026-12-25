import numpy as np,shapely
from made import *
from made import _mesh
from shapes_today import BLACK,IRON,ASH,CEDAR,DARKWOOD,FLAT
from shapes_more import GALV,foot
LONG=2.4; HALF=LONG/2; GREEN,LIME,RED,YELLOW="#2f4438","#b9ad97","#a8141c","#e0a81c"
def near(w,h,soft): return shapely.box(-w/2,-h/2,w/2,h/2).buffer(-soft).buffer(soft,4)
def print_on(m,w,h,at,colour,turn=None,span=1.):
    q=np.array([[-w/2,-h/2,0],[w/2,-h/2,0],[w/2,h/2,0],[-w/2,h/2,0]]); t=np.eye(3) if turn is None else turn; v=np.zeros((4,14)); v[:,:3]=q@t.T+np.asarray(at); v[:,3:6]=t@np.array([0,0,1.]); v[:,6]=1; v[:,11:]=1; v[:,_mesh.TINT]=_mesh.linear(colour); v[:,_mesh.UV]=np.array([[.5-span/2,0],[.5+span/2,0],[.5+span/2,1],[.5-span/2,1.]]); m.put(PRINT,v,np.array([[0,1,2],[0,2,3]]))
def post(m,h,r=.045,colour=CEDAR,slot=WOOD,x=-HALF): slab(m,slot,(x-r,-.35,-r),(x+r,h,r),colour,.006); slab(m,slot,(x-r-.012,h,-r-.012),(x+r+.012,h+.03,r+.012),colour,.006)
def fence_board():
    m=Mesh(); dice=np.random.default_rng(3); n=17; w=LONG/n; tops=1.72+dice.normal(0,.006,n); [post(m,1.8,x=x) for x in(-HALF,HALF)]
    blocks(m,WOOD,np.c_[np.full(n,w-.008),tops+.12,np.full(n,.02)],np.c_[-HALF+w*(np.arange(n)+.5),(tops-.12)/2+.02,np.full(n,.032)],varied(dice,CEDAR,n,.09),0.)
    for y in(.32,1.42): slab(m,WOOD,(-HALF,y,-.018),(HALF,y+.085,.02),CEDAR,0.)
    return ground_light(m,.72,.25)
def fence_slat():
    m=Mesh(); dice=np.random.default_rng(4); [post(m,1.62,colour=DARKWOOD,x=x) for x in(-HALF,HALF)]; n=12; y=.12+np.arange(n)*.125
    blocks(m,WOOD,(LONG-.02,.1,.022),np.c_[np.zeros(n),y+.05,np.full(n,.04)],varied(dice,ASH,n,.08),0.); return ground_light(m,.75,.2)
def fence_low():
    m=Mesh(); dice=np.random.default_rng(6); [post(m,1.0,.04,x=x) for x in(-HALF,HALF)]; n=15; w=LONG/n; x=-HALF+w*(np.arange(n)+.5); white=varied(dice,"#ded8ca",n,.03)
    for k in range(n): sawn(m,"painted_wood",shapely.Polygon([(-.036,0),(.036,0),(.036,.8),(0,.86),(-.036,.8)]),.018,white[k],(x[k],.07,.03),None,0.)
    for y in(.22,.68): slab(m,"painted_wood",(-HALF,y,-.015),(HALF,y+.06,.02),"#d8d2c4",0.)
    return ground_light(m,.75,.2)
def fence_bars():
    m=Mesh(); n=19
    for e in(-HALF,HALF): slab(m,PAINT,(e-.025,-.3,-.025),(e+.025,1.24,.025),BLACK,.004); lathe(m,PAINT,[(.03,1.24),(.034,1.26),(.0005,1.3)],BLACK,8,(e,0,0))
    x=-HALF+LONG/n*(np.arange(n)+.5)
    blocks(m,PAINT,(.014,1.14,.014),np.c_[x,np.full(n,.63),np.zeros(n)],BLACK,0.)
    for y in(.14,1.08): slab(m,PAINT,(-HALF,y,-.014),(HALF,y+.032,.014),BLACK,0.)
    return m
def fence_mesh(): return mesh(.12,.0035)
def mesh(gap,thick,plain_=False):
    m=Mesh(); H=1.5; [(tube(m,PAINT,[(e,-.3,0),(e,H+.05,0)],.026,GREEN,8),lathe(m,PAINT,[(.03,H+.05),(.0005,H+.085)],GREEN,8,(e,0,0))) for e in(-HALF,HALF)]; tube(m,PAINT,[(-HALF,H,0),(HALF,H,0)],.019,GREEN,6); box=shapely.box(-HALF,.05,HALF,H); wires=[]
    for s in(1,-1):
        for c in np.arange(-HALF-H,HALF+H,gap):
            l=shapely.LineString([(c,0),(c+s*H*1.1,H*1.1)]).intersection(box)
            if l.length>.05: wires.append(np.array(l.coords))
    a,b=(np.array([[*w[k],0.] for w in wires]) for k in(0,-1)); d=(b-a)/np.hypot(*(b-a)[:,:2].T)[:,None]; o=np.c_[-d[:,1],d[:,0],d[:,2]]*thick
    for z,e in((1,1),(-1,-1)):
        p=np.stack([a-o*e,b-o*e,b+o*e,a+o*e],1).reshape(-1,3); v=np.zeros((len(p),14)); v[:,:3]=p; v[:,5]=z; v[:,6]=1; v[:,11:]=1; v[:,_mesh.TINT]=_mesh.linear("#4a5d50"); k=np.arange(len(a))[:,None]*4; m.put(PAINT,v,np.concatenate([k+[0,1,2],k+[0,2,3]]))
    return m
def wall_stone():
    m=Mesh(); dice=np.random.default_rng(8); rows=[]; sizes=[]
    for k in range(4):
        x=-HALF
        while x<HALF-.02:
            w=min(HALF-x,.34+.3*dice.random()); w=HALF-x if HALF-x-w<.18 else w
            sizes.append((w-.012,.226,.34+.02*dice.random())); rows.append((x+w/2,k*.235+.0,0)); x+=w
    slab(m,"concrete",(-HALF,-.4,-.165),(HALF,.93,.165),"#8f8676",0.); blocks(m,"concrete",sizes,rows,varied(dice,LIME,len(rows),.09,.03),.014); slab(m,"concrete",(-HALF,.9,-.215),(HALF,.98,.215),"#c6bca8",.014); return ground_light(m,.75,.25)
def gate_bars():
    m=Mesh(); 
    for s in(-1,1):
        slab(m,PAINT,(s*.62-.035,-.3,-.035),(s*.62+.035,1.36,.035),BLACK,.005); lathe(m,PAINT,[(.04,1.36),(.045,1.39),(.0005,1.45)],BLACK,10,(s*.62,0,0))
    n=9; x=np.linspace(.05,1.05,n); t=about([0,1,0],1.25); at=np.array([-.56,0,0])
    blocks(m,PAINT,(.014,1.05,.014),np.c_[x,np.full(n,.65),np.zeros(n)]@t.T+at,BLACK,0.,[t]*n)
    for y in(.16,1.12): blocks(m,PAINT,(1.1,.034,.02),[np.array([.55,y,0])@t.T+at],BLACK,.003,[t])
    return m
def lift_gate():
    m=Mesh(); slab(m,PAINT,(-.17,0,-.15),(.17,1.05,.15),YELLOW,.02); slab(m,PAINT,(-.185,1.05,-.165),(.185,1.09,.165),"#3a3d3f",.01); t=about([0,0,1],1.3); n=8
    for k in range(n): slab_at=np.array([.2+k*.42,0,0]); blocks(m,PAINT,(.42,.09,.045),[slab_at@t.T+[0,.93,.19]],"#e9e6df" if k%2 else RED,0.,[t])
    return m
def plain(m,slot,sizes,at,colours): return blocks(m,slot,sizes,at,colours,0.)
def ends(m,slot,h,r,colour): return plain(m,slot,(2*r,h+.35,2*r),[(e,(h-.35)/2,0) for e in(-HALF,HALF)],colour)
def far_board():
    m=Mesh(); dice=np.random.default_rng(3); n=6; w=LONG/n; ends(m,WOOD,1.83,.045,CEDAR); plain(m,WOOD,(w,1.84,.024),[(-HALF+w*(k+.5),.8,.03) for k in range(n)],varied(dice,CEDAR,n,.06)*.94); return ground_light(m,.72,.25)
def far_slat():
    m=Mesh(); dice=np.random.default_rng(4); ends(m,WOOD,1.65,.045,DARKWOOD); n=4; h=1.5/n; plain(m,WOOD,(LONG-.02,h,.022),[(0,.12+h*(k+.5),.04) for k in range(n)],varied(dice,ASH,n,.05)*.8); return m
def far_low():
    m=Mesh(); ends(m,WOOD,1.02,.04,CEDAR); n=15; w=LONG/n; plain(m,"painted_wood",(.072,.8,.018),[(-HALF+w*(k+.5),.47,.03) for k in range(n)],"#ded8ca"); plain(m,"painted_wood",(LONG,.06,.03),[(0,y,.0) for y in(.25,.71)],"#d8d2c4"); return m
def far_bars():
    m=Mesh(); ends(m,PAINT,1.28,.025,BLACK); n=13; w=LONG/n; plain(m,PAINT,(.017,1.12,.017),[(-HALF+w*(k+.5),.63,0) for k in range(n)],BLACK); plain(m,PAINT,(LONG,.032,.028),[(0,y,0) for y in(.156,1.096)],BLACK); return m
def one(slot,h,thick,colour,y=0,z=0): return lambda: plain(Mesh(),slot,(LONG,h,thick),[(0,y+h/2,z)],colour)
def dot_bars():
    m=Mesh(); ends(m,PAINT,1.28,.03,BLACK); n=6; w=LONG/n; plain(m,PAINT,(.03,1.,.02),[(-HALF+w*(k+.5),.63,0) for k in range(n)],BLACK); return plain(m,PAINT,(LONG,.04,.028),[(0,y,0) for y in(.156,1.096)],BLACK)
def dot_mesh():
    m=Mesh(); ends(m,PAINT,1.55,.03,GREEN); return plain(m,PAINT,(LONG,.05,.03),[(0,y,0) for y in(.08,1.5)],GREEN)
def far_mesh(): return mesh(.3,.0065,True)
def far_stone():
    m=Mesh(); dice=np.random.default_rng(8); plain(m,"concrete",(LONG/4,.46,.34),[(-HALF+LONG/4*(k+.5),.21+.46*q,0) for k in range(4) for q in(0,1)],varied(dice,LIME,8,.06)*.95); plain(m,"concrete",(LONG,.6,.33),[(0,-.2,0)],"#8f8676"); plain(m,"concrete",(LONG,.08,.43),[(0,.94,0)],"#c6bca8"); return m
def plate(m,shape,thick,colour,at):
    f=Mesh(); sawn(f,PRINT,shape,thick,colour,at,None,0.)
    for v,t in f.slots[PRINT]: v[:,_mesh.UV]=0; m.put(PRINT,v,t)
def octagon(r): a=np.arange(8)*np.pi/4+np.pi/8; return shapely.Polygon(np.c_[np.cos(a),np.sin(a)]*r)
def road_post(m,h): tube(m,PAINT,[(0,-.2,0),(0,h,0)],.029,GALV,10); foot(m)
def stop_sign():
    m=Mesh(); road_post(m,2.72); y=2.42; r=.305/np.cos(np.pi/8); plate(m,octagon(r),.004,"#e9e6df",(0,y,.034)); plate(m,octagon(r*.94),.003,RED,(0,y,.0375)); sawn(m,PAINT,octagon(r),.003,"#a7adae",(0,y,.0305),None,0.); print_on(m,.52,.37,(0,y-.01,.0396),RED,span=.42); return m
def yield_sign():
    m=Mesh(); road_post(m,2.62); y=2.38; t=lambda s: shapely.Polygon([(-.38*s,.22*s),(.38*s,.22*s),(0,-.44*s)]).buffer(-.03*s).buffer(.03*s,3); plate(m,t(1.),.004,RED,(0,y,.034)); plate(m,t(.62),.003,"#ece9e2",(0,y,.0375)); sawn(m,PAINT,t(1.),.003,"#a7adae",(0,y,.0305),None,0.); return m
def grit_box():
    m=Mesh(); G="#2e5a41"; p=shapely.Polygon([(-.34,.06),(.34,.06),(.4,.62),(-.4,.8)]); sawn(m,PAINT,p,1.1,G,(0,0,0),about([0,1,0],-np.pi/2),.02); t=about([1,0,0],np.arctan2(.18,.8)); blocks(m,PAINT,(1.18,.05,.88),[(0,.735,-.0)],"#264b36",.018,[t]); slab(m,PAINT,(-.5,0,-.3),(-.36,.07,.3),"#3a3d3f",.008); slab(m,PAINT,(.36,0,-.3),(.5,.07,.3),"#3a3d3f",.008); slab(m,PAINT,(-.09,.6,.385),(.09,.64,.42),"#3a3d3f",.008); return ground_light(m,.75,.2)
def phone_post():
    m=Mesh(); B="#2b4a6b"; slab(m,PAINT,(-.06,0,-.1),(.06,1.1,-.02),"#5b6265",.01); slab(m,PAINT,(-.17,1.02,-.12),(.17,1.62,.02),"#4a5053",.015); slab(m,PAINT,(-.36,1.0,-.14),(-.33,2.02,.34),B,.008); slab(m,PAINT,(.33,1.0,-.14),(.36,2.02,.34),B,.008); slab(m,PAINT,(-.36,1.96,-.14),(.36,2.1,.36),B,.02); slab(m,PAINT,(-.33,1.0,-.14),(.33,1.98,-.12),"#8b959b",.004)
    slab(m,PAINT,(-.05,1.2,.02),(.12,1.4,.03),"#c8cbca",.003); tube(m,PAINT,bent([(-.115,1.3,.035),(-.115,1.42,.06),(-.115,1.54,.035)],6),.02,"#17191a",8); tube(m,PAINT,bent([(-.115,1.3,.035),(-.13,1.1,.09),(-.02,1.08,.06),(.0,1.2,.03)],8),.006,"#17191a",6); return m
def wood_pole():
    m=Mesh(); lathe(m,WOOD,[(.165,-.3),(.16,0),(.15,2.),(.115,10.4),(.0005,10.42)],"#6b5744",12); slab(m,WOOD,(-1.15,9.55,.1),(1.15,9.67,.2),"#6b5744",.006)
    for x in(-1.05,-.45,.45,1.05): lathe(m,PAINT,[(.018,9.67),(.018,9.72),(.045,9.73),(.05,9.79),(.03,9.85),(.0005,9.87)],"#7d6a5c",10,(x,0,.15))
    lathe(m,PAINT,[(.0005,7.7),(.21,7.72),(.21,8.45),(.17,8.5),(.0005,8.52)],"#8d9496",16,(0,0,.36)); return m
def container():
    m=Mesh(); G="#355f4d"; p=shapely.Polygon([(-.6,.14),(.55,.14),(.75,.95),(.62,1.28),(-.6,1.42)]); sawn(m,PAINT,p,1.85,G,(0,0,0),about([0,1,0],-np.pi/2),.015); 
    for x in np.linspace(-.75,.75,5): slab(m,PAINT,(x-.03,.25,-.625),(x+.03,1.3,-.595),G,.004)
    t=about([1,0,0],np.arctan2(.14,1.22)); blocks(m,PAINT,(.9,.035,1.24),[(-.47,1.37,-.01),(.47,1.37,-.01)],"#24302b",.01,[t,t])
    for x in(-1.0,1.0): slab(m,PAINT,(x-.075,.82,-.3),(x+.075,.96,.4),"#2c4f40",.01)
    for x in(-.75,.75):
        for z in(-.45,.4): tube(m,PAINT,[(x-.03,.075,z),(x+.03,.075,z)],.075,"#1c1f20",12)
    return ground_light(m,.7,.3)
def speed_board():
    m=Mesh(); tube(m,PAINT,[(0,-.2,0),(0,3.1,0)],.04,GALV,10); foot(m,r=.045); slab(m,PAINT,(-.33,2.05,.03),(.33,2.95,.12),"#23282a",.012); plate(m,shapely.box(-.29,-.125,.29,.125),.006,"#ece9e2",(0,2.785,.123)); print_on(m,.56,.22,(0,2.785,.128),"#ece9e2",span=.86); slab(m,"concrete",(-.26,2.1,.12),(.26,2.6,.124),"#111416",.002); slab(m,PAINT,(-.36,3.1,-.24),(.36,3.12,.16),"#1f2f45",.004); return m
def light_mast():
    m=Mesh(); lathe(m,PAINT,[(.24,0),(.24,.03),(.15,.05),(.14,.4),(.075,14.5),(.0005,14.52)],"#8d9496",14); slab(m,PAINT,(-1.1,14.0,-.05),(1.1,14.1,.05),"#8d9496",.008); t=about([1,0,0],.7); blocks(m,PAINT,(.42,.3,.12),[(x,14.28,.08) for x in(-.85,-.28,.28,.85)],"#5b6265",.02,[t]*4); return m
def ad_column():
    m=Mesh(); D="#2d4038"; lathe(m,PAINT,[(.66,0),(.66,.14),(.6,.2),(.58,.28)],D,28); lathe(m,PAINT,[(.56,.28),(.56,2.55)],"#d8cfbd",28); lathe(m,PAINT,[(.58,2.55),(.66,2.6),(.7,2.72),(.6,2.8),(.42,3.05),(.12,3.2),(.05,3.3),(.0005,3.42)],D,28)
    for k,(a,c,y,h,w) in enumerate(((.2,"#a7553f",.75,1.3,.8),(1.7,"#5f7f8c",.7,1.5,.9),(3.1,"#c79a4a",.85,1.2,.75),(4.6,"#6d8560",.72,1.4,.85))):
        b=np.linspace(a-w/2,a+w/2,8); skin(m,PAINT,np.stack([np.stack([np.sin(b)*.567,np.full(8,y+q),np.cos(b)*.567],1) for q in(0,h)]),c); b=b[1:-1]; skin(m,PAINT,np.stack([np.stack([np.sin(b)*.571,np.full(6,y+q),np.cos(b)*.571],1) for q in(h*.62,h*.78)]),"#efe8d8")
    return ground_light(m,.75,.3)
def street_clock():
    m=Mesh(); lathe(m,PAINT,[(.22,0),(.22,.1),(.16,.16),(.13,.5),(.09,.58),(.06,.7),(.052,2.75),(.08,2.8),(.1,2.86),(.05,2.92)],"#22302b",18); slab(m,PAINT,(-.36,2.9,-.36),(.36,3.6,.36),"#22302b",.05); lathe(m,PAINT,[(.4,3.6),(.3,3.7),(.1,3.82),(.03,3.95),(.0005,4.0)],"#22302b",18)
    for k in range(4):
        t=about([0,1,0],k*np.pi/2); disc=lambda r,d,c: lathe(m,PAINT,[(r,0),(r,.004),(.0005,.005)],c,26,tuple(np.array([0,3.25,.36+d])@t.T),t@about([1,0,0],np.pi/2)); disc(.29,0,"#efe9da")
        for a,l,w in((-.95,.17,.024),(1.05,.24,.016)): q=t@about([0,0,1],a); blocks(m,PAINT,(w,l,.006),[t@np.array([0,3.25,.372])+q@np.array([0,l/2,0])],"#17191a",0.,[q])
        for a in np.arange(12)*np.pi/6: q=t@about([0,0,1],a); blocks(m,PAINT,(.012,.035,.004),[t@np.array([0,3.25,.367])+q@np.array([0,.255,0])],"#17191a",0.,[q])
    return m
def call_post():
    m=Mesh(); B="#244a78"; lathe(m,PAINT,[(.13,0),(.13,.03),(.095,.05),(.095,2.5),(.1,2.52)],B,18); lathe(m,GLOW,[(.07,2.52),(.075,2.6),(.06,2.68),(.0005,2.71)],"#8fb4e0",14); slab(m,PAINT,(-.075,1.05,.07),(.075,1.45,.11),"#d8dad6",.008); lathe(m,PAINT,[(.03,0),(.03,.015),(.0005,.02)],RED,14,(0,1.17,.11),about([1,0,0],np.pi/2)); return m
def rock(seed,size,colour="#b0a99c"):
    m=Mesh(); dice=np.random.default_rng(seed); v,f=solid(4); r=np.ones(len(v))
    for _ in range(11): d=unit(dice.normal(size=3)); r=-np.logaddexp(-r*26,-(.7+.26*dice.random())/np.maximum(v@d,1e-2)*26)/26
    for q in(3.,7.): d=dice.normal(size=(3,3)); r*=1+.05/q*3*np.sin((v@d)*q+dice.random(3)*6).sum(1)/3
    p=v*r[:,None]*np.array(size)/2; p[:,1]+=size[1]*.36; t=p[f]; flat_=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]); up=np.zeros_like(p); [np.add.at(up,f[:,k],flat_) for k in range(3)]; up=unit(up); q=np.zeros((len(p),14)); q[:,:3]=p; q[:,3:6]=up; q[:,6]=1; q[:,11:]=1; tone=_mesh.linear(colour)*(1+.10*np.sin(v@dice.normal(size=3)*4)[:,None]+.05*dice.normal(size=(len(v),1))); q[:,_mesh.TINT]=np.clip(tone,0,1); m.put("concrete",q,f); return ground_light(m,.6,.22)
def solid(times):
    a=(1+5**.5)/2; v=[(-1,a,0),(1,a,0),(-1,-a,0),(1,-a,0),(0,-1,a),(0,1,a),(0,-1,-a),(0,1,-a),(a,0,-1),(a,0,1),(-a,0,-1),(-a,0,1)]; f=[(0,11,5),(0,5,1),(0,1,7),(0,7,10),(0,10,11),(1,5,9),(5,11,4),(11,10,2),(10,7,6),(7,1,8),(3,9,4),(3,4,2),(3,2,6),(3,6,8),(3,8,9),(4,9,5),(2,4,11),(6,2,10),(8,6,7),(9,8,1)]; v=[np.array(q)/np.hypot(1,a) for q in v]
    for _ in range(times-1):
        mid={}; new=[]
        def half(i,j):
            k=(min(i,j),max(i,j))
            if k not in mid: mid[k]=len(v); q=v[i]+v[j]; v.append(q/np.linalg.norm(q))
            return mid[k]
        for i,j,k in f: a_,b_,c_=half(i,j),half(j,k),half(k,i); new+=[(i,a_,c_),(j,b_,a_),(k,c_,b_),(a_,b_,c_)]
        f=new
    return np.array(v),np.array(f)
def timber_post():
    m=Mesh(); slab(m,WOOD,(-.085,-.3,-.085),(.085,.86,.085),CEDAR,.014); slab(m,WOOD,(-.088,.72,-.088),(.088,.745,.088),DARKWOOD,.002); return ground_light(m,.7,.2)
def planter_fir():
    m=Mesh(); dice=np.random.default_rng(12); W,D,H=1.3,.56,.56; n=5
    for z in(-1,1): blocks(m,WOOD,(W,.1,.03),[(0,.06+k*.108,z*(D/2-.015)) for k in range(n)],varied(dice,CEDAR,n,.07),.005)
    for x in(-1,1): blocks(m,WOOD,(.03,.1,D-.06),[(x*(W/2-.015),.06+k*.108,0) for k in range(n)],varied(dice,CEDAR,n,.07),.005)
    slab(m,"concrete",(-W/2+.03,.46,-D/2+.03),(W/2-.03,.5,D/2-.03),"#4a3a2c",0.)
    for x,h in((-.38,.72),(.0,1.05),(.4,.66)):
        for k in range(5): r=(.27-.045*k)*(h/.9); y=.5+h*k/5.4; lathe(m,LEAF,[(r,y),(r*.55,y+h*.13),(.012,y+h*.27)],varied(dice,"#31513a",1,.1)[0],9,(x+dice.normal(0,.01),0,dice.normal(0,.02)),None,lambda a,s=k: 1+.16*np.cos(a*5+s))
    return m
def pieces():
    return {f.__name__:f for f in(fence_board,fence_slat,fence_low,fence_bars,fence_mesh,wall_stone,gate_bars,lift_gate,stop_sign,yield_sign,grit_box,phone_post,wood_pole,container,speed_board,light_mast,ad_column,street_clock,call_post,timber_post,planter_fir)}|{"boulder_a":lambda: rock(21,(1.25,.8,.95)),"boulder_b":lambda: rock(34,(.85,.6,.75),"#a59d90")}|{f"{a}__far":b for a,b in(("fence_board",far_board),("fence_slat",far_slat),("fence_low",far_low),("fence_bars",far_bars),("fence_mesh",far_mesh),("wall_stone",far_stone))}|{f"{a}__speck":b for a,b in(("fence_board",one(WOOD,2.08,.03,CEDAR,-.35,.03)),("fence_slat",one(WOOD,1.5,.022,ASH,.12,.04)),("fence_low",one("painted_wood",.78,.018,"#cfc8ba",.08,.03)),("fence_bars",dot_bars),("fence_mesh",dot_mesh),("wall_stone",one("concrete",1.38,.35,LIME,-.4)))}
