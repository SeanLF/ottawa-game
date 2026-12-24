import json,math,collections,numpy as np,shapely
from drives import drives
import kerbs
OUT_ARM=(2.4,10.5); JOIN=3.2
def arms(net,k):
    x,y,r,_=net["lights"][k]; c=np.array([x,y]); out=[]
    for w in net["ways"]:
        if w[6]<0: continue
        p=np.array(w[9:],float).reshape(-1,2); ins=[np.hypot(*(p[0]-c))<r,np.hypot(*(p[-1]-c))<r]
        if ins[0]==ins[1]: continue
        q=p if ins[0] else p[::-1]; line=shapely.LineString(q)
        if line.length<3: continue
        near,far=np.array(line.interpolate(min(4,line.length/3)).coords[0]),np.array(line.interpolate(min(18,line.length)).coords[0]); u=(far-near)/np.hypot(*(far-near)); into,outof=(w[3],w[2]) if ins[0] else (w[2],w[3]); out.append({"at":q[0],"u":u,"in":into,"out":outof,"wide":w[4],"half":(into+outof)*w[4]/2+1.3})
    return c,r,out
def phase(axis,d): return 0 if abs(d[0]*math.cos(axis)+d[1]*math.sin(axis))>.7 else 1
def plan(net,k):
    c,r,A=arms(net,k); axis=net["lights"][k][3]; poles=[]; beams=[]; heads=[]
    if not A: return poles,beams,heads
    area=shapely.Point(c).buffer(r+24); road=kerbs.road(area,False); shut=kerbs.union(kerbs.houses(area)); track=kerbs.tracks(area)
    for g in(road,shut,track): shapely.prepare(g)
    def pole(ideal,short,reach=7.,join=JOIN):
        if poles:
            d=[math.dist(p[:2],ideal) for p in poles]; j=int(np.argmin(d))
            if d[j]<join: poles[j][2]=min(poles[j][2],short); return j
        at=kerbs.snap(np.array(ideal),reach,road,shut,track)
        if at is None: return None
        d=[math.dist(p[:2],at) for p in poles]
        if d and min(d)<JOIN: j=int(np.argmin(d)); poles[j][2]=min(poles[j][2],short); return j
        poles.append([*at,short]); return len(poles)-1
    rays=[a for a in A if a["in"]]; done=set()
    for a in rays:
        h=-a["u"]; right=np.array([h[1],-h[0]]); mid=a["at"]+right*(a["out"]+a["in"]/2-(a["in"]+a["out"])/2)*a["wide"]; key=(round(math.atan2(*h)*4),round(float(mid@right)/4))
        if key in done: continue
        done.add(key); ray=shapely.LineString([mid-h*2,mid+h*44]); over=[b for b in A if abs(b["u"]@right)>.45]; far=max([(b["at"]-mid)@h+b["half"]/abs(b["u"]@right) for b in over] or [4.]); goes=[b for b in A if b["u"]@h>.7]; edge=max([(b["at"]-mid)@right+b["half"] for b in goes]+[a["in"]*a["wide"]/2+1.3]); left=min([(b["at"]-mid)@right-b["half"] for b in goes+[a]]); ph=phase(axis,h); ideal=mid+h*(far+1.2)+right*(edge+1.)
        j=pole(ideal,1)
        if j is not None:
            off=(np.array(poles[j][:2])-mid)@right; long=float(np.clip(off,*OUT_ARM)) if off>1.6 else 0; turn=math.atan2(-right[1],-right[0])
            face=math.atan2(-h[1],-h[0])
            if long: poles[j][2]=0; beams.append([j,turn,long]); heads.append([j,long,turn,5.6,face,ph,0])
            if a["in"]>2 and long>6: heads.append([j,long-a["wide"]*1.1,turn,5.6,face,ph,0])
            if not long: heads.append([j,.34,turn if off>0 else turn+math.pi,4.6,face,ph,0])
        s=pole(mid+h*(far+1.2)+right*(left-1.),1)
        if s is not None and s!=j: heads.append([s,.34,math.atan2(-right[1],-right[0]),4.4,math.atan2(-h[1],-h[0]),ph,0])
    for a in A:
        u=a["u"]; side=np.array([-u[1],u[0]]); near=max([0]+[b["half"]/max(.45,abs(b["u"]@side)) for b in A if abs(b["u"]@side)>.45]); ends=[]
        for s in(1,-1): ends.append(pole(a["at"]+u*(near+1.6)+side*s*(a["half"]+1.),2,6.,6.))
        if None in ends or ends[0]==ends[1]: continue
        ph=phase(axis,side)
        for m,o in(ends,ends[::-1]):
            d=np.array(poles[o][:2])-poles[m][:2]; face=math.atan2(d[1],d[0]); heads.append([m,.27,face+math.pi/2*(1 if len(heads)%2 else -1),2.75,face,ph,1])
    return poles,beams,heads
def signals():
    net=json.loads(drives()); P=[]; B=[]; H=[]
    for k in range(len(net["lights"])):
        p,b,h=plan(net,k); n=len(P); P+=[[round(float(x),2),round(float(y),2),s] for x,y,s in p]; B+=[[n+j,round(t%math.tau,3),round(l,2)] for j,t,l in b]; H+=[[n+j,round(float(o),2),round(t%math.tau,3),z,round(f%math.tau,3),k,ph,kind] for j,o,t,z,f,ph,kind in h]
    return {"poles":P,"beams":B,"heads":H}
if __name__=="__main__":
    s=signals(); print({k:len(v) for k,v in s.items()},"pole sizes",collections.Counter(p[2] for p in s["poles"]),"heads for walkers",sum(h[7] for h in s["heads"]))
