import unittest,shapely,yards
L=shapely.LineString; NONE=shapely.Polygon()
class Yards(unittest.TestCase):
    drive={"highway":"service","service":"driveway"}
    def test_a_driveway_is_paved_from_the_sidewalk_to_the_house(self):
        road,walk,house=shapely.box(-50,0,50,8),shapely.box(-50,8,50,10),shapely.box(-10,30,10,50); a,s=yards.split([(L([(0,4),(0,40)]),self.drive)],road,walk,house); self.assertAlmostEqual(a.area,20*3.4,0); self.assertTrue(s.is_empty); self.assertLess(a.intersection(shapely.union_all([road,walk,house])).area,.01)
    def test_concrete_becomes_slabs_in_the_width_of_the_map(self):
        a,s=yards.split([(L([(0,0),(0,40)]),{**self.drive,"surface":"concrete","width":"5"})],NONE,NONE,NONE); self.assertTrue(a.is_empty); self.assertAlmostEqual(s.area,45*5,-1)
    def test_no_paving_under_the_ground_and_on_gravel(self): self.assertEqual([yards.wanted({**self.drive,**t}) for t in({},{"tunnel":"yes"},{"layer":"-1"},{"covered":"yes"},{"surface":"gravel"},{"tunnel":"no"})],[True,False,False,False,False,True])
if __name__=="__main__": unittest.main()
