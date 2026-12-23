# Engine or not (checked 2026-12-22)

## Decision
**Stay on three.js. Adopt no engine.** Add libraries only when a game feature needs one.

Whose pain: yours. A port rewrites about 11,000 lines, much of it TSL, to get features the game has not asked for.

## Now, next, wait
| When | What | Trigger or rule |
|---|---|---|
| Now | three 0.187 to [r188](https://github.com/mrdoob/three.js/releases/tag/r188) (2026-12-21) | Separate change. Take it if screenshots and fps hold |
| Now | Probe WebAssembly: publish a page that instantiates an 8-byte module | Decides Rapier, Jolt, Recast, meshoptimizer |
| Next | [meshoptimizer](https://github.com/zeux/meshoptimizer/releases/tag/v1.3) 1.3.0 (2026-09-25, MIT) | Count triangles per layer first. Adopt if people or solid props exceed 30% of the frame. Trees are card-based with 3 LODs already; expect little there |
| Next | [Rapier](https://github.com/dimforge/rapier) `rapier3d-compat` 0.21.0 (2026-09-25, Apache-2.0) | When hills, stairs, bridges or throwable parcels break the current 2D collision |
| Next | [recast-navigation](https://github.com/isaac-mason/recast-navigation-js/releases/tag/recast-navigation%400.44.0) 0.44.0 (2026-10-30, MIT) | When people must leave the street graph: squares, courtyards, chasing |

## How they load
gzip sizes measured on the jsDelivr files with `gzip -9`.

| Package | Wasm | Size raw / gzip |
|---|---|---|
| rapier3d-compat 0.21.0 `dist/rapier.mjs` | base64 in JS (a separate `.wasm` also ships) | 4.34 / 1.65 MB |
| jolt-physics [1.1.2](https://github.com/jrouwe/JoltPhysics.js/releases/tag/1.1.2) `wasm-compat.js` | inside JS; `wasm.js` + `.wasm` variant exists | 3.24 / 0.91 MB |
| @recast-navigation 0.44.0 `wasm-compat.js` | base64 in JS; needs import map entries | 1.01 / 0.24 MB, plus core |
| meshoptimizer 1.3.0 simplifier | string inside JS | 68 / 20 KB |
| [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh/releases/tag/v0.10.1) 0.10.1 | none | 296 / 64 KB |

All need wasm compilation except three-mesh-bvh. three's own [Rapier](https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/physics/RapierPhysics.js) addon loads rapier 0.21.0 from jsDelivr; its Jolt addon pins 1.0.0. For a character controller, call Rapier directly.

## Skip
- **ECS**: plain modules until entity kinds multiply. Then [koota](https://github.com/pmndrs/koota) 0.6.6 (2026-04, ISC). bitECS 0.4.0 (2025-12, MPL-2.0) is the alternative. [miniplex](https://github.com/hmans/miniplex/releases) last released 2023.
- **Audio**: three's `Audio` and `PositionalAudio`. [howler](https://github.com/goldfire/howler.js/releases) last released 2023.
- **Input, saves**: keyboard, pointer and Gamepad APIs; `localStorage` in `try`.
- **Jolt**: second physics engine, no need seen.
- **three-mesh-bvh**: maintained; wait for raycasts against real meshes (camera, landmarks). Buildings are boxes and outlines.

## Other engines
| Engine | State | Verdict |
|---|---|---|
| Babylon.js [9.40.0](https://github.com/BabylonJS/Babylon.js/releases/tag/9.40.0) | WebGPU [near complete](https://doc.babylonjs.com/setup/support/webGPU/webGPUStatus); [thin instances](https://doc.babylonjs.com/features/featuresDeepDive/mesh/copies/thinInstances) cull all or nothing | Capable. Rewrite shaders, lighting, slop pieces |
| PlayCanvas [2.25.0](https://github.com/playcanvas/engine/releases/tag/v2.25.0) | [WebGPU and WebGL2](https://developer.playcanvas.com/user-manual/graphics/), instancing, compute, MIT | Best alternative. Same rewrite, in GLSL and WGSL |
| Needle 6.0 alpha | [Builds on a three fork](https://registry.npmjs.org/@needle-tools/engine/latest) (0.186.3-alpha); Unity and Blender workflows | A layer for editor users |
| Galacean [1.6.14](https://github.com/galacean/engine) | README and packages show WebGL only, including 2.0 alpha | No |
| Wonderland [1.6.1](https://wonderlandengine.com/news/) | No WebGPU mention on pages opened; editor-centred | No |

TSL belongs to three. I found no port path to any of these.

## Non-JS engines
| Engine | Under the page limits | Smallest download |
|---|---|---|
| Godot [4.8](https://github.com/godotengine/godot/releases/tag/4.8-stable) | [WebGL2 only, no WebGPU](https://docs.godotengine.org/en/latest/tutorials/export/exporting_for_web.html). Single-thread export needs no special headers. Needs wasm | `godot.wasm` 32.0 MB (30.5 MiB, fits), 9.5 MB gzip, before game data. Measured in the official templates |
| Unity 6 | WebGL2 default; [WebGPU experimental](https://docs.unity.com/en-us/engine/6000.3/manual/platform-specific/webgl/develop/graphics/web-gpu). Needs wasm | 2.86 MB in a [community test](https://github.com/JohannesDeml/UnityWebGL-LoadingTest) (built-in pipeline, WebGL2) |
| Bevy [0.20.1](https://github.com/bevyengine/bevy/releases/tag/v0.20.1) | [WebGPU experimental](https://github.com/bevyengine/bevy/blob/main/examples/README.md). Needs wasm. Rust rewrite | 4.8 MB, a July 2022 figure in that README |
| Unreal | No official web target found; not verified from Epic docs | n/a |

Godot can plausibly run. It still costs TSL, WebGPU and every line written.

## City-scale tools
- **[3d-tiles-renderer](https://github.com/NASA-AMMOS/3DTilesRendererJS/releases/tag/v0.5.5)** 0.5.5: maintained. Your city is procedural instances, not tiles. Skip.
- **BatchedMesh**: in 0.187 the WebGPU backend issues one `drawIndexed` per draw in a JS loop (read in `three.webgpu.js`). Not for 440,000 buildings.
- **Compute culling + indirect draw**: the real scale lever, [already in three](https://github.com/mrdoob/three.js/blob/r188/examples/webgpu_struct_drawindirect.html). Needs a separate WebGL2 path. Do it if profiling blames vertex load.
- **Splats**: capture format; nothing here to capture.
- **[Slop city ports](https://github.com/zz85/slop-cities)**, code MIT per GitHub; map data licences differ:
  - [Geneva](https://github.com/emmanpi/slop-geneva): timetable trams, near-camera tile streaming.
  - [Zurich](https://github.com/colorfield/slop-zurich): trams that stop, brake and collide.
  - [Helsinki](https://github.com/kinotus/slop-helsinki): 3D Tiles streaming from a city server, which your page rules block.
  - [London](https://github.com/nelsonchris1/london-loop), [Harare](https://github.com/simandebvu/harare): shift and street-life play, worth reading.
  - No reusable multiplayer found; WebSocket is blocked anyway.

## What would change the answer
A phone or Steam release where the web build, wrapped, cannot hold frame rate on target hardware. Then prototype one district in Godot natively before deciding.

## Unverified
- Whether the artifact policy allows wasm. Its allowed list includes a Pyodide CDN path, which suggests yes; not proof.
- Nothing was run in the artifact sandbox or benchmarked. Where the 27M triangles go is unknown.
- Slop ports: READMEs and file lists read, code not reviewed.
