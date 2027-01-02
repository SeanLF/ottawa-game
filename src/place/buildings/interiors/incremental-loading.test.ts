import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { alongside, patient, ready, showing, tries } from "./incremental-loading.ts";

test("room pieces are dressed and their textures initialized before attachment", () => {
  const scene = new THREE.Scene(),
    home = new THREE.Group(),
    texture = new THREE.DataTexture(),
    skin = new THREE.MeshBasicMaterial({ map: texture }),
    mesh = new THREE.Mesh(new THREE.BoxGeometry()),
    seen: THREE.Texture[] = [];
  texture.needsUpdate = true;
  scene.add(home);
  const prep = ready(
    {
      initTexture: (value) => {
        assert.equal(mesh.parent, null);
        seen.push(value);
      },
    },
    scene,
    new THREE.Camera(),
    () => skin,
  );
  prep.add(prep.into(home)(mesh));
  prep.run(20, true);
  assert.equal(mesh.parent, home);
  assert.equal(mesh.material, skin);
  assert.deepEqual(seen, [texture]);
  assert.equal(prep.busy(), false);
});

test("adding pieces costs no frame each", () => {
  const home = new THREE.Group(),
    prep = ready({ initTexture: () => {} }, new THREE.Scene(), new THREE.Camera(), () => undefined);
  prep.add(
    (function* () {
      for (let k = 0; k < 50; k += 1) yield* prep.into(home)(new THREE.Mesh());
    })(),
  );
  prep.run(5000);
  assert.equal(home.children.length, 50);
  assert.equal(prep.busy(), false);
});

test("entry waits for the new batch of room shaders", async () => {
  const scene = new THREE.Scene(),
    camera = new THREE.Camera(),
    mesh = new THREE.Mesh(),
    compiled: THREE.Mesh[][] = [],
    waiting = Promise.withResolvers<void>(),
    prep = ready(
      { initTexture: () => {} },
      scene,
      camera,
      () => undefined,
      (room, eye, batch) => {
        assert.equal(room, scene);
        assert.equal(eye, camera);
        compiled.push(batch);
        return waiting.promise;
      },
    );
  prep.add(prep.into(scene)(mesh), prep.shaders());
  prep.run(20, true);
  assert.deepEqual(compiled, [[mesh]]);
  assert.equal(prep.busy(), true);
  waiting.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));
  prep.run(20, true);
  assert.equal(prep.busy(), false);
  prep.add(prep.shaders());
  prep.run(20, true);
  assert.equal(compiled.length, 1);
});

test("a hall that fails while it is built is cleared and built again after a pause", () => {
  const home = new THREE.Group(),
    told = globalThis.reportError,
    errors: unknown[] = [];
  let now = 0,
    times = 0;
  globalThis.reportError = (error) => {
    errors.push(error);
  };
  const work = tries(
    home,
    function* () {
      times += 1;
      home.add(new THREE.Mesh());
      yield "more";
      if (times < 3) throw new Error("no plan");
    },
    () => now,
  );
  let waits = 0;
  try {
    for (const step of work)
      if (step === "wait") {
        assert.equal(home.children.length, 0);
        now += 100;
        waits += 1;
      }
  } finally {
    globalThis.reportError = told;
  }
  assert.equal(errors.length, 2);
  assert.equal(home.children.length, 1);
  assert.equal(waits, 5 + 10);
});

test("the way in goes before work that began earlier", () => {
  const prep = ready({ initTexture: () => {} }, new THREE.Scene(), new THREE.Camera(), () => undefined),
    done: string[] = [],
    job = function* (name: string) {
      yield "wait" as const;
      done.push(name);
    };
  prep.add(job("people before the house"));
  prep.run(20, true);
  prep.first(job("way in"));
  for (let k = 0; k < 3; k += 1) prep.run(20, true);
  assert.deepEqual(done, ["way in", "people before the house"]);
});

test("what a left hall lets go is let go to the end, also when he leaves again before that", () => {
  const prep = ready({ initTexture: () => {} }, new THREE.Scene(), new THREE.Camera(), () => undefined),
    gone: string[] = [],
    clears = function* (visit: string) {
      for (const one of ["walls", "shops"]) {
        yield "wait" as const;
        gone.push(`${visit} ${one}`);
      }
    },
    builds = function* () {
      yield "wait" as const;
      gone.push("built");
    };
  prep.lets(clears("first"));
  prep.run(20);
  prep.add(builds());
  prep.clears(20);
  assert.deepEqual(gone, ["first walls"]);
  prep.stop();
  prep.lets(clears("second"));
  for (let k = 0; k < 9; k += 1) prep.run(20);
  assert.deepEqual(gone, ["first walls", "first shops", "second walls", "second shops"]);
  assert.equal(prep.busy(), false);
});

const stocks = (ask: () => Promise<string>) => {
  let clock = 0;
  const got: string[] = [],
    prep = ready({ initTexture: () => {} }, new THREE.Scene(), new THREE.Camera(), () => undefined),
    list = patient(ask, () => clock);
  prep.add(
    (function* () {
      got.push(yield* list());
    })(),
  );
  return {
    got,
    stop: prep.stop,
    frames: (n: number) => {
      for (let k = 0; k < n; k += 1) {
        clock += 16;
        prep.run(3);
      }
    },
  };
};
const answers = (): Promise<void> => new Promise((done) => setTimeout(done));

test("shops wait for the list of their furniture however late it comes", async () => {
  const late = Promise.withResolvers<string>(),
    shop = stocks(() => late.promise);
  shop.frames(2000);
  assert.deepEqual(shop.got, []);
  late.resolve("shelves");
  await answers();
  shop.frames(1);
  assert.deepEqual(shop.got, ["shelves"]);
});

test("a list that did not come is asked for again, after a pause", async (t) => {
  let asked = 0;
  const said = t.mock.fn(),
    had = globalThis.reportError;
  globalThis.reportError = said;
  t.after(() => {
    globalThis.reportError = had;
  });
  const shop = stocks(() => {
    asked += 1;
    return asked < 3 ? Promise.reject(new Error("no line")) : Promise.resolve("shelves");
  });
  await answers();
  shop.frames(10);
  assert.equal(asked, 1);
  for (let k = 0; k < 4; k += 1) {
    shop.frames(70);
    await answers();
  }
  shop.frames(1);
  assert.equal(said.mock.callCount(), 2);
  assert.deepEqual(shop.got, ["shelves"]);
});

test("a hall left while its shops wait for the list stays empty when the list comes", async () => {
  const late = Promise.withResolvers<string>(),
    shop = stocks(() => late.promise);
  shop.frames(10);
  shop.stop();
  late.resolve("shelves");
  await answers();
  shop.frames(10);
  assert.deepEqual(shop.got, []);
});

test("work side by side goes on while the other waits, and the one that matters now goes first", () => {
  const done: string[] = [];
  let open = false,
    matters = 0;
  const works = [
      (function* () {
        while (!open) yield "wait" as const;
        done.push("walls");
        matters = 1;
        yield "more" as const;
        done.push("upper floor");
      })(),
      (function* () {
        for (const one of ["shelves", "goods", "light"]) {
          done.push(one);
          yield "more" as const;
        }
      })(),
    ],
    all = alongside(works, () => matters);
  all.next();
  assert.deepEqual(done, ["shelves"]);
  open = true;
  while (!all.next().done);
  assert.deepEqual(done, ["shelves", "walls", "goods", "light", "upper floor"]);
});

test("two lines of work compile only what is their own", async () => {
  const compiled: THREE.Mesh[][] = [],
    scene = new THREE.Scene(),
    [wall, shelf] = [new THREE.Mesh(), new THREE.Mesh()],
    prep = ready(
      { initTexture: () => {} },
      scene,
      new THREE.Camera(),
      () => undefined,
      (_, __, batch) => {
        compiled.push(batch);
        return Promise.resolve();
      },
    ),
    [walls, wares] = [prep.line(), prep.line()];
  prep.add(walls.into(scene)(wall), wares.into(scene)(shelf), wares.shaders(), walls.shaders());
  for (let k = 0; k < 4; k += 1) {
    prep.run(20, true);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  assert.deepEqual(compiled, [[shelf], [wall]]);
  assert.equal(prep.compiling(), false);
});

test("the floor behind the door is looked for in the frame that opens it, and in no other", () => {
  const open = new Set<number>(),
    seen: number[][] = [],
    frame = (...levels: number[]) => {
      const before = seen.length;
      showing(
        open,
        () => levels.forEach((level) => open.add(level)),
        () => seen.push([...open]),
      );
      return seen.length - before;
    };
  assert.deepEqual([frame(), frame(1), frame(), frame(1), frame(0)], [0, 1, 0, 0, 1]);
  assert.deepEqual(seen, [[1], [1, 0]]);
});
