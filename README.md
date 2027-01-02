# Ottawa

[![CI](https://github.com/SeanLF/ottawa-game/actions/workflows/ci.yml/badge.svg)](https://github.com/SeanLF/ottawa-game/actions/workflows/ci.yml)

Play it at https://ottawa.seanfloyd.dev.

Ottawa, to walk through in the browser. It is built from open data: the streets, the houses and the city's street trees stand where they stand in Ottawa. What the data leaves open, such as the inside of most buildings, is made up.

You can walk, cycle, skate, drive, fly and take the bus. The month and the hour change the light, the snow and the people. There are four cities on the same ground: today, a green one, a neon one, and the town of the 1890s.

It is made for fun. There is cartoon violence, blood and alcohol in it, so it is meant for people of 16 and up.

## Thank you

This city was built with AI. It leans heavily on other people's maps, models, sounds, songs and code, and would have been far harder to make without them. They are named in [CREDITS.md](CREDITS.md) and [public/credits.txt](public/credits.txt).

The achievements owe their spirit to Dungeon Crawler Carl by Matt Dinniman: go and read it. Dinniman has nothing to do with this game.

## Help out

If you find something wrong, please fix it if you can, and send it in as a pull request. If you cannot, open an issue and say where it is.

If something reads as unfair or biased towards anybody, please say so, and say what would be better. Nobody is meant to be made small here. It is for fun, and to share Canadian things.

You keep the rights to what you send in, and share it under the licence of this repository. Everybody who helps is named in the credits, whatever kind of help it was.

Nobody is paid today. If money comes in, it pays for hosting and for work, including Sean's. The budget will be public, and paid work will be agreed in advance.

## Run it

You need [mise](https://mise.jdx.dev) and a browser with WebGL 2. mise brings Node, pnpm, uv and the other tools in the right versions.

```sh
mise install
mise run play
```

Then open the address it prints. The streets, models and laser heights are not in Git, because they take 7 GB: your copy reads them from https://ottawa.seanfloyd.dev while you play. Notes, other players, planes and the weather stay off.

## Work on it

`mise run fix` repairs what a tool can repair, and `mise tasks` lists every other command. `git config --local hooks.lefthook true` turns the commit hooks on. GitHub runs the checks on every pull request.

Some tests, `mise run dev`, `mise run gate` and `builder` need the city data itself. Where that is there, `mise run data` links it in; `OTTAWA_WORKSHOP` names its folder.

## Where things are

A map of every folder and shared helper in `src` is in [src/README.md](src/README.md).

| Folder                            | What is in it                                       |
| --------------------------------- | --------------------------------------------------- |
| `src`, `public`                   | the page, one folder for each thing in the city     |
| `src/server`, `functions`, `live` | the data server at home, and the two servers online |
| `open`                            | what packs the page for everybody                   |
| `builder`                         | turns maps and laser data into the city, in Python  |
| `tools`, `checks`                 | scripts for data, pictures, sounds and measuring    |
| `mise-tasks`                      | every command, one file each                        |

English is the source of all text. French is in `src/face/shell/fr.json`, and a line that is missing there shows in English.

One metre in the world is one unit. `x` points east and `y` points north.

## Add a mode

A mode is a game inside the city, such as the zombies.

1. Add a row to `src/play/games/games.json`. The key is the name of the mode, `says` is what people read, and `numbers` holds everything you may want to tune.
2. Make `src/play/games/<name>/index.ts` and export `start(stage, row)`. It returns `step(dt, out)`, which runs in every frame, and `stop()`, which takes everything away again. `src/play/games/paintball/index.ts` is an example.
3. Add its buttons to `src/base/controls/sets.json` under the same name.
4. Add it to the wheel in `src/face/wheel/wheel.json`.
5. Run `mise run test:game`. The tests say what is still missing.

## Add a city

A city is another look on the same ground.

1. Add its name to `STYLES` in `src/base/core/state.ts`.
2. Run `mise run check:types`. It names every table that needs a row for the new city: music, voices, receipts, rooms and more.
3. Add it to the wheel in `src/face/wheel/wheel.json`.
4. Give it its own look. `src/place/cyberpunk` is an example: its folder is loaded only when somebody goes there.
5. Run `mise run test:game`.

## Releases

Commits follow [Conventional Commits](https://www.conventionalcommits.org). From them release-please keeps a pull request with the next version and `CHANGELOG.md`; merging it makes the tag and the release on GitHub. The page goes online with `mise run release`, from the machine that has the city data.

## Licence

The code is under the GNU Affero General Public License, version 3 or later, see [LICENSE](LICENSE): you may use, change and share it, and whoever runs a changed version for others shares those changes too. The data tables and the symbols of Apple have their own licences, see [CREDITS.md](CREDITS.md). Models, sounds and music are credited in [public/credits.txt](public/credits.txt). Some songs and sounds there may not be used for money.
