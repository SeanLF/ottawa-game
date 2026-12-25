import numpy as np,shapely
from made import *
from made import _mesh
from shapes_today import BLACK,IRON,ASH,CEDAR,DARKWOOD,FLAT,slats,bolts,planter
GALV="#8d9496"
def foot(m,x=0.,z=0.,r=.03,colour=GALV): lathe(m,PAINT,[(r*2.4,0),(r*2.4,.012),(r*1.3,.018),(r*1.15,.04)],colour,14,(x,0,z))
def sign(m,w,h,at,colour,slot=PAINT,thick=.004,soft=.012,turn=None): sawn(m,slot,shapely.box(-w/2,-h/2,w/2,h/2).buffer(-soft).buffer(soft,4),thick,colour,at,turn,.001)
def board():
    m=Mesh(); 
    for x in(-.62,.62): slab(m,WOOD,(x-.045,0,-.045),(x+.045,1.95,.045),CEDAR,.008)
    slab(m,PAINT,(-.575,.78,-.022),(.575,1.72,.022),"#2f3a36",.006); slab(m,PAINT,(-.52,.83,.021),(.52,1.67,.026),"#ece7d8",.002)
    slab(m,PAINT,(-.47,1.53,.0255),(.2,1.6,.0275),"#37524a",.001); slab(m,PAINT,(-.47,1.0,.0255),(.02,1.45,.0275),"#8fa98c",.001); slab(m,PAINT,(-.4,1.05,.027),(-.2,1.3,.0285),"#c9b27a",.001); slab(m,PAINT,(-.16,1.12,.027),(-.03,1.4,.0285),"#7d98a8",.001)
    for k in range(9): slab(m,PAINT,(.08,1.42-k*.052,.0255),(.46-(k%3)*.05,1.432-k*.052,.0272),"#5b625f",.0005)
    blocks(m,WOOD,(1.5,.03,.2),[(0,2.02,.07),(0,2.02,-.07)],DARKWOOD,.005,[about([1,0,0],.32),about([1,0,0],-.32)]); return m
def guidepost():
    m=Mesh(); slab(m,WOOD,(-.05,0,-.05),(.05,2.35,.05),CEDAR,.01); lathe(m,PAINT,[(.055,2.35),(.055,2.37),(.0005,2.4)],"#37524a",12)
    for k,(y,a) in enumerate(((2.16,.2),(1.98,1.75),(1.8,-1.2))):
        t=about([0,1,0],a); p=shapely.Polygon([(.05,-.065),(.62,-.065),(.71,0),(.62,.065),(.05,.065)]); sawn(m,WOOD,p,.026,ASH,(0,y,0),t,.004)
        for s in(1,-1): sawn(m,PAINT,shapely.box(.14,-.02,.54-.07*k,.02),.003,"#37524a",tuple(np.array([0,y,0])+t@np.array([0,0,s*.0145])),t,.0005)
    return m
def lettered(m,w,h,at,turn=None,flip=False):
    q=np.array([[-w/2,-h/2,0],[w/2,-h/2,0],[w/2,h/2,0],[-w/2,h/2,0]]); t=np.eye(3) if turn is None else turn; v=np.zeros((4,14)); v[:,:3]=q@t.T+np.asarray(at); v[:,3:6]=t@np.array([0,0,1.]); v[:,6]=1; v[:,11:]=1; uv=np.array([[0,0],[1,0],[1,1],[0,1.]]); v[:,_mesh.UV]=uv; m.put(PRINT,v,np.array([[0,1,2],[0,2,3]])); return m
def sign_post():
    m=Mesh(); tube(m,PAINT,[(0,0,0),(0,2.6,0)],.028,GALV,12); foot(m); lathe(m,PAINT,[(.034,2.54),(.034,2.98),(.0005,2.99)],GALV,12); return m
def street_blade():
    m=Mesh(); B="#1c3f6b"; sawn(m,PAINT,shapely.box(.035,-.085,.99,.085).buffer(-.015).buffer(.015,4),.006,B,(0,0,0),None,.001)
    lettered(m,.93,.145,(.5125,0,.0045)); lettered(m,.93,.145,(.5125,0,-.0045),about([0,1,0],np.pi)); return m
def flagpole():
    m=Mesh(); lathe(m,PAINT,[(.17,0),(.17,.03),(.1,.05),(.085,.18),(.062,.2),(.058,2.5),(.036,8.9),(.03,9.0)],"#e4e4df",18); lathe(m,PAINT,[(.012,9.0),(.055,9.03),(.07,9.09),(.055,9.15),(.0005,9.17)],"#b8923a",14); return m
def flag():
    m=Mesh(); L,H=1.8,.9; u=np.r_[np.linspace(0,.25,8),np.linspace(.25,.75,15)[1:],np.linspace(.75,1,8)[1:]]; v=np.linspace(0,1,11); U,V=np.meshgrid(u,v,indexing="ij"); wave=.12*np.sin(U*9+V*1.2)*U+.05*np.sin(U*17-V*2)*U; X=.045+U*L*.965; Y=8.85-(1-V)*H-.10*U**1.6-.02*np.sin(U*8)*U; P=np.stack([X,Y,wave],-1)
    leaf=shapely.Polygon([(0,.42),(-.06,.31),(-.13,.35),(-.10,.14),(-.2,.25),(-.22,.19),(-.34,.21),(-.29,.09),(-.34,.05),(-.15,-.1),(-.17,-.17),(-.015,-.15),(-.015,-.34),(.015,-.34),(.015,-.15),(.17,-.17),(.15,-.1),(.34,.05),(.29,.09),(.34,.21),(.22,.19),(.2,.25),(.1,.14),(.13,.35),(.06,.31)])
    for lo,hi,c in((0,8,"#c8161d"),(7,22,"#f2f0ea"),(21,29,"#c8161d")): skin(m,CLOTH,P[lo:hi],c)
    c=[]
    for s in(1,-1):
        pts=np.array(shapely.segmentize(leaf,.05).exterior.coords)*.95; tri=shapely.constrained_delaunay_triangles(shapely.Polygon(pts)).geoms
        for t in tri:
            q=np.array(t.exterior.coords)[:3]; uu=.5+q[:,0]*H/L; vv=.5+q[:,1]*.98; w=.12*np.sin(uu*9+vv*1.2)*uu+.05*np.sin(uu*17-vv*2)*uu+s*.004; R=np.stack([.045+uu*L*.965,8.85-(1-vv)*H-.10*uu**1.6-.02*np.sin(uu*8)*uu,w],1); c.append(R if s>0 else R[::-1])
    c=np.array(c); n=unit(np.cross(c[:,1]-c[:,0],c[:,2]-c[:,0])); r=np.zeros((len(c)*3,14)); r[:,:3]=c.reshape(-1,3); r[:,3:6]=np.repeat(n,3,0); r[:,6]=1; r[:,11:]=paint(CLOTH,"#c8161d"); m.put(CLOTH,r,np.arange(len(r)).reshape(-1,3)); return m
def drinking():
    m=Mesh(); G="#3d5a52"; lathe(m,PAINT,[(.17,0),(.17,.025),(.1,.05),(.085,.12),(.08,.78),(.12,.84),(.12,.86)],G,20); lathe(m,PAINT,[(.05,.84),(.16,.88),(.19,.93),(.185,.945),(.15,.91),(.02,.885),(.0005,.884)],"#c6cbcb",26); tube(m,PAINT,bent([(-.13,.9,0),(-.13,.99,0),(-.09,1.01,0)],4),.011,"#c6cbcb",8); lathe(m,PAINT,[(.022,0),(.022,.012),(.0005,.014)],"#c6cbcb",12,(0,.75,.083),FLAT); return m
def plinth(m,w,h,colour="#9d958a",slot="concrete"): slab(m,slot,(-w/2-.08,0,-w/2-.08),(w/2+.08,.12,w/2+.08),colour,.015); slab(m,slot,(-w/2,.12,-w/2),(w/2,h-.06,w/2),colour,.015); slab(m,slot,(-w/2-.05,h-.06,-w/2-.05),(w/2+.05,h,w/2+.05),colour,.015); k=min(w*.4,.3); slab(m,PAINT,(-k,h-.06-k*.42,w/2-.002),(k,h-.075,w/2+.01),"#4c3b22",.003); lettered(m,k*1.86,k*1.86*.156,(0,h-.0675-k*.21,w/2+.0112))
BRONZE="#5d4a33"; PATINA="#4d6a5c"
def ribbon(m,path,wide,thick,colour,twist=0.):
    p=np.asarray(path,float); t=unit(np.gradient(p,axis=0)); up=np.array([0,0,1.]); side=unit(np.cross(t,up)+1e-9); nor=unit(np.cross(side,t)); a=np.linspace(0,twist,len(p))[:,None]; s=side*np.cos(a)+nor*np.sin(a); n=np.cross(t,s); w=np.broadcast_to(np.asarray(wide,float),(len(p),))[:,None]
    ring=np.stack([p+s*w/2+n*thick/2,p-s*w/2+n*thick/2,p-s*w/2-n*thick/2,p+s*w/2-n*thick/2,p+s*w/2+n*thick/2],1)
    for k in range(4): skin(m,PAINT,ring[:,k:k+2],colour)
    return m
def art_loop():
    m=Mesh(); plinth(m,.9,.55); a=np.linspace(0,2*np.pi,65); p=np.stack([np.sin(a)*.62,1.42+np.sin(a*2)*.28-np.cos(a)*.58,np.cos(a)*.0+np.sin(a*2+.6)*.2],1); tube(m,PAINT,p[:-1],.085,PATINA,14,closed=True); return m
def art_stones():
    m=Mesh(); dice=np.random.default_rng(12); y=0.
    for k,(w,h) in enumerate(((.8,.42),(.62,.36),(.7,.3),(.42,.34),(.3,.24))):
        t=np.linspace(0,1,13); r=np.maximum(.004,(1-np.abs(2*t-1)**2.6)**.5+.28*(t<.04))*w/2; z=t*h; lathe(m,"concrete",list(zip(r,y+z)),varied(dice,"#8f8a80",1,.12)[0],28,(dice.normal(0,.03),0,dice.normal(0,.03))); y+=h*.96
    return m
def art_sail():
    m=Mesh(); plinth(m,.8,.4)
    for k,(h,w,z) in enumerate(((2.1,.7,-.12),(1.6,.55,.08),(1.15,.42,.24))): t=np.linspace(0,1,21); ribbon(m,np.stack([(.18-.5*t**2)*(1 if k%2 else -1)+.05*k,.38+t*h,np.full(21,z)],1),w*(1-t)**.7+.02,.022,(BRONZE,"#75603f",BRONZE)[k])
    return m
def art_figure():
    m=Mesh(); plinth(m,.75,.95); lathe(m,PAINT,[(.27,.95),(.255,1.0),(.2,1.35),(.17,1.75),(.2,1.95),(.235,2.2),(.21,2.36),(.09,2.45),(.06,2.5),(.075,2.56),(.1,2.65),(.085,2.75),(.04,2.8),(.0005,2.81)],BRONZE,22); return m
def art_bust():
    m=Mesh(); plinth(m,.5,1.35); lathe(m,PAINT,[(.1,1.35),(.11,1.38),(.09,1.42),(.23,1.52),(.215,1.62),(.08,1.7),(.065,1.75),(.09,1.82),(.105,1.92),(.085,2.02),(.04,2.07),(.0005,2.08)],BRONZE,22); return m
def plaque():
    m=Mesh(); slab(m,"concrete",(-.42,0,-.26),(.42,.5,.26),"#a39c90",.03); t=about([1,0,0],.0); blocks(m,PAINT,(.62,.015,.38),[(0,.515,0)],"#6d5532",.004); lettered(m,.58,.0905,(0,.5235,0),about([1,0,0],-np.pi/2)); return m
def swing():
    m=Mesh(); T="#c8483a"
    for x in(-1.9,1.9):
        for s in(-1,1): bars(m,WOOD,[(x,2.35,0)],[(x+np.sign(x)*.12,0,s*1.05)],.1,.1,CEDAR,.012,(1,0,0))
    tube(m,PAINT,[(-2.02,2.38,0),(2.02,2.38,0)],.045,"#3d5a52",14)
    for x in(-.95,.95):
        for s in(-1,1): tube(m,PAINT,[(x+s*.22,2.36,0),(x+s*.23,.5,.02)],.008,"#5b6265",6,caps=False)
        q=np.linspace(-1,1,9); skin(m,PAINT,np.stack([np.stack([q*.23,.5-.03*(1-q**2),np.full(9,z)],1) for z in(-.09,.09)]),T); skin(m,PAINT,np.stack([np.stack([q*.23,.485-.03*(1-q**2),np.full(9,z)],1) for z in(.09,-.09)]),T)
    return m
def slide():
    m=Mesh(); Y="#d99a24"
    for x in(-.45,.45):
        for z in(-1.5,-.7): slab(m,WOOD,(x-.05,0,z-.05),(x+.05,2.35 if z<-1 else 2.35,z+.05),CEDAR,.01)
    slab(m,WOOD,(-.5,1.36,-1.55),(.5,1.41,-.65),ASH,.008); blocks(m,WOOD,(.06,.09,.8),[(x,y,-1.1) for x in(-.45,.45) for y in(1.75,2.05)],CEDAR,.008); blocks(m,WOOD,(.8,.05,.09),[(0,k*.27+.27,-1.62-.0*k) for k in range(4)],ASH,.008); blocks(m,WOOD,(1.2,.04,.75),[(0,2.55,-1.37),(0,2.55,-.83)],"#3d5a52",.008,[about([1,0,0],-.5),about([1,0,0],.5)])
    t=np.linspace(0,1,17); y=1.41-1.16*(t**1.0)*1.0+.0*t; y=np.interp(t,[0,.08,.82,1],[1.41,1.38,.33,.3]); z=-.66+t*2.4; q=np.array([-.27,-.27,-.23,0,.23,.27,.27]); up=np.array([.17,.05,.0,-.01,.0,.05,.17]); s=np.stack([np.stack([q,np.full(7,b)+up,np.full(7,c)],1) for b,c in zip(y,z)]); skin(m,PAINT,s,Y); skin(m,PAINT,(s-[0,.018,0])[:,::-1],Y); [slab(m,WOOD,(x-.03,0,1.5),(x+.03,.3,1.56),CEDAR,.004) for x in(-.2,.2)]; return m
def climber():
    m=Mesh(); a=np.arange(6)*np.pi/3; c=["#c8483a","#d99a24","#3f7f8c"]
    for k,b in enumerate(a): bars(m,WOOD,[(np.cos(b)*.25,1.95,np.sin(b)*.25)],[(np.cos(b)*1.25,0,np.sin(b)*1.25)],.09,.09,CEDAR,.012)
    for y,r in((.45,1.03),(.9,.79),(1.35,.56),(1.8,.33)):
        for k in range(6): p,q=(np.array([np.cos(b)*r,y,np.sin(b)*r]) for b in(a[k],a[(k+1)%6])); tube(m,PAINT,[p,q],.019,c[(k+int(y*2))%3],8)
    return m
def springer():
    m=Mesh(); h=np.linspace(0,5*2*np.pi,71); tube(m,PAINT,np.stack([np.cos(h)*.08,.02+h/h[-1]*.33,np.sin(h)*.08],1),.013,"#4b5254",7); body=shapely.Polygon([(-.42,.42),(-.34,.36),(.3,.36),(.44,.5),(.55,.72),(.48,.86),(.36,.84),(.26,.62),(-.2,.58),(-.36,.72),(-.46,.66)]).buffer(-.03).buffer(.03,4)
    for x in(-.09,.09): sawn(m,PAINT,body,.03,"#3f7f8c",(x,0,0),about([0,1,0],-np.pi/2),.006)
    slab(m,WOOD,(-.14,.585,-.2),(.14,.62,.16),ASH,.01); tube(m,PAINT,[(-.22,.7,.3),(.22,.7,.3)],.016,"#d99a24",8); return m
def sandbox():
    m=Mesh(); [slab(m,WOOD,(-1.4,0,z-.09),(1.4,.3,z+.09),CEDAR,.012) for z in(-1.31,1.31)]; [slab(m,WOOD,(x-.09,0,-1.22),(x+.09,.3,1.22),CEDAR,.012) for x in(-1.31,1.31)]; n=15; g=np.linspace(-1.23,1.23,n); X,Z=np.meshgrid(g,g,indexing="ij"); Y=.17+.05*np.sin(X*3.1)*np.cos(Z*2.7)+.03*np.sin(X*7+Z*5); skin(m,PAINT,np.stack([X,Y,Z],-1)[:,::-1],"#cdb98a"); return m
def charger():
    m=Mesh(); slab(m,PAINT,(-.17,0,-.13),(.17,1.5,.13),"#e9ebe7",.03); slab(m,PAINT,(-.172,.0,-.132),(.172,.14,.132),"#3a4043",.01); slab(m,GLASS,(-.11,1.18,.126),(.11,1.36,.133),"#20303a",.003); slab(m,GLOW,(-.11,1.41,.127),(.11,1.425,.133),"#bfe8c9",.002); slab(m,PAINT,(-.05,.82,.125),(.05,.98,.17),"#24292b",.01); tube(m,PAINT,bent([(0,.84,.16),(0,.55,.24),(.12,.4,.2),(.17,.62,.13),(.18,.9,.08)],8),.014,"#24292b",8); return m
def repair():
    m=Mesh(); slab(m,PAINT,(-.09,0,-.06),(.09,1.55,.06),"#2f6f86",.015); slab(m,PAINT,(-.17,0,-.17),(.17,.015,.17),"#2f6f86",.004); tube(m,PAINT,bent([(-.05,1.38,.05),(-.05,1.38,.3),(-.05,1.44,.36)],4),.018,IRON,10); tube(m,PAINT,bent([(.05,1.38,.05),(.05,1.38,.3),(.05,1.44,.36)],4),.018,IRON,10); tube(m,PAINT,[(.13,0,0),(.13,.95,0)],.024,IRON,10); tube(m,PAINT,[(.02,.97,0),(.24,.97,0)],.015,IRON,8); return m
def bookcase():
    m=Mesh(); slab(m,WOOD,(-.045,0,-.045),(.045,1.02,.045),CEDAR,.008); slab(m,TINT,(-.3,1.0,-.2),(.3,1.6,.2),"#ffffff",.012); slab(m,PAINT,(-.25,1.05,.196),(.25,1.55,.206),"#efe6d2",.003); x=-.22; dice=np.random.default_rng(2); C=["#8c2f28","#2f5a6b","#c79a3a","#4b6b34","#d9cdb4","#5d3a46"]
    for row in(1.07,1.31):
        x=-.225
        while x<.2: w=dice.uniform(.02,.045); h=dice.uniform(.15,.21); slab(m,PAINT,(x,row,.2055),(x+w-.004,row+h,.2095),C[dice.integers(6)],.001); x+=w
    slab(m,GLASS,(-.24,1.06,.2115),(.24,1.54,.2145),"#c9d6d4",.001) if False else None; blocks(m,WOOD,(.76,.025,.34),[(0,1.69,.13),(0,1.69,-.13)],DARKWOOD,.005,[about([1,0,0],.55),about([1,0,0],-.55)]); return m
def recycling():
    m=Mesh()
    for k,(x,c) in enumerate(((-.42,"#2c5f8a"),(0,"#3f6f3a"),(.42,"#4a4f50"))): slab(m,PAINT,(x-.2,.06,-.24),(x+.2,1.08,.24),c,.02); slab(m,PAINT,(x-.11,.84,.236),(x+.11,.94,.244),"#101213",.003); slab(m,PAINT,(x-.1,.6,.238),(x+.1,.75,.243),"#e9ebe7",.002)
    slab(m,PAINT,(-.64,0,-.25),(.64,.06,.25),IRON,.006); return m
def pingpong():
    m=Mesh(); slab(m,PAINT,(-1.37,.72,-.7625),(1.37,.76,.7625),"#2f6f86",.008); [slab(m,PAINT,(-1.37,.7605,z-.01),(1.37,.762,z+.01),"#eef0ec",.0003) for z in(-.752,0,.752)]; [slab(m,"concrete",(x-.12,0,-.45),(x+.12,.72,.45),"#a39c90",.02) for x in(-.8,.8)]; slab(m,PAINT,(-.008,.76,-.85),(.008,.9,.85),"#5b6265",.002); return m
def chess():
    m=Mesh(); slab(m,WOOD,(-.4,.71,-.4),(.4,.75,.4),ASH,.012); s=.075
    for a in range(8):
        for b in range(8): slab(m,PAINT,((a-4)*s,.7502,(b-4)*s),((a-3)*s,.7522,(b-3)*s),"#5a3d28" if (a+b)%2 else "#e7d9b8",.0003)
    lathe(m,WOOD,[(.24,0),(.24,.04),(.09,.08),(.075,.6),(.16,.71)],CEDAR,18)
    for q in(-1,1): lathe(m,WOOD,[(.13,0),(.13,.03),(.075,.06),(.07,.36),(.18,.41),(.185,.44),(.17,.455),(.0005,.46)],CEDAR,18,(0,0,q*.78))
    return m
def bleacher():
    m=Mesh()
    for k in range(3): slab(m,WOOD,(-1.8,.38+k*.36,-.2-k*.62),(1.8,.43+k*.36,.1-k*.62),ASH,.01); slab(m,WOOD,(-1.8,.08+k*.36,.12-k*.62),(1.8,.12+k*.36,.36-k*.62),CEDAR,.01) if k else None
    for x in(-1.5,0,1.5): bars(m,WOOD,[(x,.02,.2),(x,.02,-1.5),(x,.02,-.7)],[(x,1.12,-1.5),(x,1.12,-1.5),(x,.72,-.75)],.07,.07,CEDAR,.008,(1,0,0))
    return m
def lamp_cobra():
    m=Mesh(); G="#8b9193"; lathe(m,PAINT,[(.17,0),(.17,.03),(.1,.06),(.085,.3),(.05,8.2),(.0005,8.22)],G,14); tube(m,PAINT,bent([(0,7.9,0),(0,8.35,.35),(0,8.55,1.2),(0,8.6,2.0)],8),.034,G,10); slab(m,PAINT,(-.12,8.54,1.95),(.12,8.66,2.55),G,.04); slab(m,GLOW,(-.09,8.525,2.02),(.09,8.542,2.48),"#fff0d2",.004); return m
def lamp_wood():
    m=Mesh(); dice=np.random.default_rng(3); lathe(m,WOOD,[(.13,0),(.12,3),(.1,8.6),(.0005,8.62)],"#6f5c48",14); tube(m,PAINT,bent([(0,7.3,.1),(0,7.7,.6),(0,7.85,1.7)],6),.026,"#8b9193",10); slab(m,PAINT,(-.11,7.79,1.65),(.11,7.9,2.2),"#8b9193",.035); slab(m,GLOW,(-.08,7.776,1.72),(.08,7.792,2.13),"#fff0d2",.004); return m
def lamp_town():
    m=Mesh(); C="#24312c"; lathe(m,PAINT,[(.2,0),(.2,.05),(.16,.09),(.14,.5),(.1,.56),(.075,.7),(.06,3.35),(.08,3.38),(.08,3.44),(.05,3.48)],C,18); lathe(m,PAINT,[(.05,3.48),(.12,3.52),(.13,3.55),(.12,3.56)],C,18); lathe(m,GLOW,[(.115,3.555),(.15,3.7),(.155,3.86),(.0005,3.87)],"#ffeccb",18); lathe(m,PAINT,[(.17,3.86),(.22,3.88),(.2,3.93),(.09,4.02),(.03,4.05),(.03,4.09),(.0005,4.12)],C,18); return m
def lamp_globes():
    m=Mesh(); C="#2a3530"; lathe(m,PAINT,[(.24,0),(.24,.06),(.18,.1),(.16,.62),(.12,.7),(.085,.85),(.065,3.9),(.09,3.95),(.09,4.05),(.05,4.1),(.045,4.75)],C,18); lathe(m,PAINT,[(.05,4.72),(.11,4.76),(.11,4.8),(.0005,4.81)],C,16); lathe(m,GLOW,[(.08,4.8),(.17,4.88),(.215,5.03),(.17,5.18),(.0005,5.245)],"#ffeccb",20)
    for a in np.arange(4)*np.pi/2: d=np.array([np.cos(a),0,np.sin(a)]); tube(m,PAINT,bent([d*.05+[0,3.98,0],d*.32+[0,3.9,0],d*.56+[0,4.02,0],d*.6+[0,4.22,0]],6),.022,C,8); lathe(m,PAINT,[(.03,4.18),(.1,4.24),(.1,4.27),(.0005,4.28)],C,14,tuple(d*.6)); lathe(m,GLOW,[(.07,4.27),(.15,4.34),(.185,4.47),(.15,4.6),(.0005,4.655)],"#ffeccb",18,tuple(d*.6))
    return m
def fountain_bowl():
    m=Mesh(); S="#a89c88"; lathe(m,"concrete",[(2.05,0),(2.05,.08),(1.96,.12),(1.94,.4),(2.02,.44),(2.02,.52),(1.72,.52),(1.7,.46),(1.7,.1),(.0005,.1)],S,56); lathe(m,"concrete",[(.3,.1),(.26,.3),(.17,.5),(.15,.95),(.3,1.06),(.72,1.18),(.76,1.25),(.7,1.26),(.3,1.15),(.0005,1.13)],S,32); return m
def fountain_water():
    m=Mesh(); lathe(m,GLASS,[(1.71,.36),(.9,.367),(.0005,.37)],"#5f8d92",48); lathe(m,GLASS,[(.71,1.225),(.3,1.24),(.0005,1.25)],"#7fa9ac",28)
    for k in range(18): a=k*np.pi/9; d=np.array([np.cos(a),0,np.sin(a)]); t=np.linspace(0,1,9)[:,None]; tube(m,GLASS,d*(.74+.42*t)+np.array([0,1,0])*(1.23-.86*t**2),.012,"#dcebec",5,caps=False)
    tube(m,GLASS,[(0,1.2,0),(0,1.75,0)],.02,"#e6f1f1",7); return m
def pieces():
    return {f.__name__:f for f in(board,guidepost,sign_post,street_blade,flagpole,flag,drinking,art_loop,art_stones,art_sail,art_figure,art_bust,plaque,swing,slide,climber,springer,sandbox,charger,repair,bookcase,recycling,pingpong,chess,bleacher,lamp_cobra,lamp_wood,lamp_town,lamp_globes,fountain_bowl,fountain_water)}
