"""Offline regressions for the Seattle OSM provider failover."""
import io
import json
import pathlib
import tempfile
import unittest
from unittest.mock import patch

import import_world as world


class OverpassTests(unittest.TestCase):
    def test_html_response_is_sanitized(self):
        with patch.object(world, "urlopen", return_value=io.BytesIO(b"<html>private response</html>")):
            with self.assertRaisesRegex(SystemExit, "^Provider returned invalid JSON$"):
                world.request("https://example.invalid/?private=1")

    def test_non_utf8_response_is_sanitized(self):
        with patch.object(world, "urlopen", return_value=io.BytesIO(b"\xff")):
            with self.assertRaisesRegex(SystemExit, "^Provider returned invalid JSON$"):
                world.request("https://example.invalid/")

    def test_invalid_json_fails_over(self):
        good = [{"id": 1}]
        with patch.object(world, "urlopen", side_effect=[
            io.BytesIO(b"<html>mirror error</html>"),
            io.BytesIO(json.dumps({"elements": good}).encode()),
        ]) as provider:
            self.assertEqual(world.run_overpass_query("query", "core", True), good)
            self.assertEqual(provider.call_count, 2)

    def test_malformed_or_remarked_response_fails_over(self):
        good = [{"id": 2}]
        for bad in [None, [], {"elements": {}}, {"elements": [None]},
                    {"remark": "partial", "elements": good}, {"elements": []}]:
            with self.subTest(bad=bad):
                with patch.object(world, "request", side_effect=[bad, {"elements": good}]):
                    self.assertEqual(world.run_overpass_query("query", "core", True), good)

    def test_empty_optional_layer_is_valid(self):
        with patch.object(world, "request", return_value={"elements": []}) as provider:
            self.assertEqual(world.run_overpass_query("query", "vegetation"), [])
            self.assertEqual(provider.call_count, 1)

    def test_failed_optional_layer_does_not_erase_snapshot(self):
        road = {"id": 1, "tags": {"highway": "residential"},
                "geometry": [{"lon": -122.308, "lat": 47.655},
                             {"lon": -122.307, "lat": 47.655}]}
        with tempfile.TemporaryDirectory() as directory:
            output = pathlib.Path(directory) / "world.json"
            output.write_bytes(b"existing map")
            with patch.object(world, "request", side_effect=[
                {"elements": [road]}, SystemExit("offline"), None, {"remark": "partial"}
            ]):
                with self.assertRaisesRegex(SystemExit, "landcover layer"):
                    world.osm(output)
            self.assertEqual(output.read_bytes(), b"existing map")

    def test_all_required_mirrors_fail(self):
        with patch.object(world, "request", return_value={"elements": []}) as provider:
            with self.assertRaisesRegex(SystemExit, "core layer"):
                world.run_overpass_query("query", "core", True)
            self.assertEqual(provider.call_count, len(world.OVERPASS_ENDPOINTS))


if __name__ == "__main__":
    unittest.main()
