import { courted, eating } from "../src/place/buildings/interiors/court.ts";
import { on, opened, type Plan, type Segment } from "../src/place/buildings/interiors/plan.ts";

const seed = Number(process.argv[2] ?? 1),
  many = Number(process.argv[3] ?? 12),
  base = process.argv[4] ?? "http://127.0.0.1:8318";
const lots = (from: number) => {
  let s = from * 7919 + 17;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
};
const near = ([ax, ay, bx, by]: Segment, x: number, y: number) => {
  const dx = bx - ax,
    dy = by - ay,
    u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * u, y - ay - dy * u);
};
const plan = courted(opened((await fetch(`${base}/indoor`).then((r) => r.json())) as Plan)),
  chance = lots(seed),
  out: { x: number; y: number; level: number; look: number }[] = [];
for (let k = 0; out.length < many && k < 5000; k += 1) {
  const s = plan.stories[out.length % plan.stories.length],
    xs = s.plates.flatMap((p) => p.outer.map((q) => q[0])),
    ys = s.plates.flatMap((p) => p.outer.map((q) => q[1])),
    x = Math.min(...xs) + chance() * (Math.max(...xs) - Math.min(...xs)),
    y = Math.min(...ys) + chance() * (Math.max(...ys) - Math.min(...ys)),
    look = chance() * Math.PI * 2 - Math.PI;
  const hard = [...s.walls, ...s.rails, ...s.rooms.flatMap((r) => r.front)];
  if (
    !on(s.plates, x, y) ||
    s.rooms.some((r) => on(r.floor, x, y)) ||
    hard.some((w) => near(w, x, y) < 1.4) ||
    plan.ramps.some((r) => near([...r.low, ...r.high], x, y) < 2.5) ||
    eating(s, false).some((p) => Math.hypot(p.x - x, p.y - y) < 1.8)
  )
    continue;
  out.push({
    x: Math.round(x * 10) / 10,
    y: Math.round(y * 10) / 10,
    level: s.level,
    look: Math.round(look * 100) / 100,
  });
}
console.log(JSON.stringify(out));
