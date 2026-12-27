import land

import inside

(land.HERE / "cache/inside.json").write_bytes(inside.inside())
