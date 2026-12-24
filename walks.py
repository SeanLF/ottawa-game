import json,functools,numpy as np,shapely,collections
from scipy.spatial import cKDTree
from land import HERE,local
import bridges
FOOT={"footway","pedestrian","path","steps","living_street","cycleway"}; ROAD={"residential","tertiary","secondary","primary","unclassified","service"}
PULL={"bus_stop":2,"train_station":14,"metro_station":14,"light_rail_and_subway_stations":14,"shopping_center":10,"museum":8,"landmark_and_historical_building":4,"park":2,"restaurant":1.4,"cafe":1.4,"coffee_shop":1.4,"bar":1.2,"hotel":2}
@functools.lru_cache(1)
def pull():
    at,w=[],[]
    for f in json.loads((HERE/"cache/ov_place.geojson").read_text())["features"]:
        q=f["properties"]
        if (q.get("confidence") or 0)<.55: continue
        at.append(local([f["geometry"]["coordinates"]])[0]); w.append(PULL.get((q.get("categories") or {}).get("primary"),.6))
    return cKDTree(np.array(at)),np.array(w)
def busy(p):
    T,w=pull(); l=shapely.LineString(p); pts=[l.interpolate(d).coords[0] for d in np.arange(0,l.length+1,20.)]; return round(float(np.mean([w[T.query_ball_point(q,45)].sum() for q in pts])),1)
@functools.lru_cache(1)
def walks():
    nodes={}; ways=[]; seen=collections.Counter(); shut=shapely.unary_union([shapely.Polygon([p[:2] for p in d['rings'][0]]).buffer(1.) for d in bridges.served()['decks'] if d['closed']]); shapely.prepare(shut)
    def node(p):
        k=(round(p[0],1),round(p[1],1)); return nodes.setdefault(k,len(nodes))
    for e in json.loads((HERE/"cache/ov_segment.geojson").read_text())["features"]:
        q=e["properties"]; c=q.get("class")
        if q.get("subtype")!="road" or c not in FOOT|ROAD or c=="service": continue
        if any("is_tunnel" in (f.get("values") or []) or "is_indoor" in (f.get("values") or []) for f in q.get("road_flags") or []): continue
        kind=0 if c in("footway","path","steps") else 1 if c in("pedestrian","living_street") else 2 if c=="cycleway" else 3; seen[c]+=1
        xy=np.array(local(e["geometry"]["coordinates"])); s=np.r_[0,np.cumsum(np.hypot(*np.diff(xy,axis=0).T))]
        if s[-1]<.5: continue
        cuts=sorted({0.,1.}|{round(k["at"],6) for k in q.get("connectors") or []}); line=shapely.LineString(xy); at=lambda t: np.array(line.interpolate(t,normalized=True).coords[0])
        for a,b in zip(cuts,cuts[1:]):
            if (b-a)*s[-1]<.3: continue
            if shut.intersects(shapely.LineString([at(a),at((a+b)/2),at(b)])) and any('is_bridge' in (f.get('values') or []) for f in q.get('road_flags') or []): continue
            mid=xy[(s/s[-1]>a+1e-6)&(s/s[-1]<b-1e-6)]; p=np.vstack([at(a),mid,at(b)]) if len(mid) else np.vstack([at(a),at(b)]); p=np.array(shapely.LineString(p).simplify(.15).coords)
            ways.append([kind,node(p[0]),node(p[-1]),busy(p),*[round(float(v),1) for v in p.ravel()]])
    return json.dumps(ways,separators=(",",":")).encode(),seen,len(nodes)
if __name__=="__main__":
    b,seen,n=walks(); w=json.loads(b); print(len(w),"ways",n,"places",round(len(b)/1e6,2),"MB",seen); d=collections.Counter(k for x in w for k in x[1:3]); print("dead ends",sum(v==1 for v in d.values()))
