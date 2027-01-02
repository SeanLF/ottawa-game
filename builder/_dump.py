import inside
import land

(land.HERE / "cache/inside.json").write_bytes(inside.inside())
