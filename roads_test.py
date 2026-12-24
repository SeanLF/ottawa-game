import unittest,numpy as np,roads
class Level(unittest.TestCase):
    def test_a_street_runs_evenly_under_a_bridge_where_the_lidar_shows_a_hill(self):
        z=np.r_[np.full(20,64.7),64.7+5*np.hanning(12),np.full(20,65.)]; under=np.zeros(52,bool); under[20:32]=True; got=roads.level(z,under)
        self.assertLess(got.max(),65.01); self.assertLess(abs(np.diff(got)).max(),.05); self.assertTrue((got[:18]==z[:18]).all() and (got[34:]==z[34:]).all())
    def test_a_street_that_ends_under_a_bridge_keeps_its_height(self):
        z=np.linspace(70,66,30); under=np.arange(30)>20; self.assertTrue((roads.level(z,under)==z).all())
    def test_a_long_cover_is_not_a_bridge_over_the_street(self):
        z=np.linspace(70,60,90)**1.01; under=(np.arange(90)>10)&(np.arange(90)<70); self.assertTrue((roads.level(z,under)==z).all())
if __name__=="__main__": unittest.main()
