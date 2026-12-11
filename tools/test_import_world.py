"""Offline regressions for the Seattle OSM provider failover."""
import io
import hashlib
import json
import pathlib
import tempfile
import unittest
from unittest.mock import patch
from http.client import IncompleteRead, RemoteDisconnected

import import_world as world


def way(ident=1):
    return {"type": "way", "id": ident, "tags": {"highway": "residential"},
            "geometry": [{"lon": -122.308, "lat": 47.655},
                         {"lon": -122.307, "lat": 47.655}]}


def building(ident=2):
    return {"type": "way", "id": ident, "tags": {"building": "yes"},
            "geometry": [{"lon": -122.308, "lat": 47.655},
                         {"lon": -122.307, "lat": 47.655},
                         {"lon": -122.307, "lat": 47.656},
                         {"lon": -122.308, "lat": 47.655}]}


class OverpassTests(unittest.TestCase):
    def test_html_response_is_sanitized(self):
        with patch.object(world, "urlopen", return_value=io.BytesIO(b"<html>private response</html>")):
            with self.assertRaisesRegex(SystemExit, "^Provider returned invalid JSON$"):
                world.request("https://example.invalid/?private=1")

    def test_non_utf8_response_is_sanitized(self):
        with patch.object(world, "urlopen", return_value=io.BytesIO(b"\xff")):
            with self.assertRaisesRegex(SystemExit, "^Provider returned invalid JSON$"):
                world.request("https://example.invalid/")

    def test_interrupted_response_is_sanitized(self):
        for error in (IncompleteRead(b"private body", 12),
                      RemoteDisconnected("private URL"),
                      ConnectionResetError("private URL")):
            with self.subTest(error=type(error).__name__):
                with patch.object(world, "urlopen", side_effect=error):
                    with self.assertRaisesRegex(SystemExit, "^Provider network error$"):
                        world.request("https://example.invalid/?private=1")

    def test_interrupted_body_fails_over_to_next_mirror(self):
        class BrokenBody(io.BytesIO):
            def read(self, *args, **kwargs):
                raise IncompleteRead(b"partial response", 12)

        good = [way()]
        with patch.object(world, "urlopen", side_effect=[
            BrokenBody(), io.BytesIO(json.dumps({"elements": good}).encode())
        ]) as provider:
            self.assertEqual(world.run_overpass_query("query", "core", True), good)
            self.assertEqual(provider.call_count, 2)

    def test_invalid_json_fails_over(self):
        good = [way()]
        with patch.object(world, "urlopen", side_effect=[
            io.BytesIO(b"<html>mirror error</html>"),
            io.BytesIO(json.dumps({"elements": good}).encode()),
        ]) as provider:
            self.assertEqual(world.run_overpass_query("query", "core", True), good)
            self.assertEqual(provider.call_count, 2)

    def test_malformed_or_remarked_response_fails_over(self):
        good = [way(2)]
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
        road = way()
        with tempfile.TemporaryDirectory() as directory:
            output = pathlib.Path(directory) / "world.json"
            output.write_bytes(b"existing map")
            with patch.object(world, "request", side_effect=[
                {"elements": [road, building()]}, SystemExit("offline"), None, {"remark": "partial"},
                SystemExit("offline"), None, {"remark": "partial"}
            ]):
                with self.assertRaisesRegex(SystemExit, "landcover layer"):
                    world.osm(output)
            self.assertEqual(output.read_bytes(), b"existing map")

    def test_optional_layers_retry_four_tiles_and_deduplicate(self):
        s,w,n,e = world.BOUNDS
        mlat,mlon = (s+n)/2,(w+e)/2
        bounds = [(s,w,mlat,mlon), (s,mlon,mlat,e),
                  (mlat,w,n,mlon), (mlat,mlon,n,e)]
        node = {"type": "node", "id": 1, "lat": 47.655, "lon": -122.308,
                "tags": {"natural": "tree"}}
        row = dict(way(), tags={"natural": "tree_row"})
        for layer, records in [
            ("vegetation", [node, row]),
            ("landcover", [dict(building(), tags={"landuse": "grass"})]),
            ("waterways", [dict(way(), tags={"waterway": "stream"})]),
        ]:
            with self.subTest(layer=layer):
                blocked = set()
                with patch.object(world, "run_overpass_query", side_effect=[
                    SystemExit("offline"), records, [], records, []
                ]) as query:
                    self.assertEqual(world.optional_elements(layer, blocked), records)
                    self.assertEqual([c.args for c in query.call_args_list],
                                     [(world.optional_query(b_layer, b), layer)
                                      for b_layer,b in [(layer, world.BOUNDS)] +
                                      [(layer, b) for b in bounds]])
                    self.assertTrue(all(c.kwargs["blocked"] is blocked
                                        for c in query.call_args_list))
                    self.assertEqual([c.kwargs["bounds"] for c in query.call_args_list[1:]], bounds)

    def test_optional_tiles_reject_conflicting_identity(self):
        original = dict(way(), tags={"waterway": "stream"})
        changed = dict(original, tags={"waterway": "ditch"})
        with patch.object(world, "run_overpass_query", side_effect=[
            SystemExit("offline"), [original], [changed], [], []
        ]):
            with self.assertRaisesRegex(SystemExit, "Conflicting OSM waterways tiles"):
                world.optional_elements("waterways", set())

    def test_empty_optional_full_query_does_not_retry(self):
        with patch.object(world, "run_overpass_query", return_value=[]) as query:
            self.assertEqual(world.optional_elements("landcover", set()), [])
            self.assertEqual(query.call_count, 1)

    def test_malformed_geometry_fails_over(self):
        for bad in [dict(way(), geometry=[None, {"lon": 0, "lat": 0}]),
                    dict(way(), geometry=[{"lon": float("nan"), "lat": 0}, {"lon": 0, "lat": 0}]),
                    dict(way(), geometry=[{"lon": 181, "lat": 0}, {"lon": 0, "lat": 0}]),
                    dict(way(), id=True), dict(way(), tags=None),
                    dict(way(), geometry=[])]:
            with self.subTest(bad=bad):
                with patch.object(world, "request", side_effect=[
                    {"elements": [bad]}, {"elements": [way()]}
                ]) as provider:
                    self.assertEqual(world.run_overpass_query("q", "core", True), [way()])
                    self.assertEqual(provider.call_count, 2)

    def test_duplicate_identity_is_deduplicated_or_retried(self):
        self.assertEqual(world.checked_elements([way(), way()], "core"), [way()])
        changed = dict(way(), tags={"highway": "service"})
        with patch.object(world, "request", side_effect=[
            {"elements": [way(), changed]}, {"elements": [way()]}
        ]) as provider:
            self.assertEqual(world.run_overpass_query("q", "core", True), [way()])
            self.assertEqual(provider.call_count, 2)

    def test_vegetation_node_and_way_can_share_numeric_id(self):
        node = {"type": "node", "id": 1, "lat": 47.655, "lon": -122.308,
                "tags": {"natural": "tree"}}
        row = dict(way(), tags={"natural": "tree_row"})
        self.assertEqual(world.checked_elements([node, row], "vegetation"), [node, row])
        self.assertIsNone(world.checked_elements([node], "core"))
        self.assertIsNone(world.checked_elements([dict(node, lon="bad")], "vegetation"))

    def test_mirror_rejects_wrong_layer_even_when_geometry_is_valid(self):
        node = {"type": "node", "id": 1, "lat": 47.655, "lon": -122.308,
                "tags": {"natural": "tree"}}
        row = dict(way(), tags={"natural": "tree_row"})
        area = dict(building(), tags={"landuse": "grass"})
        river = dict(way(), tags={"waterway": "river"})
        for layer, wrong, good in [
            ("core", river, way()),
            ("core tile", area, building()),
            ("landcover", way(), area),
            ("vegetation", area, row),
            ("vegetation", dict(node, tags={"natural": "peak"}), node),
            ("vegetation", dict(row, tags={"natural": "tree"}), row),
            ("waterways", area, river),
        ]:
            with self.subTest(layer=layer, wrong=wrong):
                with patch.object(world, "request", side_effect=[
                    {"elements": [good, wrong]}, {"elements": [good]}
                ]) as provider:
                    self.assertEqual(world.run_overpass_query("q", layer), [good])
                    self.assertEqual(provider.call_count, 2)

    def test_selector_validation_does_not_filter_valid_source_subtypes(self):
        for layer, record in [
            ("core", dict(building(), tags={"building": "no"})),
            ("landcover", dict(building(), tags={"natural": "coastline"})),
            ("landcover", dict(building(), tags={"water": "pond"})),
            ("landcover", dict(building(), tags={"leisure": "park"})),
            ("waterways", dict(way(), tags={"waterway": "drain"})),
        ]:
            with self.subTest(layer=layer, record=record):
                self.assertEqual(world.checked_elements([record], layer), [record])
                self.assertEqual(world.checked_elements([], layer), [])

    def test_polygon_closure_uses_unrounded_geography_and_renderable_area(self):
        good = building()
        almost = building(3)
        almost["geometry"][-1] = {"lon": -122.308000001, "lat": 47.655}
        flat = building(4)
        flat["geometry"][2] = {"lon": -122.306, "lat": 47.655}
        tiny = building(5)
        tiny["geometry"][1] = {"lon": -122.308000001, "lat": 47.655}
        tiny["geometry"][2] = {"lon": -122.308, "lat": 47.655000001}
        reverse = dict(good, geometry=list(reversed(good["geometry"])))
        for row, expected in [(good, True), (reverse, True), (almost, False),
                              (flat, False), (tiny, False)]:
            with self.subTest(row=row["id"], expected=expected):
                geo = row["geometry"]
                points = [world.xy(p["lon"], p["lat"]) for p in geo]
                self.assertEqual(points[0], points[-1])
                self.assertEqual(world.closed_area(geo, points), expected)
                self.assertEqual(world.core_complete([way(), row]), expected)

    def test_refresh_keeps_valid_footprints_and_does_not_close_open_landcover(self):
        good = building()
        bad = building(3)
        bad["geometry"][-1] = {"lon": -122.308000001, "lat": 47.655}
        land = dict(good, id=4, tags={"landuse": "grass"})
        open_land = dict(bad, id=5, tags={"landuse": "grass"})
        with tempfile.TemporaryDirectory() as directory:
            output = pathlib.Path(directory) / "world.json"
            with patch.object(world, "core_elements", return_value=[way(), good, bad]), \
                 patch.object(world, "run_overpass_query", side_effect=[[land, open_land], [], []]):
                world.osm(output)
            data = json.loads(output.read_text())
        self.assertEqual([r["id"] for r in data["buildings"]], [2])
        self.assertEqual([r["id"] for r in data["areas"]], [4])
        self.assertEqual([r["id"] for r in data["roads"]], [1])

    def test_negative_building_tag_does_not_satisfy_core(self):
        negative = dict(building(3), tags={"building": "no"})
        self.assertFalse(world.core_complete([way(), negative]))
        self.assertTrue(world.core_complete([way(), negative, building()]))
        with patch.object(world, "run_overpass_query", side_effect=[
            [way(), negative], [way(), negative], [building()], [], []
        ]) as query:
            self.assertEqual(world.core_elements(), [way(), negative, building()])
            self.assertEqual(query.call_count, 5)

    def test_refresh_excludes_negative_building_but_keeps_highway(self):
        negative = dict(building(3), tags={"building": "no"})
        dual = dict(building(4), tags={"building": "no", "highway": "service"})
        with tempfile.TemporaryDirectory() as directory:
            output = pathlib.Path(directory) / "world.json"
            with patch.object(world, "core_elements", return_value=[way(), building(), negative, dual]), \
                 patch.object(world, "run_overpass_query", side_effect=[[], [], []]):
                world.osm(output)
            data = json.loads(output.read_text())
        self.assertEqual([r["id"] for r in data["buildings"]], [2])
        self.assertEqual([r["id"] for r in data["roads"]], [1, 4])

    def test_complete_core_uses_single_query(self):
        with patch.object(world, "run_overpass_query", return_value=[way(), building()]) as query:
            self.assertEqual(world.core_elements(), [way(), building()])
            query.assert_called_once_with(world.core_query(world.BOUNDS), "core", True,
                                          blocked=set(), require_complete=True)

    def test_incomplete_full_mirror_retries_full_query_before_tiles(self):
        full = [way(), building()]
        with patch.object(world, "request", side_effect=[
            {"elements": [way()]}, {"elements": full}
        ]) as provider:
            self.assertEqual(world.core_elements(), full)
            self.assertEqual(provider.call_count, 2)
            expected = world.urlencode({"data": world.core_query(world.BOUNDS)}).encode()
            self.assertTrue(all(call.args[1] == expected for call in provider.call_args_list))

    def test_incomplete_full_get_fallback_tries_next_mirror(self):
        full = [way(), building()]
        with patch.object(world, "request", side_effect=[
            SystemExit("Provider HTTP 405"), SystemExit("Provider HTTP 405"),
            {"elements": [way()]}, {"elements": [way()]}, {"elements": full}
        ]) as provider:
            self.assertEqual(world.core_elements(), full)
            self.assertEqual(provider.call_count, 5)
            self.assertTrue(all(len(call.args) == 1 for call in provider.call_args_list[3:]))

    def test_failed_core_retries_four_tiles_and_deduplicates(self):
        with patch.object(world, "run_overpass_query", side_effect=[
            SystemExit("offline"), [way()], [way(), building()], [], [building()]
        ]) as query:
            self.assertEqual(world.core_elements(), [way(), building()])
            s,w,n,e = world.BOUNDS
            mlat,mlon = (s+n)/2,(w+e)/2
            expected = [(s,w,mlat,mlon), (s,mlon,mlat,e),
                        (mlat,w,n,mlon), (mlat,mlon,n,e)]
            self.assertEqual([call.args for call in query.call_args_list[1:]],
                             [(world.core_query(b), "core tile") for b in expected])
            self.assertTrue(all(call.kwargs["blocked"] is query.call_args_list[0].kwargs["blocked"]
                                for call in query.call_args_list))
            self.assertEqual([call.kwargs["bounds"] for call in query.call_args_list[1:]], expected)

    def test_missing_building_layer_uses_tiles(self):
        with patch.object(world, "run_overpass_query", side_effect=[
            [way()], [way()], [building()], [], []
        ]):
            self.assertEqual(world.core_elements(), [way(), building()])

    def test_conflicting_or_incomplete_tiles_are_rejected(self):
        changed = dict(way(), tags={"highway": "service"})
        for tiles in [[way(), building(), changed], [way()]]:
            with self.subTest(tiles=tiles):
                with patch.object(world, "run_overpass_query", side_effect=[
                    SystemExit("offline"), tiles, [], [], []
                ]):
                    with self.assertRaisesRegex(SystemExit, "Incomplete or conflicting"):
                        world.core_elements()

    def test_failed_tile_preserves_existing_world(self):
        with tempfile.TemporaryDirectory() as directory:
            output = pathlib.Path(directory) / "world.json"
            output.write_bytes(b"existing map")
            with patch.object(world, "run_overpass_query", side_effect=[
                SystemExit("offline"), [way(), building()], SystemExit("tile offline")
            ]):
                with self.assertRaisesRegex(SystemExit, "tile offline"):
                    world.osm(output)
            self.assertEqual(output.read_bytes(), b"existing map")

    def test_post_gateway_failures_retry_short_get(self):
        good = [way(), building()]
        with patch.object(world, "request", side_effect=[
            SystemExit("Provider HTTP 502"),
            SystemExit("Provider HTTP 429"),
            SystemExit("Provider returned invalid JSON"),
            {"elements": good},
        ]) as provider:
            query = world.core_query(world.BOUNDS)
            self.assertEqual(world.run_overpass_query(query, "core", True), good)
            self.assertEqual(provider.call_count, 4)
            self.assertEqual(provider.call_args.args,
                             (world.OVERPASS_ENDPOINTS[0] + "?" +
                              world.urlencode({"data": query}),))

    def test_get_fallback_still_validates_and_skips_rate_limit(self):
        good = [way()]
        with patch.object(world, "request", side_effect=[
            SystemExit("Provider HTTP 405"),
            SystemExit("Provider HTTP 429"),
            SystemExit("Provider returned invalid JSON"),
            {"remark": "partial", "elements": good},
            {"elements": good},
        ]) as provider:
            self.assertEqual(world.run_overpass_query("q", "core", True), good)
            self.assertEqual(provider.call_count, 5)
            self.assertTrue(provider.call_args.args[0].startswith(world.OVERPASS_ENDPOINTS[2] + "?"))

    def test_rate_limited_mirror_stays_blocked_across_import_layers(self):
        blocked = set()
        first, second, third = world.OVERPASS_ENDPOINTS
        with patch.object(world, "request", side_effect=[
            SystemExit("Provider HTTP 429"), {"elements": [way(), building()]},
            {"elements": []}, {"elements": []}, {"elements": []}
        ]) as provider:
            with tempfile.TemporaryDirectory() as directory:
                world.osm(pathlib.Path(directory) / "world.json")
            self.assertEqual([c.args[0] for c in provider.call_args_list],
                             [first, second, second, second, second])
        # A separate import has its own state; it may try the first mirror.
        with patch.object(world, "request", return_value={"elements": []}) as provider:
            self.assertEqual(world.run_overpass_query("q", "vegetation", blocked=blocked), [])
            self.assertEqual(provider.call_args.args[0], first)

    def test_get_rate_limit_blocks_future_tile_requests(self):
        first, second, third = world.OVERPASS_ENDPOINTS
        blocked = set()
        with patch.object(world, "request", side_effect=[
            SystemExit("Provider HTTP 502"), SystemExit("Provider HTTP 429"),
            SystemExit("Provider HTTP 429"), SystemExit("Provider HTTP 429")
        ]) as provider:
            with self.assertRaisesRegex(SystemExit, "core layer"):
                world.run_overpass_query("q", "core", True, blocked=blocked)
            self.assertEqual(blocked, {first, second, third})
            with self.assertRaisesRegex(SystemExit, "core tile layer"):
                world.run_overpass_query("q", "core tile", blocked=blocked)
            self.assertEqual(provider.call_count, 4)

    def test_long_query_does_not_use_get(self):
        with patch.object(world, "request", side_effect=SystemExit("Provider HTTP 502")) as provider:
            with self.assertRaisesRegex(SystemExit, "core layer"):
                world.run_overpass_query("x" * 2048, "core", True)
            self.assertEqual(provider.call_count, len(world.OVERPASS_ENDPOINTS))

    def test_all_required_mirrors_fail(self):
        with patch.object(world, "request", return_value={"elements": []}) as provider:
            with self.assertRaisesRegex(SystemExit, "core layer"):
                world.run_overpass_query("query", "core", True)
            self.assertEqual(provider.call_count, len(world.OVERPASS_ENDPOINTS))



    def test_extent_rejects_foreign_ways_and_nodes(self):
        s,w,n,e = world.BOUNDS
        for lon,lat in [(w-.01,(s+n)/2),(e+.01,(s+n)/2),
                        ((w+e)/2,s-.01),((w+e)/2,n+.01),(0,0),(20,-20)]:
            with self.subTest(lon=lon,lat=lat):
                point = {"lon": lon, "lat": lat}
                bad = dict(way(2), geometry=[point, dict(point)])
                self.assertIsNone(world.checked_elements([way(), bad], "core"))
                node = dict(point,type="node",id=3,tags={"natural":"tree"})
                self.assertIsNone(world.checked_elements([node], "vegetation"))

    def test_extent_keeps_full_boundary_geometry(self):
        s,w,n,e = world.BOUNDS
        lat=(s+n)/2
        cross=dict(way(),geometry=[{"lon":w-.01,"lat":lat},{"lon":e+.01,"lat":lat}])
        self.assertEqual(world.checked_elements([cross],"core"),[cross])
        for lon,lat in [(w,s),(e,s),(w,n),(e,n)]:
            node={"type":"node","id":4,"lon":lon,"lat":lat,"tags":{"natural":"tree"}}
            self.assertEqual(world.checked_elements([node],"vegetation"),[node])
        ring=[{"lon":lon,"lat":lat} for lon,lat in [(w-.01,s-.01),(e+.01,s-.01),(e+.01,n+.01),(w-.01,n+.01),(w-.01,s-.01)]]
        area=dict(way(),geometry=ring,tags={"landuse":"grass"})
        self.assertEqual(world.checked_elements([area],"landcover"),[area])
        self.assertEqual(world.checked_elements([],"core tile"),[])

    def test_foreign_geometry_triggers_mirror_failover(self):
        foreign = dict(way(2), geometry=[{"lon":0,"lat":0},{"lon":1,"lat":1}])
        with patch.object(world, "request", side_effect=[
            {"elements": [way(), foreign]}, {"elements": [way()]}
        ]) as provider:
            self.assertEqual(world.run_overpass_query("q", "core", True), [way()])
            self.assertEqual(provider.call_count, 2)

    def test_wrong_quarter_triggers_mirror_failover(self):
        # Both ways are inside Seattle, but only one belongs to this tile.
        sw = next(world.quarter_bounds(world.BOUNDS))
        good = dict(way(), geometry=[{"lon": -122.325, "lat": 47.650},
                                     {"lon": -122.324, "lat": 47.651}])
        wrong = dict(way(2), geometry=[{"lon": -122.295, "lat": 47.665},
                                        {"lon": -122.294, "lat": 47.666}])
        self.assertEqual(world.checked_elements([wrong], "core"), [wrong])
        with patch.object(world, "request", side_effect=[
            {"elements": [wrong]}, {"elements": [good]}
        ]) as provider:
            self.assertEqual(world.run_overpass_query(
                world.core_query(sw), "core tile", bounds=sw), [good])
            self.assertEqual(provider.call_count, 2)

    def test_tile_keeps_crossing_ways_and_boundary_nodes(self):
        sw = next(world.quarter_bounds(world.BOUNDS))
        s, w, n, e = sw
        crossing = dict(way(), geometry=[
            {"lon": w-.001, "lat": (s+n)/2},
            {"lon": e+.001, "lat": (s+n)/2}])
        self.assertEqual(world.checked_elements(
            [crossing], "core tile", bounds=sw), [crossing])
        node = {"type": "node", "id": 7, "lat": n, "lon": e,
                "tags": {"natural": "tree"}}
        self.assertEqual(world.checked_elements(
            [node], "vegetation", bounds=sw), [node])
        self.assertIsNone(world.checked_elements(
            [dict(node, lat=n+.001)], "vegetation", bounds=sw))
        self.assertEqual(world.checked_elements([], "vegetation", bounds=sw), [])

    def test_tile_get_fallback_rejects_wrong_quarter(self):
        sw = next(world.quarter_bounds(world.BOUNDS))
        wrong = {"type": "node", "id": 1, "lat": 47.665, "lon": -122.295,
                 "tags": {"natural": "tree"}}
        good = dict(wrong, id=2, lat=47.650, lon=-122.325)
        with patch.object(world, "request", side_effect=[
            SystemExit("Provider HTTP 405"), SystemExit("Provider HTTP 405"),
            SystemExit("offline"), {"elements": [wrong]}, {"elements": [good]}
        ]) as provider:
            self.assertEqual(world.run_overpass_query(
                world.optional_query("vegetation", sw), "vegetation", bounds=sw), [good])
            self.assertEqual(provider.call_count, 5)


class MapillaryResponseTests(unittest.TestCase):
    def test_valid_rows_preserve_public_creator_and_review_status(self):
        rows = world.mapillary_rows({"data": [
            {"id": "123", "creator": {"id": "7", "username": "photographer",
                                      "unexpected": "not for publication"},
             "computed_geometry": {"type": "Point", "coordinates": [-122.308, 47.655]},
             "computed_compass_angle": 90, "unexpected": "not for publication"},
            {"id": "456"}]})
        self.assertEqual(rows[0]["creator"], {"id": "7", "username": "photographer"})
        self.assertEqual(rows[0]["computed_compass_angle"], 90)
        self.assertNotIn("unexpected", rows[0])
        self.assertEqual(rows[0]["url"], "https://www.mapillary.com/app/?pKey=123")
        self.assertEqual(rows[0]["review"], "unreviewed")
        self.assertNotIn("creator", rows[1])
        self.assertEqual(world.mapillary_rows({"data": []}), [])

    def test_error_envelope_and_invalid_data_fail_without_response_body(self):
        for payload in (None, [], {}, {"data": {}},
                        {"data": [], "error": {"message": "private body"}}):
            with self.subTest(payload=type(payload).__name__):
                with self.assertRaisesRegex(SystemExit, "^Mapillary response missing valid data list$"):
                    world.mapillary_rows(payload)

    def test_invalid_ids_reject_entire_response(self):
        for row in (None, {}, {"id": True}, {"id": "0"}, {"id": "１２３"}, {"id": "1a"}):
            with self.subTest(row=row):
                with self.assertRaisesRegex(SystemExit, "^Mapillary response contains invalid image ID$"):
                    world.mapillary_rows({"data": [{"id": "123"}, row]})

    def test_evidence_requests_creator_and_does_not_overwrite_on_error(self):
        from urllib.parse import parse_qs, urlsplit
        with tempfile.TemporaryDirectory() as tmp:
            path = pathlib.Path(tmp) / "world.json"
            output = pathlib.Path(tmp) / "evidence.json"
            path.write_text(json.dumps({"origin": list(world.ORIGIN), "roads": [{"tags": {"highway": "footway"},
                                                   "points": [[0, 0], [10, 10]]}]}))
            output.write_text("previous evidence")
            with patch.dict(world.os.environ, {"MAPILLARY_TOKEN": "test-token"}):
                with patch.object(world, "request", return_value={"data": [], "error": {}}) as request:
                    with self.assertRaises(SystemExit):
                        world.evidence(path, output, 1)
                    params = parse_qs(urlsplit(request.call_args.args[0]).query)
                    self.assertIn("creator", params["fields"][0].split(","))
                    self.assertNotIn("access_token", params)
                    self.assertEqual(output.read_text(), "previous evidence")
                with patch.object(world, "request", return_value={"data": [{"id": "123",
                         "creator": {"username": "photographer"}}]}):
                    world.evidence(path, output, 1)
                    result = json.loads(output.read_text())
                    self.assertEqual(result["images"][0]["creator"]["username"], "photographer")
                    self.assertEqual(result["world_sha256"], hashlib.sha256(path.read_bytes()).hexdigest())
                    self.assertEqual(result["query_count"], len(result["query_bboxes_lonlat"]))

    def test_photo_query_bounds_clip_and_reject_outside_centers(self):
        south, west, north, east = world.BOUNDS
        x, z = world.xy(west+.0001, south+.0001)
        bbox = world.photo_query_bbox(x, z)
        self.assertEqual(bbox[:2], [west, south])
        self.assertLessEqual(bbox[2], east)
        self.assertLessEqual(bbox[3], north)
        x, z = world.xy(west-.001, south)
        self.assertIsNone(world.photo_query_bbox(x,z))

    def test_foreign_projection_rejected_before_network_or_write(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = pathlib.Path(tmp) / "world.json"
            output = pathlib.Path(tmp) / "evidence.json"
            path.write_text(json.dumps({"origin": [0,0], "roads": []}))
            output.write_text("previous evidence")
            with patch.dict(world.os.environ, {"MAPILLARY_TOKEN": "test-token"}), \
                 patch.object(world, "request") as request:
                with self.assertRaisesRegex(SystemExit, "map origin does not match Seattle"):
                    world.evidence(path, output, 1)
                request.assert_not_called()
            self.assertEqual(output.read_text(), "previous evidence")


if __name__ == "__main__":
    unittest.main()
