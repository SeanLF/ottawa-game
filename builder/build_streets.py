import collections
import json
import pickle
import sys
import time

import drives
import marks
import network
import streets as S
import strips
import walks
from land import HERE

STEPS = ("net", "lanes", "ground", "marks", "rides", "drives", "export", "walks", "strips")
at = lambda n: HERE / f"cache/{n}"
load = lambda n: pickle.loads(at(n).read_bytes())
save = lambda v, n: at(n).write_bytes(pickle.dumps(v))


def lanes(N):
    E = N["edges"]
    S.tracked(N["spines"])
    for p in N["spines"]:
        for q in p["sections"]:
            q["lanes"] = [dict(l) for l in S.across(E[q["run"][0][0]], q["run"][0][1])]
        S.laid(p, E)
    N["trims"], N["corners"], N["at"] = S.trims(
        N["spines"], E, N["junction"], N["head"], N["arms"], N["members"], N["inner"]
    )
    print("divided streets lined up:", S.aligned(N), "moved apart:", S.apart(N))


def main(steps):
    t = time.time()
    say = lambda *a: print(f"{time.time() - t:6.1f} s", *a, flush=True)
    if "net" in steps:
        N = S.network()
        N.pop("houses")
        save(N, "st1_net.pkl")
        say(len(N["spines"]), "streets")
    N = load("st1_net.pkl")
    N["houses"] = [p for _, p, _ in S.world()[0]]
    if "lanes" in steps and "net" not in steps:
        lanes(N)
        save({k: v for k, v in N.items() if k != "houses"}, "st1_net.pkl")
        say("lanes laid")
    if {"net", "lanes"} & set(steps):
        save(S.slim(N), "st1_slim.pkl")
    cells = S.surfaces(N) if "ground" in steps else load("st1_ground.pkl")[0]
    if {"ground", "marks"} & set(steps):
        cells, seams = marks.filled(N, cells, marks.medians())
        say(len(seams), "seams between opposite carriageways closed")
    if {"net", "lanes", "ground"} & set(steps):
        B = S.strands(N["spines"], N["edges"])
        save((cells, B), "st1_ground.pkl")
        say(len(cells), "blocks of ground", len(B), "cycle lanes")
    if {"ground", "marks"} & set(steps):
        cells, gone = marks.opened(cells)
        B = load("st1_ground.pkl")[1]
        save((cells, B), "st1_ground.pkl")
        say(len(gone), "medians opened at a crossing", round(sum(g.area for g in gone)), "m2")
    if "marks" in steps:
        C, control, cut, M = marks.built(N, cells, gone)
        save(M, "st1_marks.pkl")
        save((C, control, cut), "st1_cross.pkl")
        say(
            len(M),
            "marks",
            len(C),
            "crossings",
            sum(all(c["lands"]) for c in C),
            "with a sidewalk at both ends",
            dict(collections.Counter(control.values())),
        )
    if "rides" in steps:
        import functools

        import ends
        import roads

        import yards

        say(*yards.built(roads.mapped))
        around = functools.lru_cache(None)(lambda i, j: ends.whole(roads.wide(i, j, 1, roads.mapped)))
        v, B, n, far = ends.settled(
            ends.rides(S.survey()),
            S.strands(N["spines"], N["edges"]),
            lambda p: around(int(p.x // S.CELL), int(p.y // S.CELL)),
            [S.shapely.LineString(m[2]) for m in load("st1_marks.pkl") if m[0] == 4],
        )
        save((v, B), "st1_rides.pkl")
        say(
            len(v),
            "bike paths",
            len(B),
            "cycle lanes",
            n,
            "of them cut back,",
            round(far),
            "m that ended in the open road",
            dict(collections.Counter(w for _, w, _, _ in v).most_common(5)),
        )
    if "drives" in steps:
        _, control, cut = load("st1_cross.pkl")
        d = drives.built(N, control, cut)
        drives.FILE.write_text(json.dumps(d, separators=(",", ":")))
        drives.say(d)
    if "export" in steps:
        network.write()
    if "walks" in steps:
        v, seen, n = walks.built()
        walks.FILE.write_text(json.dumps(v, separators=(",", ":")))
        say(len(v), "walking paths", n, "places", dict(seen))
    if "strips" in steps:
        v = strips.built(N)
        strips.FILE.write_bytes(pickle.dumps(v))
        say(len(v[0]), "Solarpunk strips", len(v[2]), "trees in beds")
    say("done")


if __name__ == "__main__":
    main(sys.argv[1:] or STEPS)
