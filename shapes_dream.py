import numpy as np,shapely
from importlib import import_module
from made import *
from shapes_today import BLACK,ASH,CEDAR,DARKWOOD,FLAT,slats,planter,grown
def game(module,name,**swap):
    def make():
        m=Mesh()
        for slot,parts in import_module(module).pieces()[name]().slots.items(): [m.put(swap.get(slot,slot),v,t) for v,t in parts]
        return m
    return make
def plank(m,wide,rows,colour,seed,size=(.12,.036),slot=WOOD):
    dice=np.random.default_rng(seed); [blocks(m,slot,(wide,size[1],size[0]),[(0,y,z)],varied(dice,colour,1,.08)[0],.008,[about([1,0,0],a)]) for y,z,a in rows]
def bench_high():
    m=Mesh(); plank(m,1.9,[(.44,z,.03) for z in(.2,.075,-.05,-.175)],ASH,21); plank(m,1.9,[(.44+.13*k+.14,-.27-.035*k,-1.31) for k in range(5)],ASH,22,(.115,.028))
    for x in(-.82,0,.82): bars(m,WOOD,[(x,.0,.2)],[(x,.42,.17)],.07,.055,CEDAR,.01,(1,0,0)); bars(m,WOOD,[(x,0,-.3)],[(x,1.16,-.45)],.07,.05,CEDAR,.01,(1,0,0)); blocks(m,WOOD,(.055,.08,.5),[(x,.385,-.05)],CEDAR,.008)
    for x in(-.9,.9): blocks(m,WOOD,(.09,.035,.56),[(x,.66,-.06)],ASH,.012); bars(m,WOOD,[(x,.42,.17)],[(x,.65,.17)],.05,.05,CEDAR,.008,(1,0,0))
    return ground_light(m,.72,.12)
def bench_curve():
    m=Mesh(); R=1.95; b=np.linspace(-.6,.6,25); dice=np.random.default_rng(41)
    arc=lambda r,y: np.stack([np.sin(b)*r,np.full(25,y),R-.15-np.cos(b)*r],1)
    for r in(R-.36,R-.24,R-.12,R): 
        c=varied(dice,CEDAR,1,.1)[0]; p=arc(r,.44); o=np.stack([np.sin(b),0*b,-np.cos(b)],1); up=np.array([0,1.,0]); ring=[p+o*x+up*y for x,y in((-.05,.016),(-.046,.02),(.046,.02),(.05,.016),(.05,-.016),(.046,-.02),(-.046,-.02),(-.05,-.016),(-.05,.016))]; skin(m,WOOD,np.stack(ring),c)
        for e in(0,-1): sawn(m,WOOD,shapely.box(-.05,-.02,.05,.02),.004,c,tuple(p[e]),about([0,1,0],-b[e]),.0005)
    for y,h in((.62,.1),(.76,.1),(.9,.1)):
        c=varied(dice,CEDAR,1,.1)[0]; r=R-.4-(y-.44)*.16; p=arc(r,y); o=np.stack([np.sin(b),0*b,-np.cos(b)],1); up=np.array([0,1.,0]); skin(m,WOOD,np.stack([p+o*x+up*q for x,q in((-.014,h/2),(.014,h/2),(.014,-h/2),(-.014,-h/2),(-.014,h/2))]),c)
    for a in(-.52,0,.52):
        d=np.array([np.sin(a),0,-np.cos(a)]); at=np.array([0,0,R-.15]); bars(m,WOOD,[tuple(at+d*(R-.02))],[tuple(at+d*(R-.02)+[0,.42,0])],.07,.07,DARKWOOD,.01); bars(m,WOOD,[tuple(at+d*(R-.42))],[tuple(at+d*(R-.5)+[0,.97,0])],.06,.06,DARKWOOD,.01); bars(m,WOOD,[tuple(at+d*(R-.42)+[0,.39,0])],[tuple(at+d*(R+.03)+[0,.39,0])],.07,.05,DARKWOOD,.008)
    return ground_light(m,.72,.12)
def table_shared():
    m=Mesh(); L=3.6; plank(m,L,[(.745,z,0) for z in(-.36,-.215,-.07,.075,.22,.365)],ASH,31,(.14,.04))
    for x in(-1.35,0,1.35): bars(m,WOOD,[(x,0,-.36),(x,0,.36)],[(x,.72,-.16),(x,.72,.16)],.09,.07,CEDAR,.012,(1,0,0)); blocks(m,WOOD,(.07,.08,.74),[(x,.685,0)],CEDAR,.01)
    blocks(m,WOOD,(2.7,.07,.05),[(0,.32,0)],CEDAR,.008)
    for s in(-1,1):
        plank(m,L,[(.45,s*(.73+z),0) for z in(-.07,.07)],ASH,33+s,(.135,.038))
        for x in(-1.4,0,1.4): bars(m,WOOD,[(x,0,s*.73-.13),(x,0,s*.73+.13)],[(x,.43,s*.73-.08),(x,.43,s*.73+.08)],.065,.05,CEDAR,.008,(1,0,0))
    return ground_light(m,.72,.12)
def cups():
    m=Mesh(); dice=np.random.default_rng(6)
    for k in range(9): x,z=(k-4)*.4+dice.normal(0,.05),(-1)**k*.22+dice.normal(0,.03); c=("#d9cdb4","#7d98a8","#b7643f")[k%3]; lathe(m,PAINT,[(.028,0),(.038,.01),(.041,.085),(.036,.085),(.033,.015),(.0005,.013)],c,12,(x,.765,z)); lathe(m,PAINT,[(.06,.0),(.115,.012),(.12,.02),(.0005,.01)],"#e9e2d0",16,(x+.15,.765,z*.75))
    lathe(m,PAINT,[(.05,0),(.085,.05),(.08,.15),(.045,.2),(.05,.24),(.0005,.2)],"#5f7f6d",16,(.1,.765,0)); return m
def hammock():
    m=Mesh(); U,V=np.meshgrid(np.linspace(-1,1,33),np.linspace(-1,1,9),indexing="ij"); w=.62*(1-np.abs(U)**3.2)+.03; X=U*1.25; Y=1.25-.72*(1-U**2)**.9+.17*V**2*(1-U**4); Z=V*w*.62; P=np.stack([X,Y,Z],-1); stripe=np.where((np.arange(9)%2)[None,:,None]==0,paint(CLOTH,"#ffffff"),paint(CLOTH,"#d9cdb8")); skin(m,CLOTH,P,np.broadcast_to(stripe,(33,9,3))); skin(m,CLOTH,(P-[0,.006,0])[:,::-1],"#cfc6b4")
    for s in(-1,1):
        for v in np.linspace(-1,1,6): tube(m,PAINT,[(s*1.25,1.25+.17*v*v*0,v*.02),(s*1.85,1.55,0)],.005,"#cbb98f",5,caps=False)
        tube(m,PAINT,[(s*1.83,1.54,0),(s*2.02,1.6,0)],.011,"#cbb98f",7); bars(m,WOOD,[(s*2.05,-.05,0)],[(s*2.32,1.78,0)],.12,.12,CEDAR,.02,(1,0,0)) ; bars(m,WOOD,[(s*2.95,-.02,0)],[(s*2.2,1.3,0)],.08,.08,CEDAR,.012,(1,0,0))
    return m
def tap():
    m=Mesh(); slab(m,WOOD,(-.09,0,-.08),(.09,1.02,.08),CEDAR,.015); blocks(m,WOOD,(.26,.035,.24),[(0,1.035,0)],DARKWOOD,.008); tube(m,PAINT,bent([(0,.84,.07),(0,.84,.2),(0,.76,.23)],5),.014,"#b58a4a",9); lathe(m,PAINT,[(.03,0),(.03,.01),(.0005,.012)],"#b58a4a",12,(0,.9,.1)); lathe(m,"concrete",[(.2,0),(.26,.06),(.3,.3),(.27,.31),(.23,.12),(.0005,.1)],"#9d8f7a",24,(0,0,.36)); lathe(m,GLASS,[(.27,.27),(.0005,.272)],"#6f9a9c",24,(0,0,.36)); return m
def lamp_low():
    m=Mesh(); lathe(m,WOOD,[(.085,0),(.075,.05),(.06,2.7),(.0005,2.72)],CEDAR,14); tube(m,WOOD,bent([(0,2.35,.03),(0,2.85,.12),(0,3.02,.42),(0,2.93,.68)],9),.026,ASH,10); lathe(m,PAINT,[(.03,0),(.05,-.03),(.12,-.08),(.21,-.17),(.22,-.185),(.2,-.18),(.1,-.09),(.0005,-.06)],"#7f3b26",22,(0,2.95,.7)); lathe(m,GLOW,[(.11,-.125),(.0005,-.126)],"#ffd9a0",16,(0,2.95,.7),None); return m
def canopy():
    m=Mesh()
    for x in(-1.7,1.7):
        for z in(-1.7,1.7): bars(m,WOOD,[(x,0,z)],[(x*.98,2.45,z*.98)],.11,.11,CEDAR,.015,(1,0,0))
    for s in(-1,1): blocks(m,WOOD,(3.6,.1,.07),[(0,2.44,s*1.66)],CEDAR,.01); blocks(m,WOOD,(.07,.1,3.4),[(s*1.66,2.5,0)],CEDAR,.01)
    U,V=np.meshgrid(np.linspace(-1,1,17),np.linspace(-1,1,17),indexing="ij"); H=2.56+.62*(1-np.abs(U))*(1-np.abs(V))+.25*(1-U*U)*(1-V*V)*.6; P=np.stack([U*1.95,H-.06*(np.abs(U)**8+np.abs(V)**8),V*1.95],-1); skin(m,CLOTH,P[:,::-1],"#ffffff"); skin(m,CLOTH,P-[0,.008,0],"#e6decd"); return m
def balance():
    m=Mesh(); dice=np.random.default_rng(9); at=[(-1.9,.1),(-1.1,-.3),(-.2,.15),(.7,-.2),(1.6,.2)]
    for k,(x,z) in enumerate(at): lathe(m,WOOD,[(.2,0),(.2,.2+.07*(k%3)),(.17,.24+.07*(k%3)),(.0005,.25+.07*(k%3))],varied(dice,CEDAR,1,.1)[0],14,(x,0,z))
    tube(m,WOOD,[(-1.7,.16,1.0),(1.8,.2,1.15)],.13,CEDAR,12); return m
def pieces():
    fix={"goods":PAINT,"painted_wood":TINT}
    return {"muskoka":game("seats","chair_muskoka",**fix),"muskoka_wood":game("seats","chair_muskoka_cedar",goods=PAINT),"muskoka_table":game("seats","table_muskoka",goods=PAINT,painted_wood=WOOD),"hoop_vine":game("fixtures","hoop_bikes"),"lamp_ash":game("fixtures","lamp_cedar",goods=GLOW),"bench_high":bench_high,"bench_curve":bench_curve,"table_shared":table_shared,"cups":cups,"hammock":hammock,"tap":tap,"lamp_low":lamp_low,"canopy":canopy,"balance":balance}
