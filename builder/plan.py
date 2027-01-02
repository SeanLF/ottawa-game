import cv2
import numpy as np
import shapely

from land import CELL, HERE, ROOT


def photo(x0, y0, size, px):
    n = int(size * px)
    out = np.zeros((n, n, 3), np.uint8)
    a = int(np.floor(x0 / CELL)), int(np.floor(y0 / CELL))
    b = int(np.floor((x0 + size) / CELL)), int(np.floor((y0 + size) / CELL))
    s = int(round(CELL * px))
    for i in range(a[0], b[0] + 1):
        for j in range(a[1], b[1] + 1):
            f = HERE / f"cache/a_{i}_{j}.jpg"
            if not f.exists():
                continue
            t = cv2.resize(cv2.imread(str(f)), (s, s), interpolation=cv2.INTER_AREA)
            u, v = int(round((i * CELL - x0) * px)), int(round((y0 + size - (j + 1) * CELL) * px))
            c0, r0 = max(0, u), max(0, v)
            c1, r1 = min(n, u + s), min(n, v + s)
            if c1 > c0 and r1 > r0:
                out[r0:r1, c0:c1] = t[r0 - v : r1 - v, c0 - u : c1 - u]
    return out


class Plan:
    def __init__(self, x, y, size=160, px=8, dim=0.75):
        self.x0, self.y0, self.size, self.px = x - size / 2, y - size / 2, size, px
        self.im = (photo(self.x0, self.y0, size, px) * dim).astype(np.uint8)
        self.box = shapely.box(self.x0, self.y0, self.x0 + size, self.y0 + size)

    def at(self, c):
        c = np.asarray(c, float)[:, :2]
        return np.round(np.c_[(c[:, 0] - self.x0) * self.px, (self.y0 + self.size - c[:, 1]) * self.px] * 16).astype(
            np.int32
        )

    def areas(self, polys, colour, alpha=0.5, rim=None):
        over = self.im.copy()
        for p in polys:
            for q in getattr(p, "geoms", [p]):
                if q.geom_type == "Polygon" and q.intersects(self.box):
                    cv2.fillPoly(
                        over, [self.at(r.coords) for r in (q.exterior, *q.interiors)], colour[::-1], cv2.LINE_AA, 4
                    )
        self.im = cv2.addWeighted(over, alpha, self.im, 1 - alpha, 0)
        if rim:
            self.lines(
                [
                    r
                    for p in polys
                    for q in getattr(p, "geoms", [p])
                    if q.geom_type == "Polygon"
                    for r in (q.exterior, *q.interiors)
                ],
                rim,
            )
        return self

    def lines(self, lines, colour, wide=1):
        for l in lines:
            for q in getattr(l, "geoms", [l]):
                if not q.is_empty and q.intersects(self.box):
                    cv2.polylines(self.im, [self.at(q.coords)], False, colour[::-1], wide, cv2.LINE_AA, 4)
        return self

    def dots(self, pts, colour, r=4):
        for p in pts:
            u, v = self.at([p])[0] / 16
            cv2.circle(self.im, (int(u), int(v)), r, colour[::-1], -1, cv2.LINE_AA)
        return self

    def text(self, p, s, colour=(255, 255, 255), size=0.4):
        u, v = self.at([p])[0] / 16
        cv2.putText(self.im, s, (int(u), int(v)), cv2.FONT_HERSHEY_SIMPLEX, size, colour[::-1], 1, cv2.LINE_AA)
        return self

    def save(self, name):
        f = ROOT / f"bank/{name}.png"
        cv2.imwrite(str(f), self.im)
        return f
