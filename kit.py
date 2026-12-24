import json,sys,pathlib,numpy as np
W=pathlib.Path("/Users/sean/Developer/ottawa-3000/.claude/worktrees/u-all"); sys.dont_write_bytecode=True; sys.path.insert(0,str(W/"unreal/models")); import mesh
from importlib import import_module as im
out=pathlib.Path(__file__).parent/"models/kit"; out.mkdir(exist_ok=True); P={}
for m in ("fixtures","seats","streetlamps","grit","street","tramstop","lawn","garden","shore"):
    try: q=im(m); p=q.pieces() if hasattr(q,"pieces") else q.PIECES; P[m]=p; print(m,list(p)[:40])
    except Exception as e: print(m,"no",repr(e)[:120])
want={"lamp_street":[("streetlamps","lamp_market_one"),("streetlamps","lamp_market_one_lens")],"lamp_park":[("streetlamps","lamp_park"),("streetlamps","lamp_park_lens")],"bench":[("seats","bench_plank")],"bench_rib":[("seats","bench_rib")],"chair":[("seats","chair_muskoka_cedar")],"hoop":[("fixtures","hoop_bikes")],"bin":[("lawn","bin_hill")],"fountain":[("fixtures","fountain")],"bollard":[("fixtures","bollard")],"stop":[("tramstop","stop_shelter"),("tramstop","stop_shelter_panes"),("tramstop","stop_post")]}
for name,parts in want.items():
    try:
        m=mesh.Mesh()
        for a,b in parts: m.join(P[a][b]())
        tri,size=mesh.write(out/f"{name}.glb",m); v=np.concatenate([x[0][:,:3] for s in m.slots.values() for x in s]); print(name,tri,"tri",np.round(v.min(0),2),np.round(v.max(0),2),list(m.slots))
    except Exception as e: print(name,"failed",repr(e)[:160])
