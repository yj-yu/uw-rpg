import unittest
from nhd_query import query_features


class NHDQueryTest(unittest.TestCase):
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

    def test_duplicate_index(self):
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


if __name__ == '__main__':
    unittest.main()
