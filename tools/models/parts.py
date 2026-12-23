"""Small solid parts from numbers: tubes, boxes and rings, coloured by a swatch in the people's atlas."""

import numpy as np
from shape import unit


class Parts:
    def __init__(self, bones):
        self.bones, self.points, self.triangles, self.normals, self.uv, self.weights = bones, [], [], [], [], []

    def add(self, points, normals, triangles, bone, uv):
        at = sum(len(p) for p in self.points)
        points, triangles = np.asarray(points, float), np.asarray(triangles, int)
        uv = np.asarray(uv, float)
        self.points.append(points)
        self.normals.append(unit(normals))
        self.triangles.append(triangles + at)
        self.uv.append(uv[triangles] if uv.ndim == 2 else np.broadcast_to(uv, (len(triangles), 3, 2)))
        weights = np.zeros((len(points), self.bones))
        weights[:, bone] = 1
        self.weights.append(weights)

    def tube(self, a, b, radius, bone, uv, sides=6, end=None, caps=True):
        a, b = np.asarray(a, float), np.asarray(b, float)
        ahead = unit(b - a)
        side = unit(np.cross(ahead, [0, 1, 0] if abs(ahead[1]) < 0.9 else [1, 0, 0]))
        up = np.cross(side, ahead)
        turn = 2 * np.pi * np.arange(sides) / sides
        around = np.cos(turn)[:, None] * side + np.sin(turn)[:, None] * up
        end = radius if end is None else end
        i, j = np.arange(sides), (np.arange(sides) + 1) % sides
        walls = np.concatenate([np.stack([i, j, j + sides], 1), np.stack([i, j + sides, i + sides], 1)])
        self.add(np.concatenate([a + around * radius, b + around * end]), np.tile(around, (2, 1)), walls, bone, uv)
        if caps:
            fan = np.stack([np.zeros(sides - 2, int), i[1:-1], i[2:]], 1)
            self.add(b + around * end, np.tile(ahead, (sides, 1)), fan, bone, uv)
            self.add(a + around * radius, np.tile(-ahead, (sides, 1)), fan[:, ::-1], bone, uv)

    def box(self, size, at, bone, uv, turn=0.0):
        half = np.asarray(size, float) / 2
        for axis in range(3):
            for sign in (-1, 1):
                normal = np.zeros(3)
                normal[axis] = sign
                u, v = np.eye(3)[(axis + 1) % 3], np.eye(3)[(axis + 2) % 3]
                corner = [normal + a * u + b * v for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                face = [[0, 1, 2], [0, 2, 3]] if sign > 0 else [[0, 2, 1], [0, 3, 2]]
                c, s = np.cos(turn), np.sin(turn)
                tilt = np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
                self.add(np.array(corner) * half @ tilt.T + at, np.tile(tilt @ normal, (4, 1)), face, bone, uv)

    def ring(self, centre, radius, thick, bone, uv, around=20, sides=4, flat=1.0):
        """A tyre standing in the y z plane."""
        a = 2 * np.pi * np.arange(around) / around
        b = 2 * np.pi * (np.arange(sides) + 0.5) / sides
        out = np.stack([np.zeros(around), np.sin(a), np.cos(a)], 1)
        side = np.array([1.0, 0, 0])
        normals = np.cos(b)[None, :, None] * out[:, None] + np.sin(b)[None, :, None] * side
        points = np.asarray(centre) + out[:, None] * radius + normals * thick * np.array([flat, 1, 1])
        i, j = np.meshgrid(np.arange(around), np.arange(sides), indexing="ij")

        def k(x, y):
            return (x % around) * sides + y % sides

        quads = np.stack([k(i, j), k(i + 1, j), k(i + 1, j + 1), k(i, j + 1)], -1).reshape(-1, 4)
        faces = np.concatenate([quads[:, [0, 2, 1]], quads[:, [0, 3, 2]]])
        self.add(points.reshape(-1, 3), normals.reshape(-1, 3), faces, bone, uv)

    def grid(self, rows, bone, uv, close=True):
        """Rings of points joined into a skin, each row the same length; `uv` one pair a point."""
        rows = np.asarray(rows, float)
        n, m = rows.shape[:2]
        i, j = np.meshgrid(np.arange(n - 1), np.arange(m if close else m - 1), indexing="ij")

        def k(x, y):
            return x * m + y % m

        quads = np.stack([k(i, j), k(i, j + 1), k(i + 1, j + 1), k(i + 1, j)], -1).reshape(-1, 4)
        faces = np.concatenate([quads[:, [0, 1, 2]], quads[:, [0, 2, 3]]])
        points = rows.reshape(-1, 3)
        normals = np.zeros_like(points)
        face = np.cross(points[faces[:, 1]] - points[faces[:, 0]], points[faces[:, 2]] - points[faces[:, 0]])
        for corner in range(3):
            np.add.at(normals, faces[:, corner], face)
        self.add(points, normals, faces, bone, np.asarray(uv, float).reshape(-1, 2))

    def mesh(self):
        return {
            "points": np.concatenate(self.points),
            "normals": np.concatenate(self.normals),
            "triangles": np.concatenate(self.triangles),
            "uv": np.concatenate(self.uv),
            "weights": np.concatenate(self.weights),
            "tag": np.zeros(sum(len(t) for t in self.triangles), int),
        }
