# Decisions

Append only. A change is a new entry that names the one it replaces.

## 1. Stay on three.js, add libraries when needed (2026-12-22)

No game engine. The look lives in about 11,000 lines of shader and scene code that a port would rewrite. What an engine would give us comes as libraries: Rapier for physics now, meshoptimizer when people and props pass 30% of the triangles, recast-navigation if people must leave the street graph. This changes if it must ship on a phone store or Steam and the web page cannot hold its frame rate. Research: `docs/research-engine.md`.

## 2. No bundler (2026-12-22)

The page is plain modules with an import map. What we edit is what runs, and the artifact host takes it as it is.

## 3. The plan is generated, the page only draws it (2026-12-22)

Python writes files, the page reads them. The contract is in `docs/design.md`. Either side can be rewritten alone.

## 4. Multiplayer behind one port (2026-12-22)

`join`, `send my state`, `others changed`. First adapter: the artifact host's own room, about 250 people, nothing stored, no server to run. A world with thousands of people and lasting state needs our own server that decides what is true. That is a second adapter and a running cost, so not before friends enjoy the first one.

## 5. One ground level, with the rivers cut below it (2026-12-22)

Real terrain would touch every shader and every polygon. A flat city with sunken rivers gives the cliff, both waterfalls, the locks and high bridges for a tenth of the work. The Québec bank is too high as a result.

## 6. Streets older than the car stay, later ones go (2026-12-22)

Old quarters and concession roads keep their streets. Everything laid out after 1945 is drawn again around stations.

## 7. The city keeps away from the runways (2026-12-22)

No homes within 1,200 m of a runway's side or 4,000 m of an end in use. The small north field closes.
