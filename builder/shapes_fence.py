import numpy as np
import shapely
from made import GLOW, LEAF, PAINT, PRINT, WOOD, _mesh
from mesh import Mesh
from shapes_more import GALV, foot
from shapes_today import ASH, BLACK, CEDAR, DARKWOOD
from solids import about, bent, blocks, ground_light, lathe, sawn, skin, slab, tube, unit, varied

LONG = 2.4
HALF = LONG / 2
GREEN, LIME, RED, YELLOW = "#2f4438", "#b9ad97", "#a8141c", "#e0a81c"


def near(w, h, soft):
    return shapely.box(-w / 2, -h / 2, w / 2, h / 2).buffer(-soft).buffer(soft, 4)


def print_on(m, w, h, at, colour, turn=None, span=1.0):
    q = np.array([[-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0]])
    t = np.eye(3) if turn is None else turn
    v = np.zeros((4, 14))
    v[:, :3] = q @ t.T + np.asarray(at)
    v[:, 3:6] = t @ np.array([0, 0, 1.0])
    v[:, 6] = 1
    v[:, 11:] = 1
    v[:, _mesh.TINT] = _mesh.linear(colour)
    v[:, _mesh.UV] = np.array([[0.5 - span / 2, 0], [0.5 + span / 2, 0], [0.5 + span / 2, 1], [0.5 - span / 2, 1.0]])
    m.put(PRINT, v, np.array([[0, 1, 2], [0, 2, 3]]))


def post(m, h, r=0.045, colour=CEDAR, slot=WOOD, x=-HALF):
    slab(m, slot, (x - r, -0.35, -r), (x + r, h, r), colour, 0.006)
    slab(m, slot, (x - r - 0.012, h, -r - 0.012), (x + r + 0.012, h + 0.03, r + 0.012), colour, 0.006)


def fence_board():
    m = Mesh()
    dice = np.random.default_rng(3)
    n = 17
    w = LONG / n
    tops = 1.72 + dice.normal(0, 0.006, n)
    [post(m, 1.8, x=x) for x in (-HALF, HALF)]
    blocks(
        m,
        WOOD,
        np.c_[np.full(n, w - 0.008), tops + 0.12, np.full(n, 0.02)],
        np.c_[-HALF + w * (np.arange(n) + 0.5), (tops - 0.12) / 2 + 0.02, np.full(n, 0.032)],
        varied(dice, CEDAR, n, 0.09),
        0.0,
    )
    for y in (0.32, 1.42):
        slab(m, WOOD, (-HALF, y, -0.018), (HALF, y + 0.085, 0.02), CEDAR, 0.0)
    return ground_light(m, 0.72, 0.25)


def fence_slat():
    m = Mesh()
    dice = np.random.default_rng(4)
    [post(m, 1.62, colour=DARKWOOD, x=x) for x in (-HALF, HALF)]
    n = 12
    y = 0.12 + np.arange(n) * 0.125
    blocks(
        m,
        WOOD,
        (LONG - 0.02, 0.1, 0.022),
        np.c_[np.zeros(n), y + 0.05, np.full(n, 0.04)],
        varied(dice, ASH, n, 0.08),
        0.0,
    )
    return ground_light(m, 0.75, 0.2)


def fence_low():
    m = Mesh()
    dice = np.random.default_rng(6)
    [post(m, 1.0, 0.04, x=x) for x in (-HALF, HALF)]
    n = 15
    w = LONG / n
    x = -HALF + w * (np.arange(n) + 0.5)
    white = varied(dice, "#ded8ca", n, 0.03)
    for k in range(n):
        sawn(
            m,
            "painted_wood",
            shapely.Polygon([(-0.036, 0), (0.036, 0), (0.036, 0.8), (0, 0.86), (-0.036, 0.8)]),
            0.018,
            white[k],
            (x[k], 0.07, 0.03),
            None,
            0.0,
        )
    for y in (0.22, 0.68):
        slab(m, "painted_wood", (-HALF, y, -0.015), (HALF, y + 0.06, 0.02), "#d8d2c4", 0.0)
    return ground_light(m, 0.75, 0.2)


def fence_bars():
    m = Mesh()
    n = 19
    for e in (-HALF, HALF):
        slab(m, PAINT, (e - 0.025, -0.3, -0.025), (e + 0.025, 1.24, 0.025), BLACK, 0.004)
        lathe(m, PAINT, [(0.03, 1.24), (0.034, 1.26), (0.0005, 1.3)], BLACK, 8, (e, 0, 0))
    x = -HALF + LONG / n * (np.arange(n) + 0.5)
    blocks(m, PAINT, (0.014, 1.14, 0.014), np.c_[x, np.full(n, 0.63), np.zeros(n)], BLACK, 0.0)
    for y in (0.14, 1.08):
        slab(m, PAINT, (-HALF, y, -0.014), (HALF, y + 0.032, 0.014), BLACK, 0.0)
    return m


def fence_mesh():
    return mesh(0.12, 0.0035)


def mesh(gap, thick, plain_=False):
    m = Mesh()
    H = 1.5
    [
        (
            tube(m, PAINT, [(e, -0.3, 0), (e, H + 0.05, 0)], 0.026, GREEN, 8),
            lathe(m, PAINT, [(0.03, H + 0.05), (0.0005, H + 0.085)], GREEN, 8, (e, 0, 0)),
        )
        for e in (-HALF, HALF)
    ]
    tube(m, PAINT, [(-HALF, H, 0), (HALF, H, 0)], 0.019, GREEN, 6)
    box = shapely.box(-HALF, 0.05, HALF, H)
    wires = []
    for s in (1, -1):
        for c in np.arange(-HALF - H, HALF + H, gap):
            l = shapely.LineString([(c, 0), (c + s * H * 1.1, H * 1.1)]).intersection(box)
            if l.length > 0.05:
                wires.append(np.array(l.coords))
    a, b = (np.array([[*w[k], 0.0] for w in wires]) for k in (0, -1))
    d = (b - a) / np.hypot(*(b - a)[:, :2].T)[:, None]
    o = np.c_[-d[:, 1], d[:, 0], d[:, 2]] * thick
    for z, e in ((1, 1), (-1, -1)):
        p = np.stack([a - o * e, b - o * e, b + o * e, a + o * e], 1).reshape(-1, 3)
        v = np.zeros((len(p), 14))
        v[:, :3] = p
        v[:, 5] = z
        v[:, 6] = 1
        v[:, 11:] = 1
        v[:, _mesh.TINT] = _mesh.linear("#4a5d50")
        k = np.arange(len(a))[:, None] * 4
        m.put(PAINT, v, np.concatenate([k + [0, 1, 2], k + [0, 2, 3]]))
    return m


def wall_stone():
    m = Mesh()
    dice = np.random.default_rng(8)
    rows = []
    sizes = []
    for k in range(4):
        x = -HALF
        while x < HALF - 0.02:
            w = min(HALF - x, 0.34 + 0.3 * dice.random())
            w = HALF - x if HALF - x - w < 0.18 else w
            sizes.append((w - 0.012, 0.226, 0.34 + 0.02 * dice.random()))
            rows.append((x + w / 2, k * 0.235 + 0.0, 0))
            x += w
    slab(m, "concrete", (-HALF, -0.4, -0.165), (HALF, 0.93, 0.165), "#8f8676", 0.0)
    blocks(m, "concrete", sizes, rows, varied(dice, LIME, len(rows), 0.09, 0.03), 0.014)
    slab(m, "concrete", (-HALF, 0.9, -0.215), (HALF, 0.98, 0.215), "#c6bca8", 0.014)
    return ground_light(m, 0.75, 0.25)


def gate_bars():
    m = Mesh()
    for s in (-1, 1):
        slab(m, PAINT, (s * 0.62 - 0.035, -0.3, -0.035), (s * 0.62 + 0.035, 1.36, 0.035), BLACK, 0.005)
        lathe(m, PAINT, [(0.04, 1.36), (0.045, 1.39), (0.0005, 1.45)], BLACK, 10, (s * 0.62, 0, 0))
    n = 9
    x = np.linspace(0.05, 1.05, n)
    t = about([0, 1, 0], 1.25)
    at = np.array([-0.56, 0, 0])
    blocks(m, PAINT, (0.014, 1.05, 0.014), np.c_[x, np.full(n, 0.65), np.zeros(n)] @ t.T + at, BLACK, 0.0, [t] * n)
    for y in (0.16, 1.12):
        blocks(m, PAINT, (1.1, 0.034, 0.02), [np.array([0.55, y, 0]) @ t.T + at], BLACK, 0.003, [t])
    return m


def lift_gate():
    m = Mesh()
    slab(m, PAINT, (-0.17, 0, -0.15), (0.17, 1.05, 0.15), YELLOW, 0.02)
    slab(m, PAINT, (-0.185, 1.05, -0.165), (0.185, 1.09, 0.165), "#3a3d3f", 0.01)
    t = about([0, 0, 1], 1.3)
    n = 8
    for k in range(n):
        slab_at = np.array([0.2 + k * 0.42, 0, 0])
        blocks(m, PAINT, (0.42, 0.09, 0.045), [slab_at @ t.T + [0, 0.93, 0.19]], "#e9e6df" if k % 2 else RED, 0.0, [t])
    return m


def plain(m, slot, sizes, at, colours):
    return blocks(m, slot, sizes, at, colours, 0.0)


def ends(m, slot, h, r, colour):
    return plain(m, slot, (2 * r, h + 0.35, 2 * r), [(e, (h - 0.35) / 2, 0) for e in (-HALF, HALF)], colour)


def far_board():
    m = Mesh()
    dice = np.random.default_rng(3)
    n = 6
    w = LONG / n
    ends(m, WOOD, 1.83, 0.045, CEDAR)
    plain(
        m,
        WOOD,
        (w, 1.84, 0.024),
        [(-HALF + w * (k + 0.5), 0.8, 0.03) for k in range(n)],
        varied(dice, CEDAR, n, 0.06) * 0.94,
    )
    return ground_light(m, 0.72, 0.25)


def far_slat():
    m = Mesh()
    dice = np.random.default_rng(4)
    ends(m, WOOD, 1.65, 0.045, DARKWOOD)
    n = 4
    h = 1.5 / n
    plain(
        m,
        WOOD,
        (LONG - 0.02, h, 0.022),
        [(0, 0.12 + h * (k + 0.5), 0.04) for k in range(n)],
        varied(dice, ASH, n, 0.05) * 0.8,
    )
    return m


def far_low():
    m = Mesh()
    ends(m, WOOD, 1.02, 0.04, CEDAR)
    n = 15
    w = LONG / n
    plain(m, "painted_wood", (0.072, 0.8, 0.018), [(-HALF + w * (k + 0.5), 0.47, 0.03) for k in range(n)], "#ded8ca")
    plain(m, "painted_wood", (LONG, 0.06, 0.03), [(0, y, 0.0) for y in (0.25, 0.71)], "#d8d2c4")
    return m


def far_bars():
    m = Mesh()
    ends(m, PAINT, 1.28, 0.025, BLACK)
    n = 13
    w = LONG / n
    plain(m, PAINT, (0.017, 1.12, 0.017), [(-HALF + w * (k + 0.5), 0.63, 0) for k in range(n)], BLACK)
    plain(m, PAINT, (LONG, 0.032, 0.028), [(0, y, 0) for y in (0.156, 1.096)], BLACK)
    return m


def one(slot, h, thick, colour, y=0, z=0):
    return lambda: plain(Mesh(), slot, (LONG, h, thick), [(0, y + h / 2, z)], colour)


def dot_bars():
    m = Mesh()
    ends(m, PAINT, 1.28, 0.03, BLACK)
    n = 6
    w = LONG / n
    plain(m, PAINT, (0.03, 1.0, 0.02), [(-HALF + w * (k + 0.5), 0.63, 0) for k in range(n)], BLACK)
    return plain(m, PAINT, (LONG, 0.04, 0.028), [(0, y, 0) for y in (0.156, 1.096)], BLACK)


def dot_mesh():
    m = Mesh()
    ends(m, PAINT, 1.55, 0.03, GREEN)
    return plain(m, PAINT, (LONG, 0.05, 0.03), [(0, y, 0) for y in (0.08, 1.5)], GREEN)


def far_mesh():
    return mesh(0.3, 0.0065, True)


def far_stone():
    m = Mesh()
    dice = np.random.default_rng(8)
    plain(
        m,
        "concrete",
        (LONG / 4, 0.46, 0.34),
        [(-HALF + LONG / 4 * (k + 0.5), 0.21 + 0.46 * q, 0) for k in range(4) for q in (0, 1)],
        varied(dice, LIME, 8, 0.06) * 0.95,
    )
    plain(m, "concrete", (LONG, 0.6, 0.33), [(0, -0.2, 0)], "#8f8676")
    plain(m, "concrete", (LONG, 0.08, 0.43), [(0, 0.94, 0)], "#c6bca8")
    return m


def plate(m, shape, thick, colour, at):
    f = Mesh()
    sawn(f, PRINT, shape, thick, colour, at, None, 0.0)
    for v, t in f.slots[PRINT]:
        v[:, _mesh.UV] = 0
        m.put(PRINT, v, t)


def octagon(r):
    a = np.arange(8) * np.pi / 4 + np.pi / 8
    return shapely.Polygon(np.c_[np.cos(a), np.sin(a)] * r)


def road_post(m, h):
    tube(m, PAINT, [(0, -0.2, 0), (0, h, 0)], 0.029, GALV, 10)
    foot(m)


def stop_sign():
    m = Mesh()
    road_post(m, 2.72)
    y = 2.42
    r = 0.305 / np.cos(np.pi / 8)
    plate(m, octagon(r), 0.004, "#e9e6df", (0, y, 0.034))
    plate(m, octagon(r * 0.94), 0.003, RED, (0, y, 0.0375))
    sawn(m, PAINT, octagon(r), 0.003, "#a7adae", (0, y, 0.0305), None, 0.0)
    print_on(m, 0.48, 0.30, (0, y - 0.01, 0.0396), RED, span=0.39)
    return m


def yield_sign():
    m = Mesh()
    road_post(m, 2.62)
    y = 2.38
    t = lambda s: (
        shapely.Polygon([(-0.38 * s, 0.22 * s), (0.38 * s, 0.22 * s), (0, -0.44 * s)])
        .buffer(-0.03 * s)
        .buffer(0.03 * s, 3)
    )
    plate(m, t(1.0), 0.004, RED, (0, y, 0.034))
    plate(m, t(0.62), 0.003, "#ece9e2", (0, y, 0.0375))
    sawn(m, PAINT, t(1.0), 0.003, "#a7adae", (0, y, 0.0305), None, 0.0)
    return m


def grit_box():
    m = Mesh()
    G = "#2e5a41"
    p = shapely.Polygon([(-0.34, 0.06), (0.34, 0.06), (0.4, 0.62), (-0.4, 0.8)])
    sawn(m, PAINT, p, 1.1, G, (0, 0, 0), about([0, 1, 0], -np.pi / 2), 0.02)
    t = about([1, 0, 0], np.arctan2(0.18, 0.8))
    blocks(m, PAINT, (1.18, 0.05, 0.88), [(0, 0.735, -0.0)], "#264b36", 0.018, [t])
    slab(m, PAINT, (-0.5, 0, -0.3), (-0.36, 0.07, 0.3), "#3a3d3f", 0.008)
    slab(m, PAINT, (0.36, 0, -0.3), (0.5, 0.07, 0.3), "#3a3d3f", 0.008)
    slab(m, PAINT, (-0.09, 0.6, 0.385), (0.09, 0.64, 0.42), "#3a3d3f", 0.008)
    return ground_light(m, 0.75, 0.2)


def phone_post():
    m = Mesh()
    B = "#2b4a6b"
    slab(m, PAINT, (-0.06, 0, -0.1), (0.06, 1.1, -0.02), "#5b6265", 0.01)
    slab(m, PAINT, (-0.17, 1.02, -0.12), (0.17, 1.62, 0.02), "#4a5053", 0.015)
    slab(m, PAINT, (-0.36, 1.0, -0.14), (-0.33, 2.02, 0.34), B, 0.008)
    slab(m, PAINT, (0.33, 1.0, -0.14), (0.36, 2.02, 0.34), B, 0.008)
    slab(m, PAINT, (-0.36, 1.96, -0.14), (0.36, 2.1, 0.36), B, 0.02)
    slab(m, PAINT, (-0.33, 1.0, -0.14), (0.33, 1.98, -0.12), "#8b959b", 0.004)
    slab(m, PAINT, (-0.05, 1.2, 0.02), (0.12, 1.4, 0.03), "#c8cbca", 0.003)
    tube(m, PAINT, bent([(-0.115, 1.3, 0.035), (-0.115, 1.42, 0.06), (-0.115, 1.54, 0.035)], 6), 0.02, "#17191a", 8)
    tube(
        m,
        PAINT,
        bent([(-0.115, 1.3, 0.035), (-0.13, 1.1, 0.09), (-0.02, 1.08, 0.06), (0.0, 1.2, 0.03)], 8),
        0.006,
        "#17191a",
        6,
    )
    return m


def wood_pole():
    m = Mesh()
    lathe(m, WOOD, [(0.165, -0.3), (0.16, 0), (0.15, 2.0), (0.115, 10.4), (0.0005, 10.42)], "#6b5744", 12)
    slab(m, WOOD, (-1.15, 9.55, 0.1), (1.15, 9.67, 0.2), "#6b5744", 0.006)
    for x in (-1.05, -0.45, 0.45, 1.05):
        lathe(
            m,
            PAINT,
            [(0.018, 9.67), (0.018, 9.72), (0.045, 9.73), (0.05, 9.79), (0.03, 9.85), (0.0005, 9.87)],
            "#7d6a5c",
            10,
            (x, 0, 0.15),
        )
    lathe(
        m, PAINT, [(0.0005, 7.7), (0.21, 7.72), (0.21, 8.45), (0.17, 8.5), (0.0005, 8.52)], "#8d9496", 16, (0, 0, 0.36)
    )
    return m


def container():
    m = Mesh()
    G = "#355f4d"
    p = shapely.Polygon([(-0.6, 0.14), (0.55, 0.14), (0.75, 0.95), (0.62, 1.28), (-0.6, 1.42)])
    sawn(m, PAINT, p, 1.85, G, (0, 0, 0), about([0, 1, 0], -np.pi / 2), 0.015)
    for x in np.linspace(-0.75, 0.75, 5):
        slab(m, PAINT, (x - 0.03, 0.25, -0.625), (x + 0.03, 1.3, -0.595), G, 0.004)
    t = about([1, 0, 0], np.arctan2(0.14, 1.22))
    blocks(m, PAINT, (0.9, 0.035, 1.24), [(-0.47, 1.37, -0.01), (0.47, 1.37, -0.01)], "#24302b", 0.01, [t, t])
    for x in (-1.0, 1.0):
        slab(m, PAINT, (x - 0.075, 0.82, -0.3), (x + 0.075, 0.96, 0.4), "#2c4f40", 0.01)
    for x in (-0.75, 0.75):
        for z in (-0.45, 0.4):
            tube(m, PAINT, [(x - 0.03, 0.075, z), (x + 0.03, 0.075, z)], 0.075, "#1c1f20", 12)
    return ground_light(m, 0.7, 0.3)


def speed_board():
    m = Mesh()
    tube(m, PAINT, [(0, -0.2, 0), (0, 3.1, 0)], 0.04, GALV, 10)
    foot(m, r=0.045)
    slab(m, PAINT, (-0.33, 2.05, 0.03), (0.33, 2.95, 0.12), "#23282a", 0.012)
    plate(m, shapely.box(-0.29, -0.125, 0.29, 0.125), 0.006, "#ece9e2", (0, 2.785, 0.123))
    print_on(m, 0.56, 0.22, (0, 2.785, 0.128), "#ece9e2", span=0.86)
    slab(m, "concrete", (-0.26, 2.1, 0.12), (0.26, 2.6, 0.124), "#111416", 0.002)
    slab(m, PAINT, (-0.36, 3.1, -0.24), (0.36, 3.12, 0.16), "#1f2f45", 0.004)
    return m


def light_mast():
    m = Mesh()
    lathe(m, PAINT, [(0.24, 0), (0.24, 0.03), (0.15, 0.05), (0.14, 0.4), (0.075, 14.5), (0.0005, 14.52)], "#8d9496", 14)
    slab(m, PAINT, (-1.1, 14.0, -0.05), (1.1, 14.1, 0.05), "#8d9496", 0.008)
    t = about([1, 0, 0], 0.7)
    blocks(
        m, PAINT, (0.42, 0.3, 0.12), [(x, 14.28, 0.08) for x in (-0.85, -0.28, 0.28, 0.85)], "#5b6265", 0.02, [t] * 4
    )
    return m


def ad_column():
    m = Mesh()
    D = "#2d4038"
    lathe(m, PAINT, [(0.66, 0), (0.66, 0.14), (0.6, 0.2), (0.58, 0.28)], D, 28)
    lathe(m, PAINT, [(0.56, 0.28), (0.56, 2.55)], "#d8cfbd", 28)
    lathe(
        m,
        PAINT,
        [(0.58, 2.55), (0.66, 2.6), (0.7, 2.72), (0.6, 2.8), (0.42, 3.05), (0.12, 3.2), (0.05, 3.3), (0.0005, 3.42)],
        D,
        28,
    )
    for k, (a, c, y, h, w) in enumerate(
        (
            (0.2, "#a7553f", 0.75, 1.3, 0.8),
            (1.7, "#5f7f8c", 0.7, 1.5, 0.9),
            (3.1, "#c79a4a", 0.85, 1.2, 0.75),
            (4.6, "#6d8560", 0.72, 1.4, 0.85),
        )
    ):
        b = np.linspace(a - w / 2, a + w / 2, 8)
        skin(
            m,
            PAINT,
            np.stack([np.stack([np.sin(b) * 0.567, np.full(8, y + q), np.cos(b) * 0.567], 1) for q in (0, h)]),
            c,
        )
        b = b[1:-1]
        skin(
            m,
            PAINT,
            np.stack(
                [np.stack([np.sin(b) * 0.571, np.full(6, y + q), np.cos(b) * 0.571], 1) for q in (h * 0.62, h * 0.78)]
            ),
            "#efe8d8",
        )
    return ground_light(m, 0.75, 0.3)


def street_clock():
    m = Mesh()
    lathe(
        m,
        PAINT,
        [
            (0.22, 0),
            (0.22, 0.1),
            (0.16, 0.16),
            (0.13, 0.5),
            (0.09, 0.58),
            (0.06, 0.7),
            (0.052, 2.75),
            (0.08, 2.8),
            (0.1, 2.86),
            (0.05, 2.92),
        ],
        "#22302b",
        18,
    )
    slab(m, PAINT, (-0.36, 2.9, -0.36), (0.36, 3.6, 0.36), "#22302b", 0.05)
    lathe(m, PAINT, [(0.4, 3.6), (0.3, 3.7), (0.1, 3.82), (0.03, 3.95), (0.0005, 4.0)], "#22302b", 18)
    for k in range(4):
        t = about([0, 1, 0], k * np.pi / 2)
        disc = lambda r, d, c: lathe(
            m,
            PAINT,
            [(r, 0), (r, 0.004), (0.0005, 0.005)],
            c,
            26,
            tuple(np.array([0, 3.25, 0.36 + d]) @ t.T),
            t @ about([1, 0, 0], np.pi / 2),
        )
        disc(0.29, 0, "#efe9da")
        for a, l, w in ((-0.95, 0.17, 0.024), (1.05, 0.24, 0.016)):
            q = t @ about([0, 0, 1], a)
            blocks(
                m,
                PAINT,
                (w, l, 0.006),
                [t @ np.array([0, 3.25, 0.372]) + q @ np.array([0, l / 2, 0])],
                "#17191a",
                0.0,
                [q],
            )
        for a in np.arange(12) * np.pi / 6:
            q = t @ about([0, 0, 1], a)
            blocks(
                m,
                PAINT,
                (0.012, 0.035, 0.004),
                [t @ np.array([0, 3.25, 0.367]) + q @ np.array([0, 0.255, 0])],
                "#17191a",
                0.0,
                [q],
            )
    return m


def call_post():
    m = Mesh()
    B = "#244a78"
    lathe(m, PAINT, [(0.13, 0), (0.13, 0.03), (0.095, 0.05), (0.095, 2.5), (0.1, 2.52)], B, 18)
    lathe(m, GLOW, [(0.07, 2.52), (0.075, 2.6), (0.06, 2.68), (0.0005, 2.71)], "#8fb4e0", 14)
    slab(m, PAINT, (-0.075, 1.05, 0.07), (0.075, 1.45, 0.11), "#d8dad6", 0.008)
    lathe(m, PAINT, [(0.03, 0), (0.03, 0.015), (0.0005, 0.02)], RED, 14, (0, 1.17, 0.11), about([1, 0, 0], np.pi / 2))
    return m


def rock(seed, size, colour="#b0a99c"):
    m = Mesh()
    dice = np.random.default_rng(seed)
    v, f = solid(4)
    r = np.ones(len(v))
    for _ in range(11):
        d = unit(dice.normal(size=3))
        r = -np.logaddexp(-r * 26, -(0.7 + 0.26 * dice.random()) / np.maximum(v @ d, 1e-2) * 26) / 26
    for q in (3.0, 7.0):
        d = dice.normal(size=(3, 3))
        r *= 1 + 0.05 / q * 3 * np.sin((v @ d) * q + dice.random(3) * 6).sum(1) / 3
    p = v * r[:, None] * np.array(size) / 2
    p[:, 1] += size[1] * 0.36
    t = p[f]
    flat_ = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
    up = np.zeros_like(p)
    [np.add.at(up, f[:, k], flat_) for k in range(3)]
    up = unit(up)
    q = np.zeros((len(p), 14))
    q[:, :3] = p
    q[:, 3:6] = up
    q[:, 6] = 1
    q[:, 11:] = 1
    tone = _mesh.linear(colour) * (
        1 + 0.10 * np.sin(v @ dice.normal(size=3) * 4)[:, None] + 0.05 * dice.normal(size=(len(v), 1))
    )
    q[:, _mesh.TINT] = np.clip(tone, 0, 1)
    m.put("concrete", q, f)
    return ground_light(m, 0.6, 0.22)


def solid(times):
    a = (1 + 5**0.5) / 2
    v = [
        (-1, a, 0),
        (1, a, 0),
        (-1, -a, 0),
        (1, -a, 0),
        (0, -1, a),
        (0, 1, a),
        (0, -1, -a),
        (0, 1, -a),
        (a, 0, -1),
        (a, 0, 1),
        (-a, 0, -1),
        (-a, 0, 1),
    ]
    f = [
        (0, 11, 5),
        (0, 5, 1),
        (0, 1, 7),
        (0, 7, 10),
        (0, 10, 11),
        (1, 5, 9),
        (5, 11, 4),
        (11, 10, 2),
        (10, 7, 6),
        (7, 1, 8),
        (3, 9, 4),
        (3, 4, 2),
        (3, 2, 6),
        (3, 6, 8),
        (3, 8, 9),
        (4, 9, 5),
        (2, 4, 11),
        (6, 2, 10),
        (8, 6, 7),
        (9, 8, 1),
    ]
    v = [np.array(q) / np.hypot(1, a) for q in v]
    for _ in range(times - 1):
        mid = {}
        new = []

        def half(i, j):
            k = (min(i, j), max(i, j))
            if k not in mid:
                mid[k] = len(v)
                q = v[i] + v[j]
                v.append(q / np.linalg.norm(q))
            return mid[k]

        for i, j, k in f:
            a_, b_, c_ = half(i, j), half(j, k), half(k, i)
            new += [(i, a_, c_), (j, b_, a_), (k, c_, b_), (a_, b_, c_)]
        f = new
    return np.array(v), np.array(f)


def timber_post():
    m = Mesh()
    slab(m, WOOD, (-0.085, -0.3, -0.085), (0.085, 0.86, 0.085), CEDAR, 0.014)
    slab(m, WOOD, (-0.088, 0.72, -0.088), (0.088, 0.745, 0.088), DARKWOOD, 0.002)
    return ground_light(m, 0.7, 0.2)


def planter_fir():
    m = Mesh()
    dice = np.random.default_rng(12)
    W, D, _H = 1.3, 0.56, 0.56
    n = 5
    for z in (-1, 1):
        blocks(
            m,
            WOOD,
            (W, 0.1, 0.03),
            [(0, 0.06 + k * 0.108, z * (D / 2 - 0.015)) for k in range(n)],
            varied(dice, CEDAR, n, 0.07),
            0.005,
        )
    for x in (-1, 1):
        blocks(
            m,
            WOOD,
            (0.03, 0.1, D - 0.06),
            [(x * (W / 2 - 0.015), 0.06 + k * 0.108, 0) for k in range(n)],
            varied(dice, CEDAR, n, 0.07),
            0.005,
        )
    slab(m, "concrete", (-W / 2 + 0.03, 0.46, -D / 2 + 0.03), (W / 2 - 0.03, 0.5, D / 2 - 0.03), "#4a3a2c", 0.0)
    for x, h in ((-0.38, 0.72), (0.0, 1.05), (0.4, 0.66)):
        for k in range(5):
            r = (0.27 - 0.045 * k) * (h / 0.9)
            y = 0.5 + h * k / 5.4
            lathe(
                m,
                LEAF,
                [(r, y), (r * 0.55, y + h * 0.13), (0.012, y + h * 0.27)],
                varied(dice, "#31513a", 1, 0.1)[0],
                9,
                (x + dice.normal(0, 0.01), 0, dice.normal(0, 0.02)),
                None,
                lambda a, s=k: 1 + 0.16 * np.cos(a * 5 + s),
            )
    return m


def pieces():
    return (
        {
            f.__name__: f
            for f in (
                fence_board,
                fence_slat,
                fence_low,
                fence_bars,
                fence_mesh,
                wall_stone,
                gate_bars,
                lift_gate,
                stop_sign,
                yield_sign,
                grit_box,
                phone_post,
                wood_pole,
                container,
                speed_board,
                light_mast,
                ad_column,
                street_clock,
                call_post,
                timber_post,
                planter_fir,
            )
        }
        | {
            "boulder_a": lambda: rock(21, (1.25, 0.8, 0.95)),
            "boulder_b": lambda: rock(34, (0.85, 0.6, 0.75), "#a59d90"),
        }
        | {
            f"{a}__far": b
            for a, b in (
                ("fence_board", far_board),
                ("fence_slat", far_slat),
                ("fence_low", far_low),
                ("fence_bars", far_bars),
                ("fence_mesh", far_mesh),
                ("wall_stone", far_stone),
            )
        }
        | {
            f"{a}__speck": b
            for a, b in (
                ("fence_board", one(WOOD, 2.08, 0.03, CEDAR, -0.35, 0.03)),
                ("fence_slat", one(WOOD, 1.5, 0.022, ASH, 0.12, 0.04)),
                ("fence_low", one("painted_wood", 0.78, 0.018, "#cfc8ba", 0.08, 0.03)),
                ("fence_bars", dot_bars),
                ("fence_mesh", dot_mesh),
                ("wall_stone", one("concrete", 1.38, 0.35, LIME, -0.4)),
            )
        }
    )
