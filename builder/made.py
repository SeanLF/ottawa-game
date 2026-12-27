import sys, pathlib

W = pathlib.Path("/Users/sean/Developer/ottawa-workshop/source")
sys.dont_write_bytecode = True
sys.path.insert(0, str(W / "unreal/models"))
import mesh as _mesh, solids as _solids
from mesh import Mesh
from solids import (
    about,
    bars,
    bent,
    blocks,
    block,
    cloth,
    ground_light,
    lathe,
    mixed,
    paint,
    put,
    sawn,
    scatter,
    skin,
    slab,
    tube,
    unit,
    varied,
)

PAINT, STEEL, WOOD, TINT, CLOTH, LEAF, GLASS, GLOW = (
    "painted_metal",
    "iron",
    "timber",
    "own_colour",
    "own_cloth",
    "leaf_plain",
    "pane",
    "glow",
)
RED, AMBER, GREEN, WALK = "lens_red", "lens_amber", "lens_green", "lens_walk"
PRINT = "print"
CODE = {
    PAINT: 0,
    "goods_shiny": 0,
    STEEL: 0,
    WOOD: 1,
    "raw_wood": 1,
    "painted_wood": 2,
    TINT: 2,
    CLOTH: 3,
    LEAF: 4,
    GLASS: 5,
    GLOW: 6,
    "sheet": 6,
    RED: 7,
    AMBER: 8,
    GREEN: 9,
    WALK: 10,
    PRINT: 11,
    "concrete": 0,
    "goods": 0,
    "paper": 0,
    "leaf": 4,
    "tarp": 3,
    "syrup": 0,
    "sheet_metal": 0,
}
for k in (TINT, CLOTH, LEAF, GLASS, GLOW, RED, AMBER, GREEN, WALK, PRINT):
    _mesh.BASE.setdefault(k, "#ffffff")
    _solids.SLOTS.setdefault(k, {"plain": "#ffffff"})
_solids.WOODS.add(TINT)
