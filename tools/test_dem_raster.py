"""Offline GeoTIFF regression tests; no USGS requests or production writes."""
import unittest
import json
import numpy as np
from rasterio.io import MemoryFile
from rasterio.transform import from_bounds, Affine
from dem_raster import read_dem, validate_georeference

BOUNDS = (47.64, -122.33, 47.67, -122.29)
ORIGIN = (-122.31, 47.655)
S, W, N, E = BOUNDS


def sample(a, transform=None, crs='EPSG:4326', mask=None, nodata=-9999, expected_size=None, bands=1, scale=1, offset=0, unit=None):
    h, w = a.shape
    tr = transform if transform is not None else from_bounds(W, S, E, N, w, h)
    with MemoryFile() as mem:
        with mem.open(driver='GTiff', width=w, height=h, count=bands, dtype='float32',
                      transform=tr, crs=crs, nodata=nodata) as ds:
            ds.write(a.astype('float32'), 1)
            ds.scales = (scale,) * bands
            ds.offsets = (offset,) * bands
            if unit is not None:
                ds.set_band_unit(1, unit)
            if mask is not None:
                ds.write_mask(mask.astype('uint8') * 255)
            return read_dem(ds, BOUNDS, ORIGIN, (w, h) if expected_size is None else expected_size)


class DEMTest(unittest.TestCase):
    def setUp(self):
        self.a = np.arange(100, dtype='float32').reshape(10, 10)
        self.tr = from_bounds(W, S, E, N, 10, 10)

    def test_orientation_and_metadata(self):
        data, lo, hi, coverage = sample(self.a)
        g = data['grid']
        self.assertEqual(g['heights'], self.a.ravel().tolist())
        self.assertGreater(g['dx'], 0)
        self.assertGreater(g['dz'], 0)
        self.assertEqual((lo, hi, coverage), (0, 99, 1))
        self.assertEqual(data['demRaster']['affine'], list(self.tr)[:6])
        self.assertEqual(data['demRaster']['interpolatedCells'], 0)
        self.assertEqual(data['demRaster']['requestedSize'], [10, 10])
        self.assertEqual(data['demRaster']['actualSize'], [10, 10])

    def test_height_json_centimetres_without_float32_tails(self):
        a = np.full((10, 10), 20.123, dtype='float32')
        a[0, :3] = [-1.237, 4.881, 94.433]
        a[5, 5] = -9999
        data, _, _, coverage = sample(a)
        heights = json.loads(json.dumps(data['grid']['heights']))
        self.assertEqual(heights[:3], [-1.24, 4.88, 94.43])
        self.assertEqual(heights[55], 20.12)
        self.assertTrue(all(h == round(h, 2) for h in heights))
        self.assertAlmostEqual(coverage, .99)

    def test_downsampled_same_extent(self):
        with self.assertRaisesRegex(RuntimeError, 'dimensions'):
            sample(self.a, expected_size=(20, 20))

    def test_transposed_size_same_extent(self):
        a = np.full((8, 12), 20, dtype='float32')
        with self.assertRaisesRegex(RuntimeError, 'dimensions'):
            sample(a, expected_size=(8, 12))
        data, _, _, _ = sample(a, expected_size=(12, 8))
        self.assertEqual(data['demRaster']['actualSize'], [12, 8])

    def test_multiband(self):
        with self.assertRaisesRegex(RuntimeError, 'one elevation band'):
            sample(self.a, bands=2)

    def test_shifted(self):
        with self.assertRaisesRegex(RuntimeError, 'extent'):
            sample(self.a, self.tr * Affine.translation(1, 0))

    def test_flipped(self):
        with self.assertRaisesRegex(RuntimeError, 'north-up'):
            sample(self.a, self.tr * Affine.translation(0, 10) * Affine.scale(1, -1))

    def test_rotated(self):
        with self.assertRaisesRegex(RuntimeError, 'north-up'):
            sample(self.a, self.tr * Affine.rotation(1))

    def test_wrong_crs(self):
        with self.assertRaisesRegex(RuntimeError, 'EPSG:4326'):
            sample(self.a, crs='EPSG:3857')

    def test_mask_and_nodata(self):
        a = np.full((10, 10), 20, dtype='float32')
        mask = np.ones_like(a)
        mask[3, 4] = 0
        a[3, 4] = 88
        a[5, 6] = -9999
        data, lo, hi, coverage = sample(a, mask=mask)
        self.assertEqual(data['demRaster']['interpolatedCells'], 2)
        self.assertAlmostEqual(coverage, .98)
        self.assertEqual((lo, hi), (20, 20))

    def test_scaled_elevation_decodes_before_interpolation(self):
        a = np.full((10, 10), 100, dtype='float32')
        a[3, 4] = 0  # Raw noData becomes a plausible height after decoding.
        data, lo, hi, coverage = sample(a, nodata=0, scale=.1, offset=10, unit='m')
        self.assertEqual((lo, hi), (20, 20))
        self.assertAlmostEqual(coverage, .99)
        self.assertEqual(data['grid']['heights'], [20] * 100)
        meta = data['demRaster']
        self.assertEqual((meta['sourceBandScale'], meta['sourceBandOffset'], meta['sourceBandUnit']), (.1, 10, 'm'))
        self.assertEqual(meta['interpolatedCells'], 1)

    def test_scaled_samples_survive_fill(self):
        a = np.full((10, 10), 100, dtype='float32')
        a[5, 5] = -9999
        data, lo, hi, coverage = sample(a, scale=.123450001)
        self.assertEqual(data['grid']['heights'][0], 12.35)
        self.assertEqual(data['grid']['heights'][99], 12.35)
        self.assertAlmostEqual(lo, 12.3450001, places=8)
        self.assertAlmostEqual(coverage, .99)
        self.assertEqual(data['demRaster']['interpolatedCells'], 1)
        self.assertTrue(np.isfinite(data['grid']['heights']).all())

    def test_scaled_samples_without_fill(self):
        a = np.full((10, 10), 100, dtype='float32')
        data, lo, hi, coverage = sample(a, scale=.123450001)
        self.assertEqual(data['grid']['heights'], [12.35] * 100)
        self.assertAlmostEqual(lo, 12.3450001, places=8)
        self.assertEqual(coverage, 1)

    def test_range_check_before_downcast(self):
        a = np.full((10, 10), 100, dtype='float32')
        with self.assertRaisesRegex(RuntimeError, 'implausible'):
            sample(a, scale=3.00000001)

    def test_unmasked_extreme_elevations_are_not_holes(self):
        for extreme in (-1000, 10000, 1e20):
            with self.subTest(extreme=extreme):
                a = np.full((10, 10), 20, dtype='float32')
                a[5, 5] = extreme
                with self.assertRaisesRegex(RuntimeError, 'implausible'):
                    sample(a)

    def test_unmarked_nonfinite_samples_are_not_holes(self):
        for value, nodata in ((np.nan, -9999), (np.inf, -9999),
                              (-np.inf, -9999), (np.inf, np.nan)):
            with self.subTest(value=value, nodata=nodata):
                a = np.full((10, 10), 20, dtype='float32')
                a[5, 5] = value
                # Explicit all-valid mask reproduces a source that failed
                # to flag the corrupt sample.
                with self.assertRaisesRegex(RuntimeError, 'implausible'):
                    sample(a, nodata=nodata, mask=np.ones_like(a))

    def test_declared_nan_and_masked_nonfinite_samples_are_fillable(self):
        for value, nodata, masked in ((np.nan, np.nan, False),
                                      (np.inf, -9999, True),
                                      (-9999, -9999, False)):
            with self.subTest(value=value, nodata=nodata, masked=masked):
                a = np.full((10, 10), 20, dtype='float32')
                a[5, 5] = value
                mask = np.ones_like(a)
                if masked:
                    mask[5, 5] = 0
                data, lo, hi, coverage = sample(a, nodata=nodata, mask=mask)
                self.assertEqual((lo, hi), (20, 20))
                self.assertAlmostEqual(coverage, .99)
                self.assertEqual(data['demRaster']['interpolatedCells'], 1)
                self.assertEqual(data['grid']['heights'], [20] * 100)

    def test_real_numeric_band_types(self):
        # Exercise real GDAL/Rasterio bands, including a complex response
        # whose real component alone would pass the Seattle physical range.
        for dtype in ('int16', 'uint16', 'float32', 'float64', 'complex64', 'complex128'):
            with self.subTest(dtype=dtype), MemoryFile() as mem:
                complex_band = dtype.startswith('complex')
                value = 20 + 3j if complex_band else 20
                with mem.open(driver='GTiff', width=10, height=10, count=1,
                              dtype=dtype, crs='EPSG:4326', transform=self.tr) as ds:
                    ds.write(np.full((10, 10), value, dtype=dtype), 1)
                    if complex_band:
                        with self.assertRaisesRegex(RuntimeError, 'real numeric samples'):
                            read_dem(ds, BOUNDS, ORIGIN, (10, 10))
                    else:
                        data, lo, hi, coverage = read_dem(ds, BOUNDS, ORIGIN, (10, 10))
                        self.assertEqual((lo, hi, coverage), (20, 20, 1))
                        self.assertEqual(data['grid']['heights'], [20] * 100)

    def test_decoding_overflow_is_not_a_hole(self):
        a = np.zeros((10, 10), dtype='float32')
        a[5, 5] = 2
        with self.assertRaisesRegex(RuntimeError, 'implausible'):
            sample(a, scale=1e308, offset=20)

    def test_masked_extreme_elevations_remain_fillable(self):
        a = np.full((10, 10), 20, dtype='float32')
        mask = np.ones_like(a)
        mask[4, 5] = 0
        a[4, 5] = 1e20
        a[6, 5] = -9999
        data, lo, hi, coverage = sample(a, mask=mask)
        self.assertEqual((lo, hi), (20, 20))
        self.assertAlmostEqual(coverage, .98)
        self.assertEqual(data['demRaster']['interpolatedCells'], 2)
        self.assertEqual(data['grid']['heights'], [20] * 100)

    def test_scaled_elevation_checks_physical_range(self):
        a = np.full((10, 10), 50, dtype='float32')
        with self.assertRaisesRegex(RuntimeError, 'implausible'):
            sample(a, scale=10)

    def test_invalid_band_scale_or_offset(self):
        for scale, offset in [(0, 0), (-1, 0), (float('inf'), 0), (1, float('nan'))]:
            with self.subTest(scale=scale, offset=offset):
                with self.assertRaisesRegex(RuntimeError, 'scale or offset'):
                    sample(self.a, scale=scale, offset=offset)

    def test_nonmetric_band_rejected(self):
        with self.assertRaisesRegex(RuntimeError, 'must use metres'):
            sample(self.a, unit='ft')

    def test_low_coverage(self):
        a = self.a.copy()
        a[:2] = -9999
        with self.assertRaisesRegex(RuntimeError, 'coverage'):
            sample(a)

    def test_unfilled_large_hole(self):
        a = np.full((400, 400), 20, dtype='float32')
        a[150:250, 150:250] = -9999
        with self.assertRaisesRegex(RuntimeError, 'unresolved'):
            sample(a)

    def test_implausible_elevation(self):
        a = self.a.copy()
        a[0, 0] = 500
        with self.assertRaisesRegex(RuntimeError, 'implausible'):
            sample(a)


class GeoRefTest(unittest.TestCase):
    def test_invalid_georeferences(self):
        for bad in (None, [], [1, 2, 3], [True, -122, 48, -121], [47, -122, float('nan'), -121], [47, -122, float('inf'), -121], ['47', -122, 48, -121]):
            with self.subTest(bad=bad), self.assertRaisesRegex(RuntimeError, 'georeference'):
                validate_georeference(bad, ORIGIN)
        for bad in (None, [], [False, 47], [-122, '47'], [float('nan'), 47]):
            with self.subTest(bad=bad), self.assertRaisesRegex(RuntimeError, 'georeference'):
                validate_georeference(BOUNDS, bad)

    def test_invalid_bounds(self):
        s, w, n, e = BOUNDS
        for bounds, origin in (((n,w,s,e),ORIGIN), ((s,e,n,w),ORIGIN), (BOUNDS,(w,ORIGIN[1])), (BOUNDS,(-122.4,47.655)), ((-91,w,n,e),ORIGIN)):
            with self.subTest(bounds=bounds, origin=origin), self.assertRaisesRegex(RuntimeError, 'bounds'):
                validate_georeference(bounds, origin)

    def test_valid_georeference_and_decode(self):
        validate_georeference(list(BOUNDS), list(ORIGIN))
        s,w,n,e = BOUNDS
        with MemoryFile() as mem:
            with mem.open(driver='GTiff',width=10,height=10,count=1,dtype='float32',crs='EPSG:4326',transform=from_bounds(w,s,e,n,10,10)) as ds:
                ds.write(np.full((10,10),20,dtype='float32'),1)
                with self.assertRaisesRegex(RuntimeError, 'georeference'):
                    read_dem(ds, BOUNDS, (float('nan'),47.655), (10,10))
                data,lo,hi,coverage = read_dem(ds,BOUNDS,ORIGIN,(10,10))
                self.assertEqual(data['grid']['heights'],[20]*100)
                self.assertEqual((lo,hi,coverage),(20,20,1))


if __name__ == '__main__':
    unittest.main()
