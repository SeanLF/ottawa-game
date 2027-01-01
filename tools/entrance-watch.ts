export const EARLY = `navigator.getGamepads = () => [];
localStorage.setItem("welcomed", "1");
window.__THREE_DEVTOOLS__ ??= new EventTarget();
window.__THREE_DEVTOOLS__.addEventListener("observe", ({ detail }) => {
  if (detail.isWebGPURenderer) window.watched = detail;
});`;
export const WATCH = `(({ at, out, front, street, x, y, look, slack, aside, steps, bright }) => {
  const { me, scene, camera, THREE } = lab,
    now = () => performance.now(),
    log = (window.entered = { go: now(), drawn: null, clear: null, way: null, floor: null, inside: null, bright: 0, bare: 0, frames: [], end: 0 }),
    seen = new WeakSet(),
    ray = new THREE.Raycaster(),
    spot = (o) => [at[0] + out[0] * o, at[1] + out[1] * o],
    drawer = watched.backend,
    draw = drawer.draw,
    shines = (m) => {
      const lit = (c, k) => Math.max(c?.r ?? 0, c?.g ?? 0, c?.b ?? 0) * k;
      return lit(m.emissive, m.emissiveIntensity ?? 0) > bright;
    },
    behind = () => {
      const [a, b] = [spot(front)[0] + out[1] * aside, spot(front)[1] - out[0] * aside],
        to = new THREE.Vector3(a, street + 1.5, -b);
      ray.set(camera.position, to.clone().sub(camera.position).normalize());
      ray.camera = camera;
      ray.far = camera.position.distanceTo(to) + 1;
      return ray.intersectObject(scene, true).find(({ object, distance }) => object.isMesh && !object.material.transparent && distance > ray.far - 1.4)?.object ?? null;
    },
    under = (room, [a, b], z) => {
      ray.set(new THREE.Vector3(a, z + 0.6, -b), new THREE.Vector3(0, -1, 0));
      ray.far = 1.5;
      return ray.intersectObject(room, true).map(({ object }) => object);
    };
  let room = null, fresh = false, sheet = null, looked = 0, floors = null, beat = now(), spent = 0;
  drawer.draw = function (one, ...rest) {
    seen.add(one.object);
    if (room && one.scene === room) fresh = true;
    return draw.call(this, one, ...rest);
  };
  if (Math.hypot(me.x - x, me.y - y) > 1) lab.walker.put(x, y, { lift: 0 });
  lab.walker.turn(look);
  const step = () => {
    const t = now(), long = t - beat;
    if (log.frames.length || long < 1000) log.frames.push([t, long - spent]);
    beat = t;
    const h = lab.indoor();
    if (h && Math.hypot(h.nearest(at[0], at[1]).door.at[0] - at[0], h.nearest(at[0], at[1]).door.at[1] - at[1]) < 0.5) {
      room = h.scene;
      log.drawn ??= t;
      if (!log.way && t - looked > 500) {
        looked = t;
        const hit = behind();
        sheet = hit && shines(hit.material) ? hit : null;
      }
      if (sheet && !fresh) {
        log.clear ??= t;
        log.bright += long;
      }
      if (fresh) log.clear ??= t;
      if (!log.way) {
        const [a, b] = spot(front - slack),
          l = h.lane(a, b, street),
          held = l?.hold(a, b);
        if (held && Math.hypot(held[0] - a, held[1] - b) < 0.1) log.way = t;
      }
      if (log.way && !log.floor) {
        if (!floors) room.updateMatrixWorld(true);
        floors ??= steps.map((o) => under(room, spot(o), h.lane(...spot(o), street)?.floor(...spot(o)) ?? street));
        if (floors.every((all) => all.some((o) => seen.has(o)))) log.floor = t;
      }
      if (me.indoors !== null) {
        log.inside ??= t;
        if (!under(room, [me.x, me.y], camera.position.y - 1.7).some((o) => seen.has(o))) log.bare += long;
      }
    }
    log.end = t;
    spent = now() - t;
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
})`;
