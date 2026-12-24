import numpy as np,shapely
from importlib import import_module
from made import *
BLACK,IRON,ASH,CEDAR,DARKWOOD="#1c1f20","#2c3133","#c39a63","#b07a4a","#8a5f3a"
FLAT=about([1,0,0],np.pi/2); SIDE=about([0,1,0],np.pi/2)
def slats(m,wide,rows,colour,slot=WOOD,size=(.075,.034),seed=5,tilt=None):
    dice=np.random.default_rng(seed); tones=varied(dice,colour,len(rows),.07)
    for (y,z,a),t in zip(rows,tones): blocks(m,slot,(wide,size[1],size[0]),[(0,y,z)],t,.007,[about([1,0,0],a)])
def bolts(m,at,turn=None,r=.009):
    for p in at: lathe(m,STEEL,[(r,0),(r*.9,.004),(.0005,.006)],"#8b9092",8,p,turn)
def bench_end(m,x,arm=True,back=True):
    leg=[(.25,.0),(.235,.2),(.215,.405),(.0,.415),(-.2,.4)]+([(-.27,.62),(-.325,.86)] if back else [(-.215,.2),(-.25,.0)])
    tube(m,PAINT,bent([(x,y,z) for z,y in leg],6),.021,BLACK,10,flat=.6)
    if back: tube(m,PAINT,bent([(x,.4,-.2),(x,.22,-.225),(x,0,-.3)],6),.021,BLACK,10,flat=.6)
    if arm and back: tube(m,PAINT,bent([(x,.4,.2),(x,.56,.245),(x,.645,.2),(x,.65,.0),(x,.64,-.275)],7),.016,BLACK,10)
    for z in((.25,-.3) if back else(.25,-.25)): slab(m,PAINT,(x-.045,0,z-.045),(x+.045,.014,z+.045),BLACK,.004)
def bench_back():
    m=Mesh(); [bench_end(m,x) for x in(-.78,.78)]; bench_end(m,0,False); slats(m,1.8,[(.437,z,.02) for z in(.19,.103,.016,-.071,-.158)],ASH); slats(m,1.8,[(y,z,-1.30) for y,z in((.55,-.232),(.655,-.262),(.76,-.291),(.858,-.319))],ASH,seed=6)
    bolts(m,[(x,.455,z) for x in(-.78,.78) for z in(.19,.103,.016,-.071,-.158)]); return ground_light(m,.75,.12)
def bench_flat():
    m=Mesh(); [bench_end(m,x,False,False) for x in(-.7,.7)]; slats(m,1.8,[(.437,z,0) for z in(.2,.1,0,-.1,-.2)],ASH,seed=8); bolts(m,[(x,.455,z) for x in(-.7,.7) for z in(.2,.1,0,-.1,-.2)]); return ground_light(m,.75,.12)
def bench_block():
    m=Mesh()
    for x in(-.68,.68): slab(m,"concrete",(x-.13,0,-.25),(x+.13,.4,.25),"#b9b1a2",.025)
    slats(m,1.9,[(.428,z,0) for z in(.2,.1,0,-.1,-.2)],CEDAR,size=(.085,.055),seed=9); slats(m,1.9,[(y,z,-1.32) for y,z in((.6,-.27),(.72,-.3))],CEDAR,size=(.1,.045),seed=10)
    for x in(-.68,.68): tube(m,PAINT,[(x,.38,-.235),(x,.8,-.345)],.02,BLACK,10,flat=.6)
    return ground_light(m,.75,.12)
def ring_post():
    m=Mesh(); tube(m,PAINT,[(0,0,0),(0,.93,0)],.037,BLACK,16); lathe(m,PAINT,[(.037,.92),(.041,.93),(.036,.955),(.0005,.965)],BLACK,16); lathe(m,PAINT,[(.09,0),(.09,.012),(.045,.022),(.042,.06),(.037,.065)],BLACK,18); a=np.linspace(0,2*np.pi,33)[:-1]; tube(m,PAINT,np.stack([np.cos(a)*.15*0+np.zeros(32),.66+np.sin(a)*.15,np.cos(a)*.15],1)+[0,0,0],.017,BLACK,10,closed=True); return m
def hoop_plain():
    m=Mesh(); tube(m,PAINT,bent([(0,0,-.36),(0,.45,-.36),(0,.72,-.32),(0,.82,-.18),(0,.83,0),(0,.82,.18),(0,.72,.32),(0,.45,.36),(0,0,.36)],6),.024,IRON,12)
    for z in(-.36,.36): lathe(m,PAINT,[(.07,0),(.07,.01),(.03,.016),(.026,.03)],IRON,14,(0,0,z))
    return m
def rack_comb():
    m=Mesh(); xs=np.linspace(-.9,.9,10)
    for y,z in((.05,-.02),(.74,0)): tube(m,PAINT,[(-1.0,y,z),(1.0,y,z)],.02,IRON,10)
    for x in xs: tube(m,PAINT,[(x,.05,-.02),(x,.74,0)],.0095,IRON,7,caps=False)
    for x in(-1.,1.): tube(m,PAINT,bent([(x,0,.3),(x,.05,.0),(x,.74,0)],5),.022,IRON,10); tube(m,PAINT,[(x,.03,-.3),(x,.05,0)],.018,IRON,8)
    return m
def bollard_town():
    m=Mesh(); lathe(m,PAINT,[(.105,0),(.105,.05),(.09,.075),(.074,.1),(.068,.12),(.062,.74),(.07,.75),(.074,.775),(.066,.795),(.06,.81),(.07,.84),(.066,.885),(.045,.92),(.0005,.93)],BLACK,24); return m
def hydrant():
    m=Mesh(); Y,C="#e8b21c","#d9d6cc"; lathe(m,PAINT,[(.15,0),(.15,.035),(.105,.045),(.1,.06),(.098,.42),(.13,.43),(.13,.465),(.104,.475),(.102,.62),(.125,.63),(.125,.66),(.11,.67),(.095,.725),(.055,.765),(.03,.775)],Y,24); lathe(m,PAINT,[(.026,.77),(.026,.815),(.0005,.82)],Y,5)
    for a in(0,np.pi): lathe(m,PAINT,[(.052,.07),(.052,.12),(.06,.125),(.06,.165),(.022,.172),(.02,.195),(.0005,.197)],Y,16,(0,.54,0),about([0,1,0],a)@about([0,0,1],-np.pi/2))
    lathe(m,PAINT,[(.07,.07),(.07,.13),(.082,.135),(.082,.18),(.024,.188),(.022,.212),(.0005,.214)],Y,18,(0,.53,0),FLAT)
    for a in np.arange(8)*np.pi/4: lathe(m,STEEL,[(.012,.465),(.012,.48),(.0005,.484)],"#777a78",6,(np.cos(a)*.117,0,np.sin(a)*.117))
    return ground_light(m,.7,.15)
def post_box():
    m=Mesh(); R="#c0201f"; body=shapely.Polygon([(-.25,.16),(.25,.16),(.25,1.02),(.13,1.2),(-.25,1.2)]).buffer(-.02).buffer(.02,5); sawn(m,PAINT,body,.5,R,(0,0,0),about([0,1,0],-np.pi/2),.008)
    for x in(-.2,.2):
        for z in(-.2,.2): slab(m,PAINT,(x-.025,0,z-.025),(x+.025,.18,z+.025),"#3a3d3f",.004)
    t=about([1,0,0],.588); slab(m,PAINT,(-.2,1.052,.158),(.2,1.083,.262),"#8e1614",.006); blocks(m,PAINT,(.34,.012,.11),[(0,1.118,.197)],"#d8d8d4",.004,[about([1,0,0],.983)]); slab(m,PAINT,(-.16,.42,.249),(.16,.78,.258),"#f1f0ea",.004); slab(m,PAINT,(-.125,.68,.2575),(.125,.7,.2605),R,.001); [slab(m,PAINT,(-.125,y,.2575),(.125,y+.012,.2595),"#5a5e60",.001) for y in(.5,.55,.6)]; return m
def news_box():
    m=Mesh(); slab(m,TINT,(-.23,.2,-.2),(.23,.98,.2),"#ffffff",.02); slab(m,PAINT,(-.17,.55,.196),(.17,.9,.206),"#1b1e20",.004); slab(m,GLASS,(-.15,.57,.203),(.15,.88,.209),"#3a4850",.002); tube(m,STEEL,bent([(-.1,.94,.2),(-.1,.94,.235),(.1,.94,.235),(.1,.94,.2)],4),.008,"#b0b4b5",8)
    for x in(-.19,.19):
        for z in(-.16,.16): slab(m,PAINT,(x-.018,0,z-.018),(x+.018,.21,z+.018),"#33373a",.003)
    return m
def stop_flag():
    m=Mesh(); tube(m,PAINT,[(0,0,0),(0,2.75,0)],.031,"#5b6265",14); lathe(m,PAINT,[(.09,0),(.09,.012),(.04,.02),(.034,.05)],"#5b6265",16); plate=shapely.box(.03,2.02,.5,2.72).buffer(-.03).buffer(.03,5)
    sawn(m,TINT,plate,.014,"#ffffff"); W="#f6f6f2"
    for s in(1,-1):
        z=s*.0085; b=lambda lo,hi,c=W: slab(m,PAINT,(lo[0],lo[1],min(z,z+s*.002)),(hi[0],hi[1],max(z,z+s*.002)),c,.0006)
        b((.115,2.4),(.415,2.62)); b((.135,2.5),(.255,2.585),"#33393c"); b((.275,2.5),(.395,2.585),"#33393c"); [lathe(m,PAINT,[(.03,0),(.03,.004),(.0005,.0045)],"#33393c",16,(x,2.4,z),about([1,0,0],s*np.pi/2)) for x in(.18,.35)]; b((.1,2.12),(.43,2.27))
    slab(m,PAINT,(-.05,1.25,.03),(.05,1.6,.045),"#f0f0ea",.004); return m
def shelter_town():
    m=Mesh(); F="#2b3134"; X=(-1.8,-.6,.6,1.8)
    for x in X: slab(m,PAINT,(x-.03,0,-.68),(x+.03,2.35,-.62),F,.006)
    for x in(-1.8,1.8): slab(m,PAINT,(x-.03,0,.1),(x+.03,2.35,.16),F,.006); slab(m,GLASS,(x-.006,.2,-.6),(x+.006,2.1,.09),"#aebfc2",.001); slab(m,PAINT,(x-.02,2.1,-.65),(x+.02,2.15,.13),F,.003); slab(m,PAINT,(x-.02,.14,-.65),(x+.02,.2,.13),F,.003)
    for a,b in zip(X,X[1:]): slab(m,GLASS,(a+.04,.2,-.656),(b-.04,2.1,-.644),"#aebfc2",.001)
    slab(m,PAINT,(-1.8,2.1,-.67),(1.8,2.15,-.63),F,.003); slab(m,PAINT,(-1.8,.14,-.67),(1.8,.2,-.63),F,.003); slab(m,PAINT,(-1.98,2.35,-.8),(1.98,2.43,.62),F,.02); slab(m,PAINT,(-1.9,2.335,-.72),(1.9,2.352,.54),"#e9e7df",.004); slab(m,GLOW,(-1.3,2.322,-.12),(1.3,2.336,-.04),"#fff3dc",.002)
    s=Mesh(); slats(s,1.7,[(.45,z,0) for z in(.13,.04,-.05,-.14)],ASH,seed=12); put(m,s,(-.75,0,-.42)); [slab(m,PAINT,(x-.02,0,-.58),(x+.02,.43,-.28),F,.004) for x in(-1.45,-.05)]
    slab(m,PAINT,(.85,.75,-.64),(1.55,1.85,-.61),"#e9e7df",.004); slab(m,PAINT,(.9,1.1,-.612),(1.5,1.8,-.606),"#b9cdbf",.002); [slab(m,PAINT,(.95,y,-.607),(1.45,y+.02,-.603),"#6a7478",.001) for y in(.82,.88,.94,1.0)]; return m
def meter():
    m=Mesh(); G="#2f4a40"; slab(m,PAINT,(-.16,0,-.13),(.16,1.32,.13),G,.02); slab(m,PAINT,(-.19,1.3,-.16),(.19,1.66,.16),G,.03); slab(m,GLASS,(-.09,1.5,.158),(.09,1.6,.165),"#8fa39a",.002); slab(m,PAINT,(-.12,1.36,.158),(.12,1.47,.164),"#c9ccc8",.003); [slab(m,PAINT,(x,1.38,.163),(x+.03,1.405,.17),"#30363a",.002) for x in(-.09,-.045,0,.045)]; slab(m,PAINT,(-.08,.95,.128),(.08,1.03,.136),"#15181a",.003); slab(m,PAINT,(-.11,1.1,.128),(.11,1.25,.133),"#2e6fb3",.003)
    tube(m,PAINT,[(0,1.64,0),(0,1.84,0)],.02,"#3a3f41",8); blocks(m,GLASS,(.34,.016,.24),[(0,1.87,0)],"#1b2733",.004,[about([1,0,0],.5)]); return m
def picnic(mat=WOOD,colour=CEDAR):
    m=Mesh(); dice=np.random.default_rng(3); t=varied(dice,colour,12,.08)
    for k,z in enumerate((-.3,-.15,0,.15,.3)): blocks(m,mat,(1.85,.038,.14),[(0,.745,z)],t[k],.006)
    for s in(-1,1):
        for k,z in enumerate((.62,.76)): blocks(m,mat,(1.85,.038,.13),[(0,.44,s*z)],t[5+k+(s>0)*2],.006)
        x=s*.62
        for q in(-1,1): bars(m,mat,[(x,.72,q*.2)],[(x,.0,q*.66)],.09,.038,t[9],.004,(1,0,0))
        blocks(m,mat,(.04,.09,.68),[(x+.04*s,.68,0)],t[10],.004); blocks(m,mat,(.04,.09,1.66),[(x+.04*s,.375,0)],t[11],.004); bolts(m,[(x+.062*s,.68,z) for z in(-.2,.2)],about([0,0,1],-s*np.pi/2))
    bars(m,mat,[(-.58,.38,0),(.58,.38,0)],[(-.12,.71,0),(.12,.71,0)],.08,.036,t[9],.004); return ground_light(m,.72,.12)
def cafe_table():
    m=Mesh(); lathe(m,TINT,[(.0005,.722),(.33,.722),(.342,.728),(.342,.742),(.334,.75),(.0005,.75)],"#ffffff",32); tube(m,PAINT,[(0,.04,0),(0,.722,0)],.024,BLACK,12)
    for a in np.arange(4)*np.pi/2+.78: tube(m,PAINT,bent([(0,.09,0),(np.cos(a)*.13,.07,np.sin(a)*.13),(np.cos(a)*.27,.012,np.sin(a)*.27)],4),.014,BLACK,8)
    return m
def cafe_chair():
    m=Mesh(); dice=np.random.default_rng(4); slats(m,.4,[(.452,z,.03) for z in(.16,.085,.01,-.065,-.14)],"#ffffff",TINT,(.066,.016),4); slats(m,.4,[(y,z,-1.36) for y,z in((.66,-.215),(.75,-.234),(.838,-.252))],"#ffffff",TINT,(.066,.014),5)
    for s in(-1,1): tube(m,PAINT,bent([(s*.195,0,-.27),(s*.195,.24,-.2),(s*.195,.45,-.175),(s*.195,.87,-.262)],6),.0105,BLACK,8); tube(m,PAINT,bent([(s*.195,0,.225),(s*.195,.25,.2),(s*.195,.44,.185),(s*.195,.44,-.17)],5),.0105,BLACK,8)
    for y,z in((.2,.205),(.2,-.21)): tube(m,PAINT,[(-.195,y,z),(.195,y,z)],.007,BLACK,7)
    return m
def parasol():
    m=Mesh(); old=import_module("street").parasol(); fix={"tarp":CLOTH,PAINT:PAINT}
    for slot,parts in old.slots.items(): [m.put(fix.get(slot,slot),v,t) for v,t in parts]
    return m
def parasol_shut():
    m=Mesh(); a=np.linspace(0,2*np.pi,49); y=np.linspace(1.0,2.6,13); r=np.interp(y,[1.,1.12,1.4,2.2,2.6],[.075,.1,.092,.06,.02]); skin(m,CLOTH,np.stack([np.stack([np.cos(a)*q*(1+.18*np.sin(a*8)),np.full(49,h),np.sin(a)*q*(1+.18*np.sin(a*8))],1) for h,q in zip(y,r)])[:,::-1],"#ffffff"); tube(m,WOOD,[(0,.06,0),(0,2.63,0)],.0215,"#9a6b3c",12); lathe(m,CLOTH,[(.098,1.38),(.104,1.4),(.098,1.42)],"#d8d8d8",20); lathe(m,PAINT,[(.27,0),(.275,.012),(.262,.036),(.06,.062),(.036,.08),(.034,.36),(.026,.365)],BLACK,28); return m
def planter(kind,wide=.62,deep=.3,high=.5):
    m=Mesh(); dice=np.random.default_rng(7); n=4; h=high/n; t=varied(dice,CEDAR,16,.08)
    for k in range(n):
        for s in(-1,1): blocks(m,WOOD,(wide*2,h-.008,.03),[(0,.05+h*(k+.5),s*deep)],t[k*4+(s>0)],.004); blocks(m,WOOD,(.03,h-.008,deep*2-.03),[(s*(wide-.015),.05+h*(k+.5),0)],t[k*4+2+(s>0)],.004)
    for x in(-wide+.05,wide-.05):
        for z in(-deep+.05,deep-.05): slab(m,WOOD,(x-.03,0,z-.03),(x+.03,.1,z+.03),DARKWOOD,.004)
    blocks(m,WOOD,(wide*2+.05,.028,.07),[(0,high+.06,deep-.015),(0,high+.06,-deep+.015)],t[3],.005); blocks(m,WOOD,(.07,.028,deep*2+.05),[(wide-.015,high+.06,0),(-wide+.015,high+.06,0)],t[6],.005)
    return grown(m,(wide-.07,high+.03,deep-.07),kind)
KINDS={"lime":(("#7fa02e","#94b53a","#5f8a2a"),"#efe9dc"),"plum":(("#4b6b34","#5d3a46","#6f8f3c"),"#c4417c"),"rust":(("#55752e","#6c8a35","#49652b"),"#d97a22")}
def grown(m,size,kind,count=150,blooms=26,tall=.24):
    dice=np.random.default_rng(len(kind)*7); w,y,d=size; tones,flower=KINDS[kind]; slab(m,PAINT,(-w,y-.06,-d),(w,y-.03,d),"#33271c",.004); quads=[]; shade=[]; heads=[]
    for k in range(count):
        px,pz=dice.uniform(-1,1,2); a=np.arctan2(pz*d,px*w)+dice.normal(0,.7); out=np.array([np.cos(a),0,np.sin(a)]); edge=max(abs(px),abs(pz)); foot=np.array([px*w,y-.04,pz*d]); h=tall*(1.15-.55*edge**2)*dice.uniform(.55,1.15); reach=dice.uniform(.05,.12)+.1*edge**4; side=np.cross([0,1,0],out)*dice.uniform(.026,.046); mid=foot+[0,h*.8,0]+out*reach*.45; tip=foot+[0,h-(.16*edge**6),0]+out*reach*1.5; quads.append([foot,mid-side,tip,mid+side]); shade.append(varied(dice,tones[k%3],1,.16)[0])
        if k<blooms: heads.append((foot+[0,h*1.08+.03,0]+out*reach*.5,out))
    q=np.array(quads); n=np.cross(q[:,1]-q[:,0],q[:,3]-q[:,0]); q[n[:,1]<0]=q[n[:,1]<0][:,::-1]; c=np.array(shade); dark=np.repeat(paint(LEAF,c)[:,None],4,1)*np.array([.42,.85,1.1,.85])[None,:,None]; t=np.array([[0,1,2],[0,2,3]]); up=unit(np.array([0,1.,0])+.35*unit(np.cross(q[:,1]-q[:,0],q[:,3]-q[:,0])))
    v=np.zeros((len(q)*4,14)); v[:,:3]=q.reshape(-1,3); v[:,3:6]=np.repeat(up,4,0); v[:,6]=1; v[:,11:]=np.clip(dark,0,1).reshape(-1,3); m.put(LEAF,v,(np.arange(len(q))[:,None,None]*4+t).reshape(-1,3))
    for p,out in heads:
        turn=about(unit([out[2]+1e-6,0,-out[0]]),.5); lathe(m,LEAF,[(.0005,.0),(.03,.012),(.036,.02)],varied(dice,flower,1,.1)[0],6,p,turn); lathe(m,LEAF,[(.009,.014),(.0005,.022)],"#e6c04a",5,p,turn)
    return m
def pieces():
    return {"bench_back":bench_back,"bench_flat":bench_flat,"bench_block":bench_block,"ring_post":ring_post,"hoop_plain":hoop_plain,"rack_comb":rack_comb,"bollard_town":bollard_town,"hydrant":hydrant,"post_box":post_box,"news_box":news_box,"stop_flag":stop_flag,"shelter_town":shelter_town,"meter":meter,"picnic":picnic,"cafe_table":cafe_table,"cafe_chair":cafe_chair,"parasol":parasol,"parasol_shut":parasol_shut,"bin_slats":lambda: import_module("street").bin_(),"planter_lime":lambda: planter("lime"),"planter_plum":lambda: planter("plum",.95,.26),"planter_rust":lambda: planter("rust",.42,.42,.46)}
