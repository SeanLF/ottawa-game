import unittest,numpy as np,water
class Levels(unittest.TestCase):
    walls=[46.63,46.70,51.49,51.76,54.76,57.83,60.75,64.25]
    def test_climbs(self):
        z=np.array(water.stand(self.walls,41.55)); self.assertTrue((np.diff(np.r_[41.55,z])>1.5).all())
    def test_never_over_its_own_wall(self):
        z=np.array(water.stand(self.walls,41.55)); self.assertTrue((np.array(self.walls)-z>=water.RULES["full"]-1e-9).all())
    def test_full_where_the_walls_rise(self):
        z=water.stand(self.walls,41.55); self.assertAlmostEqual(self.walls[7]-z[7],water.RULES["full"]); self.assertAlmostEqual(self.walls[4]-z[4],water.RULES["full"])
class Outward(unittest.TestCase):
    def test_points_away_from_water(self):
        n=water.outward(np.array([[0.,0],[4,0],[8,0]])); self.assertTrue(np.allclose(np.abs(n[:,1]),1)); self.assertTrue(np.allclose(n,n[0]))
if __name__=="__main__": unittest.main()
