"""Offline regression tests for exact pinned SNU asset staging."""
import hashlib
import io
import json
import pathlib
import struct
import tempfile
import unittest
from unittest.mock import patch

from stage_cc0 import stage, validate


def glb(payload=b'abcd'):
    doc = b'{"asset":{"version":"2.0"}}'
    doc += b' ' * (-len(doc) % 4)
    chunks = struct.pack('<I4s', len(doc), b'JSON') + doc + struct.pack('<I4s', len(payload), b'BIN\0') + payload
    return struct.pack('<4sII', b'glTF', 2, 12 + len(chunks)) + chunks


def blob_id(data):
    return hashlib.sha1(f'blob {len(data)}\0'.encode('ascii') + data).hexdigest()


def entry(name, data):
    return dict(file=f'lib/{name}.glb', license='CC0-1.0', bytes=len(data), gitBlobSha=blob_id(data), author='Fixture')


class StageTest(unittest.TestCase):
    def test_valid(self):
        data = glb()
        validate(data, len(data), blob_id(data))

    def test_same_length_tampering(self):
        data = glb()
        with self.assertRaisesRegex(ValueError, 'pinned upstream Git blob'):
            validate(glb(b'zzzz'), len(data), blob_id(data))

    def test_invalid_header(self):
        data = glb()
        with self.assertRaises(ValueError):
            validate(b'bad!' + data[4:], len(data), blob_id(data))

    def test_missing_pin(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            item = entry('a', glb())
            del item['gitBlobSha']
            (root / 'library.json').write_text(json.dumps({'items': {'a': item}}))
            with patch('stage_cc0.urllib.request.urlopen') as request:
                with self.assertRaisesRegex(ValueError, 'pinned Git blob'):
                    stage(root)
                request.assert_not_called()

    def test_failed_second_asset_preserves_previous_files(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            data = glb()
            (root / 'library.json').write_text(json.dumps({'items': {k: entry(k, data) for k in ['a', 'b']}}))
            (root / 'lib').mkdir()
            (root / 'lib/a.glb').write_bytes(b'previous')
            (root / 'staged-provenance.json').write_text('previous')
            with patch('stage_cc0.urllib.request.urlopen', side_effect=[io.BytesIO(data), io.BytesIO(glb(b'zzzz'))]):
                with self.assertRaisesRegex(ValueError, 'pinned upstream Git blob'):
                    stage(root)
            self.assertEqual((root / 'lib/a.glb').read_bytes(), b'previous')
            self.assertFalse((root / 'lib/b.glb').exists())
            self.assertEqual((root / 'staged-provenance.json').read_text(), 'previous')

    def test_receipt(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            data = glb()
            (root / 'library.json').write_text(json.dumps({'items': {'a': entry('a', data)}}))
            with patch('stage_cc0.urllib.request.urlopen', return_value=io.BytesIO(data)):
                stage(root)
            self.assertEqual((root / 'lib/a.glb').read_bytes(), data)
            receipt, = json.loads((root / 'staged-provenance.json').read_text())
            self.assertEqual(receipt['gitBlobSha'], blob_id(data))
            self.assertEqual(receipt['sha256'], hashlib.sha256(data).hexdigest())

    def test_duplicate_path(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            data = glb()
            (root / 'library.json').write_text(json.dumps({'items': {k: entry('a', data) for k in ['a', 'b']}}))
            with patch('stage_cc0.urllib.request.urlopen', return_value=io.BytesIO(data)):
                with self.assertRaisesRegex(ValueError, 'duplicate'):
                    stage(root)
            self.assertFalse((root / 'lib/a.glb').exists())


if __name__ == '__main__':
    unittest.main()
