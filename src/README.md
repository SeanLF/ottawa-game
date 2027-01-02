# Where code lives

Every folder in `src` has one row, under its layer. Layer order is lowest first.

## base

Contracts, core services, rendering, procedural design, packing and sound. Code here may import only base, plus the stand-alone contracts.

| Folder      | What lives there                                                              | Start reading at                                 |
| ----------- | ----------------------------------------------------------------------------- | ------------------------------------------------ |
| `cities`    | City styles and per-style tables for today, solarpunk, cyberpunk, old, nordic | [city.ts](base/cities/city.ts)                   |
| `contracts` | Shared zod shapes, answers, materials, controls, views and tags               | [answers.ts](base/contracts/answers.ts)          |
| `controls`  | Keyboard, mouse, gamepad bindings, remapping and control sets                 | [resolve.ts](base/controls/resolve.ts)           |
| `core`      | Shared state, input, solids, chance, events, fetch, words and time            | [core.ts](base/core/core.ts)                     |
| `design`    | Procedural building parts, roofs, fronts, polygons and item kinds             | [parts.ts](base/design/parts.ts)                 |
| `detail`    | Quality levels, sharpness, phone limits and background work budgets           | [rules.ts](base/detail/rules.ts)                 |
| `draw`      | Surfaces, shaders, batched meshes, weather covers and geometry joins          | [blocks/surface.ts](base/draw/blocks/surface.ts) |
| `jsx`       | Tiny React JSX runtime that marks told props                                  | [jsx-runtime.ts](base/jsx/jsx-runtime.ts)        |
| `packed`    | Compressed textures, packed assets, binary loading and model loading          | [packed.ts](base/packed/packed.ts)               |
| `sound`     | Music, radio, voices, effects, steps and audio doors                          | [sounds.ts](base/sound/sounds.ts)                |
| `visit`     | Idle-time background work helper                                              | [idle.ts](base/visit/idle.ts)                    |

## place

The city itself: ground, buildings, features, nature and weather. Code here may import place and base.

| Folder               | What lives there                                                         | Start reading at                                    |
| -------------------- | ------------------------------------------------------------------------ | --------------------------------------------------- |
| `beach`              | Beach sand, shore shape, beach plans and beach people                    | [index.ts](place/beach/index.ts)                    |
| `bridge`             | Bridge decks, landings, masonry, parapets, rails and abutments           | [decks.ts](place/bridge/decks.ts)                   |
| `buildings`          | Generic building shells, signs, signboards and building models           | [buildings.ts](place/buildings/buildings.ts)        |
| `city`               | City blocks, terrain, growth, sight lines and block tiles                | [block.ts](place/city/block.ts)                     |
| `courts`             | Tennis and racket courts, nets, gates, players and rallies               | [rally.ts](place/courts/rally.ts)                   |
| `day`                | Day clock, opening hours, school and work schedules                      | [index.ts](place/day/index.ts)                      |
| `drawn`              | Chalk drawings, benches, murals, ice markings and picture fixtures       | [chalk.ts](place/drawn/chalk.ts)                    |
| `embassies`          | Embassy buildings, flags, flagpoles and embassy placement rules          | [index.ts](place/embassies/index.ts)                |
| `far`                | Distant land, far buildings, trees and far scenery pieces                | [index.ts](place/far/index.ts)                      |
| `fountains`          | Fountain basin and bowl shapes and fountain skins                        | [shape.ts](place/fountains/shape.ts)                |
| `furniture`          | Street furniture, huts, sculptures, lamps, signs and fitting stocks      | [index.ts](place/furniture/index.ts)                |
| `gpu`                | GPU materials, wall skins, city meshlets, lighting and sky rendering     | [index.ts](place/gpu/index.ts)                      |
| `green`              | Trees, shrubs, planting plots, crowns, park pieces and plant shop models | [bake.ts](place/green/bake.ts)                      |
| `houses`             | House models, fronts, roofs, bays, windows and house learning            | [index.ts](place/houses/index.ts)                   |
| `icecross`           | Ice cross course, chute, skates, racers and race timing                  | [index.ts](place/icecross/index.ts)                 |
| `inside`             | Building interiors, malls, markets, shops, floors, doors and joinery     | [index.ts](place/inside/index.ts)                   |
| `lights`             | Seasonal string lights, bulb shows, scenes and light towers              | [index.ts](place/lights/index.ts)                   |
| `colour-vision`      | Colour-blind palettes and colour shifts, not city styling                | [real.ts](place/colour-vision/real.ts)              |
| `cyberpunk`          | Neon signs, tubes, skyline overlays and glow for the cyberpunk look      | [index.ts](place/cyberpunk/index.ts)                |
| `nordic`             | Nordic building pieces, ornament generators, roofs and snow look         | [index.ts](place/nordic/index.ts)                   |
| `old-town`           | 1890s town, trams, lumber, harbour, farms and old street furniture       | [index.ts](place/old-town/index.ts)                 |
| `landmarks`          | Landmark building models such as county gaol, mill and tabaret           | [make.ts](place/landmarks/make.ts)                  |
| `paving`             | Pavements, kerbs, lift plates and paving materials                       | [index.ts](place/paving/index.ts)                   |
| `pistes`             | Ski pistes, skiers, snow goers and trail cells                           | [index.ts](place/pistes/index.ts)                   |
| `pitches`            | Sports pitches, diamonds, markings and pitch surfaces                    | [index.ts](place/pitches/index.ts)                  |
| `placed`             | Placed model instances, winter dressing, fires, lamps and event tables   | [index.ts](place/placed/index.ts)                   |
| `road`               | Road junctions, roads, streets, kerbs, gates and traffic lanes           | [junction.ts](place/road/junction.ts)               |
| `rinks`              | Rinks, ice sheets, boards, pools, games and skaters                      | [index.ts](place/rinks/index.ts)                    |
| `sitting`            | Sitting, hailing rides, resting and seat interaction                     | [index.ts](place/sitting/index.ts)                  |
| `sites`              | Petrol station layouts, site shapes and site rows                        | [index.ts](place/sites/index.ts)                    |
| `sky`                | Daylight, sky light, weather, storms, lightning and sky colours          | [light.ts](place/sky/light.ts)                      |
| `stairs`             | Stairs, flights, spirals, stair beds and painted stair bands             | [index.ts](place/stairs/index.ts)                   |
| `emergency-stations` | Fire and ambulance station data, berths and titles                       | [stations.ts](place/emergency-stations/stations.ts) |
| `kit-steps`          | Kit house steps, step climbing, treads and step openings                 | [index.ts](place/kit-steps/index.ts)                |
| `stone`              | Stone paving zones, coursed stone and stone patterns                     | [stone.ts](place/stone/stone.ts)                    |
| `street`             | Street signals, tickets, rescue, roadworks, stalls and witnesses         | [rescue.ts](place/street/rescue.ts)                 |
| `through`            | Passages, porches, walls opened for rooms and interior lid heights       | [index.ts](place/through/index.ts)                  |
| `under`              | Underground passages, ramps, openings, floors and walls                  | [index.ts](place/under/index.ts)                    |
| `water`              | Waterside, boats, strokes, banks, docks, benches and water tools         | [life.ts](place/water/life.ts)                      |
| `winter`             | Snow banks, slush, snowfall, steam warmth and cleared paths              | [winter.ts](place/winter/winter.ts)                 |
| `yards`              | Back yards, gardens, yards cars, trees and yard pieces                   | [index.ts](place/yards/index.ts)                    |

## life

People, traffic, physics, animals and events. Code here may import life, place and base.

| Folder    | What lives there                                                        | Start reading at                      |
| --------- | ----------------------------------------------------------------------- | ------------------------------------- |
| `crash`   | Crashes, broken windows, thrown pieces, car bodies and debris           | [index.ts](life/crash/index.ts)       |
| `events`  | Festivals, fireworks, ice carvings, crowds, sparks and event layouts    | [index.ts](life/events/index.ts)      |
| `getup`   | Getting up animations, choices, takes and baked getup data              | [getup.ts](life/getup/getup.ts)       |
| `harm`    | Harm, dents, broken panes, battered shells, alarms and standing         | [harm.ts](life/harm/harm.ts)          |
| `ageing`  | Life age, terms and endings                                             | [index.ts](life/ageing/index.ts)      |
| `parade`  | Parades, ranks, marching, bands, gear and parade shows                  | [index.ts](life/parade/index.ts)      |
| `people`  | People bodies, clothes, coats, faces, passengers, props and actions     | [folk.ts](life/people/folk.ts)        |
| `physics` | Physics bodies, dolls, thrown things, skids, falls and collisions       | [index.ts](life/physics/index.ts)     |
| `planes`  | Planes, jets, helicopters, airports, flight, paint and crashes          | [index.ts](life/planes/index.ts)      |
| `traffic` | Traffic, vehicles, wheels, headlights, fines, ploughs, riders and paths | [traffic.ts](life/traffic/traffic.ts) |
| `transit` | Buses, trains, tracks, timetables, stations, carriages and queues       | [index.ts](life/transit/index.ts)     |
| `wild`    | Birds, geese, squirrels, beasts and wildlife visits                     | [index.ts](life/wild/index.ts)        |

## play

Player, rides, games and progression. Code here may import play, life, place and base.

| Folder     | What lives there                                                     | Start reading at                   |
| ---------- | -------------------------------------------------------------------- | ---------------------------------- |
| `air`      | Air combat, hunters, escorts, missiles, flares and aerial fights     | [fight.ts](play/air/fight.ts)      |
| `discover` | Discovery lines and reveal rules                                     | [index.ts](play/discover/index.ts) |
| `drink`    | Drinking, glasses, bar state, drinks and cleared effects             | [index.ts](play/drink/index.ts)    |
| `emotes`   | Emotes, poses, answers, replies and emote mixing                     | [index.ts](play/emotes/index.ts)   |
| `feats`    | Feats, feat rules, watching and heckling                             | [index.ts](play/feats/index.ts)    |
| `fly`      | Flying stances, envelopes, canopies, brooms, drones and gliding      | [stances.ts](play/fly/stances.ts)  |
| `games`    | Game modes, zombies, paintball, goose, registers and shared stage    | [index.ts](play/games/index.ts)    |
| `melee`    | Melee weapons, blades, clubs, arms, bodies and weapon shapes         | [shapes.ts](play/melee/shapes.ts)  |
| `player`   | Player movement, figure, riding, jumping, crouching, self and rails  | [player.ts](play/player/player.ts) |
| `purse`    | Money book, purchases, fines, lines and purse rules                  | [index.ts](play/purse/index.ts)    |
| `rides`    | Ride drawers, vehicles, skates, skis, boards, horses and skates      | [index.ts](play/rides/index.ts)    |
| `saves`    | Save slots, characters, branches, storage and left state             | [index.ts](play/saves/index.ts)    |
| `shops`    | Shop counters, menus, doors, kitchens, suits, trades and purchases   | [index.ts](play/shops/index.ts)    |
| `skills`   | Skills, points, levels, growth and ridden or feet modifiers          | [index.ts](play/skills/index.ts)   |
| `taking`   | Taking things, officers, pursuit, wanted, drones, arrests and graves | [index.ts](play/taking/index.ts)   |
| `tricks`   | Tricks, combos, air tricks, tuck, losses and watchers                | [index.ts](play/tricks/index.ts)   |
| `you`      | Your character's clothes, drapes, joins, looks and portraits         | [look.ts](play/you/look.ts)        |

## face

Page shell, screens and HUD. Code here may import every layer.

| Folder          | What lives there                                                     | Start reading at                        |
| --------------- | -------------------------------------------------------------------- | --------------------------------------- |
| `chrome`        | HUD, guides, finder, map, mini-map, place names and floor looks      | [guide.ts](face/chrome/guide.ts)        |
| `loading-cover` | Loading cover, progress lines, pace and cover recorder               | [index.ts](face/loading-cover/index.ts) |
| `carried-loads` | Carrying and piling loads in hands, beds and piles                   | [index.ts](face/carried-loads/index.ts) |
| `page`          | Page frame, stats, survey, report, wanted, cursor and loading rings  | [stats.ts](face/page/stats.ts)          |
| `shell`         | App shell, items gallery page, transfers, saves, records and updates | [shell.ts](face/shell/shell.ts)         |
| `wheel`         | Command wheel, pages, slots, quick keys and placement                | [index.ts](face/wheel/index.ts)         |

## Outside the page

These folders are outside the five layers and are not imported by the page.

| Folder   | What lives there                                                     | Start reading at              |
| -------- | -------------------------------------------------------------------- | ----------------------------- |
| `checks` | Data checks, test helpers, solids checks, shape checks and verdicts  | [solids.ts](checks/solids.ts) |
| `server` | Data server for afar data, weather, planes, buses, place and serving | [serve.ts](server/serve.ts)   |

## Before you write a helper

Shared exports that already exist. Use these before adding another copy.

| What you need                           | Use                                                                                                     | File                                                  |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Building solids you cannot walk through | `solids`, `tall`                                                                                        | [core/solids.ts](base/core/solids.ts)                 |
| Boxes, rods and joined shapes           | `box`, `rod`, `join`<br>also written again in: `src/place/green/shop/kit.ts`, `src/play/rides/parts.ts` | [draw/shape.ts](base/draw/shape.ts)                   |
| Merge a group of meshes into one        | `joined`                                                                                                | [draw/joined.ts](base/draw/joined.ts)                 |
| Surfaces and materials                  | `Surface`                                                                                               | [draw/blocks/surface.ts](base/draw/blocks/surface.ts) |
| Lights for lamps and fixtures           | `fixtureLight`, `kindLight`, `lamps`                                                                    | [furniture/lamps.ts](place/furniture/lamps.ts)        |
| Instancing and batches                  | `hold`, `gather`, `release`                                                                             | [draw/batch.ts](base/draw/batch.ts)                   |
| Door openings and outlines              | `archOf`, `outlineOf`                                                                                   | [contracts/arch.ts](base/contracts/arch.ts)           |
| Rails on slopes                         | `railEdges`, `pieces`                                                                                   | [core/rail.ts](base/core/rail.ts)                     |
| Random numbers from a seed              | `dice`, `chance`                                                                                        | [core/chance.ts](base/core/chance.ts)                 |
| Distance and segment tests              | `nearestPoint`, `offSegment`, `segmentSolid`                                                            | [core/solid.ts](base/core/solid.ts)                   |
| Polygons and point tests                | `within`, `gap`, `area`                                                                                 | [design/polygon.ts](base/design/polygon.ts)           |
| Read json with zod                      | `json`, `response`                                                                                      | [core/fetch.ts](base/core/fetch.ts)                   |
| Restore a state shape with zod          | `restoredAs`                                                                                            | [core/state.ts](base/core/state.ts)                   |
| Workers that rest and retry             | `resting`                                                                                               | [draw/resting.ts](base/draw/resting.ts)               |
| Load models and bytes                   | `modelOf`, `bytesOf`                                                                                    | [packed/binary.ts](base/packed/binary.ts)             |
| Packed textures                         | `packed`, `unpack`, `withKTX2`                                                                          | [packed/packed.ts](base/packed/packed.ts)             |
| The items page                          | `items`                                                                                                 | [shell/items.ts](face/shell/items.ts)                 |
| Item rows and kinds                     | `rows`, `table`                                                                                         | [design/things.ts](base/design/things.ts)             |
| Text and languages                      | `say`, `words`, `reader`                                                                                | [core/words.ts](base/core/words.ts)                   |

Also written again under other names: `bar` in [buildings/buildings.ts](place/buildings/buildings.ts), `tube` in [parts/maman.ts](place/landmarks/maman.ts) and [planes/shapes.ts](life/planes/shapes.ts), `wheel` in [rides/roadster.ts](play/rides/roadster.ts) and [wheel/index.ts](face/wheel/index.ts), `tinted` in [neon/rules.ts](place/cyberpunk/rules.ts) and [rides/parts.ts](play/rides/parts.ts).
