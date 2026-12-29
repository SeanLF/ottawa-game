import type { Node, TextureNode } from "three/webgpu";
import { attribute, float, If, int, ivec2, Loop, normalGeometry, positionGeometry, vec3, vertexIndex } from "three/tsl";
import { EACH, MOVES, WIDE } from "./fine-layout.ts";

type V3 = Node<"vec3">;
type V4 = Node<"vec4">;

export interface FeatureNodes {
  uGoes: TextureNode;
  uFrom: Node<"int">;
  uBalls: readonly [V4, V4];
  uBrow: V4;
}
export const features = ({ uGoes, uFrom, uBalls, uBrow }: FeatureNodes, mood: V4, mien: V4) => {
  const moves = uGoes,
    from = uFrom,
    ballAt = (k: Node<"int">): V4 => k.lessThan(1).select(uBalls[0], uBalls[1]) as unknown as V4,
    brow = uBrow,
    kind = attribute<"vec2">("kind", "vec2");
  const shape = () => {
    const p = positionGeometry.toVar(),
      n = normalGeometry.toVar();
    If(kind.x.greaterThanEqual(0.5).and(kind.x.lessThan(1.5)), () => {
      const amounts = MOVES.map((name) => {
        switch (name) {
          case "blink":
            return mood.x;
          case "smile":
            return mood.y.max(0);
          case "frown":
            return mood.y.negate().max(0);
          case "jaw":
            return mood.z;
          case "round":
            return mood.w;
          case "raise":
            return mien.x.max(0);
          case "lower":
            return mien.x.negate().max(0);
          default:
            return float(0);
        }
      });
      const own = int(vertexIndex).sub(from).mul(EACH);
      for (const [k, much] of amounts.entries())
        If(much.abs().greaterThanEqual(0.003), () => {
          const read = (o: Node<"int">) => moves.load(ivec2(o.mod(WIDE), o.div(WIDE))).xyz;
          p.addAssign(read(own.add(k * 2)).mul(much));
          n.addAssign(read(own.add(k * 2 + 1)).mul(much));
        });
      Loop(2, ({ i }) => {
        const ball = ballAt(i as unknown as Node<"int">),
          delta = p.sub(ball.xyz),
          radius = ball.w.mul(1.02),
          distance = delta.length();
        If(distance.lessThan(radius), () => {
          p.assign(ball.xyz.add(delta.mul(radius.div(distance.max(0.000001)))));
        });
      });
      n.assign(n.normalize());
    });
    return { p, n };
  };
  const press = (p: V3, skull: V3) => {
    const q = p.sub(skull).div(brow.xyz),
      z = q.z.clamp(-1, 1),
      low = brow.w
        .lessThan(0.5)
        .select(
          float(0.02).sub(z.mul(-0.5).add(0.5).mul(0.92)),
          brow.w
            .lessThan(1.5)
            .select(
              float(0.06),
              brow.w
                .greaterThan(2.5)
                .select(
                  float(0.2).sub(z.mul(-0.5).add(0.5).mul(0.62)),
                  z.greaterThan(0).select(z.max(0).pow(1.4).mul(1.3).sub(0.6), z.mul(0.3).sub(0.6)),
                ),
            ),
        ),
      out = q.div(vec3(1.06, 1.19, 1.04)).length();
    return q.y
      .greaterThan(low.sub(0.18))
      .and(out.greaterThan(0.97))
      .select(skull.add(p.sub(skull).mul(float(0.97).div(out.max(0.00001)))), p);
  };
  const ball = ballAt(kind.x.sub(1.5).clamp(0, 1).toInt() as unknown as Node<"int">);
  return { shape, press, kind, ball: positionGeometry.sub(ball.xyz).div(ball.w.max(0.000001)), mien };
};
export type Features = ReturnType<typeof features>;
