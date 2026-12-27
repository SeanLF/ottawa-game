import numpy as np
from hill import PLAN,X0,Y0,STEP,game,layers,smoothed

def test_the_works_ground_is_smooth_again_and_sound_feet_stay():
    y,x=np.mgrid[0:50,0:50]; flat=(85+.02*y).astype("f4")
    solid=np.zeros((50,50),bool); solid[20:30,20:30]=True
    ground=flat.copy(); ground[34:40,22:28]-=3; ground[8:12,30:36]+=2
    works=np.zeros((50,50),bool); works[5:45,5:45]=True
    made,foot=smoothed(ground,solid,works)
    assert np.abs(made-flat)[works].max()<.2 and foot.sum()>40
    assert np.array_equal(made[foot],ground[foot]) and np.array_equal(made[~works],ground[~works])

def test_the_drives_leave_the_lawns_between_them_green():
    whole,road,walk,lawn=layers()
    at=lambda m,px,py: (lambda p: m[int((p[1]-Y0)/STEP),int((p[0]-X0)/STEP)])(game([[px,py]])[0])
    assert at(road,600,590) and at(walk,690,780) and at(lawn,550,850) and at(lawn,750,495)
    assert not (road&walk).any() and not (lawn&(road|walk)).any() and len(PLAN["trees"])<450
