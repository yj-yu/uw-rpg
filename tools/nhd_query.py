"""Fetch complete ArcGIS NHD feature sets, without trusting a single capped page."""


from http.client import IncompleteRead
from json import JSONDecodeError
from time import sleep
from urllib.error import HTTPError, URLError


def _request_attempt(request, params):
    """Share the existing attempt budget with transient transport failures."""
    try:
        response = request(params)
    except HTTPError as exc:
        if exc.code != 408 and not 500 <= exc.code < 600:
            raise RuntimeError(f'NHD request rejected (HTTP {exc.code})') from None
        return None, f'HTTP {exc.code}'
    except (URLError, TimeoutError, ConnectionError, IncompleteRead, JSONDecodeError) as exc:
        # Do not log URLs, bodies or exception messages.
        return None, type(exc).__name__
    # ArcGIS can return an error envelope with HTTP 200. Use the same
    # retry budget, and never propagate server messages or details.
    if isinstance(response, dict) and 'error' in response:
        error = response['error']
        code = error.get('code') if isinstance(error, dict) else None
        if type(code) is not int or not 100 <= code <= 599:
            raise RuntimeError('NHD service returned an unclassified error')
        if code == 408 or 500 <= code < 600:
            return None, f'ArcGIS {code}'
        raise RuntimeError(f'NHD request rejected (ArcGIS {code})')
    return response, None


def _index_problem(index):
    if not isinstance(index, dict):
        return 'not an object'
    if index.get('exceededTransferLimit'):
        return 'transfer limit exceeded'
    ids = index.get('objectIds')
    field = index.get('objectIdFieldName')
    if not isinstance(ids, list):
        return 'missing or non-list objectIds'
    if not isinstance(field, str) or not field.strip():
        return 'missing object ID field name'
    if any(type(i) is not int for i in ids):
        return 'non-integer object ID'
    if len(set(ids)) != len(ids):
        return 'duplicate object IDs'
    return None


def _validated_page(page, batch, field):
    if not isinstance(page, dict):
        raise RuntimeError('Invalid or truncated NHD feature page')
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
    return [received[oid] for oid in batch]


def query_features(request, where, bounds, batch_size=200):
    south, west, north, east = bounds
    filters = {'where': where, 'geometry': f'{west},{south},{east},{north}',
               'geometryType': 'esriGeometryEnvelope', 'inSR': 4326,
               'spatialRel': 'esriSpatialRelIntersects'}
    if not 1 <= batch_size <= 200:
        raise ValueError('NHD batch size must be 1..200')
    # Like KAIST tools/fetch_osm.py, retry before accepting source data.
    # ArcGIS-specific: never substitute an empty index for a malformed response.
    for attempt in range(3):
        index, problem = _request_attempt(request, {**filters, 'f': 'json', 'returnIdsOnly': 'true'})
        problem = problem or _index_problem(index)
        if problem is None:
            break
        if attempt == 2:
            raise RuntimeError(f'Invalid NHD object ID index after 3 attempts: {problem}')
        sleep(attempt + 1)
    ids = sorted(index['objectIds'])
    field = index['objectIdFieldName']
    features = []
    for start in range(0, len(ids), batch_size):
        batch = ids[start:start + batch_size]
        params = {'f': 'geojson', 'objectIds': ','.join(map(str, batch)),
                  'where': where, 'outSR': 4326, 'outFields': '*',
                  'returnGeometry': 'true', 'returnZ': 'true',
                  'geometryPrecision': 7}
        # Retry the exact batch; only append a fully validated response once.
        # Same bounded retry principle as SNU/KAIST tools/fetch_osm.py.
        for attempt in range(3):
            page, problem = _request_attempt(request, params)
            try:
                if problem:
                    raise RuntimeError(f'NHD feature page request failed: {problem}')
                validated = _validated_page(page, batch, field)
            except RuntimeError:
                if attempt == 2:
                    raise
                sleep(attempt + 1)
            else:
                features.extend(validated)
                break
    return features, {'objectIdField': field, 'matchedFeatures': len(ids),
                      'retrievedFeatures': len(features), 'batchSize': batch_size}
