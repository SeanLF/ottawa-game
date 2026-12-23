import base64
import gzip
import struct

from plan import area, lot_centres


def test_lot_centre_is_half_metres_from_the_origin():
    record = struct.pack("<HHBBHBBBBH", 200, 40, 1, 2, 3, 4, 5, 6, 7, 8)
    city = {"o": [-100, -50], "bld": base64.b64encode(gzip.compress(record)).decode()}
    x, z = lot_centres(city)
    assert (x[0], z[0]) == (0, -30)


def test_area_keeps_holes():
    outer, hole = [0, 0, 10, 0, 10, 10, 0, 10], [4, 4, 6, 4, 6, 6, 4, 6]
    assert area([[outer, hole]]).area == 96
