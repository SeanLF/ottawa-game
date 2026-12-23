# Research: assets to reuse, and how to make the rest

22 December 2026. `S` = `/private/tmp/claude-501/s/108560979647/scratchpad` (temporary).

## People first: Rocketbox

Six people (two women, two men, two children) and five shared clips (idle, walk, run, sit, wave): **1.0 MB**. 4,500 triangles, 80 bones, two or three textures each (512 px, hair 256, WebP), 106 to 149 KB a person, clips 107 KB. Walk 1.40 m/s, run 3.07 m/s. Picture: `S/people/rocketbox/render.png`.

- Build: `sh S/tools/blender/rb.sh` (16 s). Scripts `rb.py`, `strip_clips.py`, `pack.sh`.
- Animation files lack a bind pose: bake in world space, or arms stick out.
- Children are rigged `Bip02`: rename to `Bip01`.
- At run time scale the one position track by (person's `Bip01` height / man's).
- Photo textures: more real than painterly.
- No cycling clip seen.

| Source | Licence, served from our page | Verdict |
|---|---|---|
| Rocketbox https://github.com/microsoft/Microsoft-Rocketbox | MIT: ship the notice | use |
| Quaternius people via https://poly.pizza/m/HMnuH5geEG , /9kF7eTDbhO , /jpKRgGDxhk | CC0: anything | fallback: 1.9k to 2.8k tris, 31 to 41 bones, 10 or 11 clips (walk, run, sit, idle), 151 to 358 KB. `S/people/quat/render.png` |
| Quaternius Universal Animation Library https://quaternius.itch.io/universal-animation-library | CC0 | 43 clips, 65 bones, 1.9 MB packed; sit, drive, no wave |
| Universal Base Characters https://quaternius.itch.io/universal-base-characters | CC0 | free tier: two superheroes, 15k tris, no street clothes |
| KayKit https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0 | CC0 | fantasy |
| Kenney https://kenney.nl/assets/mini-characters | CC0 per search only: **unverified**, site refused fetch | blocky |
| Ready Player Me | public service ended 31 January 2026 (secondary sources) | no |
| Mixamo https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html | **unverified** (403). Forum reading: use inside a game, do not hand out files. A served GLB is a file | no |

## Trams: model our own

Nothing downloadable without an account has an interior. Four tried (`S/out/trams-downloaded-grid.png`):

- Articulated modern, exterior only, best of them: https://poly.pizza/m/e9pQgEqPGir (CC-BY 3.0, 3,294 tris, 0 bones, 24 KB packed, one texture). `S/trams/tram-pp-a.png`
- CC0 toy, 5 m, separate wheels and pantograph: https://leftitrunning.itch.io/rainy-night-town-kit (888 tris, 27 KB). `S/trams/tram-Tram_Animated.png`

Old streetcar, maybe: Sketchfab CC-BY, account needed, interiors **unverified** (thumbnails only): https://sketchfab.com/3d-models/tram-166fd86dafa54e69b47e69f5d951795c (12.6k faces) and https://sketchfab.com/3d-models/lowpoly-vintage-streetcar-0a5a267ffc814be49592cab5bdcf5d92 (9k).

## The 15

Tris / KB after packing. Poly Pizza: `https://static.poly.pizza/<uuid>.glb` from the page, no account.

| # | Asset | Licence | Tris / KB | Fit |
|--|--|--|--|--|
| 1 | Rocketbox adults, children (above) | MIT | 4.5k / 150 | good, realistic |
| 2 | Quaternius people (above) | CC0 | 2k / 150 | toy |
| 3 | Tram, Poly by Google (above) | CC-BY | 3.3k / 24 | paint it |
| 4 | Canada goose https://poly.pizza/m/9wn3If7Qgb4 | CC-BY | 460 / 12 | good |
| 5 | Heron https://poly.pizza/m/74guNhJR5Ij | CC-BY | 668 / 15 | good |
| 6 | Beaver https://poly.pizza/m/fwtA7VLrXPr | CC-BY | 568 / 15 | good |
| 7 | Cow https://poly.pizza/m/5XSc2Fka3F | CC0 | 796 / 122 | fair |
| 8 | Husky, Shiba https://poly.pizza/m/wcWiuEqwzq , /y4wdQpg767 | CC0 | 1.8k / 285 | fair, animated |
| 9 | Market stall, cart https://poly.pizza/m/DGIM5HGISb , /l7bDe7ak6j | CC0 | 1.5k, 2.7k / 25, 30 | good timber |
| 10 | Bike, rack https://github.com/kayquer/kit-cidade-lowpoly | CC0 | 332, 476 / 10, 11 | crude, stand-in |
| 11 | Wine barrel https://polyhaven.com/a/wine_barrel_01 | CC0 | 10.8k / 192 | very good |
| 12 | Wooden lantern https://polyhaven.com/a/wooden_lantern_01 | CC0 | 8.3k / 201 | very good |
| 13 | Painted bench https://polyhaven.com/a/painted_wooden_bench | CC0 | 630 / 64 | very good |
| 14 | Iron street lamp https://polyhaven.com/a/street_lamp_01 | CC0 | 30.6k / 226 | decimate; check shielding |
| 15 | Bench, streetlight https://github.com/KayKit-Game-Assets/KayKit-City-Builder-Bits-1.0 | CC0 | 44, 176 / 7, 9 | toy, far distance |

Poly Haven fetch: `https://api.polyhaven.com/files/<id>`, then `gltf.1k.gltf.url` plus its `include` files. Send a unique User-Agent; live API use must credit the source. Animal scales are arbitrary. Picture: `S/out/candidates.png`. Barely searched: Smithsonian, ambientCG. No usable pigeon.

## Blender skills (read, not installed)

Grepped, not audited.

| Repo | Stars, last commit, licence | Contents | Unwanted |
|--|--|--|--|
| https://github.com/calebrisc/blender-modeler | 5, 2026-10-22, MIT | spec, geometry checks, 8-view sheet, critique loop | live add-on setup, process probing |
| https://github.com/promptbyprompt/claude-blender-skill | 0, 2026-11-19, MIT | versioned scene scripts, numeric report, render gate | ssh/scp remote runs |
| https://github.com/EL4CTEO/blender-skills | 7,120, 2026-12-22, MIT | 28 skills, headless tools, export re-check | installer deletes and replaces skill folders; stars odd for a 10-week repo |

Copy: sizes in a spec and a check for floating parts, gaps and overall dimensions; weighted normals after bevel; fixed multi-view sheet; reload the export and print triangles and bytes.

## Recipe (proven)

No Blender installed. `bpy` 5.3.1 from PyPI (owner BlenderFoundation, Python 3.13 only, 243 MB).

```sh
cd S/bpy && uv venv --python 3.13 venv && uv pip install --python venv/bin/python bpy==5.3.1
cd S && bpy/venv/bin/python tools/blender/bench.py $PWD/out 3     # outdir seed
tools/blender/pack.sh out/bench.glb bench.min.glb                 # gltf-transform 4.5.1
```

`import bpy` before `bmesh`. Bench: 1,068 triangles, 544 vertices, 27,128 bytes, one mesh, vertex colours, no textures. Build, AO bake and export under 0.5 s; Cycles CPU picture 5 s. Same seed, same bytes. Loads in headless Chrome, three 0.187 WebGPU (`S/out/three.png`, `three-many.png`). Vertex AO is soft.

## Recommendation

- Fixtures: vertex colours. Textures only for people and bought-in props.
- One GLB per family: load what the street needs.
- One `InstancedMesh` per variety: 30 benches drew in 4 calls including shadows and ground.
- Meshopt yes: bench 27 KB to 8.7 KB (gzip 22 to 5); decoder is already in `three/addons` on jsDelivr.
- Variety: five seeded builds per object, then per-instance yaw, length (0.88 to 1.12) and tint; snow and mittens as extra instances.
