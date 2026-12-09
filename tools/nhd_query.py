"""Fetch complete ArcGIS NHD feature sets, without trusting a single capped page."""


def query_features(request, where, bounds, batch_size=200):
    south, west, north, east = bounds
    filters = {'where': where, 'geometry': f'{west},{south},{east},{north}',
               'geometryType': 'esriGeometryEnvelope', 'inSR': 4326,
               'spatialRel': 'esriSpatialRelIntersects'}
    index = request({**filters, 'f': 'json', 'returnIdsOnly': 'true'})
    ids = index.get('objectIds')
    field = index.get('objectIdFieldName')
    if (index.get('exceededTransferLimit') or not isinstance(ids, list)
            or not isinstance(field, str) or not field
            or any(type(i) is not int for i in ids) or len(set(ids)) != len(ids)):
        raise RuntimeError('Invalid NHD object ID index')
    if not 1 <= batch_size <= 200:
        raise ValueError('NHD batch size must be 1..200')
    ids.sort()
    features = []
    for start in range(0, len(ids), batch_size):
        batch = ids[start:start + batch_size]
        page = request({'f': 'geojson', 'objectIds': ','.join(map(str, batch)),
                        'where': where, 'outSR': 4326, 'outFields': '*',
                        'returnGeometry': 'true', 'returnZ': 'true',
                        'geometryPrecision': 7})
        rows = page.get('features')
        if (page.get('exceededTransferLimit') or page.get('type') != 'FeatureCollection'
                or not isinstance(rows, list)):
            raise RuntimeError('Invalid or truncated NHD feature page')
        received = {}
        for row in rows:
            if not isinstance(row, dict) or row.get('type') != 'Feature':
                raise RuntimeError('Invalid NHD feature record')
            props = row.get('properties')
            if props is None:
                props = {}
            if not isinstance(props, dict):
                raise RuntimeError('Invalid NHD feature properties')
            oid = props.get(field, row.get('id'))
            if field in props and 'id' in row and (type(row['id']) is not int or row['id'] != oid):
                raise RuntimeError('Conflicting NHD feature IDs')
            if type(oid) is not int or oid not in batch or oid in received:
                raise RuntimeError('Unexpected or duplicate NHD feature ID')
            if not row.get('geometry'):
                raise RuntimeError('Missing NHD feature geometry')
            received[oid] = row
        if set(received) != set(batch):
            raise RuntimeError('Incomplete NHD feature page')
        features.extend(received[oid] for oid in batch)
    return features, {'objectIdField': field, 'matchedFeatures': len(ids),
                      'retrievedFeatures': len(features), 'batchSize': batch_size}
