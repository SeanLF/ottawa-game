This repository is public: commits, issues and comments are read by everybody. Keep home network details, private links and names of people out of them.

A new feature is a folder with a system (`src/base/core/system.ts`) plus one line in `src/main.ts`; older features are still wired by hand there. One area, one owner at a time.

Numbers and kinds are rows in json files. Rules are pure functions with a test beside them.

Data that `builder` reads or makes is live: a new version gets a new file name.

The workshop is the folder `ottawa-workshop` beside this one (`OTTAWA_WORKSHOP`), not on GitHub: city data, source models, measurements, and `lanes/`, a git worktree for each job. Change code in a lane of your own, never in the main checkout. Nothing private from there goes into this repository.

Read `src/README.md` before you add a file or a helper: it says where code lives and which shared helpers exist.

Use three.js the way its docs say: no private fields (`_name`), no replaced methods, no new patch. Name things in its words (geometry, material, mesh, instance); a function starts with a verb.

`mise tasks` lists every command.
