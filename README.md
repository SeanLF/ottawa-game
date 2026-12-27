# Ottawa

The browser game at https://ottawa.seanfloyd.dev, in one private repository; `open/repo` holds the README and licence for a public copy.

| Folder                            | What it is                                          |
| --------------------------------- | --------------------------------------------------- |
| `src`, `public`                   | The page                                            |
| `src/server`, `functions`, `live` | The data server at home, and the two servers online |
| `open`                            | What makes the public page out of the private one   |
| `builder`                         | Turns maps and laser data into the city (Python)    |
| `tools`, `checks`                 | Scripts for data, pictures, sounds and measuring    |
| `mise-tasks`                      | Every command, one file each                        |

Branches under `parked/` hold unfinished work; those under `parked/city/` are from when the builder had its own repository, so their files have no `builder/` in front.

## Commands

`mise tasks` lists them. The usual ones: `mise run dev`, `mise run fix`, `mise run gate`.

Once per clone: `mise install`, `git config --local hooks.lefthook true`, and `mise run data`, which links the city data into `builder`.

## Not in Git

The finished city data, models, sounds and laser scans take 7 GB and stay in `~/Developer/ottawa-workshop`; `OTTAWA_WORKSHOP` names another place. The game does not run without them. `builder` holds only links to them, so `git clean` cannot reach them.

## Release

`~/Developer/_dotfiles/bin/gate` runs every check on a commit and notes the pass. `mise run release` takes only such a commit, and only with Sean's go. It runs the tests again, opens one page in WebKit and then puts the build online.
