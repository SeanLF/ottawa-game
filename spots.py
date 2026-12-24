"""Where the search sets him down in a neighbourhood: on the nearest residential street with houses on both sides, looking along it."""
import json,math,sys,numpy as np
from far import OUT
HOMES,REACH,ASIDE,LEAST=("residential","living_street"),1500,38,3
def streets():
    import pyarrow.parquet as pq,shapely
    from squares import REGION,flat
    rows=[(np.asarray(shapely.simplify(shapely.linestrings(flat()(np.array(r["lon"]),np.array(r["lat"]))),.5).coords),k) for r in pq.read_table(REGION/"way.parquet",columns=["lon","lat","tags"]).to_pylist() if (k:=dict(r["tags"])).get("highway") in HOMES and k.get("tunnel") in(None,"no")]
    P=np.vstack([np.c_[p[:-1],p[1:],np.full(len(p)-1,n)] for n,(p,_) in enumerate(rows)]); return P,[k.get("name","") for _,k in rows]
def houses():
    import pyarrow.parquet as pq,shapely
    from squares import shapes
    R,G=shapes("building","class","is_underground"); G=[g for r,g in zip(R,G) if not r["is_underground"] and r["class"] not in("garage","shed","garages","carport")]; A=shapely.area(np.array(G)); return shapely.get_coordinates(shapely.centroid(np.array(G)))[(A>45)&(A<700)]
def spot(x,y,S,names,near):
    """x, y, look and street name, or nothing where no such street lies within reach."""
    a,b=S[:,:2],S[:,2:4]; v=b-a; l=np.hypot(*v.T); m=(a+b)/2; far=np.hypot(*(m-[x,y]).T)
    for k in np.argsort(far):
        if far[k]>REACH: return None
        if l[k]<25 or not names[int(S[k,4])]: continue
        u=v[k]/l[k]; H=near(m[k],l[k]/2+ASIDE)-m[k]; along,side=H@u,H@[-u[1],u[0]]; ok=(abs(along)<l[k]/2+10)&(abs(side)<ASIDE)&(abs(side)>7)
        if min((ok&(side>0)).sum(),(ok&(side<0)).sum())<LEAST: continue
        ahead=[(near(m[k]+w*60,60).shape[0],w) for w in(u,-u)]; w=max(ahead,key=lambda q:q[0])[1]; at=m[k]-w*min(l[k]/2-6,20); return [round(float(at[0]),1),round(float(at[1]),1),round(math.atan2(w[1],w[0])%(2*math.pi),2),names[int(S[k,4])]]
if __name__=="__main__":
    from scipy.spatial import cKDTree
    S,names=streets(); H=houses(); T=cKDTree(H); near=lambda p,r: H[T.query_ball_point(p,r)]; areas=[r for r in json.loads((OUT.parent/"finds-names-1.json").read_text()) if r[2]=="area"]; out={}
    for name,_,_,x,y,_ in areas:
        s=spot(x,y,S,names,near)
        if s: out[f"{name} {x} {y}"]=s
    f=OUT.parent/"finds-spots-1.json"; f.write_text(json.dumps(out,ensure_ascii=False,separators=(",",":"))); print(len(areas),"areas,",len(out),"with a spot,",f.stat().st_size,"bytes"); print([r[0] for r in areas if f"{r[0]} {r[3]} {r[4]}" not in out][:60])
    for r in areas:
        if any(w in r[0] for w in("Chapel Hill","Kanata Lakes","Barrhaven","Old Chelsea","Glebe")): print(r[0],r[3:5],out.get(f"{r[0]} {r[3]} {r[4]}"))
    c=(15949,3261); print("around Citrine Street:",sorted((round(math.hypot(r[3]-c[0],r[4]-c[1])),r[0]) for r in areas)[:5])
