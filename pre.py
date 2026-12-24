import sys,time,tile
from concurrent.futures import ProcessPoolExecutor
def one(c):
    try: tile.build(*c); return 0
    except Exception as e: print(c,repr(e)[:160],flush=True); return 1
if __name__=="__main__":
    r=int(sys.argv[1]); cs=sorted({(i+a,j+b) for a,b in ((0,0),(2,5)) for i in range(-r,r+1) for j in range(-r,r+1)},key=lambda c:c[0]**2+c[1]**2); t=time.time(); tile.world()
    with ProcessPoolExecutor(5) as p: bad=sum(p.map(one,cs))
    print(len(cs),"blocks",bad,"failed",round(time.time()-t),"s")
