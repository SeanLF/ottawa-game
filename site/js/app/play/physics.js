const GROUND = 1;
const WALL = 2;
const THING = 4;
const ME = 8;
const TRAM = 16;
const ALL = GROUND | WALL | THING | ME | TRAM;
const groups = (is, meets) => ((is << 16) | meets) >>> 0;

const REACH = 70;
const TILE = 16;
const UNEVEN = 0.4;
const CLIMB = { standing: 0.6, hanging: 1.1 };
const HANGS = 0.2;
const WHEEL = 0.7;
const TILES_OUT = 72;
const REFRESH = 10;
const BUDGET_MS = 1.6;
const GRAVITY = -9.81;
const RIDER = { mass: 92, up: 0.47 };
const WALKER = { mass: 72, up: 0.82 };
const TRAM_POOL = 16;

const turned = (yaw) => ({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) });

export async function loadPhysics() {
  const { default: R } = await import('@dimforge/rapier3d-compat');
  await R.init();
  return (city) => makePhysics(R, city);
}

function makePhysics(R, { solids, ground }) {
  const world = new R.World({ x: 0, y: GRAVITY, z: 0 });
  const walls = new Map();
  const tiles = new Map();
  let queue = [];
  let from = null;
  let planned = 0;
  let ms = 0;
  let streamMs = 0;

  const rider = world.createRigidBody(
    R.RigidBodyDesc.dynamic()
      .enabledTranslations(true, false, true)
      .lockRotations()
      .setCcdEnabled(true)
      .setCanSleep(false),
  );
  world.createCollider(
    R.ColliderDesc.roundCuboid(0.16, 0.32, 0.7, 0.1)
      .setMass(RIDER.mass)
      .setFriction(0)
      .setFrictionCombineRule(R.CoefficientCombineRule.Min)
      .setRestitution(0.3)
      .setRestitutionCombineRule(R.CoefficientCombineRule.Max)
      .setCollisionGroups(groups(ME, WALL | THING | TRAM)),
    rider,
  );
  const walker = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased());
  const feet = world.createCollider(R.ColliderDesc.capsule(0.5, 0.3).setCollisionGroups(groups(ME, ALL)), walker);
  const legs = world.createCharacterController(0.02);
  legs.enableAutostep(0.35, 0.2, true);
  legs.enableSnapToGround(0.4);
  legs.setMaxSlopeClimbAngle(Math.PI / 4);
  legs.setMinSlopeSlideAngle(Math.PI / 3.2);
  legs.setApplyImpulsesToDynamicBodies(true);
  legs.setCharacterMass(WALKER.mass);
  rider.setEnabled(false);
  walker.setEnabled(false);

  const trams = Array.from({ length: TRAM_POOL }, () => {
    const body = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased());
    world.createCollider(R.ColliderDesc.cuboid(1.25, 1.55, 3.3).setCollisionGroups(groups(TRAM, THING | ME)), body);
    body.setEnabled(false);
    return body;
  });

  const wall = ({ x, z, r, l, d, sin, cos, low, high }) => {
    const tall = (high - low) / 2;
    const shape = l === undefined ? R.ColliderDesc.cylinder(tall, r) : R.ColliderDesc.cuboid(l, tall, d);
    return world.createCollider(
      shape
        .setTranslation(x, ground(x, z) + low + tall, z)
        .setRotation(turned(-Math.atan2(sin ?? 0, cos ?? 1)))
        .setFriction(0.4)
        .setCollisionGroups(groups(WALL, THING | ME)),
    );
  };
  function measure({ x, z }, cells) {
    const n = cells + 1;
    const step = TILE / cells;
    const heights = new Float32Array(n * n);
    for (let col = 0; col < n; col++)
      for (let row = 0; row < n; row++) heights[col * n + row] = ground(x + col * step, z + row * step);
    return heights;
  }
  const tile = ({ x, z }) => {
    const rough = measure({ x, z }, TILE);
    const even = Math.max(...rough) - Math.min(...rough) < UNEVEN;
    const cells = even ? TILE : TILE * 2;
    const heights = even ? rough : measure({ x, z }, cells);
    const size = { x: TILE, y: 1, z: TILE };
    return world.createCollider(
      R.ColliderDesc.heightfield(cells, cells, heights, size, R.HeightFieldFlags.FIX_INTERNAL_EDGES)
        .setTranslation(x + TILE / 2, 0, z + TILE / 2)
        .setFriction(0.8)
        .setCollisionGroups(groups(GROUND, THING | ME)),
    );
  };

  function plan(x, z, version) {
    from = [x, z];
    planned = version;
    const want = new Map();
    const far = (o) => Math.hypot(o.x - x, o.z - z) - o.r;
    for (const o of solids(x, z, REACH)) want.set(o, { o, at: walls, make: wall, d: far(o) });
    const wide = Math.ceil(TILES_OUT / TILE);
    const [cx, cz] = [Math.floor(x / TILE), Math.floor(z / TILE)];
    for (let i = -wide; i <= wide; i++)
      for (let j = -wide; j <= wide; j++) {
        const o = { x: (cx + i) * TILE, z: (cz + j) * TILE };
        const d = Math.hypot(o.x + TILE / 2 - x, o.z + TILE / 2 - z);
        if (d < TILES_OUT) want.set(`${cx + i},${cz + j}`, { o, at: tiles, make: tile, d });
      }
    queue = [...want].filter(([id, w]) => !w.at.has(id)).sort((a, b) => b[1].d - a[1].d);
    for (const has of [walls, tiles])
      for (const id of has.keys()) if (want.get(id)?.at !== has) queue.push([id, { at: has, gone: true }]);
  }

  function rideStep(me) {
    rider.setTranslation({ x: me.x, y: me.y + RIDER.up, z: me.z }, true);
    rider.setRotation(turned(me.yaw), true);
    rider.setLinvel({ x: me.vx, y: 0, z: me.vz }, true);
  }
  function walkStep(me, dt) {
    const at = { x: me.x, y: me.y + WALKER.up, z: me.z };
    walker.setTranslation(at, true);
    me.fall = Math.max(-20, (me.fall ?? 0) + GRAVITY * dt);
    legs.computeColliderMovement(feet, { x: me.vx * dt, y: me.fall * dt, z: me.vz * dt }, undefined, groups(ME, ALL));
    const by = legs.computedMovement();
    const most = me.y - ground(me.x, me.z) > HANGS ? CLIMB.hanging : CLIMB.standing;
    if (ground(me.x + by.x, me.z + by.z) - me.y > most) by.x = by.z = 0;
    me.x += by.x;
    me.z += by.z;
    const floor = ground(me.x, me.z);
    if (me.fall < 0 && (legs.computedGrounded() || me.y + by.y <= floor)) me.fall = 0;
    me.y = Math.max(me.y + by.y, floor);
    me.vx = by.x / dt;
    me.vz = by.z / dt;
    walker.setNextKinematicTranslation({ x: me.x, y: me.y + WALKER.up, z: me.z });
  }

  return {
    solid: true,
    ready: (x, z) => tiles.has(`${Math.floor(x / TILE)},${Math.floor(z / TILE)}`),
    stats: () => ({
      ms,
      streamMs,
      bodies: world.bodies.len(),
      colliders: world.colliders.len(),
      waiting: queue.length,
    }),
    stream(x, z, version = 0) {
      const start = performance.now();
      if (!from || version !== planned || Math.hypot(x - from[0], z - from[1]) > REFRESH) plan(x, z, version);
      while (queue.length && performance.now() - start < BUDGET_MS) {
        const [id, { at, make, o, gone }] = queue.pop();
        if (gone) {
          world.removeCollider(at.get(id), false);
          at.delete(id);
        } else at.set(id, make(o));
      }
      streamMs = performance.now() - start;
    },
    reground() {
      for (const collider of tiles.values()) world.removeCollider(collider, true);
      tiles.clear();
      from = null;
    },
    trams(cars) {
      trams.forEach((body, i) => {
        const car = cars[i];
        if (!car) {
          body.setEnabled(false);
          return;
        }
        const at = { x: car.x, y: 2.05, z: car.z };
        const was = body.translation();
        const jump = !body.isEnabled() || Math.hypot(was.x - car.x, was.z - car.z) > 3;
        body.setEnabled(true);
        if (jump) body.setTranslation(at, true);
        body.setNextKinematicTranslation(at);
        body.setNextKinematicRotation(turned(car.yaw));
      });
    },
    move(me, how, dt) {
      const start = performance.now();
      if (rider.isEnabled() !== (how === 'ride')) rider.setEnabled(how === 'ride');
      if (walker.isEnabled() !== (how === 'walk')) walker.setEnabled(how === 'walk');
      if (how === 'ride') rideStep(me);
      if (how === 'walk') walkStep(me, dt);
      world.timestep = dt;
      world.step();
      if (how === 'ride') {
        const at = rider.translation();
        const { x: vx, z: vz } = rider.linvel();
        const share = WHEEL / Math.max(0.1, Math.hypot(vx, vz));
        const front = ground(at.x + vx * share, at.z + vz * share);
        if (front - me.y > CLIMB.standing) me.vx = me.vz = 0;
        else Object.assign(me, { x: at.x, z: at.z, vx, vz });
      }
      ms += (performance.now() - start - ms) * 0.05;
    },
    add({ shape, size, mass, bounce = 0.2, rub = 0.7, drag = 0.1 }, at, v, yaw = 0, spin = null) {
      const body = world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(at.x, at.y, at.z)
          .setRotation(turned(yaw))
          .setLinvel(v?.x ?? 0, v?.y ?? 0, v?.z ?? 0)
          .setAngvel(spin ?? { x: 0, y: 0, z: 0 })
          .setLinearDamping(drag)
          .setAngularDamping(drag * 2)
          .setCcdEnabled(shape === 'ball'),
      );
      const { ball, cuboid, cylinder } = R.ColliderDesc;
      const make = {
        ball: () => ball(...size),
        box: () => cuboid(...size.map((s) => s / 2)),
        cylinder: () => cylinder(...size),
      };
      world.createCollider(
        make[shape]().setMass(mass).setRestitution(bounce).setFriction(rub).setCollisionGroups(groups(THING, ALL)),
        body,
      );
      return {
        at: () => body.translation(),
        turn: () => body.rotation(),
        v: () => body.linvel(),
        speed: () => {
          const { x, y, z } = body.linvel();
          return Math.hypot(x, y, z);
        },
        awake: () => !body.isSleeping(),
        kick(to, speed) {
          if (to) body.setTranslation(to, true);
          body.setLinvel(speed, true);
        },
        drag: (amount) => body.setLinearDamping(amount),
        remove: () => world.removeRigidBody(body),
      };
    },
  };
}
