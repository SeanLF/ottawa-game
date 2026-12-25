import unittest,gzip,json,numpy as np,squares
from squares import OUT,ROAD,WALK,LOOSE,SIDE,UNIT,EDGE,street
INDEX=json.loads((OUT/"squares.json").read_text())
def parts(row):
    a,b,lines,major,streets,land,hard,houses,trees,crowns=row[:10]; raw=gzip.decompress((OUT/f"square_{a}_{b}.bin").read_bytes()); at=0; out={}
    for k,kind,n in(("seed","<f4",houses),("lines","<u2",lines*6),("land","<u2",land*2),("hard","<u2",hard*4),("body","<u2",houses*8),("trees","<u2",trees*4),("high","<i2",65536),("tone","u1",land*4),("skin","u1",houses*4),("crowns","u1",crowns)): out[k]=np.frombuffer(raw,kind,n,at); at+=out[k].nbytes
    return out,len(raw)-at
class Squares(unittest.TestCase):
    def test_only_what_is_seen_from_above_is_drawn(self):
        for tags in({"highway":"primary","tunnel":"yes"},{"highway":"footway","layer":"-1"},{"highway":"corridor"},{"highway":"proposed"},{"railway":"abandoned"},{"highway":"footway","indoor":"yes"}): self.assertIsNone(street(tags),tags)
        self.assertEqual(street({"highway":"residential"}),(ROAD,8.5,1)); self.assertEqual(street({"highway":"primary","lanes":"4"})[1],15); self.assertEqual(street({"highway":"path","surface":"asphalt"})[0],WALK); self.assertEqual(street({"highway":"path"})[0],LOOSE); self.assertEqual(street({"highway":"service","service":"driveway"})[2],2)
    def test_every_file_holds_exactly_what_the_index_says(self):
        for row in INDEX: self.assertEqual(parts(row)[1],0,row[:2])
    def test_lines_come_in_the_order_the_maps_need(self):
        for row in INDEX[::9]: self.assertTrue(row[3]<=row[4]<=row[2] and row[10]>=row[11]>=row[12]>=row[13])
    def test_houses_of_a_suburb_have_walls_a_roof_and_a_place_in_their_square(self):
        p,_=parts(next(r for r in INDEX if r[:2]==[3,0])); b=p["body"].reshape(-1,8); x,y=b[:,0]/UNIT-EDGE,b[:,1]/UNIT-EDGE; self.assertTrue((x>=0).all() and (x<=SIDE).all() and (y>=0).all() and (y<=SIDE).all()); homes=p["skin"].reshape(-1,4)[:,1]==1; roof=(b[:,7]&32767)/50; wall=(b[:,5]-b[:,4].astype(int))/50; self.assertGreater((roof[homes]>.8).mean(),.9); self.assertTrue((wall>1.5).all()); self.assertTrue(4<np.median(wall[homes])<7,"mostly two storeys in a new suburb")
    def test_one_ground_across_the_edge_of_two_squares(self):
        z=lambda a,b: np.cumsum(parts(next(r for r in INDEX if r[:2]==[a,b]))[0]["high"].reshape(256,256),1)/50+20; w,e=z(2,0),z(3,0); self.assertLess(np.median(np.abs(w[:,-1]-e[:,0])),.6)
if __name__=="__main__": unittest.main()
