---

name: how-we-make-work
description: Use with delegating-runs before you write a run brief, pick the next item, open or close a GitHub issue on SeanLF/ottawa-game, or release the Ottawa game. Its board, scores, what already exists, and how Sean judges.
---

# Ottawa

Load `delegating-runs` first.

- **Tracker:** GitHub Issues, Project 3. One open list per area (#229 to #242); a run is a sub-issue of one.
- **Users:** Sean tonight, on a hot iPhone 15 Pro and a Mac; players of the public page.
- **Names:** it is "Ottawa" everywhere.
- **Places:** one repository, `~/Developer/ottawa-game`: the game, the city builder (`builder/`) and the scripts (`tools/`). `~/Developer/ottawa-workshop` holds what git does not: city data (`grow`), worktrees (`lanes`), source models, sounds, `trials/local.sh` and the old website (`first-site`).
- **Checks:** `mise run gate`; a release takes only a commit that `~/Developer/_dotfiles/bin/gate` has passed.

## The board remembers

A session forgets; the issue does not. Before the next step starts, the issue has what Sean decided (his words, short), what was measured and how, and the open steps as a checklist. A job for another model names its issue; its result goes there before its lane goes. The repository is public: no private links, home network or names.

## What stays when the work is done

- Each run leaves one thing that makes the next one cheaper: a row instead of a branch in the code, a check, a tool, a line here.
- The second time a mistake happens, its check ships in the same change, with a row in `docs/mistakes.yaml`.
- Files that always change together (change coupling: Code Maat, `-a coupling`) belong together, or need data between them.
- Before a new script, checker or page: name the maintained tool that was looked for, on the card or the issue.

## Shape

| Part                                                   | Form                                                               |
| ------------------------------------------------------ | ------------------------------------------------------------------ |
| What there is: cities, games, items, effects, controls | rows in json, a schema beside them                                 |
| What follows from it: damage, prices, who hears what   | pure functions with a test, no clock, chance or page inside        |
| What goes on over time: a chase, a round, an arrest    | a state and a step: `next(state, event)`                           |
| What happened                                          | an event (`src/core/happens.ts`); a listener never asks the sender |
| Drawing, sound, storage, network                       | at the edge, fed by the above                                      |

- Code outside the folder of a city, a look or a game never asks for it by name. It reads a field of its row.
- A new effect, game or city is a row or a folder. If it needs a change in `src/main.ts` beyond one line, the seam is missing: make the seam first.

## Score

Four scores from 0 to 3; the sum orders the board.

- **T, tonight:** Sean sees or plays something better tonight.
- **F, foundations:** the next change gets cheaper or safer. One tool for every city counts, a one-off for one place does not.
- **P, phone:** faster frames or a shorter first load.
- **R, reach:** every city and season gains, not one corner.

Equal sums: F first, then the smaller size.

## Before a run: does it exist?

1. Open and closed issues: `gh issue list --state all --search "<word>"`.
2. The game: `git log -i --grep`, then `src/`. A shape, material or rule has one home; add a row there.
3. The Unreal branches `u-city` and `u-ship`: generators for houses, street furniture, public buildings and stalls.
4. The three.js examples named `webgpu_*` at our version, `three/addons`, installed packages, then free code and models (MIT, CC0). A run names the one it looked at.
5. Old code that fits badly: a fresh piece with the lessons kept as tests, and the old one deleted in the same change. Adapt only when that is clearly cheaper.

Name the hits on the card. A second home for the same thing needs a reason in the commit.

## Style is data

Cities differ in a rules file, never in a second generator: houses, furniture, paving, trees.

## Judging

- Rough prototype first, behind a URL switch, on the one private link. `trials/local.sh` builds it.
- Sean judges looks and play. A run looks once that nothing is broken and lists its flaws.
- Numbers stay ours: triangles, frame time, bytes of a first visit.
- After a yes, the switch and the old way go in the same change.

## Known results

- Standard three.js materials beat our shader hooks (main thread plus GPU, Mac, 25 blocks: 3.35 to 1.39 ms). Sean decided 27 December 2026: move to WebGPU. New shader work is TSL nodes, first from three.js (`three/addons/tsl`), then a public library, then our own. No new GLSL. Old shaders are thrown away, not converted: game rules, data and models stay, looks are rebuilt from standard node materials and three.js blocks, and an effect without a new block is absent until it has one.
- Fewer triangles did not speed up the East Block; its picture per pixel cost as much.

A lane from before 27 December 2026 joins main with `mise-tasks/catch-up main`, not a plain merge.

## Where a test goes

The first row that can see the mistake. A mistake found lower down gets its test higher up.

| Row                           | Sees                                          | Time          |
| ----------------------------- | --------------------------------------------- | ------------- |
| Types, schemas, lint          | wrong shape, wrong import, unknown name       | seconds       |
| A pure rule beside its test   | wrong decision                                | milliseconds  |
| The same rule over many seeds | a rare wrong decision                         | a second      |
| Two real modules together     | an event nobody sends, a row nobody reads     | a second      |
| A robot in the real game      | nothing drawn, stuck, an error in the console | a minute      |
| Sean                          | looks, feel, fun                              | when he plays |

## Conflict zones

One run at a time: `src/main.ts`, `src/detail/levels.json`, `src/city/`, `src/buildings/buildings.ts` with `src/houses/`, `src/green/`, `builder/`, live data in the workshop's `grow/`.
