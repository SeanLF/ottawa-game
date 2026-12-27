"""Ground and crowns of Parliament Hill out of the open laser scan of Ottawa-Gatineau 2020 (NRCan CanElevation, Open Government Licence - Canada). python -I scanfetch.py <new folder>"""

import json
import pathlib
import sys

import numpy as np
from laspy import Bounds, CopcReader

HOME = "https://canelevation-lidar-point-clouds.s3.ca-central-1.amazonaws.com/pointclouds_nuagespoints/VILLE_OTTAWA/Ottawa_Gatineau_2020/"
TILES = ("3675031", "3675032")
MID = (445492.77988908, 5029917.85523479)
BOX = (-520.0, 230.0, 60.0, 690.0)


def main(out):
    got = []
    for tile in TILES:
        with CopcReader.open(HOME + tile + ".copc.laz") as r:
            p = r.query(
                Bounds(
                    mins=np.array([MID[0] + BOX[0], MID[1] + BOX[1]]), maxs=np.array([MID[0] + BOX[2], MID[1] + BOX[3]])
                )
            )
            got.append(
                [
                    np.array(p.x) - MID[0],
                    np.array(p.y) - MID[1],
                    np.array(p.z),
                    np.array(p.classification),
                    np.array(p.gps_time),
                ]
            )
            print(tile, len(p), "points", flush=True)
    x, y, z, c, t = (np.concatenate(v) for v in zip(*got))
    home = pathlib.Path(out)
    home.mkdir(parents=True, exist_ok=False)
    np.savez_compressed(home / "hill.npz", x=x.astype("f4"), y=y.astype("f4"), z=z.astype("f4"), c=c.astype("u1"))
    day = lambda s: str(np.datetime64("1980-01-06") + np.timedelta64(int(s + 1e9), "s"))[:10]
    note = {
        "source": HOME,
        "tiles": TILES,
        "flown": [day(t.min()), day(t.max())],
        "licence": "Open Government Licence - Canada",
        "box": BOX,
        "points": len(x),
    }
    (home / "source.json").write_text(json.dumps(note))
    print(note)


if __name__ == "__main__":
    main(sys.argv[1])
