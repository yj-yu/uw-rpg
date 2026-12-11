import json
import unittest
from nhd_query import query_features
from import_terrain import geometry_parts, source_geometry, hydrography, nhd_source, geo_query
from datetime import datetime, timezone
from unittest.mock import patch, Mock
from urllib.error import HTTPError, URLError
from http.client import IncompleteRead
from json import JSONDecodeError
from shapely.geometry import box, Polygon, LineString, MultiLineString, GeometryCollection, Point, mapping, MultiPolygon


class NHDQueryTest(unittest.TestCase):
    def setUp(self):
        sleeper = patch('nhd_query.sleep')
        sleeper.start()
        self.addCleanup(sleeper.stop)

    def run_query(self, ids, mutate=lambda p: p, batch_size=2):
        calls = []

        def request(params):
            calls.append(params)
            if params.get('returnIdsOnly'):
                return {'objectIds': ids, 'objectIdFieldName': 'OBJECTID'}
            rows = [{'type': 'Feature', 'properties': {'OBJECTID': i},
                     'geometry': {'type': 'Point', 'coordinates': [-122.3, 47.65]}}
                    for i in reversed(list(map(int, params['objectIds'].split(','))))]
            return mutate({'type': 'FeatureCollection', 'features': rows})

        result = query_features(request, 'FType IN (390,493)',
                                (47.64, -122.33, 47.67, -122.29), batch_size)
        return result, calls

    def test_multiple_batches_and_order(self):
        (rows, meta), calls = self.run_query([5, 3, 4, 1, 2])
        self.assertEqual([r['properties']['OBJECTID'] for r in rows], [1, 2, 3, 4, 5])
        self.assertEqual(meta['retrievedFeatures'], 5)
        self.assertEqual(meta['matchedFeatures'], 5)
        self.assertEqual([p['objectIds'] for p in calls[1:]], ['1,2', '3,4', '5'])
        self.assertEqual(calls[0]['geometry'], '-122.33,47.64,-122.29,47.67')
        self.assertTrue(all(p['outSR'] == 4326 for p in calls[1:]))

    def test_empty(self):
        (rows, meta), calls = self.run_query([])
        self.assertEqual((rows, meta['matchedFeatures'], len(calls)), ([], 0, 1))

    @patch('nhd_query.sleep')
    def test_duplicate_index(self, sleep):
        with self.assertRaisesRegex(RuntimeError, 'index'):
            self.run_query([1, 1])

    def test_missing_page_feature(self):
        with self.assertRaisesRegex(RuntimeError, 'Incomplete'):
            self.run_query([1, 2], lambda p: {**p, 'features': p['features'][:1]})

    def test_truncated(self):
        with self.assertRaisesRegex(RuntimeError, 'truncated'):
            self.run_query([1], lambda p: {**p, 'exceededTransferLimit': True})

    def test_duplicate_page_feature(self):
        with self.assertRaisesRegex(RuntimeError, 'duplicate'):
            self.run_query([1, 2], lambda p: {**p, 'features': [p['features'][0]] * 2})

    def test_missing_geometry(self):
        with self.assertRaisesRegex(RuntimeError, 'geometry'):
            self.run_query([1], lambda p: {**p, 'features': [{**p['features'][0], 'geometry': None}]})

    def test_unexpected_id(self):
        with self.assertRaisesRegex(RuntimeError, 'Unexpected'):
            self.run_query([1], lambda p: {**p, 'features': [{**p['features'][0], 'properties': {'OBJECTID': 9}}]})

    def test_geojson_top_level_id(self):
        (rows, meta), _ = self.run_query([1], lambda p: {**p, 'features': [{**p['features'][0], 'properties': {}, 'id': 1}]})
        self.assertEqual((rows[0]['id'], meta['retrievedFeatures']), (1, 1))


    def test_conflicting_geojson_ids(self):
        for bad_id in (2, True, '1', None):
            with self.subTest(bad_id=bad_id), self.assertRaisesRegex(RuntimeError, 'Conflicting'):
                self.run_query([1], lambda p: {**p, 'features': [{**p['features'][0], 'id': bad_id}]})

    def test_agreeing_geojson_ids(self):
        (rows, meta), _ = self.run_query([1], lambda p: {**p, 'features': [{**p['features'][0], 'id': 1}]})
        self.assertEqual((rows[0]['id'], meta['retrievedFeatures']), (1, 1))

    def test_invalid_feature_record(self):
        for bad in (None, {'type': 'Point'}):
            with self.subTest(bad=bad), self.assertRaisesRegex(RuntimeError, 'feature record'):
                self.run_query([1], lambda p: {**p, 'features': [bad]})

    def test_invalid_properties(self):
        with self.assertRaisesRegex(RuntimeError, 'feature properties'):
            self.run_query([1], lambda p: {**p, 'features': [{**p['features'][0], 'properties': [], 'id': 1}]})


class PageRetryTest(unittest.TestCase):
    def setUp(self):
        self.index = {'objectIds': [3, 2, 1], 'objectIdFieldName': 'OID'}

    def page(self, *ids):
        return {'type': 'FeatureCollection', 'features': [
            {'type': 'Feature', 'properties': {'OID': i},
             'geometry': {'type': 'Point', 'coordinates': [-122.3, 47.65]}}
            for i in ids]}

    def query(self, request):
        return query_features(request, 'FType IN (390,493)',
                              (47.64, -122.33, 47.67, -122.29), batch_size=2)

    @patch('nhd_query.sleep')
    def test_retry_exact_batch_without_partial_rows(self, sleep):
        request = Mock(side_effect=[self.index, self.page(1), None,
                                    self.page(2, 1), self.page(3)])
        rows, meta = self.query(request)
        self.assertEqual([r['properties']['OID'] for r in rows], [1, 2, 3])
        self.assertEqual(meta['retrievedFeatures'], 3)
        self.assertEqual(meta['matchedFeatures'], 3)
        calls = [c.args[0] for c in request.call_args_list]
        self.assertEqual(calls[1], calls[2])
        self.assertEqual(calls[2], calls[3])
        self.assertEqual(calls[4]['objectIds'], '3')
        self.assertEqual([c.args[0] for c in sleep.call_args_list], [1, 2])

    @patch('nhd_query.sleep')
    def test_persistent_partial_batch_fails_closed(self, sleep):
        request = Mock(side_effect=[self.index, self.page(2, 1),
                                    self.page(), self.page(), self.page()])
        with self.assertRaisesRegex(RuntimeError, 'Incomplete'):
            self.query(request)
        self.assertEqual(request.call_count, 5)
        self.assertEqual([c.args[0]['objectIds'] for c in request.call_args_list[2:]],
                         ['3', '3', '3'])
        self.assertEqual(sleep.call_count, 2)

    @patch('nhd_query.sleep')
    def test_valid_pages_do_not_sleep(self, sleep):
        request = Mock(side_effect=[self.index, self.page(2, 1), self.page(3)])
        rows, _ = self.query(request)
        self.assertEqual(len(rows), 3)
        sleep.assert_not_called()


class IndexTest(unittest.TestCase):
    def query(self, request):
        return query_features(request, 'FType IN (390,493)', (47.64, -122.33, 47.67, -122.29))

    @patch('nhd_query.sleep')
    def test_recovers(self, sleep):
        valid = {'objectIds': [17], 'objectIdFieldName': 'OID'}
        row = {'type': 'Feature', 'properties': {'OID': 17}, 'geometry': {'type': 'Point', 'coordinates': [-122.3, 47.65]}}
        request = Mock(side_effect=[{'objectIds': None}, valid, {'type': 'FeatureCollection', 'features': [row]}])
        rows, meta = self.query(request)
        self.assertEqual(rows, [row])
        self.assertEqual(meta['matchedFeatures'], 1)
        self.assertEqual(request.call_args_list[0], request.call_args_list[1])
        self.assertEqual(request.call_args_list[2].args[0]['objectIds'], '17')
        sleep.assert_called_once_with(1)

    @patch('nhd_query.sleep')
    def test_rejects_persistent_bad_indexes(self, sleep):
        for bad, reason in [(None, 'not an object'), ({'objectIds': None}, 'non-list'),
                            ({'objectIds': [], 'objectIdFieldName': ' '}, 'field name'),
                            ({'objectIds': [True], 'objectIdFieldName': 'OID'}, 'non-integer'),
                            ({'objectIds': [1, 1], 'objectIdFieldName': 'OID'}, 'duplicate'),
                            ({'objectIds': [1], 'objectIdFieldName': 'OID', 'exceededTransferLimit': True}, 'transfer limit')]:
            with self.subTest(reason=reason):
                request = Mock(return_value=bad)
                sleep.reset_mock()
                with self.assertRaisesRegex(RuntimeError, 'after 3 attempts: .*' + reason):
                    self.query(request)
                self.assertEqual(request.call_count, 3)
                self.assertEqual([c.args[0] for c in sleep.call_args_list], [1, 2])
                self.assertTrue(all(c.args[0].get('returnIdsOnly') == 'true' for c in request.call_args_list))

    @patch('nhd_query.sleep')
    def test_valid_empty_index_is_not_retried(self, sleep):
        request = Mock(return_value={'objectIds': [], 'objectIdFieldName': 'OID'})
        rows, meta = self.query(request)
        self.assertEqual((rows, meta['matchedFeatures']), ([], 0))
        self.assertEqual(request.call_count, 1)
        sleep.assert_not_called()


class NHDGeometryPartsTest(unittest.TestCase):
    def test_polygon_clip(self):
        from shapely.geometry import MultiPolygon
        clip = box(0, 0, 4, 4)
        source = MultiPolygon([box(1, 1, 2, 2), box(4, 1, 5, 2)])
        result = source.intersection(clip)
        self.assertEqual(result.geom_type, 'GeometryCollection')
        self.assertEqual(sum(p.area for p in geometry_parts(result, 'Polygon')), 1)

    def test_line_clip(self):
        clip = box(0, 0, 4, 4)
        source = MultiLineString([[(1, 1), (2, 2)], [(4, 4), (5, 5)]])
        result = source.intersection(clip)
        self.assertEqual(result.geom_type, 'GeometryCollection')
        self.assertEqual(len(list(geometry_parts(result, 'LineString'))), 1)

    def test_nested_and_empty(self):
        line = LineString([(0, 0), (1, 1)])
        mixed = GeometryCollection([GeometryCollection([line, Point(2, 2)]), Polygon()])
        self.assertEqual(list(geometry_parts(mixed, 'LineString')), [line])
        self.assertEqual(list(geometry_parts(mixed, 'Polygon')), [])


class NHDSourceGeometryTest(unittest.TestCase):
    def test_wrong_dimension(self):
        with self.assertRaisesRegex(RuntimeError, 'source Polygon'):
            source_geometry({'geometry': mapping(LineString([(0, 0), (1, 1)]))}, 'Polygon')

    def test_empty_geometry(self):
        with self.assertRaisesRegex(RuntimeError, 'source Polygon'):
            source_geometry({'geometry': {'type': 'Polygon', 'coordinates': []}}, 'Polygon')

    def test_nonfinite_line(self):
        with self.assertRaisesRegex(RuntimeError, 'Non-finite'):
            source_geometry({'geometry': {'type': 'LineString', 'coordinates': [[0, 0], [1, float('nan')], [2, 2]]}}, 'LineString')

    def test_non_geographic_coordinates(self):
        for coords in ([(-122.31, 47.65), (47.65, -122.31)],
                       [(-122.31, 47.65), (550000, 5280000)]):
            with self.subTest(coords=coords), self.assertRaisesRegex(RuntimeError, 'EPSG:4326'):
                source_geometry({'geometry': mapping(LineString(coords))}, 'LineString')

    def test_displaced_source_record(self):
        clip=box(-122.33,47.64,-122.29,47.67)
        for geom, kind in [(box(-123,47.64,-122.9,47.67), 'Polygon'),
                           (LineString([(-122.5,47.6),(-122.4,47.7)]), 'LineString')]:
            with self.subTest(kind=kind), self.assertRaisesRegex(RuntimeError, 'query bounds'):
                source_geometry({'geometry':mapping(geom)}, kind, clip)

    def test_boundary_and_crossing_records(self):
        clip=box(-122.33,47.64,-122.29,47.67)
        for geom, kind in [(box(-122.34,47.65,-122.32,47.66), 'Polygon'),
                           (LineString([(-122.34,47.65),(-122.28,47.65)]), 'LineString'),
                           (LineString([(-122.34,47.65),(-122.33000005,47.65)]), 'LineString')]:
            with self.subTest(kind=kind):
                self.assertTrue(source_geometry({'geometry':mapping(geom)}, kind, clip).equals(geom))

    def test_degenerate_line(self):
        with self.assertRaisesRegex(RuntimeError, 'Unusable'):
            source_geometry({'geometry': mapping(LineString([(0, 0), (0, 0)]))}, 'LineString')

    def test_valid_multipart(self):
        geom=MultiPolygon([box(0, 0, 1, 1), box(2, 2, 3, 3)])
        self.assertTrue(source_geometry({'geometry': mapping(geom)}, 'Polygon').equals(geom))

    def test_repairable_polygon(self):
        geom=Polygon([(0, 0), (2, 2), (2, 0), (0, 2), (0, 0)])
        self.assertFalse(geom.is_valid)
        self.assertTrue(source_geometry({'geometry': mapping(geom)}, 'Polygon').is_valid)


class NHDProvenanceTest(unittest.TestCase):
    def test_clipped_parts_retain_source_identity(self):
        world={'bounds': [47.64,-122.33,47.67,-122.29], 'origin': [-122.31,47.655]}
        water=MultiPolygon([box(-122.329,47.641,-122.325,47.645),
                            box(-122.30,47.65,-122.28,47.66)])
        flow=MultiLineString([[(-122.34,47.65),(-122.32,47.65)],
                              [(-122.31,47.66),(-122.28,47.66)]])
        meta={'objectIdField':'OID','matchedFeatures':1,'retrievedFeatures':1,'batchSize':200}
        responses=[([{'geometry':mapping(water),'properties':{'OID':17,'FType':390}}],meta),
                   ([{'geometry':mapping(flow),'id':23,'properties':{'FType':460}}],meta)]
        with patch('import_terrain.geo_query', side_effect=responses):
            polygons, lines, provenance=hydrography(world, datetime(2026,12,9,tzinfo=timezone.utc))
        self.assertEqual(len(polygons),2)
        self.assertEqual(len(lines),2)
        self.assertTrue(all(p['source']=={'layer':49,'objectIdField':'OID','objectId':17} for p in polygons))
        self.assertTrue(all(p['source']=={'layer':48,'objectIdField':'OID','objectId':23} for p in lines))
        for layer in ('49','48'):
            self.assertEqual(provenance[layer]['matchedFeatures'],1)
            self.assertEqual(provenance[layer]['renderedParts'],2)

    def test_hydrography_rejects_wrong_or_missing_feature_types(self):
        world={'bounds': [47.64,-122.33,47.67,-122.29], 'origin': [-122.31,47.655]}
        water={'geometry':mapping(box(-122.329,47.641,-122.325,47.645)),
               'properties':{'OID':17,'FType':390}}
        flow={'geometry':mapping(LineString([(-122.32,47.65),(-122.30,47.65)])),
              'properties':{'OID':23,'FType':460}}
        meta={'objectIdField':'OID','matchedFeatures':1,'retrievedFeatures':1,'batchSize':200}
        for layer, bad in [(49,460),(49,None),(49,'390'),(48,390),(48,None),(48,True)]:
            with self.subTest(layer=layer,bad=bad):
                rows=[dict(water),dict(flow)]
                index=0 if layer==49 else 1
                rows[index]['properties']={**rows[index]['properties'],'FType':bad}
                with patch('import_terrain.geo_query', side_effect=[([r],meta) for r in rows]):
                    with self.assertRaisesRegex(RuntimeError, f'NHD layer {layer}.*FType'):
                        hydrography(world, datetime(2026,12,9,tzinfo=timezone.utc))

    def test_hydrography_preserves_allowed_feature_types(self):
        world={'bounds': [47.64,-122.33,47.67,-122.29], 'origin': [-122.31,47.655]}
        meta={'objectIdField':'OID','matchedFeatures':2,'retrievedFeatures':2,'batchSize':200}
        water=[{'geometry':mapping(box(-122.329,47.641,-122.325,47.645)),
                'properties':{'OID':i,'FType':t}} for i,t in enumerate((390,493),1)]
        flow=[{'geometry':mapping(LineString([(-122.32,47.65),(-122.30,47.65)])),
               'properties':{'OID':i,'FType':t}} for i,t in enumerate((460,336),3)]
        with patch('import_terrain.geo_query', side_effect=[(water,meta),(flow,meta)]):
            polygons, lines, _=hydrography(world, datetime(2026,12,9,tzinfo=timezone.utc))
        self.assertEqual([p['ftype'] for p in polygons],[390,493])
        self.assertEqual([p['ftype'] for p in lines],[460,336])
        self.assertEqual([p['name'] for p in lines],['Stream','Canal'])

    def test_missing_verified_identity(self):
        with self.assertRaisesRegex(RuntimeError, 'verified NHD object ID'):
            nhd_source({'properties':{}}, 49, {'objectIdField':'OID'})


class TransportRetryTest(unittest.TestCase):
    index = {'objectIds': [1, 2], 'objectIdFieldName': 'OID'}
    page = {'type': 'FeatureCollection', 'features': [
        {'type': 'Feature', 'properties': {'OID': i},
         'geometry': {'type': 'Point', 'coordinates': [-122.3, 47.65]}}
        for i in (1, 2)]}

    def query(self, request):
        return query_features(request, 'FType IN (390,493)',
                              (47.64, -122.33, 47.67, -122.29))

    @patch('nhd_query.sleep')
    def test_index_and_page_transport_recovery(self, sleep):
        request = Mock(side_effect=[URLError('private detail'), self.index,
                                    IncompleteRead(b'partial'),
                                    JSONDecodeError('bad JSON', 'private body', 0), self.page])
        rows, meta = self.query(request)
        self.assertEqual(rows, self.page['features'])
        self.assertEqual(meta['retrievedFeatures'], 2)
        calls = [c.args[0] for c in request.call_args_list]
        self.assertEqual(calls[0], calls[1])
        self.assertEqual(calls[2], calls[3])
        self.assertEqual(calls[3], calls[4])
        self.assertEqual([c.args[0] for c in sleep.call_args_list], [1, 1, 2])

    @patch('nhd_query.sleep')
    def test_mixed_failures_share_budget(self, sleep):
        error = HTTPError('https://example.invalid/private', 502, 'private detail', {}, None)
        request = Mock(side_effect=[self.index, error,
                                    {'type': 'FeatureCollection', 'features': []},
                                    TimeoutError('private detail')])
        with self.assertRaisesRegex(RuntimeError, '^NHD feature page request failed: TimeoutError$'):
            self.query(request)
        self.assertEqual(request.call_count, 4)
        self.assertEqual(sleep.call_count, 2)

    @patch('nhd_query.sleep')
    def test_permanent_http_failure_is_not_retried(self, sleep):
        for status in (403, 429):
            with self.subTest(status=status):
                request = Mock(side_effect=HTTPError('https://example.invalid/private', status,
                                                     'private detail', {}, None))
                with self.assertRaisesRegex(RuntimeError, f'^NHD request rejected \\(HTTP {status}\\)$'):
                    self.query(request)
                request.assert_called_once()
                sleep.assert_not_called()

    @patch('nhd_query.sleep')
    def test_persistent_index_transport_failure(self, sleep):
        request = Mock(side_effect=ConnectionResetError('private detail'))
        with self.assertRaisesRegex(RuntimeError, '^Invalid NHD object ID index after 3 attempts: ConnectionResetError$'):
            self.query(request)
        self.assertEqual(request.call_count, 3)
        self.assertEqual(sleep.call_count, 2)


class ArcGISEnvelopeTest(unittest.TestCase):
    index = {'objectIds': [1], 'objectIdFieldName': 'OID'}
    page = {'type': 'FeatureCollection', 'features': [
        {'type': 'Feature', 'properties': {'OID': 1},
         'geometry': {'type': 'Point', 'coordinates': [-122.3, 47.65]}}]}

    def query(self):
        return geo_query(49, 'FType IN (390,493)',
                         (47.64, -122.33, 47.67, -122.29))

    @staticmethod
    def encoded(*responses):
        return [json.dumps(response).encode('utf-8') for response in responses]

    @patch('nhd_query.sleep')
    @patch('import_terrain.fetch')
    def test_retry_real_adapter_error_envelopes(self, fetch, sleep):
        fetch.side_effect = self.encoded(
            {'error': {'code': 503, 'message': 'private detail'}}, self.index,
            {'error': {'code': 408, 'details': ['private detail']}}, self.page)
        rows, meta = self.query()
        self.assertEqual(rows, self.page['features'])
        self.assertEqual(meta['retrievedFeatures'], 1)
        self.assertEqual(fetch.call_args_list[0], fetch.call_args_list[1])
        self.assertEqual(fetch.call_args_list[2], fetch.call_args_list[3])
        self.assertEqual(sleep.call_count, 2)

    @patch('nhd_query.sleep')
    @patch('import_terrain.fetch')
    def test_rejected_and_unclassified_errors_do_not_retry(self, fetch, sleep):
        for error, expected in [
                ({'code': 429}, 'NHD request rejected (ArcGIS 429)'),
                ({'code': 403}, 'NHD request rejected (ArcGIS 403)'),
                ({'code': '503'}, 'NHD service returned an unclassified error'),
                ('private detail', 'NHD service returned an unclassified error')]:
            with self.subTest(error=error):
                fetch.reset_mock()
                fetch.side_effect = self.encoded({'error': error})
                with self.assertRaises(RuntimeError) as raised:
                    self.query()
                self.assertEqual(str(raised.exception), expected)
                fetch.assert_called_once()
                sleep.assert_not_called()

    @patch('nhd_query.sleep')
    @patch('import_terrain.fetch')
    def test_retry_budget_and_sanitized_error(self, fetch, sleep):
        error = {'error': {'code': 500, 'details': ['private detail']}}
        fetch.side_effect = self.encoded(self.index, error, [], error)
        with self.assertRaises(RuntimeError) as raised:
            self.query()
        self.assertEqual(str(raised.exception),
                         'NHD feature page request failed: ArcGIS 500')
        self.assertEqual(fetch.call_count, 4)
        self.assertEqual(sleep.call_count, 2)


if __name__ == '__main__':
    unittest.main()
