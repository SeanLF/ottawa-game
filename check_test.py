import collections,unittest,numpy as np
import check

def city(walls):
    c=object.__new__(check.City); c.origin=np.array([0,0]); c.ground=np.full((65,65),60.,np.float32); c.level=np.full((65,65),np.nan,np.float32); c.solid=np.zeros((128,128),np.uint8); c.has=np.ones((128,128),np.uint8); c.decks,c.shape=[],[]; c.counts={}
    c.walls=np.array(walls,float); c.trees,c.things,c.shrubs=np.zeros((0,6)),np.zeros((0,7)),np.zeros((0,8)); return c
def wall(y,door): return [40,y,30,y,0,70,door-.05,0,0,0,0,10]

class Walls(unittest.TestCase):
    def found(self,y): return {k:len(v) for k,v in check.stand(city([wall(y,59.5)])).items() if v}
    def test_a_door_under_its_pavement_is_found(self): self.assertEqual(self.found(60),{"front.sunk":1,"stand.building":1})
    def test_a_wall_beyond_the_built_blocks_is_not_judged(self): self.assertEqual(self.found(140),{})

if __name__=="__main__": unittest.main()
