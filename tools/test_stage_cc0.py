"""Offline regression tests for exact pinned SNU asset staging."""
import hashlib
import http.client
import io
import json
import pathlib
import struct
import tempfile
import unittest
import urllib.error
from unittest.mock import patch

from stage_cc0 import download, stage, validate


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


    def test_transient_failures_recover_from_pinned_source(self):
        data = glb()
        failures = [
            urllib.error.HTTPError('https://example.invalid', 503, 'unavailable', {}, None),
            urllib.error.URLError('offline'),
            TimeoutError(),
            ConnectionResetError(),
            http.client.IncompleteRead(b'partial'),
            http.client.RemoteDisconnected(),
        ]
        for failure in failures:
            with self.subTest(failure=type(failure).__name__):
                with patch('stage_cc0.urllib.request.urlopen', side_effect=[failure, io.BytesIO(data)]) as request, patch('stage_cc0.time.sleep') as sleep:
                    self.assertEqual(download('lib/a.glb', len(data)), data)
                    self.assertEqual(request.call_count, 2)
                    self.assertEqual(request.call_args_list[0], request.call_args_list[1])
                    sleep.assert_called_once_with(1)

    def test_short_success_response_is_retried(self):
        data = glb()
        with patch('stage_cc0.urllib.request.urlopen', side_effect=[io.BytesIO(data[:-1]), io.BytesIO(data)]) as request, patch('stage_cc0.time.sleep') as sleep:
            self.assertEqual(download('lib/a.glb', len(data)), data)
            self.assertEqual(request.call_count, 2)
            sleep.assert_called_once_with(1)

    def test_short_success_response_exhausts_retry_budget(self):
        data = glb()
        with patch('stage_cc0.urllib.request.urlopen', side_effect=[io.BytesIO(data[:-1]) for _ in range(3)]) as request, patch('stage_cc0.time.sleep') as sleep:
            with self.assertRaises(http.client.IncompleteRead):
                download('lib/a.glb', len(data))
            self.assertEqual(request.call_count, 3)
            self.assertEqual([c.args for c in sleep.call_args_list], [(1,), (2,)])

    def test_oversized_response_is_not_retried(self):
        data = glb()
        with patch('stage_cc0.urllib.request.urlopen', return_value=io.BytesIO(data + b'x')) as request, patch('stage_cc0.time.sleep') as sleep:
            received = download('lib/a.glb', len(data))
            with self.assertRaisesRegex(ValueError, 'size mismatch'):
                validate(received, len(data), blob_id(data))
            request.assert_called_once()
            sleep.assert_not_called()

    def test_retry_budget_is_bounded(self):
        with patch('stage_cc0.urllib.request.urlopen', side_effect=TimeoutError()) as request, patch('stage_cc0.time.sleep') as sleep:
            with self.assertRaises(TimeoutError):
                download('lib/a.glb', 20)
            self.assertEqual(request.call_count, 3)
            self.assertEqual([c.args for c in sleep.call_args_list], [(1,), (2,)])

    def test_permanent_http_failure_is_not_retried(self):
        failure = urllib.error.HTTPError('https://example.invalid', 404, 'missing', {}, None)
        with patch('stage_cc0.urllib.request.urlopen', side_effect=failure) as request, patch('stage_cc0.time.sleep') as sleep:
            with self.assertRaises(urllib.error.HTTPError):
                download('lib/a.glb', 20)
            request.assert_called_once()
            sleep.assert_not_called()

    def test_exhausted_retry_keeps_previous_staging(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            data = glb()
            (root / 'library.json').write_text(json.dumps({'items': {k: entry(k, data) for k in ['a', 'b']}}))
            (root / 'lib').mkdir()
            (root / 'lib/a.glb').write_bytes(b'previous')
            (root / 'staged-provenance.json').write_text('previous')
            with patch('stage_cc0.urllib.request.urlopen', side_effect=[io.BytesIO(data), TimeoutError(), TimeoutError(), TimeoutError()]), patch('stage_cc0.time.sleep'):
                with self.assertRaises(TimeoutError):
                    stage(root)
            self.assertEqual((root / 'lib/a.glb').read_bytes(), b'previous')
            self.assertFalse((root / 'lib/b.glb').exists())
            self.assertEqual((root / 'staged-provenance.json').read_text(), 'previous')


if __name__ == '__main__':
    unittest.main()
