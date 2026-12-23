// Longest edge of every solid (shadow-casting, not instanced) mesh. A wall longer than any real building means a stray vertex.
(() => {
  const bad = [];
  let n = 0;
  __o.scene.traverse((m) => {
    if (!m.isMesh || m.isInstancedMesh || !m.castShadow || m.geometry.isInstancedBufferGeometry) return;
    const p = m.geometry.attributes.position, ix = m.geometry.index;
    n++;
    const at = (i) => (ix ? ix.getX(i) : i), c = ix ? ix.count : p.count;
    let L = 0, w = '';
    for (let t = 0; t + 2 < c; t += 3)
      for (let e = 0; e < 3; e++) {
        const a = at(t + e), b = at(t + ((e + 1) % 3)), d = Math.hypot(p.getX(a) - p.getX(b), p.getY(a) - p.getY(b), p.getZ(a) - p.getZ(b));
        if (d > L) (L = d), (w = [p.getX(a), p.getZ(a), p.getX(b), p.getZ(b)].map(Math.round).join());
      }
    if (L > 600) bad.push({ name: m.name || m.parent?.name || m.geometry.type, L: Math.round(L), at: w });
  });
  return { checked: n, bad };
})()
