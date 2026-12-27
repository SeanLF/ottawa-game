import * as THREE from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { ParametricGeometry } from "three/addons/geometries/ParametricGeometry.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { LOW, type Low } from "./kinds";

type Piece = [part: string, many: number, spread: number, tall: number, lean?: number, wide?: number];
type Tuft = "turf" | "core";
const recipes: Record<Low | Tuft, { models: [string, string]; pieces: Piece[]; keep: number }> = {
  fern: {
    models: ["fern_02", "grass_medium_01"],
    keep: 2600,
    pieces: [
      ["fern_02_a", 1, 0.1, 0.46],
      ["fern_02_d", 2, 0.42, 0.34],
      ["grass_medium_01_small_b", 1, 0.3, 0.2],
    ],
  },
  meadow: {
    models: ["grass_medium_01", "grass_medium_02"],
    keep: 4200,
    pieces: [
      ["grass_medium_01_small_b", 3, 0.36, 0.38],
      ["grass_medium_01_tall_a", 2, 0.34, 0.78, 0.2],
      ["grass_medium_01_tall_b", 2, 0.4, 0.7, 0.2],
      ["grass_medium_01_tall_c", 2, 0.3, 0.62, 0.2],
      ["grass_medium_01_small_a", 1, 0.1, 0.44],
    ],
  },
  turf: {
    models: ["grass_medium_01", "grass_medium_02"],
    keep: 240,
    pieces: [
      ["grass_medium_01_tiny_a", 7, 0.2, 0.15, 0.15],
      ["grass_medium_01_tiny_c", 7, 0.22, 0.14, 0.25],
      ["grass_medium_01_tiny_b", 7, 0.17, 0.12, 0.2],
    ],
  },
  core: {
    models: ["grass_medium_01", "grass_medium_02"],
    keep: 78,
    pieces: [
      ["grass_medium_01_tiny_a", 3, 0.24, 0.15, 0.15, 1.8],
      ["grass_medium_01_tiny_c", 3, 0.24, 0.14, 0.25, 1.8],
    ],
  },
  sedge: {
    models: ["grass_medium_02", "grass_medium_01"],
    keep: 4200,
    pieces: [
      ["grass_medium_02_a", 3, 0.3, 0.52, 0.15],
      ["grass_medium_02_c", 1, 0.12, 0.5],
      ["grass_medium_01_small_b", 2, 0.4, 0.34],
    ],
  },
  daisy: {
    models: ["flower_gazania", "grass_medium_01"],
    keep: 5200,
    pieces: [
      ["flower_gazania_f", 1, 0.12, 0.44],
      ["flower_gazania_e", 1, 0.36, 0.38],
      ["flower_gazania_g", 1, 0.38, 0.42],
      ["grass_medium_01_small_b", 1, 0.3, 0.3],
    ],
  },
  pink: {
    models: ["periwinkle_plant", "grass_medium_01"],
    keep: 5200,
    pieces: [
      ["periwinkle_plant_01", 1, 0.12, 0.6],
      ["periwinkle_plant_04", 2, 0.34, 0.5, 0.2],
      ["periwinkle_plant_05", 2, 0.36, 0.42, 0.25],
      ["grass_medium_01_small_b", 2, 0.34, 0.32],
    ],
  },
  tulip: {
    models: ["tulip", "grass_medium_01"],
    keep: 2600,
    pieces: [
      ["tulip_shut", 5, 0.34, 0.44, 0.1],
      ["tulip_open", 3, 0.2, 0.4, 0.08],
      ["grass_medium_01_small_b", 1, 0.3, 0.2],
    ],
  },
};

const lots = (n: number) => () => (n = (n * 16807 + 11) % 2147483647) / 2147483647;
const sheet = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d", { willReadFrequently: true })!] as const;
};
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
document.body.append(renderer.domElement);
const tulip = () => {
  const [page, g] = sheet(512, 512),
    r = lots(41);
  for (const [x, stops] of [
    [0, ["#4d6b3c", "#6f9456", "#86a86a"]],
    [256, ["#c9a040", "#c92f2a", "#e2483c"]],
  ] as const) {
    const fill = g.createLinearGradient(0, 0, 0, 512);
    stops.forEach((c, k) => fill.addColorStop([0, 0.22, 1][k], c));
    g.fillStyle = fill;
    g.fillRect(x, 0, 256, 512);
    for (let k = 0; k < 90; k += 1) {
      g.fillStyle = k % 2 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.07)";
      g.fillRect(x + r() * 252, 0, 1 + 3 * r(), 512);
    }
  }
  const map = new THREE.CanvasTexture(page),
    sheetOf = (side: number, across: number, up: number, at: (u: number, v: number, p: THREE.Vector3) => void) => {
      const s = new ParametricGeometry(at, across, up),
        uv = s.attributes.uv;
      for (let k = 0; k < uv.count; k += 1) uv.setX(k, (side + 0.04 + 0.92 * uv.getX(k)) / 2);
      return s;
    };
  Object.assign(map, { colorSpace: THREE.SRGBColorSpace, flipY: false, anisotropy: 8 });
  return (["shut", "open"] as const).map((name, n) => {
    const petals = Array.from({ length: 6 }, (_, k) =>
        sheetOf(1, 4, 5, (u, v, p) => {
          const e = u * 2 - 1,
            a =
              (k * Math.PI) / 3 +
              e * 0.72 * (0.25 + 0.75 * Math.sin(Math.PI * (0.2 + 0.45 * v))) * Math.sqrt(1.02 - v ** 4),
            out =
              (0.088 * Math.sin(Math.PI * (0.08 + (0.66 - 0.16 * n) * v)) + 0.03 * n * v * v) * (k % 2 ? 0.94 : 1.05);
          p.set(Math.cos(a) * out, 0.82 + 0.18 * v - 0.012 * e * e * v, Math.sin(a) * out);
        }),
      ),
      leaves = Array.from({ length: 3 }, (_, k) =>
        sheetOf(0, 2, 6, (u, v, p) => {
          const e = u * 2 - 1,
            a = k * 2.2 + n,
            long = 0.62 - 0.1 * k,
            wide = 0.062 * Math.sin(Math.PI * Math.min(1, 0.22 + 0.78 * v)) + 0.002,
            out = 0.015 + long * 0.45 * v ** 1.7,
            fold = 0.5 * wide * e * e;
          p.set(
            Math.cos(a) * (out - fold) - Math.sin(a) * wide * e,
            long * (v - 0.22 * v ** 3) + 0.02 + fold,
            Math.sin(a) * (out - fold) + Math.cos(a) * wide * e,
          );
        }),
      ),
      stem = sheetOf(0, 5, 3, (u, v, p) =>
        p.set(Math.cos(u * Math.PI * 2) * 0.012 + 0.012 * Math.sin(v * 3), v * 0.83, Math.sin(u * Math.PI * 2) * 0.012),
      );
    const m = new THREE.Mesh(
      mergeGeometries([...petals, ...leaves, stem]),
      new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9 }),
    );
    m.name = `tulip_${name}`;
    return m;
  });
};
const dress = async (model: string) => {
  if (model === "tulip") return tulip();
  const { scene } = await new GLTFLoader().loadAsync(`/low-raw/${model}/${model}.gltf`),
    map = await new THREE.TextureLoader().loadAsync(`/low-raw/${model}/${model}.webp`);
  map.colorSpace = THREE.SRGBColorSpace;
  map.flipY = false;
  map.anisotropy = 8;
  const parts: THREE.Mesh[] = [];
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      const m = new THREE.Mesh(
        o.geometry
          .clone()
          .applyMatrix4(new THREE.Matrix4().extractRotation(o.matrixWorld).scale(o.getWorldScale(new THREE.Vector3()))),
        new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9 }),
      );
      m.name = o.name;
      parts.push(m);
    }
  });
  return parts;
};
const show = async (models: string[]) => {
  const wide = 1800,
    tall = 1240,
    scene = new THREE.Scene(),
    across = 9,
    camera = new THREE.OrthographicCamera(0, across, (across * tall) / wide, 0, -20, 20),
    told: string[] = [];
  camera.position.set(0, 0, 0);
  camera.rotation.x = -0.25;
  const sun = new THREE.DirectionalLight(0xffe6c0, 3);
  sun.position.set(0.5, 0.8, 0.6);
  scene.add(sun, new THREE.HemisphereLight(0xdfe9f2, 0x8a8260, 1.8));
  renderer.setSize(wide, tall);
  renderer.setClearColor(0x9fb6c6, 1);
  let k = 0;
  for (const model of models)
    for (const part of await dress(model)) {
      part.geometry.computeBoundingBox();
      const box = part.geometry.boundingBox!,
        size = box.getSize(new THREE.Vector3()),
        s = 0.85 / Math.max(size.x, size.y, size.z);
      part.scale.setScalar(s);
      part.position.set(
        (k % 9) + 0.5 - (box.min.x + size.x / 2) * s,
        5.55 - Math.floor(k / 9) * 1.03 - box.min.y * s,
        0,
      );
      scene.add(part);
      told.push(`${k}:${part.name}`);
      k += 1;
    }
  renderer.render(scene, camera);
  return told;
};
const split = (page: HTMLCanvasElement) => {
  const { width: w, height: h } = page,
    d = page.getContext("2d")!.getImageData(0, 0, w, h),
    sum = [0, 0, 0, 0];
  for (let k = 0; k < d.data.length; k += 4)
    if (d.data[k + 3] > 200) {
      sum[0] += d.data[k];
      sum[1] += d.data[k + 1];
      sum[2] += d.data[k + 2];
      sum[3] += 1;
    }
  const [colour, c] = sheet(w, h),
    [alpha, a] = sheet(w, h);
  c.fillStyle = `rgb(${sum.slice(0, 3).map((v) => v / sum[3])})`;
  c.fillRect(0, 0, w, h);
  c.drawImage(page, 0, 0);
  for (let k = 0; k < d.data.length; k += 4) {
    d.data[k] = d.data[k + 1] = d.data[k + 2] = d.data[k + 3];
    d.data[k + 3] = 255;
  }
  a.putImageData(d, 0, 0);
  return [colour, alpha].map((v) => v.toDataURL("image/png").split(",")[1]);
};
const bake = async (kind: Low | Tuft) => {
  const { models, pieces, keep } = recipes[kind],
    stock = await Promise.all(models.map(dress)),
    [page, g] = sheet(1024, 512),
    r = lots(kind.length * 97 + 5),
    all: THREE.BufferGeometry[] = [];
  for (const [k, parts] of stock.entries())
    g.drawImage(
      (parts[0].material as THREE.MeshStandardMaterial).map!.image as CanvasImageSource,
      k * 512,
      0,
      512,
      512,
    );
  let turn = 0;
  for (const [name, many, spread, tall, lean, wide = 1] of pieces) {
    const side = stock.findIndex((l) => l.some((m) => m.name.startsWith(name))),
      from = stock[side].find((m) => m.name.startsWith(name))!.geometry;
    from.computeBoundingBox();
    const box = from.boundingBox!,
      high = box.max.y - box.min.y,
      mid = box.getCenter(new THREE.Vector3());
    for (let k = 0; k < many; k += 1) {
      turn += 2.39996;
      const s = (tall / high) * (0.88 + 0.24 * r()),
        out =
          many === 1 && spread < 0.2
            ? spread * r()
            : many > 6
              ? spread * Math.sqrt(r()) * 1.2
              : spread * (0.6 + 0.5 * r()),
        one = new THREE.BufferGeometry(),
        at = from.attributes.uv,
        uv = new Float32Array(at.count * 2);
      for (const a of ["position", "normal"]) {
        const b = from.attributes[a],
          v = new Float32Array(b.count * 3);
        for (let q = 0; q < b.count; q += 1) v.set([b.getX(q), b.getY(q), b.getZ(q)], q * 3);
        one.setAttribute(a, new THREE.BufferAttribute(v, 3));
      }
      for (let q = 0; q < at.count; q += 1) {
        uv[q * 2] = (side + THREE.MathUtils.clamp(at.getX(q), 0.002, 0.998)) / 2;
        uv[q * 2 + 1] = at.getY(q);
      }
      one.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      one.setIndex(Array.from(from.index!.array));
      one
        .translate(-mid.x, -box.min.y - high * 0.02, -mid.z)
        .scale(s * wide, s, s * wide)
        .rotateY(r() * 6.283);
      if (lean) one.rotateZ(-lean * (0.6 + 0.8 * r()));
      all.push(one.rotateY(-turn).translate(Math.cos(turn) * out, 0, Math.sin(turn) * out));
    }
  }
  const whole = mergeGeometries(all),
    at = whole.attributes.position,
    normal = whole.attributes.normal,
    colour = new Uint8Array(at.count * 3),
    n = new THREE.Vector3();
  whole.computeBoundingBox();
  const top = whole.boundingBox!.max.y;
  for (let k = 0; k < at.count; k += 1) {
    const up = Math.max(0, at.getY(k) / top),
      wide = Math.hypot(at.getX(k), at.getZ(k));
    n.set(normal.getX(k), Math.abs(normal.getY(k)), normal.getZ(k))
      .multiplyScalar(0.45)
      .add(new THREE.Vector3(at.getX(k) * 0.5, 0.75, at.getZ(k) * 0.5))
      .normalize();
    normal.setXYZ(k, n.x, n.y, n.z);
    colour.set(
      [Math.round(255 * Math.min(1, 0.32 + 0.9 * up + 0.25 * wide)), Math.round(255 * Math.min(1, up * up * 1.2)), 0],
      k * 3,
    );
  }
  whole.setAttribute("color", new THREE.BufferAttribute(colour, 3, true));
  const map = new THREE.CanvasTexture(page);
  Object.assign(map, { flipY: false, colorSpace: THREE.SRGBColorSpace, anisotropy: 8 });
  const plain = new THREE.MeshBasicMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide }),
    mesh = new THREE.Mesh(whole, plain);
  mesh.name = `near@${keep}`;
  const scene = new THREE.Scene(),
    half = 0.74,
    [cards, c] = sheet(1024, 512),
    target = new THREE.WebGLRenderTarget(1024, 1024, { colorSpace: THREE.SRGBColorSpace }),
    camera = new THREE.OrthographicCamera(-half, half, half * 2 - 0.02, -0.02, -5, 5),
    pixels = new Uint8Array(1024 * 1024 * 4);
  scene.add(mesh);
  for (let k = 0; k < 2; k += 1) {
    mesh.rotation.y = k * 1.7;
    renderer.setRenderTarget(target);
    renderer.setClearColor(0, 0);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, 1024, 1024, pixels);
    renderer.setRenderTarget(null);
    const [one, o] = sheet(1024, 1024),
      d = o.createImageData(1024, 1024);
    for (let y = 0; y < 1024; y += 1)
      for (let x = 0; x < 1024; x += 1) {
        const from = ((1023 - y) * 1024 + x) * 4,
          to = (y * 1024 + x) * 4;
        for (let q = 0; q < 3; q += 1) d.data[to + q] = pixels[from + q];
        d.data[to + 3] = pixels[from + 3] > 127 ? 255 : 0;
      }
    o.putImageData(d, 0, 0);
    c.imageSmoothingQuality = "high";
    c.drawImage(one, 0, 512, 1024, 512, k * 512, 0, 512, 512);
  }
  mesh.rotation.y = 0;
  scene.updateMatrixWorld(true);
  mesh.material = new THREE.MeshBasicMaterial();
  const glb = (await new GLTFExporter().parseAsync(scene, { binary: true })) as ArrayBuffer,
    bytes = new Uint8Array(glb);
  let text = "";
  for (let k = 0; k < bytes.length; k += 32768) text += String.fromCharCode(...bytes.subarray(k, k + 32768));
  return { glb: btoa(text), page: split(page), cards: split(cards), tris: whole.index!.count / 3, top };
};
Object.assign(window, { show, bake, ALL: [...LOW, "turf", "core"] });
document.body.dataset.ready = "1";
