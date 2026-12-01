import unittest
from city_footprint import choose, overlap

def ring(x=0,z=0,w=20,h=30):
    return [[x,z],[x+w,z],[x+w,z+h],[x,z+h],[x,z]]

class CityFootprintTests(unittest.TestCase):
    def setUp(self):
        self.world={'buildings':[{'id':1,'points':ring()},{'id':2,'points':ring(50)}]}
    def test_exact(self):
        b,e=choose(self.world,(10,10),[(7,[ring()])])
        self.assertEqual(b['id'],1)
        self.assertEqual(e['sampledFootprintIoU'],1)
    def test_small_offset(self):
        self.assertGreater(overlap([ring()],[ring(.5)]),.85)
    def test_wrong_outline(self):
        with self.assertRaises(ValueError):
            choose(self.world,(10,10),[(7,[ring(0,0,40,60)])])
    def test_point_outside(self):
        with self.assertRaises(ValueError):
            choose(self.world,(30,10),[(7,[ring()])])
    def test_ambiguous_city(self):
        with self.assertRaises(ValueError):
            choose(self.world,(10,10),[(7,[ring()]),(8,[ring()])])
    def test_ambiguous_osm(self):
        self.world['buildings'].append({'id':3,'points':ring()})
        with self.assertRaises(ValueError):
            choose(self.world,(10,10),[(7,[ring()])])
    def test_hole(self):
        with self.assertRaises(ValueError):
            choose(self.world,(10,10),[(7,[ring(),ring(8,8,4,4)])])

if __name__=='__main__':
    unittest.main()
