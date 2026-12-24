import math,shapely,place
LAMPS=[k for k in place.kinds() if k.get("family")=="lamp"]
def lit(x,y,r):
    out=[]; place.mapped(LAMPS,place.start(),out,shapely.box(x-r,y-r,x+r,y+r)); return out
def pairs(rows): return [(a[:3],b[:3]) for k,a in enumerate(rows) for b in rows[:k] if math.dist(a[1:3],b[1:3])<9.9 and not place.across(*a[1:3],*b[1:3])]
def test_elgin_has_lamps_but_no_two_side_by_side():
    rows=lit(238,125,60); assert len(rows)>=12 and not pairs(rows)
def test_wall_lights_under_mackenzie_king_are_no_posts_on_its_deck():
    rows=lit(490,350,60); high=[r for r in rows if r[5] is not None]; assert 8<=len(high)<=22 and not pairs(rows)
    wall=[s.centroid.coords[0] for i,t,s in place.known() if t.get("lamp_mount")=="wall" and math.hypot(s.centroid.x-458,s.centroid.y-323)<16]; assert len(wall)>=6
    assert len([r for r in rows if math.hypot(r[1]-458,r[2]-323)<16])<=3
def test_a_thing_keeps_room_for_every_solid_part():
    for k in place.kinds():
        for a,b,r in k["solid"]: assert any(math.hypot(a-x,b-y)+r<=R+.001 for x,y,R in place.outline(k)),k["name"]
def test_a_lamp_of_ours_needs_thirty_metres_of_dark():
    for k in LAMPS:
        if "gap" in k: assert k["gap"]["mapped"]==30 and k["gap"]["own"]>=22 and k["gap"]["pace"]>=k["gap"]["own"]
def test_nobody_plays_beside_the_war_memorial_or_among_graves():
    at=lambda kind,x,y: [kind,x,y,0.,1,None,1.,[]]; rows=[at("hammock",153,367),at("muskoka",2908,2903),at("seat_back",153,367),at("hammock",300,20)]
    assert place.hushed(rows)==rows[2:]
