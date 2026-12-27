import water, shapely, numpy as np

Q, V, T = water.water()[:3]
for k in T.query(shapely.box(60, 360, 210, 520), predicate="intersects"):
    print(k, V[k], round(Q[k].area), [round(v) for v in Q[k].bounds])
print(water.level([[128, 440], [140, 430], [120, 452], [150, 420]]))
