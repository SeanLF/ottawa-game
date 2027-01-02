# Where code lives

Every folder in `src` has one row, under its layer in `.dependency-cruiser.cjs`. Layer order is lowest first.

## base

Contracts, core services, rendering, procedural design, packing and sound. Code here may import only base, plus the stand-alone contracts.

| Folder      | What lives there                                                              | Start reading at                            |
| ----------- | ----------------------------------------------------------------------------- | ------------------------------------------- |
| `cities`    | City styles and per-style tables for today, solarpunk, cyberpunk, old, nordic | [city.ts](cities/city.ts)                   |
| `contracts` | Shared zod shapes, answers, materials, controls, views and tags               | [answers.ts](contracts/answers.ts)          |
| `controls`  | Keyboard, mouse, gamepad bindings, remapping and control sets                 | [resolve.ts](controls/resolve.ts)           |
| `core`      | Shared state, input, solids, chance, events, fetch, words and time            | [core.ts](core/core.ts)                     |
| `design`    | Procedural building parts, roofs, fronts, polygons and item kinds             | [parts.ts](design/parts.ts)                 |
| `detail`    | Quality levels, sharpness, phone limits and background work budgets           | [rules.ts](detail/rules.ts)                 |
| `draw`      | Surfaces, shaders, batched meshes, weather covers and geometry joins          | [blocks/surface.ts](draw/blocks/surface.ts) |
| `jsx`       | Tiny React JSX runtime that marks told props                                  | [jsx-runtime.ts](jsx/jsx-runtime.ts)        |
| `packed`    | Compressed textures, packed assets, binary loading and model loading          | [packed.ts](packed/packed.ts)               |
| `sound`     | Music, radio, voices, effects, steps and audio doors                          | [sounds.ts](sound/sounds.ts)                |
| `visit`     | Idle-time background work helper                                              | [idle.ts](visit/idle.ts)                    |

## place

The city itself: ground, buildings, features, nature and weather. Code here may import place and base.

| Folder      | What lives there                                                         | Start reading at                       |
| ----------- | ------------------------------------------------------------------------ | -------------------------------------- |
| `beach`     | Beach sand, shore shape, beach plans and beach people                    | [index.ts](beach/index.ts)             |
| `bridge`    | Bridge decks, landings, masonry, parapets, rails and abutments           | [decks.ts](bridge/decks.ts)            |
| `buildings` | Generic building shells, signs, signboards and building models           | [buildings.ts](buildings/buildings.ts) |
| `city`      | City blocks, terrain, growth, sight lines and block tiles                | [block.ts](city/block.ts)              |
| `courts`    | Tennis and racket courts, nets, gates, players and rallies               | [rally.ts](courts/rally.ts)            |
| `day`       | Day clock, opening hours, school and work schedules                      | [index.ts](day/index.ts)               |
| `drawn`     | Chalk drawings, benches, murals, ice markings and picture fixtures       | [chalk.ts](drawn/chalk.ts)             |
| `embassies` | Embassy buildings, flags, flagpoles and embassy placement rules          | [index.ts](embassies/index.ts)         |
| `far`       | Distant land, far buildings, trees and far scenery pieces                | [index.ts](far/index.ts)               |
| `fountains` | Fountain basin and bowl shapes and fountain skins                        | [shape.ts](fountains/shape.ts)         |
| `furniture` | Street furniture, huts, sculptures, lamps, signs and fitting stocks      | [index.ts](furniture/index.ts)         |
| `gpu`       | GPU materials, wall skins, city meshlets, lighting and sky rendering     | [index.ts](gpu/index.ts)               |
| `green`     | Trees, shrubs, planting plots, crowns, park pieces and plant shop models | [bake.ts](green/bake.ts)               |
| `houses`    | House models, fronts, roofs, bays, windows and house learning            | [index.ts](houses/index.ts)            |
| `icecross`  | Ice cross course, chute, skates, racers and race timing                  | [index.ts](icecross/index.ts)          |
| `inside`    | Building interiors, malls, markets, shops, floors, doors and joinery     | [index.ts](inside/index.ts)            |
| `lights`    | Seasonal string lights, bulb shows, scenes and light towers              | [index.ts](lights/index.ts)            |
| `look`      | Colour-blind palettes and colour shifts, not city styling                | [real.ts](look/real.ts)                |
| `neon`      | Neon signs, tubes, skyline overlays and glow for the cyberpunk look      | [index.ts](neon/index.ts)              |
| `nordic`    | Nordic building pieces, ornament generators, roofs and snow look         | [index.ts](nordic/index.ts)            |
| `old`       | 1890s town, trams, lumber, harbour, farms and old street furniture       | [index.ts](old/index.ts)               |
| `parts`     | Landmark building models such as county gaol, mill and tabaret           | [make.ts](parts/make.ts)               |
| `paving`    | Pavements, kerbs, lift plates and paving materials                       | [index.ts](paving/index.ts)            |
| `pistes`    | Ski pistes, skiers, snow goers and trail cells                           | [index.ts](pistes/index.ts)            |
| `pitches`   | Sports pitches, diamonds, markings and pitch surfaces                    | [index.ts](pitches/index.ts)           |
| `placed`    | Placed model instances, winter dressing, fires, lamps and event tables   | [index.ts](placed/index.ts)            |
| `road`      | Road junctions, roads, streets, kerbs, gates and traffic lanes           | [junction.ts](road/junction.ts)        |
| `rinks`     | Rinks, ice sheets, boards, pools, games and skaters                      | [index.ts](rinks/index.ts)             |
| `seats`     | Sitting, hailing rides, resting and seat interaction                     | [index.ts](seats/index.ts)             |
| `sites`     | Petrol station layouts, site shapes and site rows                        | [index.ts](sites/index.ts)             |
| `sky`       | Daylight, sky light, weather, storms, lightning and sky colours          | [light.ts](sky/light.ts)               |
| `stairs`    | Stairs, flights, spirals, stair beds and painted stair bands             | [index.ts](stairs/index.ts)            |
| `stations`  | Fire and ambulance station data, berths and titles                       | [stations.ts](stations/stations.ts)    |
| `steps`     | Kit house steps, step climbing, treads and step openings                 | [index.ts](steps/index.ts)             |
| `stone`     | Stone paving zones, coursed stone and stone patterns                     | [stone.ts](stone/stone.ts)             |
| `street`    | Street signals, tickets, rescue, roadworks, stalls and witnesses         | [rescue.ts](street/rescue.ts)          |
| `through`   | Passages, porches, walls opened for rooms and interior lid heights       | [index.ts](through/index.ts)           |
| `under`     | Underground passages, ramps, openings, floors and walls                  | [index.ts](under/index.ts)             |
| `water`     | Waterside, boats, strokes, banks, docks, benches and water tools         | [life.ts](water/life.ts)               |
| `winter`    | Snow banks, slush, snowfall, steam warmth and cleared paths              | [winter.ts](winter/winter.ts)          |
| `yards`     | Back yards, gardens, yards cars, trees and yard pieces                   | [index.ts](yards/index.ts)             |

## life

People, traffic, physics, animals and events. Code here may import life, place and base.

| Folder    | What lives there                                                        | Start reading at                 |
| --------- | ----------------------------------------------------------------------- | -------------------------------- |
| `crash`   | Crashes, broken windows, thrown pieces, car bodies and debris           | [index.ts](crash/index.ts)       |
| `events`  | Festivals, fireworks, ice carvings, crowds, sparks and event layouts    | [index.ts](events/index.ts)      |
| `getup`   | Getting up animations, choices, takes and baked getup data              | [getup.ts](getup/getup.ts)       |
| `harm`    | Harm, dents, broken panes, battered shells, alarms and standing         | [harm.ts](harm/harm.ts)          |
| `life`    | Life age, terms and endings                                             | [index.ts](life/index.ts)        |
| `parade`  | Parades, ranks, marching, bands, gear and parade shows                  | [index.ts](parade/index.ts)      |
| `people`  | People bodies, clothes, coats, faces, passengers, props and actions     | [folk.ts](people/folk.ts)        |
| `physics` | Physics bodies, dolls, thrown things, skids, falls and collisions       | [index.ts](physics/index.ts)     |
| `planes`  | Planes, jets, helicopters, airports, flight, paint and crashes          | [index.ts](planes/index.ts)      |
| `traffic` | Traffic, vehicles, wheels, headlights, fines, ploughs, riders and paths | [traffic.ts](traffic/traffic.ts) |
| `transit` | Buses, trains, tracks, timetables, stations, carriages and queues       | [index.ts](transit/index.ts)     |
| `wild`    | Birds, geese, squirrels, beasts and wildlife visits                     | [index.ts](wild/index.ts)        |

## play

Player, rides, games and progression. Code here may import play, life, place and base.

| Folder     | What lives there                                                     | Start reading at              |
| ---------- | -------------------------------------------------------------------- | ----------------------------- |
| `air`      | Air combat, hunters, escorts, missiles, flares and aerial fights     | [fight.ts](air/fight.ts)      |
| `discover` | Discovery lines and reveal rules                                     | [index.ts](discover/index.ts) |
| `drink`    | Drinking, glasses, bar state, drinks and cleared effects             | [index.ts](drink/index.ts)    |
| `emotes`   | Emotes, poses, answers, replies and emote mixing                     | [index.ts](emotes/index.ts)   |
| `feats`    | Feats, feat rules, watching and heckling                             | [index.ts](feats/index.ts)    |
| `fly`      | Flying stances, envelopes, canopies, brooms, drones and gliding      | [stances.ts](fly/stances.ts)  |
| `games`    | Game modes, zombies, paintball, goose, registers and shared stage    | [index.ts](games/index.ts)    |
| `melee`    | Melee weapons, blades, clubs, arms, bodies and weapon shapes         | [shapes.ts](melee/shapes.ts)  |
| `player`   | Player movement, figure, riding, jumping, crouching, self and rails  | [player.ts](player/player.ts) |
| `purse`    | Money book, purchases, fines, lines and purse rules                  | [index.ts](purse/index.ts)    |
| `rides`    | Ride drawers, vehicles, skates, skis, boards, horses and skates      | [index.ts](rides/index.ts)    |
| `saves`    | Save slots, characters, branches, storage and left state             | [index.ts](saves/index.ts)    |
| `shops`    | Shop counters, menus, doors, kitchens, suits, trades and purchases   | [index.ts](shops/index.ts)    |
| `skills`   | Skills, points, levels, growth and ridden or feet modifiers          | [index.ts](skills/index.ts)   |
| `taking`   | Taking things, officers, pursuit, wanted, drones, arrests and graves | [index.ts](taking/index.ts)   |
| `tricks`   | Tricks, combos, air tricks, tuck, losses and watchers                | [index.ts](tricks/index.ts)   |
| `you`      | Your character's clothes, drapes, joins, looks and portraits         | [look.ts](you/look.ts)        |

## face

Page shell, screens and HUD. Code here may import every layer.

| Folder   | What lives there                                                     | Start reading at            |
| -------- | -------------------------------------------------------------------- | --------------------------- |
| `chrome` | HUD, guides, finder, map, mini-map, place names and floor looks      | [guide.ts](chrome/guide.ts) |
| `cover`  | Loading cover, progress lines, pace and cover recorder               | [index.ts](cover/index.ts)  |
| `loads`  | Carrying and piling loads in hands, beds and piles                   | [index.ts](loads/index.ts)  |
| `page`   | Page frame, stats, survey, report, wanted, cursor and loading rings  | [stats.ts](page/stats.ts)   |
| `shell`  | App shell, items gallery page, transfers, saves, records and updates | [shell.ts](shell/shell.ts)  |
| `wheel`  | Command wheel, pages, slots, quick keys and placement                | [index.ts](wheel/index.ts)  |

## Outside the page

These folders are outside the five layers and are not imported by the page.

| Folder   | What lives there                                                     | Start reading at              |
| -------- | -------------------------------------------------------------------- | ----------------------------- |
| `checks` | Data checks, test helpers, solids checks, shape checks and verdicts  | [solids.ts](checks/solids.ts) |
| `server` | Data server for afar data, weather, planes, buses, place and serving | [serve.ts](server/serve.ts)   |

## Before you write a helper

Shared exports that already exist. Use these before adding another copy.

| What you need                           | Use                                                                                          | File                                             |
| --------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Building solids you cannot walk through | `solids`, `tall`                                                                             | [core/solids.ts](core/solids.ts)                 |
| Boxes, rods and joined shapes           | `box`, `rod`, `join`<br>also written again in: `src/green/shop/kit.ts`, `src/rides/parts.ts` | [draw/shape.ts](draw/shape.ts)                   |
| Merge a group of meshes into one        | `joined`                                                                                     | [draw/joined.ts](draw/joined.ts)                 |
| Surfaces and materials                  | `Surface`                                                                                    | [draw/blocks/surface.ts](draw/blocks/surface.ts) |
| Lights for lamps and fixtures           | `fixtureLight`, `kindLight`, `lamps`                                                         | [furniture/lamps.ts](furniture/lamps.ts)         |
| Instancing and batches                  | `hold`, `gather`, `release`                                                                  | [draw/batch.ts](draw/batch.ts)                   |
| Door openings and outlines              | `archOf`, `outlineOf`                                                                        | [contracts/arch.ts](contracts/arch.ts)           |
| Rails on slopes                         | `railEdges`, `pieces`                                                                        | [core/rail.ts](core/rail.ts)                     |
| Random numbers from a seed              | `dice`, `chance`                                                                             | [core/chance.ts](core/chance.ts)                 |
| Distance and segment tests              | `nearestPoint`, `offSegment`, `segmentSolid`                                                 | [core/solid.ts](core/solid.ts)                   |
| Polygons and point tests                | `within`, `gap`, `area`                                                                      | [design/polygon.ts](design/polygon.ts)           |
| Read json with zod                      | `json`, `response`                                                                           | [core/fetch.ts](core/fetch.ts)                   |
| Restore a state shape with zod          | `restoredAs`                                                                                 | [core/state.ts](core/state.ts)                   |
| Workers that rest and retry             | `resting`                                                                                    | [draw/resting.ts](draw/resting.ts)               |
| Load models and bytes                   | `modelOf`, `bytesOf`                                                                         | [packed/binary.ts](packed/binary.ts)             |
| Packed textures                         | `packed`, `unpack`, `withKTX2`                                                               | [packed/packed.ts](packed/packed.ts)             |
| The items page                          | `items`                                                                                      | [shell/items.ts](shell/items.ts)                 |
| Item rows and kinds                     | `rows`, `table`                                                                              | [design/things.ts](design/things.ts)             |
| Text and languages                      | `say`, `words`, `reader`                                                                     | [core/words.ts](core/words.ts)                   |

Also written again under other names: `bar` in [buildings/buildings.ts](buildings/buildings.ts), `tube` in [parts/maman.ts](parts/maman.ts) and [planes/shapes.ts](planes/shapes.ts), `wheel` in [rides/roadster.ts](rides/roadster.ts) and [wheel/index.ts](wheel/index.ts), `tinted` in [neon/rules.ts](neon/rules.ts) and [rides/parts.ts](rides/parts.ts).
