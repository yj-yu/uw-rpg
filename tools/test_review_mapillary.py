"""Offline Seattle Mapillary ranking regressions; no network or token."""
import math
import unittest

from review_mapillary import candidates, camera_heading, image_coordinates

ORIGIN = [-122.308, 47.655]
SCALE = 111320 * math.cos(math.radians(ORIGIN[1]))


def photo(ident, x, z, **meta):
    return {"id": str(ident), "geometry": {"type": "Point", "coordinates":
            [ORIGIN[0] + x / SCALE, ORIGIN[1] - z / 110574]}, **meta}


def world(ring):
    return {"origin": ORIGIN, "buildings": [{"id": 1, "points": ring, "tags": {"name": "Fixture"}}]}


class RankingTest(unittest.TestCase):
    def test_fallback_point_and_heading(self):
        row = photo(1, 10, 20, computed_geometry={"coordinates": [float("nan"), 0]},
                    computed_compass_angle=float("nan"), compass_angle=370)
        self.assertEqual(image_coordinates(row), row["geometry"]["coordinates"])
        self.assertEqual(camera_heading(row), 10)
        self.assertIsNone(camera_heading({"computed_compass_angle": True}))
        self.assertIsNone(image_coordinates({"geometry": {"coordinates": [181, 0]}}))

    def test_large_footprint_not_centroid_radius(self):
        w = world([[0, 0], [500, 0], [500, 20], [0, 20], [0, 0]])
        match, = candidates(w, [photo(1, 510, 10, computed_compass_angle=270)])
        row, = match["candidates"]
        self.assertEqual(match["center"], [250, 10])
        self.assertEqual(row["distance_to_footprint_m"], 10)
        self.assertEqual(row["distance_to_center_m"], 260)
        self.assertEqual(row["heading_error_deg"], 0)

    def test_back_facing_and_unknown_heading(self):
        w = world([[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]])
        photos = [photo(1, 5, 25, compass_angle=180),
                  photo(2, 5, 25),
                  photo(3, 5, 25, compass_angle=180, camera_type="spherical"),
                  photo(4, 5, 25, compass_angle=0)]
        rows = {r["id"]: r for r in candidates(w, photos)[0]["candidates"]}
        self.assertEqual(set(rows), {"2", "3", "4"})
        self.assertIsNone(rows["2"]["heading_error_deg"])
        self.assertEqual(rows["4"]["heading_error_deg"], 0)

    def test_sequence_cap_and_duplicate_ids(self):
        w = world([[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]])
        photos = [photo(i, 5, 25, sequence={"id": "same"}, captured_at=1000+i,
                        compass_angle=0) for i in range(1, 7)]
        photos += [photos[-1], photo(7, 5, 25, sequence="other", compass_angle=0),
                   photo(8, 5, 25, compass_angle=0)]
        rows = candidates(w, photos)[0]["candidates"]
        self.assertEqual({r["id"] for r in rows}, {"4", "5", "6", "7", "8"})
        self.assertEqual(len(rows), 5)


if __name__ == "__main__":
    unittest.main()
