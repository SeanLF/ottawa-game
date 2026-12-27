# Areas

One area, one owner at a time. A new feature is a new file plus one line in `src/main.ts`.

| Area                               | Files                                                                                        |
| ---------------------------------- | -------------------------------------------------------------------------------------------- |
| wiring, frame loop                 | `src/main.ts`                                                                                |
| a 128 m block: build, tend, remove | `src/city/`                                                                                  |
| ground, roofs, walls to ask about  | `src/city/terrain.ts`                                                                        |
| walking, trips, aiming, hands      | `src/player/`, `src/core/room.ts`                                                            |
| sun, sky, light, shadows           | `src/sky/light.ts`, `src/sky/sky.ts`, `src/sky/daylight.ts`, `src/sky/shade.ts`, `src/look/` |
| seasons and snow                   | `src/winter/season.ts`, `src/winter/snowfall.ts`                                             |
| cars, bikes, ploughs               | `src/traffic.*`, `src/traffic/plough.ts`                                                     |
| buses and trains                   | `src/transit/`                                                                               |
| people                             | `src/people/folk.ts`, `src/people/bodies.ts`                                                 |
| plants                             | `src/green/plants.ts`, `src/green/`                                                          |
| houses and shop fronts             | `src/buildings/buildings.ts`, `src/design/`                                                  |
| shopping centre                    | `src/inside*`                                                                                |
| panels, map, search, guide         | `src/chrome/`                                                                                |
| far city                           | `src/far/`                                                                                   |
| settings record                    | `src/core/world.ts`                                                                          |

Numbers and kinds are rows in json files. Rules are pure functions with a test beside them.
