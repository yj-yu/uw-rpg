import math
import unittest
from import_bike_racks import BBOX, normalize_features


def point(i, x, y):
    return {"type": "Feature", "properties": {"OBJECTID": i},
            "geometry": {"type": "Point", "coordinates": [x, y]}}


class BoundsTest(unittest.TestCase):
    def test_projected_envelope_overreach(self):
        w, s, e, n = BBOX
        boundary = point(1, w, s)
        interior = point(2, (w + e) / 2, (s + n) / 2)
        rows = [boundary, interior, point(3, w - .00001, s),
                point(4, e + .00001, n), point(5, w, n + .00001),
                point(6, e, s - .00001)]
        accepted, counts = normalize_features(rows)
        self.assertEqual(accepted, [boundary, interior])
        self.assertEqual(counts, {"returned": 6, "accepted": 2, "outside_bbox": 4})
        self.assertEqual(boundary["geometry"]["coordinates"], [w, s])

    def test_empty_or_bad_inventory_fails_closed(self):
        w, s, _, _ = BBOX
        with self.assertRaises(RuntimeError):
            normalize_features([point(1, w - .01, s)])
        with self.assertRaises(RuntimeError):
            normalize_features([point(1, w, math.nan)])
        with self.assertRaises(RuntimeError):
            normalize_features([point(1, w, s), point(1, w, s)])

    def test_multipoint_clipping_does_not_modify_source(self):
        w, s, e, n = BBOX
        row = {"type": "Feature", "properties": {"OBJECTID": 1},
               "geometry": {"type": "MultiPoint", "coordinates": [[w, s], [e + .01, n]]}}
        accepted, counts = normalize_features([row], multipoint=True)
        self.assertEqual(accepted[0]["geometry"]["coordinates"], [[w, s]])
        self.assertEqual(len(row["geometry"]["coordinates"]), 2)
        self.assertEqual(counts["accepted"], 1)
        with self.assertRaises(RuntimeError):
            normalize_features([row])


if __name__ == "__main__":
    unittest.main()
