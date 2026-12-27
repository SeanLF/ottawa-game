import * as THREE from "three";

/** Of so many cards of leaves one stays, and so much larger is it. A tree beyond the simpler models then costs about as much as a lamp post. */
const ONE_OF = 4,
  GROWS = 1.85,
  SIDES = 4;
/** Which corners belong to one card: those that share triangles. */
const cardsOf = (index: ArrayLike<number>, corners: number): number[][] => {
  const top = Array.from({ length: corners }, (_, k) => k),
    find = (k: number): number => {
      let at = k;
      while (top[at] !== at) at = top[at] = top[top[at]];
      return at;
    },
    cards = new Map<number, number[]>();
  for (let k = 0; k < index.length; k += 3) {
    top[find(index[k + 1])] = find(index[k]);
    top[find(index[k + 2])] = find(index[k]);
  }
  for (let k = 0; k < index.length; k += 3) {
    const card = find(index[k]);
    (cards.get(card) ?? cards.set(card, []).get(card)!).push(index[k], index[k + 1], index[k + 2]);
  }
  return [...cards.values()];
};
/** The crown of a tree far away: a share of the cards of the nearer one, spread over all of its height and grown about their own middles, so that it covers as much. */
export const lightOf = (from: THREE.BufferGeometry, oneOf = ONE_OF, grows = GROWS): THREE.BufferGeometry => {
  const g = from.clone(),
    at = from.attributes.position,
    to = new Float32Array(at.count * 3),
    order: number[] = [];
  const cards = cardsOf(from.index!.array, at.count)
    .map((list) => {
      const own = [...new Set(list)],
        mid = [0, 1, 2].map((a) => own.reduce((sum, k) => sum + at.getComponent(k, a), 0) / own.length);
      return { list, own, mid };
    })
    .sort((a, b) => a.mid[1] - b.mid[1]);
  for (let n = 0; n < cards.length; n += oneOf) {
    const some = cards.slice(n, n + oneOf),
      { list, own, mid } = some[Math.floor(n / oneOf) % some.length];
    order.push(...list);
    for (const k of own)
      for (let a = 0; a < 3; a += 1) to[k * 3 + a] = mid[a] + (at.getComponent(k, a) - mid[a]) * grows;
  }
  g.setAttribute("position", new THREE.BufferAttribute(to, 3));
  g.setIndex(order);
  return g;
};
/** A plain stem as thick as the real one is at its foot. */
export const trunkOf = (from: THREE.BufferGeometry): THREE.BufferGeometry => {
  const at = from.attributes.position,
    high = 0.62;
  let wide = 0;
  for (let k = 0; k < at.count; k += 1)
    if (at.getY(k) > 0.04 && at.getY(k) < 0.14) wide = Math.max(wide, Math.hypot(at.getX(k), at.getZ(k)));
  return new THREE.CylinderGeometry(wide * 0.45, wide, high, SIDES, 1, true).translate(0, high / 2, 0);
};
