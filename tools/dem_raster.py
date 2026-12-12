"""Validate the actual USGS GeoTIFF before converting its Seattle grid."""
import math
import numpy as np
from rasterio.fill import fillnodata


def validate_georeference(bounds, origin):
    """Match the browser terrain contract before requesting or decoding a DEM."""
    for values, count in ((bounds, 4), (origin, 2)):
        if (not isinstance(values, (list, tuple)) or len(values) != count
                or any(type(v) not in (int, float) or not -180 <= v <= 180 for v in values)):
            raise RuntimeError('Invalid Seattle terrain georeference')
    south, west, north, east = bounds
    lon, lat = origin
    if not (-90 <= south < lat < north <= 90 and -180 <= west < lon < east <= 180):
        raise RuntimeError('Invalid Seattle terrain bounds')


def read_dem(ds, bounds, origin, expected_size):
    validate_georeference(bounds, origin)
    south, west, north, east = bounds
    lon0, lat0 = origin
    sx = 111320 * math.cos(math.radians(lat0))
    sz = 110574
    tr = ds.transform
    if ds.crs is None or ds.crs.to_epsg() != 4326:
        raise RuntimeError('3DEP export must have EPSG:4326 horizontal CRS')
    if (ds.width < 2 or ds.height < 2 or not all(map(math.isfinite, tuple(tr)[:6]))
            or tr.a <= 0 or tr.e >= 0 or tr.b != 0 or tr.d != 0):
        raise RuntimeError('3DEP export must be an unrotated north-up grid')
    # A valid affine and extent alone do not guarantee the requested spacing.
    # Reject silently downsampled or transposed service responses.
    if (ds.width, ds.height) != tuple(expected_size):
        raise RuntimeError(f'3DEP export dimensions {(ds.width, ds.height)} do not match requested {tuple(expected_size)}')
    if ds.count != 1:
        raise RuntimeError('3DEP export must contain exactly one elevation band')
    actual = ds.bounds
    offsets = [(actual.left-west)*sx, (actual.right-east)*sx,
               (actual.bottom-south)*sz, (actual.top-north)*sz]
    # Leave room for the existing runtime's 0.3 m tolerance after rounding.
    if max(map(abs, offsets)) >= .20:
        raise RuntimeError('3DEP export extent does not match requested Seattle bounds')
    # Like the SNU/KAIST Terrarium decoders (tools/build_campus.py),
    # convert stored samples to physical metres before terrain validation.
    # Unlike Terrarium, GeoTIFF may declare a band scale and offset.
    scale, offset = ds.scales[0], ds.offsets[0]
    unit = ds.units[0]
    if not math.isfinite(scale) or scale <= 0 or not math.isfinite(offset):
        raise RuntimeError('Invalid 3DEP elevation band scale or offset')
    if unit and unit.strip().lower() not in ('m', 'meter', 'meters', 'metre', 'metres'):
        raise RuntimeError('3DEP elevation band must use metres')
    raw = ds.read(1)
    # Like the upstream Terrarium decoders, accept only real scalar heights.
    # NumPy would otherwise silently discard the imaginary component of a
    # malformed complex GeoTIFF when converting it to physical metres.
    if raw.dtype.kind not in ('i', 'u', 'f'):
        raise RuntimeError('3DEP elevation band must contain real numeric samples')
    # Only an explicit source mask or declared noData sentinel marks a hole.
    # Unmarked NaN/Inf must reach the physical range check below.
    valid = ds.read_masks(1) != 0
    if ds.nodata is not None:
        if np.isnan(ds.nodata):
            valid &= ~np.isnan(raw)
        else:
            valid &= raw != ds.nodata
    with np.errstate(over='ignore', invalid='ignore'):
        decoded = raw.astype('float64') * scale + offset
    # A source-valid sample is not a noData hole just because decoding
    # produces an implausible height. Reject it before interpolation.
    if np.any(valid & (~np.isfinite(decoded) | (decoded < -100) | (decoded > 300))):
        raise RuntimeError('3DEP has implausible Seattle elevation in source-valid cells')
    arr = decoded
    arr[~valid] = np.nan
    coverage = float(valid.mean())
    if coverage < .90:
        raise RuntimeError(f'3DEP valid coverage too low: {coverage:.1%}')
    missing = int(arr.size - np.count_nonzero(valid))
    if missing:
        # Mark every invalid cell explicitly, even masked plausible values, so
        # a hole beyond the interpolation radius cannot silently survive.
        # GDAL's fill operates in float32. Use it only for missing cells;
        # retain original decoded samples at float64 precision.
        filled = fillnodata(arr.astype('float32'), mask=valid.astype('uint8'),
                            max_search_distance=32, smoothing_iterations=1)
        arr[~valid] = filled[~valid]
    if not np.isfinite(arr).all() or np.any((arr < -100) | (arr > 300)):
        raise RuntimeError('3DEP has unresolved noData or implausible Seattle elevation')
    # SNU/KAIST tools/build_campus.py serialize rounded Python floats.
    # Round once in float64 after decoding; avoid float32 half-centimetre
    # boundary errors and representation tails in the JSON output.
    heights = np.round(arr, 2).ravel().tolist()
    grid = {'x': round((tr.c+tr.a*.5-lon0)*sx, 3),
            'z': round((lat0-(tr.f+tr.e*.5))*sz, 3),
            'dx': round(tr.a*sx, 4), 'dz': round(-tr.e*sz, 4),
            'nx': ds.width, 'nz': ds.height,
            'heights': heights,
            'resolution': 'USGS 3DEP source, ~4 m output grid', 'verticalDatum': 'NAVD88'}
    # Check the serialized pixel centers too, not just the raw affine.
    edges = [grid['x']-grid['dx']/2-(west-lon0)*sx,
             grid['x']+(grid['nx']-.5)*grid['dx']-(east-lon0)*sx,
             grid['z']-grid['dz']/2-(lat0-north)*sz,
             grid['z']+(grid['nz']-.5)*grid['dz']-(lat0-south)*sz]
    if max(map(abs, edges)) >= .30:
        raise RuntimeError('Rounded 3DEP grid exceeds runtime extent tolerance')
    provenance = {'horizontalCRS': 'EPSG:4326', 'affine': list(tr)[:6],
                  'bounds': list(actual), 'requestedSize': list(expected_size),
                  'actualSize': [ds.width, ds.height], 'rowOrder': 'north-to-south, west-to-east',
                  'sourceNoData': str(ds.nodata) if ds.nodata is not None else None,
                  'sourceBandScale': scale, 'sourceBandOffset': offset, 'sourceBandUnit': unit,
                  'originalValidFraction': coverage, 'interpolatedCells': missing,
                  'interpolationSearchPixels': 32}
    return {'grid': grid, 'demRaster': provenance}, float(arr.min()), float(arr.max()), coverage
