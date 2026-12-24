import sys,json,glob,math,pathlib
sys.dont_write_bytecode=True
from land import to,LAT,LON,KX,KZ,MX,MY
GAME=pathlib.Path("/Users/sean/Developer/ottawa-3000/.claude/worktrees/u-next/build/unreal/places"); BEND=-0.00868
def spot(x,z): e,n=to.transform(LON+x/KX,LAT-z/KZ); return round(float(e-MX),2),round(float(n-MY),2)
def rows(kind):
    for f in sorted((GAME/kind).glob("*.json")):
        for r in json.loads(f.read_text()):
            if isinstance(r,dict) and "mesh" in r: x,y=spot(r["at"][0],r["at"][2]); s=r.get("scale",1); s=[round(v,3) for v in s] if isinstance(s,list) else s; yield r["mesh"],x,y,round(math.remainder(-math.radians(r.get("yaw",0))+BEND-math.pi/2,2*math.pi),3),s[0] if isinstance(s,list) and len(set(s))==1 else s
SAME={"flame_hill":("flame","both"),"monument_1812_stones":("war_1812","both"),"fence_hill_pier":("hill_pier","both"),"fence_hill_bare_pier":("hill_pier_bare","both"),"fence_hill_lamp_pier":("hill_pier_lamp","both"),"gate_hill_lamp_pier":("hill_gate_lamp","both"),"gate_hill_great_pier":("hill_gate_great","both"),
"fence_hill_wall_a":("hill_wall_a","both"),"fence_hill_wall_b":("hill_wall_b","both"),"fence_hill_wall_c":("hill_wall_c","both"),"fence_hill_wall_new":("hill_wall_new","both"),"fence_hill_wall_short":("hill_wall_short","both"),"fence_hill_unit":("hill_iron","today"),
"gate_hill_bay":("hill_gate_bay","today"),"gate_hill_twisted":("hill_gate_twisted","today"),"gate_hill_straight":("hill_gate_straight","today"),"bollard_hill":("bollard_granite","today"),"bollard_hill_black":("bollard_steel","today")}
out=[]; count={}
def add(model,x,y,turn,size,world):
    count[model]=count.get(model,0)+1; out.append({"id":f"{model}-{count[model]}","model":model,"x":x,"y":y,"turn":turn,"size":size,"world":world})
for mesh,x,y,turn,size in rows("hill"):
    if mesh not in SAME: continue
    model,world=SAME[mesh]; add(model,x,y,turn,size,world)
    if mesh.startswith("fence_hill_wall_"): add("hill_rail_short" if mesh.endswith("short") else "hill_rail",x,y,turn,size,"today")
    if mesh.startswith("fence_hill_wall_") and mesh!="fence_hill_wall_short": add("hill_green",x,y,turn,size,"solarpunk")
f=pathlib.Path(sys.argv[1]); old=[r for r in json.loads(f.read_text())] if f.exists() else []
new=out+[r for r in old if r["model"] not in count]
f.write_text("[\n"+",\n".join("  "+json.dumps(r,separators=(", ",": ")) for r in new)+"\n]\n"); print(count)
