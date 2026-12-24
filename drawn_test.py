import numpy as np,drawn
def test_the_road_is_read_where_cars_drive():
    f,ok=drawn.sample([(238,125),(376,-474),(239.67,134.6)],("road",)); assert ok.all() and (f["road"]>0).all()
def test_parliament_lawn_is_no_road():
    f,ok=drawn.sample([(-150,250)],("road",)); assert f["road"][0]<-3
def test_paving_is_never_the_road_nor_grass_nor_far_from_both():
    m=lambda road,turf,apron: float(drawn.strip(np.float32(road),np.float32(turf),np.float32(apron)))
    assert m(-1,-5,-8)>0 and m(1,-5,5)<0 and m(-1,1,5)<0 and m(-6,-5,-8)<0 and m(-6,-5,3)>0
