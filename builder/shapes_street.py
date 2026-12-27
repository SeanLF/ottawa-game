import numpy as np,shapely
from made import *
YELLOW,DARK,POLE,GREY="#f0ab10","#15181a","#39423e","#8d9291"
def foot(m,r,colour=POLE):
    lathe(m,PAINT,[(r*2.1,0),(r*2.1,.03),(r*1.9,.045),(r*1.35,.05),(r*1.25,.3),(r*1.12,.33),(r,.36)],colour,20)
    for a in np.arange(4)*np.pi/2+.78: lathe(m,STEEL,[(.017,.03),(.017,.062),(.009,.066),(.009,.082),(.0005,.084)],GREY,6,(np.cos(a)*r*1.68,0,np.sin(a)*r*1.68))
def signal_pole(high,r=.095):
    m=Mesh(); foot(m,r); tube(m,PAINT,[(0,.3,0),(0,high*.5,0),(0,high,0)],[r,r*.86,r*.7],POLE,16); lathe(m,PAINT,[(r*.74,high-.01),(r*.74,high+.02),(r*.4,high+.055),(.0005,high+.065)],POLE,16)
    slab(m,PAINT,(-.055,1.02,r*.8),(.055,1.2,r+.045),YELLOW,.012); lathe(m,PAINT,[(.03,0),(.03,.012),(.012,.018),(.0005,.02)],"#e8ecec",12,(0,1.1,r+.043),about([1,0,0],np.pi/2)); return m
def beam(long):
    m=Mesh(); up,low=5.92,5.42
    for y,z in((up,0),(low,0)): tube(m,PAINT,bent([(.0,y-.16,z),(.35,y-.03,z),(long*.5,y+.05,z),(long+.25,y+.06,z)],7),.034,POLE,12)
    n=max(2,round(long/1.15)); xs=np.linspace(.5,long+.12,n+1); lift=lambda x: .06*np.clip(x/long,0,1)
    for k,(a,b) in enumerate(zip(xs,xs[1:])): lo,hi=(low,up) if k%2 else (up,low); tube(m,PAINT,[(a,lo+lift(a)-.01,0),(b,hi+lift(b)-.01,0)],.013,POLE,8)
    tube(m,PAINT,[(long+.2,low+.06,0),(long+.2,up+.06,0)],.02,POLE,8)
    for y in(up-.16,low-.16): lathe(m,PAINT,[(.115,-.09),(.12,-.08),(.12,.08),(.115,.09)],POLE,18,(0,y,0))
    return m
def visor(m,y,z,r=.158,deep=.21):
    a=np.linspace(np.radians(-28),np.radians(208),19); rows=[np.stack([np.cos(a)*r,y+np.sin(a)*r,np.full(len(a),z)+(t*deep*(.62+.38*np.clip(np.sin(a)+.45,0,1)))],1) for t in(0,.5,1)]; rows=np.stack(rows); skin(m,PAINT,rows,YELLOW); skin(m,PAINT,(rows-[0,y,0])[:,::-1]*[.972,.972,1]+[0,y,0],DARK)
def dome(m,slot,y,z,r=.147): lathe(m,slot,[(r,0),(r*.8,.014),(r*.45,.026),(.0005,.03)],"#ffffff",20,(0,y,z),about([1,0,0],np.pi/2))
def signal_head():
    m=Mesh(); plate=shapely.box(-.31,-.66,.31,.66).buffer(-.09).buffer(.09,6); sawn(m,PAINT,plate,.012,YELLOW,(0,0,.075)); 
    for k,(y,slot) in enumerate(((.345,RED),(0,AMBER),(-.345,GREEN))):
        slab(m,PAINT,(-.172,y-.17,-.09),(.172,y+.17,.125),YELLOW,.022); lathe(m,PAINT,[(.165,0),(.165,.01),(.15,.012)],DARK,24,(0,y,.122),about([1,0,0],np.pi/2)); dome(m,slot,y,.13); visor(m,y,.128)
    for y in(.5,-.5): tube(m,PAINT,[(0,y*.6,-.2),(0,y*.6,-.06)],.024,POLE,8)
    return m
def signal_walk():
    m=Mesh(); slab(m,PAINT,(-.235,-.215,-.1),(.235,.215,.07),YELLOW,.03); slab(m,PAINT,(-.2,-.18,.06),(.2,.18,.082),DARK,.008); m.faces(WALK,[[(-.185,-.165,.0835),(.185,-.165,.0835),(.185,.165,.0835),(-.185,.165,.0835)]],1.)
    top=[(-.225,.19),(-.215,.212),(.215,.212),(.225,.19)]
    for s in(-1,1): m.faces(PAINT,[[(s*.232,.0,.07),(s*.232,.205,.07),(s*.232,.205,.2),(s*.232,.1,.15)]],paint(PAINT,YELLOW))
    slab(m,PAINT,(-.236,.2,.06),(.236,.212,.205),YELLOW,.004); tube(m,PAINT,[(0,.08,-.26),(0,.08,-.08)],.02,POLE,8); tube(m,PAINT,[(0,-.08,-.26),(0,-.08,-.08)],.02,POLE,8); return m
def pieces(): return {"signal_pole":lambda: signal_pole(6.1),"signal_post":lambda: signal_pole(5.0,.08),"signal_short":lambda: signal_pole(3.05,.06),**{f"signal_beam_{n}":(lambda n=n: beam(n)) for n in(3,5,8)},"signal_head":signal_head,"signal_walk":signal_walk}
