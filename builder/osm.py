import functools
import json
import os
import subprocess
from xml.sax.saxutils import quoteattr as q

from land import DATA, HERE, MX, MY, back

RAW = HERE / "cache/osm_inner.json"
CARS = {h + e for h in ("motorway", "trunk", "primary", "secondary", "tertiary") for e in ("", "_link")} | {
    "unclassified",
    "residential",
    "living_street",
    "service",
    "busway",
}
WIDE = (*back.transform(MX - 3700, MY - 3700)[::-1], *back.transform(MX + 3700, MY + 3700)[::-1])


@functools.lru_cache(1)
def osm():
    ways, nodes = {}, {}
    for e in json.loads(RAW.read_text())["elements"]:
        if e["type"] == "node":
            nodes[e["id"]] = e.get("tags", {})
        else:
            ways[e["id"]] = e
    for name in ("roads", "local"):
        for e in json.loads((DATA / f"{name}.json").read_text())["elements"]:
            if (
                e["type"] == "way"
                and e["id"] not in ways
                and any(WIDE[0] < p["lat"] < WIDE[2] and WIDE[1] < p["lon"] < WIDE[3] for p in e["geometry"])
            ):
                ways[e["id"]] = e
    return ways, nodes


def drivable(t):
    return (
        t.get("highway") in CARS
        and t.get("area") != "yes"
        and not (t["highway"] == "service" and t.get("service") in ("parking_aisle", "drive-through"))
        and t.get("indoor") != "yes"
    )


def xml(ways, nodes):
    at = {n: p for w in ways for n, p in zip(w["nodes"], w["geometry"])}
    tag = lambda t: "".join(f"<tag k={q(k)} v={q(v)}/>" for k, v in t.items())
    yield '<?xml version="1.0" encoding="UTF-8"?>\n<osm version="0.6">\n'
    for n, p in at.items():
        yield f'<node id="{n}" lat="{p["lat"]:.7f}" lon="{p["lon"]:.7f}" version="1">{tag(nodes.get(n, {}))}</node>\n'
    for w in ways:
        yield (
            f'<way id="{w["id"]}" version="1">'
            + "".join(f'<nd ref="{n}"/>' for n in w["nodes"])
            + tag(w["tags"])
            + "</way>\n"
        )
    yield "</osm>\n"


def streets2():
    out = HERE / "cache/osm2streets.json"
    if not out.exists():
        ways, nodes = osm()
        x = HERE / f"cache/tmp_{os.getpid()}.xml"
        k = HERE / f"cache/tmp_{os.getpid()}.net"
        with x.open("w") as f:
            f.writelines(xml([w for w in ways.values() if drivable(w["tags"])], nodes))
        subprocess.run(["node", "net/run.mjs", x, k], cwd=HERE, check=True, stderr=subprocess.DEVNULL, timeout=100)
        os.replace(k, out)
        x.unlink()
    return json.loads(out.read_text())


if __name__ == "__main__":
    import collections as C

    d = streets2()
    R = dict(d["roads"]) if isinstance(d["roads"], list) else d["roads"]
    I = dict(d["intersections"]) if isinstance(d["intersections"], list) else d["intersections"]
    print(len(R), "roads", len(I), "junctions", (HERE / "cache/osm2streets.json").stat().st_size // 1000, "kB")
    r = list(R.values())
    print(
        C.Counter(l["lt"] if isinstance(l["lt"], str) else json.dumps(l["lt"]) for x in r for l in x["lane_specs_ltr"])
    )
    print(d["gps_bounds"], d["config"])
    print(
        C.Counter(l["width"] for x in r for l in x["lane_specs_ltr"]).most_common(9),
        C.Counter(x["kind"] + " " + x["control"] for x in I.values()),
    )
    print("short", sorted(x["center_line"]["length"] / 1e4 for x in r)[:12])
