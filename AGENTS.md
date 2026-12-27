# Areas

One area, one owner at a time. A new feature is a new file plus one line in `src/main.ts`.

| Area                                                    | Files                                          |
| ------------------------------------------------------- | ---------------------------------------------- |
| wiring, frame loop                                      | `src/main.ts`                                  |
| a 128 m block: build, tend, remove                      | `src/city/`                                    |
| ground, roofs, walls to ask about                       | `src/city/terrain.ts`                          |
| walking, trips, aiming, hands                           | `src/player/`                                  |
| sun, sky, light, shadows                                | `src/sky/`, `src/look/`                        |
| seasons and snow                                        | `src/winter/`                                  |
| cars, bikes, ploughs                                    | `src/traffic/`                                 |
| streets, kerbs, junctions                               | `src/road/`                                    |
| bridges and decks                                       | `src/bridge/`                                  |
| what every area shares: settings, clock, place, drawing | `src/core/`, `src/draw/`                       |
| buses and trains                                        | `src/transit/`                                 |
| people                                                  | `src/people/`                                  |
| plants                                                  | `src/green/`                                   |
| houses and shop fronts                                  | `src/buildings/`, `src/design/`, `src/houses/` |
| shopping centre                                         | `src/inside/`                                  |
| panels, map, search, guide                              | `src/chrome/`, `src/page/`                     |
| far city                                                | `src/far/`                                     |
| settings record                                         | `src/core/world.ts`                            |
| city builder (Python)                                   | `builder/`                                     |
| public page and release                                 | `open/`, `functions/`, `live/`                 |
| scripts                                                 | `tools/`, `checks/`                            |

Numbers and kinds are rows in json files. Rules are pure functions with a test beside them.
Data the builder reads or makes is live: a new version gets a new file name.

`mise run fix` before a commit; `mise tasks` lists the rest. A lane from before the format commit: `mise run catch-up`.
