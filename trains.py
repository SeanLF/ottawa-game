import collections,heapq,json,math,numpy as np,shapely
from scipy.ndimage import gaussian_filter1d,median_filter
from land import CHUNK,HERE,PAD,heights,local
LINE="Confederation Line"; REPO=HERE.parents[2]; WEST,EAST=-3110.,3760.; FROM,TO="Tunney's Pasture","Tremblay"; NEAR=30.; STEEP=.04; TITLES={"UOTTAWA":"uOttawa","PARLIAMENT / PARLEMENT":"Parliament","TUNNEY'S PASTURE":"Tunney's Pasture"}
def floor(p):
    out=[]
    for x,y in p:
        a,b=int(x//CHUNK),int(y//CHUNK); out.append(heights(a,b)[0][int(y-b*CHUNK+PAD),int(x-a*CHUNK+PAD)])
    return np.array(out,float)
def along(p): return np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]
def ways():
    out=[]
    for e in json.loads((REPO/"data/rail.json").read_text())["elements"]:
        t=e.get("tags",{})
        if t.get("railway")=="light_rail" and LINE in t.get("name","") and "geometry" in e: out.append((e["nodes"],np.array(local([[g["lon"],g["lat"]] for g in e["geometry"]])),1 if t.get("bridge") not in(None,"no") else 2 if t.get("tunnel")=="yes" else 0,500. if t.get("service") else 0.))
    return out
def tracks():
    net=collections.defaultdict(list); spot={}
    for k,(nodes,p,_,extra) in enumerate(W:=ways()):
        spot.update(zip(nodes,p)); long=along(p)[-1]+extra; net[nodes[0]].append((nodes[-1],long,k,1)); net[nodes[-1]].append((nodes[0],long,k,-1))
    def route(start):
        cost={start:0.}; back={}; todo=[(0.,start)]
        while todo:
            c,n=heapq.heappop(todo)
            if c>cost[n]: continue
            for m,l,k,way in net[n]:
                if c+l<cost.get(m,math.inf): cost[m]=c+l; back[m]=(n,k,way); heapq.heappush(todo,(c+l,m))
        return cost,back
    ends=lambda x: sorted(sorted(net,key=lambda n: abs(spot[n][0]-x))[:2],key=lambda n: spot[n][1]); starts=ends(WEST); goals=sorted(net,key=lambda n:-spot[n][0]); found=[route(n) for n in starts]; first=goals[0]; second=next(n for n in goals[1:] if len(net[n])==1 and n in found[0][0] and np.hypot(*(spot[n]-spot[first]))<80)
    if found[0][0][first]+found[1][0][second]>found[0][0][second]+found[1][0][first]: first,second=second,first
    out=[]
    for (cost,back),start,goal in zip(found,starts,(first,second)):
        steps=[]; n=goal
        while n!=start: n,k,way=back[n]; steps.append((k,way))
        p=[]; kind=[]
        for k,way in reversed(steps): q=W[k][1][::way]; p+=list(q if not p else q[1:]); kind+=[W[k][2]]*(len(q)-bool(kind))
        p,kind=np.array(p),np.array(kind); last=int(np.argmax(p[:,0]>EAST)); out.append(profile(p[:last+1],kind[:last+1]))
    return out
def profile(p,kind):
    far=along(p); s=np.linspace(0,far[-1],int(far[-1]/2)+1); q=np.c_[np.interp(s,far,p[:,0]),np.interp(s,far,p[:,1])]; r=np.pad(q,((12,12),(0,0)),"reflect",reflect_type="odd"); q=gaussian_filter1d(r,2.5,axis=0)[12:-12]
    k=kind[np.clip(np.searchsorted(far,s),0,len(kind)-1)]; z=floor(q); low=k==0; low&=~np.convolve(~low,np.ones(7),"same").astype(bool); z=np.interp(s,s[low],median_filter(z[low],15)); z=gaussian_filter1d(eased(z,2*STEEP),6)
    xy=shapely.LineString(q).simplify(.05); keep=np.zeros(len(s),bool); keep[[int(np.hypot(*(q-c).T).argmin()) for c in shapely.get_coordinates(xy)]]=True; keep[::10]=True; keep[-1]=True; keep|=np.r_[False,k[1:]!=k[:-1]]; return q[keep],z[keep],k[keep]
def eased(z,rise):
    low,high=z.copy(),z.copy()
    for a in(range(1,len(z)),range(len(z)-2,-1,-1)):
        for i in a: j=i-1 if a.step>0 else i+1; low[i]=min(low[i],low[j]+rise); high[i]=max(high[i],high[j]-rise)
    return (low+high)/2
def platforms():
    d=json.loads((HERE/"rail/stations.json").read_text())["elements"]
    return [np.array(local([[g["lon"],g["lat"]] for g in e["geometry"]])) for e in d if e["type"]=="way" and e["tags"].get("railway")=="platform" and len(e["geometry"])>3],[(e["id"],np.array(local([[g["lon"],g["lat"]] for g in e["geometry"]]))) for e in d if e["type"]=="way" and e["tags"].get("building")=="train_station"]
def build(z,table,on,clock,spot):
    routes={r["route_id"] for r in table(z,"routes") if r["route_short_name"]=="1" and r["route_type"]=="0"}; trips={t["trip_id"]:t for t in table(z,"trips") if t["route_id"] in routes and any(t["service_id"] in s for s,_ in on)}; calls=collections.defaultdict(list)
    for r in table(z,"stop_times"):
        if r["trip_id"] in trips: calls[r["trip_id"]].append((int(r["stop_sequence"]),clock(r["departure_time"]),r["stop_id"]))
    south,north=tracks(); lines=[south,tuple(a[::-1] for a in north)]; shape=[shapely.LineString(l[0]) for l in lines]; far=[along(l[0]) for l in lines]; plates,halls=platforms(); names={}; halts={}; runs={}; out=[]; seen={}
    for id_,rows in calls.items():
        rows=[(t,s) for _,t,s in sorted(rows)]; here=[(t,s,[g.project(shapely.Point(spot[s][1])) for g in shape]) for t,s in rows if min(g.distance(shapely.Point(spot[s][1])) for g in shape)<NEAR]
        if len(here)<2: continue
        way=0 if here[-1][2][0]>here[0][2][0] else 1; at=[halts.setdefault(s,len(halts)) for _,s,_ in here]; seen.update({s:spot[s] for _,s,_ in here}); d=[]
        for _,s,m in here:
            mid=min((g.centroid for g in map(shapely.Polygon,plates)),key=lambda c: c.distance(shapely.Point(spot[s][1]))); d.append(round(10*(shape[way].project(mid) if mid.distance(shapely.Point(spot[s][1]))<70 else m[way])))
        run=runs.setdefault((way,0,names.setdefault(trips[id_]["trip_headsign"],len(names)),*[v for pair in zip(at,np.diff(d,prepend=0).tolist()) for v in pair]),len(runs)); go=[t for t,_,_ in here]
        for s,shift in on:
            if trips[id_]["service_id"] in s and go[-1]+shift>=0 and go[0]+shift<=86400: out.append([run,0,int(id_) if id_.isdigit() else len(out),go[0]+shift,*np.diff(go).tolist()])
    title=lambda n: TITLES.get(n:=n.split(" O-TRAIN")[0].strip(),n.title()); out.sort(key=lambda r:r[3]); deci=lambda p: np.diff(np.round(p*10).astype(int),axis=0,prepend=0*p[:1].astype(int)).ravel().tolist(); edge=lambda f: np.flatnonzero(np.diff(np.r_[False,f,False])).tolist(); stations=[]
    for name in dict.fromkeys(title(v[0]) for v in seen.values()):
        mine=[v[1] for v in seen.values() if title(v[0])==name]; c=np.mean(mine,0); rings=[r for r in plates if np.hypot(*(r.mean(0)-c))<75 and min(shapely.LineString(l[0]).distance(shapely.Polygon(r)) for l in lines)<4]; k=int(np.hypot(*(south[0]-c).T).argmin())
        stations.append({"name":name,"at":[round(float(v),1) for v in c],"under":bool(south[2][k]==2),"platforms":[deci(r) for r in rings],"own":[i for i,r in halls if np.hypot(*(r.mean(0)-c))<90]})
    return {"routes":["1"],"signs":list(names),"stops":[[round(float(spot[i][1][0]),1),round(float(spot[i][1][1]),1),title(spot[i][0]),spot[i][2]] for i in halts],"paths":[{"at":deci(p),"z":np.diff(np.round(h*100).astype(int),prepend=0).tolist(),"up":edge(k==1),"under":edge(k==2)} for p,h,k in lines],"runs":[list(r) for r in runs],"trips":out,"stations":stations}
