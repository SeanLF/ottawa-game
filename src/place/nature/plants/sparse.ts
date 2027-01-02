import * as THREE from "three";

export const cardsIn = (index: ArrayLike<number>, count: number): number[][] => {
  const root = Int32Array.from({ length: count }, (_, k) => k),
    find = (v: number): number => {
      let at = v;
      while (root[at] !== at) at = root[at];
      return at;
    },
    cards = new Map<number, number[]>();
  for (let t = 0; t < index.length; t += 3) for (const q of [1, 2]) root[find(index[t + q])] = find(index[t]);
  for (let t = 0; t < index.length; t += 3) {
    const own = find(index[t]),
      card = cards.get(own) ?? [];
    card.push(index[t], index[t + 1], index[t + 2]);
    cards.set(own, card);
  }
  return [...cards.values()];
};
export const firstCards = (leaves: THREE.BufferGeometry, share: number): THREE.BufferGeometry => {
  const { index } = leaves;
  if (share >= 1 || !index) return leaves;
  const out = new THREE.BufferGeometry();
  Object.assign(out.attributes, leaves.attributes);
  return out.setIndex(new THREE.BufferAttribute(index.array.slice(0, Math.round((index.count / 6) * share) * 6), 1));
};
export const sparser = (leaves: THREE.BufferGeometry, one: number, wider: number): THREE.BufferGeometry => {
  const { position: from } = leaves.attributes,
    at = new Float32Array(from.count * 3),
    index = leaves.index?.array ?? [],
    kept = cardsIn(index, from.count).filter((_, k) => k % one === 0);
  for (const card of kept) {
    const corners = [...new Set(card)];
    for (let c = 0; c < 3; c += 1) {
      const middle = corners.reduce((sum, v) => sum + from.getComponent(v, c), 0) / corners.length;
      for (const v of corners) at[v * 3 + c] = middle + (from.getComponent(v, c) - middle) * wider;
    }
  }
  const out = new THREE.BufferGeometry();
  Object.assign(out.attributes, leaves.attributes);
  return out.setAttribute("position", new THREE.BufferAttribute(at, 3)).setIndex(kept.flat());
};
