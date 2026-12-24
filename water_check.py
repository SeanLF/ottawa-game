import base64,json,sys,numpy as np,shapely
import land,water
CELL=land.CELL; floats=lambda s,n: np.frombuffer(base64.b64decode(s),"<f4").reshape(-1,n)
def block(i,j):
    f=land.HERE/f"cache/t27_{i}_{j}.json"
    if not f.exists(): return None
    d=json.loads(f.read_bytes()); return d if "shore" in d else None
def ground(d,x,y):
    n=d["n"]; g=np.frombuffer(base64.b64decode(d["ground"]),"<f4").reshape(n,n); u,v=(x-d["i"]*CELL)/2,(y-d["j"]*CELL)/2; a,b=np.clip(u.astype(int),0,n-2),np.clip(v.astype(int),0,n-2); p,q=u-a,v-b; low=p+q<=1
    return np.where(low,g[b,a]*(1-p-q)+g[b,a+1]*p+g[b+1,a]*q,g[b+1,a+1]*(p+q-1)+g[b+1,a]*(1-p)+g[b,a+1]*(1-q))
def worst(name,at,miss,limit,left):
    if not len(miss): print("none ",name); return 0
    k=np.argsort(-miss)[:5]; bad=miss>limit; print("FAIL" if bad.mean()>left else "ok  ",name,f"{bad.sum()} of {len(miss)} over {limit}, middle {np.median(miss):.2f}",[(round(float(at[q,0])),round(float(at[q,1])),round(float(miss[q]),2)) for q in k]); return int(bad.mean()>left)
def main():
    B={(i,j):d for i in range(-18,18) for j in range(-18,18) if (d:=block(i,j))}; at,over,under,room=[],[],[],[]
    for r in water.runs():
        for off,side in((.75,0),(1.6,1)):
            p=r.at+r.out*off; c=np.floor(p/CELL).astype(int)
            for q in {tuple(x) for x in c}:
                if q not in B: continue
                k=(c==q).all(1); h=ground(B[q],*p[k].T)-r.top[k]; at.append(p[k]); (over if side==0 else under).append(np.maximum(0,h) if side==0 else np.abs(h)); (under if side==0 else over).append(np.zeros(k.sum()))
        room.append(np.c_[r.at,r.top-r.level,np.full(len(r.at),r.sort)])
    at,over,under=np.vstack(at),np.concatenate(over),np.concatenate(under); R=np.vstack(room); fails=worst("ground stands above the coping",at,over,.12,.01)+worst("step or hole behind the coping",at,under,.35,.03)
    C=R[R[:,3]==water.CANAL]; fails+=worst("canal water is not 0.3 to 1.7 m under the edge",C,np.maximum(.3-C[:,2],C[:,2]-1.7),0,.01)
    f=water.water().flights[0]; z=[water.f_level(f,k) for k in range(-1,len(f.walls))]; lifts=np.diff(z); print("lifts",lifts.round(2),"sum",round(sum(lifts),1)); fails+=int((lifts<1.8).any() or (lifts>3.8).any())
    for k,wall in enumerate(f.walls):
        drop=wall-water.f_level(f,k); shared=k+1<len(f.walls) and f.walls[k+1]-wall<1; good=.3<=drop<=1.2 or shared and drop<=5; print("ok  " if good else "FAIL",f"chamber {k+1}: wall {wall:.2f}, water {drop:.2f} below",'"one lift down, next chamber has the same wall top"' if drop>1.2 else ""); fails+=not good
    return fails
if __name__=="__main__": sys.exit(min(1,main()))
