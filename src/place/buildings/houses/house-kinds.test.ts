import assert from "node:assert/strict";
import { test } from "node:test";
import { kerbs } from "../../ground/roads/road-network.ts";
import { used } from "./building-uses.ts";
import { house } from "./house-builder.ts";
import raw from "./house-kinds.json" with { type: "json" };
import { kindFor, mixAt, painted, risen } from "./house-kinds.ts";
import { learns, lotsOf, whose } from "./house-lots.ts";
import { type Kind, kindTable, type Row, rows } from "./house-schema.ts";
import { dyed } from "./mesh-builder.ts";
import { siteFrom } from "./street-facing.ts";
import { learn, parted, teachersOf, wants } from "./style-inference.ts";
import { told } from "./taught-houses.ts";

const kinds = kindTable.parse(raw),
  GLEBE = [687, -1636] as const,
  plot = (k: number) => ({
    at: GLEBE,
    top: 7 + (k % 50) / 10,
    wide: 4 + (k % 9),
    corners: 4 + (k % 13),
    seed: k * 0.37,
  });

test("a kind is named once, names its source, and belongs to a quarter that is on the list", () => {
  const mixes = new Set([kinds.else, ...kinds.places.map((p) => p.mix)]);
  assert.equal(new Set(kinds.kinds.map((k) => k.id)).size, kinds.kinds.length);
  for (const k of kinds.kinds) {
    assert.ok(
      k.source.some((s) => s.startsWith("Wikimedia Commons") || s.startsWith("City of Ottawa")),
      k.id,
    );
    assert.ok(Object.keys(k.share).every((m) => mixes.has(m)) && k.top[0] < k.top[1] && k.wide[0] < k.wide[1], k.id);
  }
});
test("a home gets a kind that fits its height, its front and its quarter, and the same one each time", () => {
  const seen = new Set<string>();
  for (let n = 0; n < 2000; n += 1) {
    const p = plot(n),
      k = kindFor(kinds, p);
    if (!k) continue;
    seen.add(k.id);
    assert.ok(k.share.old && p.top >= k.top[0] && p.top < k.top[1] && p.wide >= k.wide[0] && p.wide < k.wide[1], k.id);
    assert.equal(kindFor(kinds, p), k);
  }
  assert.ok(seen.size > 5 && !seen.has("bungalow"), [...seen].join());
  assert.equal(mixAt(kinds, GLEBE), "old");
  assert.equal(mixAt(kinds, [9000, 9000]), kinds.else);
});
test("a painted kind takes its tones from its own lists", () => {
  const k = kinds.kinds.find((q) => q.porches) as Kind,
    { face, roof } = painted(k, 4.2, kinds.gables);
  assert.ok(k.walls.includes(face.wall.tone) && k.roofs.includes(roof.tone) && k.porches?.includes(face.porch!.tone));
});
test("no roof of a home is so green that the shader lays copper on it", () => {
  const COPPER = 1.06;
  for (const k of kinds.kinds)
    for (const tone of [...k.roofs, ...(k.face.porch ? [k.face.porch.roof] : [])]) {
      const [r, g] = dyed(tone, "slate");
      assert.ok(g / r < COPPER - 0.01, `${k.id}: ${tone} is ${g / r}`);
    }
});
test("storeys and roof share the height that the city gives", () => {
  assert.deepEqual(risen(4.4, 0, 1), { storeys: 1, roofed: 0 });
  for (let free = 4.2; free < 9; free += 0.1) {
    const { storeys, roofed } = risen(free, 4, 1),
      each = (free - roofed) / storeys;
    assert.ok(
      storeys >= 1 && roofed >= 1.3 && roofed <= 5 && each > 2.2 && each < 4.3,
      `${free}: ${storeys}, ${roofed}`,
    );
  }
});

const HOME = process.env.CITY ?? "http://127.0.0.1:8318",
  CELL = 128,
  WIDE = 6,
  TWO = 6.2,
  UPSTAIRS = 4.2,
  OUT = 2.5,
  ask = <T>(path: string): Promise<T | null> =>
    fetch(HOME + path).then(
      (r) => (r.ok ? (r.json() as Promise<T>) : null),
      () => null,
    ),
  floats = (code: string) => new Float32Array(new Uint8Array(Buffer.from(code, "base64")).buffer),
  net = await ask<{ ways: number[][] }>("/drives"),
  uses = await ask<Record<string, number>>("/kinds");
interface Tile {
  own: number[];
  walls: string;
  feet: string;
}
test("homes around Glebe Avenue have porches and roofs as often as its photographs show", {
  skip: net && uses ? false : "the data server is away",
}, async () => {
  const near = kerbs(net!.ways),
    teachers = teachersOf(rows.parse(told)),
    [i, j] = GLEBE.map((v) => Math.floor(v / CELL)),
    tiles = (await Promise.all([-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => ask<Tile>(`/tile/${i + a}/${j + b}`)))))
      .filter((t) => t !== null)
      .map(({ own, walls, feet }) => ({ own, whole: floats(walls), feet: floats(feet) }))
      .map((t) => ({ ...t, in: whose(t.whole) }));
  const homes = tiles.flatMap((t) =>
    lotsOf(t.own, t.whole, uses!)
      .map((lot) => ({ ...lot, used: used(lot.own) }))
      .filter((lot) => learns(lot) && !lot.used && wants(lot, false) === "home")
      .flatMap((lot) => {
        const k = t.own.indexOf(lot.own),
          site = siteFrom(lot, k, t, near, (x, y) => tiles.some((q) => q.in(x, y, q === t ? k : -1) >= 0));
        return site
          ? [
              {
                site,
                row: learn(
                  site,
                  teachers,
                  site.rings[0].sides.map(() => []),
                  kinds,
                ),
              },
            ]
          : [];
      }),
  );
  const share = (has: (r: Row) => boolean) => homes.filter(({ row }) => has(row)).length / homes.length,
    porches = share((r) => r.faces[0].porch?.posts === true),
    roofs = share((r) => r.roof.form !== "flat" || r.roof.dormers !== undefined);
  assert.ok(homes.length > 150, `${homes.length} homes`);
  assert.ok(porches >= 0.65, `porches on ${porches}, 8 of 12 on the photographs`);
  assert.ok(roofs >= 0.85, `roofs on ${roofs}, 20 of 23 on the photographs`);
  const walls = homes.flatMap(({ site, row }) => {
      const high = Math.max(...site.rings.map((r) => r.top)),
        glass = site.rings.flatMap(
          (ring, k) =>
            house({
              row: parted(row, ring, site.rings),
              ring,
              crown: ring.top >= high,
              shut: site.shut[k],
              seed: site.seed,
              room: 1,
              rooms: [],
              fine: true,
            }).glass.at,
        );
      return site.rings[0].sides.flatMap(({ a, b }, k) => {
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < WIDE || site.street[k] === null || site.shut[0][k]) return [];
        const [dx, dy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
          from = high - row.roof.tall > TWO ? site.rings[0].base + UPSTAIRS : -Infinity;
        return [
          glass.some((v, n) => {
            if (n % 3) return false;
            const [x, y] = [v - a[0], -glass[n + 2] - a[1]],
              u = x * dx + y * dy;
            return glass[n + 1] > from && u > 0 && u < l && Math.abs(x * dy - y * dx) < OUT;
          }),
        ];
      });
    }),
    blank = walls.filter((w) => !w).length;
  assert.ok(walls.length > 80 && blank <= walls.length * 0.02, `${blank} of ${walls.length} street walls are blank`);
});
