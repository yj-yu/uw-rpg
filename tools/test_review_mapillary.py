"""Offline Seattle Mapillary ranking regressions; no network or token."""
import math
import hashlib
import unittest
import io
import json
from unittest.mock import patch

from review_mapillary import (candidates, camera_heading, image_coordinates,
                              review_selection, with_live_landmarks, fetch_metadata, creator_username, index_images,
                              verify_world_snapshot, jpeg_sha256)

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


    def test_duplicate_observations_use_same_position_and_heading(self):
        w = world([[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]])
        first = photo(1, 5, 25, compass_angle=0)
        duplicate = photo(1, 5, 50, compass_angle=180)
        rows = [first, duplicate]
        self.assertEqual(index_images(rows), {"1": first})
        match, = candidates(w, rows)
        row, = match["candidates"]
        self.assertEqual(row["distance_to_footprint_m"], 15)
        self.assertEqual(row["heading_error_deg"], 0)

    def test_invalid_observations_do_not_shadow_valid_ids(self):
        good = photo(2, 5, 25)
        malformed = {"id": "2", "geometry": {"coordinates": [181, 0]}}
        rows = [None, malformed, good, photo("１２３", 5, 25),
                photo("0", 5, 25), {"id": True, "geometry": good["geometry"]}]
        self.assertEqual(index_images(rows), {"2": good})
        self.assertEqual(index_images([dict(good, id=2), good]), {"2": dict(good, id=2)})

    def test_live_relation_and_model_identity(self):
        base = world([[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]])
        ring = [[ORIGIN[0]+x/SCALE, ORIGIN[1]-z/110574]
                for x, z in [(100, 0), (110, 0), (110, 10), (100, 10), (100, 0)]]
        sites = {"buildings": [{"id": "relation/9", "tags": {"name": "Mapped library"},
                                 "rings": [ring]}, {"id": "1", "tags": {}, "rings": [ring]}]}
        manifest = {"models": [{"osm_id": "relation/9", "name": "Library"},
                               {"osm_id": "1", "name": "Existing way"},
                               {"osm_id": 999, "name": "Missing footprint"}]}
        merged = with_live_landmarks(base, sites, manifest)
        self.assertEqual(len(merged["buildings"]), 2)
        self.assertNotIn("landmark", base["buildings"][0])
        self.assertEqual(merged["buildings"][0]["points"], base["buildings"][0]["points"])
        rows = candidates(merged, [photo(1, 105, 25, compass_angle=0)])
        relation = next(b for b in rows if b["osm_id"] == "relation/9")
        self.assertEqual(relation["landmark"], "relation/9")
        self.assertEqual(relation["name"], "Library")
        self.assertEqual(relation["candidates"][0]["distance_to_footprint_m"], 15)
        self.assertEqual(relation["candidates"][0]["heading_error_deg"], 0)

    def test_stale_way_labels_replaced_only_with_verified_relation(self):
        base = world([[0, 0], [10, 0], [10, 10], [0, 0]])
        ring = [[ORIGIN[0]+x/SCALE, ORIGIN[1]-z/110574]
                for x, z in [(100, 0), (110, 0), (110, 10), (100, 0)]]
        base["buildings"][0].update(id=238213605, landmark={"key": "ai2-northlake"})
        manifest = {"models": [{"osm_id": "relation/16056550", "name": "Northlake Commons"}]}
        empty = with_live_landmarks(base, {"buildings": []}, manifest)
        self.assertIn("landmark", empty["buildings"][0])
        merged = with_live_landmarks(base, {"buildings": [
            {"id": "relation/16056550", "tags": {}, "rings": [ring]}]}, manifest)
        self.assertNotIn("landmark", merged["buildings"][0])
        self.assertIn("landmark", base["buildings"][0])
        self.assertEqual(merged["buildings"][0]["points"], base["buildings"][0]["points"])
        self.assertEqual(merged["buildings"][1]["landmark"]["key"], "relation/16056550")

    def test_review_budget_distributes_first_views(self):
        def match(name, ids, center, landmark=None):
            return {"name": name, "landmark": landmark, "center": center,
                    "candidates": [{"id": i} for i in ids]}
        rows = [match("A", list("abcdef"), [0, 0], "a"),
                match("B", list("ghijkl"), [500, 0], "b"),
                match("C", list("mnopqr"), [1000, 0], "c"),
                match("District", list("xyz"), [-500, 0])]
        chosen = review_selection(rows, 4)
        self.assertEqual(chosen[:3], ["a", "g", "m"])
        self.assertIn("x", chosen)
        self.assertEqual(len(chosen), 4)

    def test_review_budget_deduplicates_shared_views(self):
        rows = [{"name": k, "landmark": k, "center": [0, 0],
                 "candidates": [{"id": v} for v in ("shared", k)]}
                for k in ("a", "b")]
        chosen = review_selection(rows, 48)
        self.assertEqual(set(chosen), {"shared", "a", "b"})
        self.assertEqual(len(chosen), 3)
        self.assertEqual(review_selection([], 48), [])



class DetailResponseTest(unittest.TestCase):
    def test_metadata_must_match_requested_image(self):
        for payload in (None, [], {}, {"id": "456"}, {"id": True},
                        {"id": "123", "error": {"message": "private body"}}):
            with self.subTest(payload=payload):
                with patch("review_mapillary.urlopen",
                           return_value=io.BytesIO(json.dumps(payload).encode())):
                    with self.assertRaisesRegex(ValueError, "^Mapillary detail identity mismatch$"):
                        fetch_metadata("123", "dummy-token")

    def test_valid_identity_and_header_only_authentication(self):
        payload = {"id": 123, "creator": {"username": " photographer "}}
        with patch("review_mapillary.urlopen",
                   return_value=io.BytesIO(json.dumps(payload).encode())) as provider:
            self.assertEqual(fetch_metadata("123", "dummy-token"), payload)
            request = provider.call_args.args[0]
            self.assertNotIn("dummy-token", request.full_url)
            self.assertEqual(request.get_header("Authorization"), "OAuth dummy-token")
        self.assertEqual(creator_username(payload), "photographer")

    def test_invalid_id_never_makes_request(self):
        for ident in ("0", "１２３", "1/2", 123):
            with patch("review_mapillary.urlopen") as provider:
                with self.assertRaisesRegex(ValueError, "^invalid image ID$"):
                    fetch_metadata(ident, "dummy-token")
                provider.assert_not_called()

    def test_missing_or_malformed_creator_not_credited(self):
        for creator in (None, [], {"username": 7}, {"username": "  "}):
            self.assertIsNone(creator_username({"creator": creator}))


class SnapshotTest(unittest.TestCase):
    def test_matching_snapshot(self):
        world = b'{"origin": [-122.308, 47.655]}'
        digest = hashlib.sha256(world).hexdigest()
        self.assertEqual(verify_world_snapshot(world, {"world_sha256": digest, "images": []}), digest)

    def test_changed_or_unpinned_snapshot_is_rejected(self):
        world = b'{"origin": [-122.308, 47.655]}'
        digest = hashlib.sha256(world).hexdigest()
        for inventory in ({"images": []}, {"world_sha256": digest, "images": []}, None):
            with self.subTest(inventory=inventory):
                with self.assertRaisesRegex(ValueError, "world snapshot mismatch"):
                    verify_world_snapshot(world + b'\n', inventory)

    def test_invalid_images_rejected(self):
        world = b'{}'
        with self.assertRaisesRegex(ValueError, "missing image list"):
            verify_world_snapshot(world, {"world_sha256": hashlib.sha256(world).hexdigest(), "images": {}})


class JpegIntegrityTest(unittest.TestCase):
    def test_complete_framing_records_exact_bytes(self):
        payload = b"\xff\xd8\xfffixture\xff\xd9"
        self.assertEqual(jpeg_sha256(payload), hashlib.sha256(payload).hexdigest())
        self.assertNotEqual(jpeg_sha256(payload), jpeg_sha256(payload.replace(b"fixture", b"changed")))

    def test_truncated_or_oversized_payload_is_rejected(self):
        for payload in (b"", b"not an image", b"\xff\xd8\xff", b"\xff\xd8\xffpartial",
                        b"\xff\xd8\xff" + b"x" * (8 * 1024 * 1024) + b"\xff\xd9"):
            with self.subTest(length=len(payload)):
                with self.assertRaisesRegex(ValueError, "invalid or incomplete JPEG"):
                    jpeg_sha256(payload)


if __name__ == "__main__":
    unittest.main()
