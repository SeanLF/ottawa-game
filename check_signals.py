import json,math,sys,numpy as np,shapely
from drives import drives
import signals,kerbs
from land import HERE
net=json.loads(drives()); s=json.loads((HERE/"out/models/kit/furniture.json").read_text())["signals"]; bad=[]; seen=0; lonely=[]; wet=[]
served={}
for j,o,t,z,f,k,ph,w in s["heads"]:
    if not w: served.setdefault(k,[]).append((f,ph))
for k,(x,y,r,axis) in enumerate(net["lights"]):
    c,_,A=signals.arms(net,k)
    for w in net["ways"]:
        if w[6]<0: continue
        for end,lanes in((1,w[2]),(0,w[3])):
            if not lanes: continue
            p=np.array(w[9:],float).reshape(-1,2); p=p if end else p[::-1]; d=np.hypot(*(p-c).T)
            if d[-1]>=r or d[0]<=r: continue
            ring=shapely.LineString(p).intersection(shapely.Point(c).buffer(r).exterior); q=np.array((ring.geoms[0] if hasattr(ring,"geoms") else ring).coords[0]) if not ring.is_empty else p[-1]; l=shapely.LineString(p); m=l.project(shapely.Point(q)); a,b=(np.array(l.interpolate(v).coords[0]) for v in(max(0,m-3),m)); h=(b-a)/max(1e-6,np.hypot(*(b-a))); seen+=1
            near=[(abs(math.remainder(math.atan2(-h[1],-h[0])-f,math.tau)),ph) for f,ph in served.get(k,[])]
            if not near or min(near)[0]>.6: lonely.append((round(x),round(y)))
            elif min(near)[1]!=signals.phase(axis,h): bad.append((round(x),round(y),round(float(h@[math.cos(axis),math.sin(axis)]),2)))
area=[shapely.Point(p[:2]) for p in s["poles"]]
for p in s["poles"]:
    q=shapely.Point(p[:2])
    if kerbs.road(q.buffer(.3),False).distance(q)<.3: wet.append(p[:2])
print(seen,"streets into",len(net["lights"]),"crossings;",len(bad),"where the lamp and the cars disagree",bad[:6],";",len(lonely),"without a lamp that faces them",lonely[:8],";",len(wet),"poles on a road",wet[:5]); sys.exit(len(bad)>2 or len(lonely)>8 or len(wet)>3)
