import json,re,os,functools,numpy as np,shapely
from land import *
OPEN={"food_and_drink","shopping","lodging"}; ALSO={"lifestyle_services/personal_or_beauty_service","lifestyle_services/wellness_service","lifestyle_services/animal_or_pet_service","services_and_business/laundry_service","services_and_business/printing_service","arts_and_entertainment/arts_and_crafts_space","arts_and_entertainment/nightlife_venue","arts_and_entertainment/performing_arts_venue","arts_and_entertainment/movie_theater","sports_and_recreation/sport_or_fitness_facility","travel_and_transportation/vehicle_service"}
BASIC={"bank","bank_or_credit_union","credit_union","pharmacy_and_drug_store","pharmacy","post_office","library","optometrist","dentist"}; NOT={"atm","food_truck","caterer","mover"}
SHORT={"st":"street","ave":"avenue","av":"avenue","rd":"road","dr":"drive","blvd":"boulevard","sq":"square","w":"west","e":"east","n":"north","s":"south","pl":"place","cres":"crescent","prom":"promenade"}; LOOSE={"street","avenue","road","drive","boulevard","square","west","east","north","south","place","rue","ottawa","on","ontario","unit","suite","the","crescent","promenade","market"}
def words(t): return {SHORT.get(w,w) for w in re.findall(r"[a-zà-ÿ]+",(t or "").lower())}
def key(t): w=words(t); return frozenset(w-LOOSE) or frozenset(w-{"rue","ottawa","on","ontario"})
def tidy(n):
    n=re.split(r"\s+[-–|:]\s+|\s*\(|\s*[|,]\s*",n.strip())[0].strip(); n=re.sub(r"\s+(Inc|Ltd|Limited|LLC|Corp)\.?$","",n,flags=re.I); n=re.sub(r"\s+(Ottawa|Downtown|ByWard Market|Byward Market|Rideau|Sparks|Elgin|Bank)$","",n) if len(n.split())>2 else n; return n[:34].strip()
def shops():
    f=HERE/"cache/shops1.json"
    if f.exists(): return json.loads(f.read_text())
    P,T,L,Lt,W,Wt=world(); streets=[(l,key(t.get("name")),t) for l,t in L if t.get("name") and t["highway"] not in("motorway","motorway_link","trunk_link")]; S=shapely.STRtree([l for l,_,_ in streets]); F=[]
    for e in json.loads((HERE/"cache/ov_place.geojson").read_text())["features"]:
        p=e["properties"]; h=(p.get("taxonomy") or {}).get("hierarchy") or [""]; b=p.get("basic_category") or ""; n=((p.get("names") or {}).get("primary") or "").strip()
        if not n or b in NOT or not(h[0] in OPEN or "/".join(h[:2]) in ALSO or b in BASIC) or (p.get("confidence") or 0)<.6 or p.get("operating_status") in("permanently_closed",): continue
        x,y=local([e["geometry"]["coordinates"]])[0]
        if abs(x)<1400 and abs(y)<1400: a=((p.get("addresses") or [{}])[0].get("freeform") or ""); F.append((x,y,tidy(n),h[0]+"/"+b,p["confidence"],a,p.get("version") or 0))
    seen={}
    for r in sorted(F,key=lambda r:-r[4]):
        k=re.sub(r"[^a-z0-9]","",r[2].lower())[:12]
        if not any(np.hypot(r[0]-q[0],r[1]-q[1])<60 for q in seen.get(k,[])): seen.setdefault(k,[]).append(r)
    F=[r for v in seen.values() for r in v]; walls={}; got=0; named=0
    def sides(i):
        if i in walls: return walls[i]
        q=shapely.geometry.polygon.orient(P[i][1],1.); c=np.array(q.simplify(.35).exterior.coords); out=[]
        for a,b in zip(c[:-1],c[1:]):
            l=np.hypot(*(b-a))
            if l<3.2: continue
            n=np.array([b[1]-a[1],a[0]-b[0]])/l; m=(a+b)/2; ray=shapely.LineString([m+n*.4,m+n*24]); block=[k for k in T.query(ray,predicate="intersects") if P[k][1].intersection(ray).length>.5]; near=min((P[k][1].distance(shapely.Point(m)) for k in block),default=99); far=[(shapely.Point(m).distance(streets[k][0].intersection(ray)),streets[k][1]) for k in S.query(ray,predicate="intersects")]; far=[v for v in far if v[0]<near]
            if far: out.append((a,b,l,n,{k for _,k in far},min(d for d,_ in far),[]))
        walls[i]=out; return out
    for r in F:
        x,y,n,kind,sure,addr,_=r; pt=shapely.Point(x,y); street=key(re.sub(r"^[\d\w\-]*\d[\w\-]*\s+","",addr.split(",")[0])); best=None
        for i in T.query(pt,predicate="dwithin",distance=22):
            d0=P[i][1].distance(pt)
            for s in sides(int(i)):
                a,b,l,nn,ks,df,_=s; t=float(np.clip(np.dot([x-a[0],y-a[1]],b-a)/l,0,l)); d=float(np.hypot(*(a+(b-a)/l*t-[x,y]))); same=bool(street) and any(street&k for k in ks); cost=d+d0*1.6-(18 if same else 0)
                if d<38 and (best is None or cost<best[0]): best=(cost,int(i),s,t,same)
        if best: best[2][6].append((best[3],n,kind,sure)); got+=1; named+=best[4]
    out=[]
    for i,ss in walls.items():
        for a,b,l,n,_,_,list1 in ss:
            room=max(1,int(l/4.2)); keep=sorted(sorted(list1,key=lambda v:-v[3])[:room]); m=len(keep)
            if not m: continue
            w=min(l/m,9.5); at=np.array([k[0] for k in keep]); pos=np.clip(at,w/2,l-w/2)
            for _ in range(40):
                for k in range(m-1):
                    over=w-(pos[k+1]-pos[k])
                    if over>0: pos[k]-=over/2; pos[k+1]+=over/2
                pos=np.clip(pos,w/2,l-w/2)
            pos=pos if (np.diff(pos)>w*.8).all() else (np.arange(m)+.5)*l/m
            for q,(t,name,kind,sure) in zip(pos,keep): c=a+(b-a)/l*q; u=(b-a)/l; out.append([round(float(c[0]-u[0]*w/2),2),round(float(c[1]-u[1]*w/2),2),round(float(c[0]+u[0]*w/2),2),round(float(c[1]+u[1]*w/2),2),name,kind])
    d=HERE/f"cache/tmp_shops_{os.getpid()}"; d.write_text(json.dumps(out,ensure_ascii=False,separators=(",",":"))); os.replace(d,f); print(len(F),"places",got,"on a wall",named,"on the street of their address",len(out),"signs"); return out
if __name__=="__main__":
    import time; t=time.time(); o=shops(); print(round(time.time()-t,1),"s"); near=[s for s in o if 330<s[0]<420 and 680<s[1]<800]; print(len(near)); [print(*s) for s in near[:24]]
