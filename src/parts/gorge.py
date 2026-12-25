"""The ground of the page round Sappers' Bridge and Dufferin Bridge, for bridges.mjs: gorge.json has the heights every two metres from its corner on, row by row to the north.

usage: python gorge.py <grow> <gorge.json>
"""
import base64,json,pathlib,sys,numpy as np
GROW=pathlib.Path(sys.argv[1]); CELL,STEP=128,2; X0,Y0,X1,Y1=70,366,184,488
BLOCKS={}
def corner(x,y):
    i,j=x//CELL,y//CELL
    if (i,j) not in BLOCKS:
        d=json.loads((GROW/f"cache/t33_{i}_{j}.json").read_text()); BLOCKS[i,j]=np.frombuffer(base64.b64decode(d["ground"]),"<f4").reshape(d["n"],d["n"])
    return round(float(BLOCKS[i,j][(y-j*CELL)//STEP,(x-i*CELL)//STEP]),2)
pathlib.Path(sys.argv[2]).write_text(json.dumps({"x":X0,"y":Y0,"n":(X1-X0)//STEP+1,"z":[corner(x,y) for y in range(Y0,Y1+1,STEP) for x in range(X0,X1+1,STEP)]},separators=(",",":"))+"\n")
