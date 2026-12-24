import functools,pickle,math,numpy as np,shapely
from scipy.ndimage import gaussian_filter1d
from land import HERE,CELL
KIND={"path":8,"ride":9,"rail":10,"rill":11,"bed":12}
PLAN=((15.,(("bed",1.6),("ride",3.),("bed",1.4),("path",2.6),("rill",1.),("rail",3.2),("bed",1.6))),(10.5,(("bed",1.1),("ride",2.6),("path",2.4),("rail",3.2),("bed",1.1))),(11.5,(("bed",1.6),("ride",3.),("rill",.9),("path",3.4),("bed",1.6))),(8.,(("bed",1.4),("ride",2.6),("path",2.4),("bed",1.2))),(5.,(("bed",1.),("path",3.),("bed",.8))),(0.,(("path",3.),)))
def plan(width,rail):
    for least,v in PLAN:
        if width>=least and (rail or not any(k=="rail" for k,_ in v)): return v
    return PLAN[-1][1]
def shares(width,rail):
    v=plan(width,rail); fixed=sum(w for k,w in v if k!="bed"); beds=[w for k,w in v if k=="bed"]; spare=width-fixed; scale=spare/sum(beds) if beds and spare>0 else 1.; at=width/2; out=[]
    for k,w in v:
        w=w*scale if k=="bed" else w*min(1.,width/fixed); out.append((k,at,at-w)); at-=w
    return out
RANK={"primary":4,"secondary":3,"tertiary":2,"unclassified":1,"residential":1,"living_street":0}
RAILS={"Rideau Street","Wellington Street","Bank Street","Elgin Street","Somerset Street West","Carling Avenue","Montreal Road","St. Laurent Boulevard","Bronson Avenue"}
def ribbons(N,least=12.):
    out=[]; E=N["edges"]
    for p in N["spines"]:
        for q in p["sections"]:
            e=E[q["run"][0][0]]; c=e["class"].replace("_link","")
            if c not in RANK: continue
            u=np.flatnonzero((p["s"]>=q["from"]-1e-6)&(p["s"]<=q["to"]+1e-6)&(p["place"]==0)); cuts=np.flatnonzero(np.diff(u)>1)+1
            for k in np.split(u,cuts):
                if len(k)<3 or p["s"][k[-1]]-p["s"][k[0]]<least: continue
                l,r=(gaussian_filter1d(np.interp(k,k[~p["mouth"][k]],p["kerb"][s][k][~p["mouth"][k]]) if (~p["mouth"][k]).any() else p["kerb"][s][k],4.,mode="nearest") for s in(0,1)); wide=float(np.percentile(l+r,15)); mid=(l-r)/2
                for kind,a,b in shares(wide,e.get("name") in RAILS): at=p["at"][k]+p["normal"][k]*(mid+(a+b)/2)[:,None]; out.append({"kind":kind,"wide":a-b,"rank":RANK[c],"from":float(p["s"][k[0]]),"at":at})
    out.sort(key=lambda v:v["rank"]); return out
if __name__=="__main__":
    import collections
    R=ribbons(pickle.loads((HERE/"cache/st1_net.pkl").read_bytes())); (HERE/"cache/st1_strips.pkl").write_bytes(pickle.dumps(R)); m=collections.Counter()
    for v in R: m[v["kind"]]+=float(np.hypot(*np.diff(v["at"],axis=0).T).sum())/1000
    print(len(R),"strips",{k:f"{v:.0f} km" for k,v in m.items()})
