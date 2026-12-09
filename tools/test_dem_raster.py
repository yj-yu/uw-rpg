"""Offline GeoTIFF regression tests; no USGS requests or production writes."""
import unittest
import numpy as np
from rasterio.io import MemoryFile
from rasterio.transform import from_bounds, Affine
from dem_raster import read_dem

BOUNDS = (47.64, -122.33, 47.67, -122.29)
ORIGIN = (-122.31, 47.655)
S, W, N, E = BOUNDS


def sample(a, transform=None, crs='EPSG:4326', mask=None, nodata=-9999, expected_size=None, bands=1):
    h, w = a.shape
    tr = transform if transform is not None else from_bounds(W, S, E, N, w, h)
    with MemoryFile() as mem:
        with mem.open(driver='GTiff', width=w, height=h, count=bands, dtype='float32',
                      transform=tr, crs=crs, nodata=nodata) as ds:
            ds.write(a.astype('float32'), 1)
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


if __name__ == '__main__':
    unittest.main()
