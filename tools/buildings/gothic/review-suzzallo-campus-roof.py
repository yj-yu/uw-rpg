#!/usr/bin/env python3
"""Capture actual native WebGL roof comparisons from a feature-branch checkout."""
import argparse
import base64
import functools
import http.server
import io
import json
import os
from pathlib import Path
import threading

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

ANGLES = ('grant', 'gable', 'overhead')
MODES = ('baseline', 'high', 'low')
REVIEW = 'tools/buildings/gothic/review-suzzallo-campus-roof.html'


class ReviewHandler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/favicon.ico':
            self.send_response(204)
            self.end_headers()
        else:
            super().do_GET()


def capture(root, output, executable=None):
    if not (root / REVIEW).is_file():
        raise FileNotFoundError(root / REVIEW)
    output.mkdir(parents=True, exist_ok=True)
    report_path = output / 'roof-review.json'
    # Never leave an earlier successful report after a failed rerun.
    report_path.unlink(missing_ok=True)
    handler = functools.partial(ReviewHandler, directory=str(root))
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    errors = []
    records = []
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=executable, headless=True,
                args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
            try:
                page = browser.new_page(viewport={'width': 1280, 'height': 900}, device_scale_factor=1)
                page.on('pageerror', lambda exc: errors.append(str(exc)))
                page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
                page.goto(f'http://127.0.0.1:{server.server_port}/{REVIEW}', wait_until='domcontentloaded')
                page.wait_for_function("['ready','failed'].includes(document.body.dataset.review)", timeout=90000)
                if page.locator('body').get_attribute('data-review') != 'ready':
                    raise RuntimeError(page.locator('#status').inner_text())
                for angle in ANGLES:
                    page.locator(f'[data-angle="{angle}"]').click()
                    baseline = None
                    for mode in MODES:
                        page.locator(f'[data-mode="{mode}"]').click()
                        page.wait_for_function("m => document.body.dataset.review === 'ready' && document.body.dataset.mode === m", arg=mode)
                        if page.locator(f'[data-angle="{angle}"]').get_attribute('aria-pressed') != 'true':
                            raise RuntimeError('Incorrect review camera')
                        status = page.locator('#status').inner_text()
                        expected = {'baseline': 0, 'high': 4719, 'low': 122}[mode]
                        gutter_rays = 0 if mode == 'baseline' else 30
                        if ('relation/2955450' not in status or '55 support rays' not in status
                                or f'| {gutter_rays} gutter support rays |' not in status
                                or f'| {expected} added visible triangles.' not in status):
                            raise RuntimeError('Missing native attachment evidence: ' + status)
                        data = page.locator('#view canvas').evaluate("""c => {
                          const gl = c.getContext('webgl2') || c.getContext('webgl');
                          if (!gl || gl.isContextLost()) throw Error('WebGL context unavailable');
                          return c.toDataURL('image/png');
                        }""")
                        raw = base64.b64decode(data.split(',', 1)[1], validate=True)
                        image = Image.open(io.BytesIO(raw)).convert('RGB')
                        if image.width < 240 or image.height < 240 or not any(lo != hi for lo, hi in image.getextrema()):
                            raise RuntimeError(f'Blank or undersized render: {angle}/{mode}')
                        changed = 0
                        if mode == 'baseline':
                            baseline = image
                        else:
                            if image.size != baseline.size:
                                raise RuntimeError('Comparison canvas dimensions changed')
                            diff = ImageChops.difference(baseline, image)
                            changed = sum(1 for rgb in diff.getdata() if max(rgb) > 2)
                            if changed == 0:
                                raise RuntimeError(f'No visible roof difference: {angle}/{mode}')
                        filename = f'suzzallo-{angle}-{mode}.png'
                        (output / filename).write_bytes(raw)
                        records.append({'angle': angle, 'mode': mode, 'png': filename,
                            'width': image.width, 'height': image.height, 'changedPixelsFromBaseline': changed,
                            'status': status})
                if errors:
                    raise RuntimeError('Browser errors: ' + '; '.join(errors))
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()
        thread.join()
    report = {'scope': 'isolated native WebGL review, not the public game', 'captures': records}
    temporary = report_path.with_suffix('.tmp')
    temporary.write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
    temporary.replace(report_path)
    return report


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=Path.cwd())
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--chromium', default=os.environ.get('CHROMIUM_PATH'))
    args = parser.parse_args()
    result = capture(args.root.resolve(), args.output.resolve(), args.chromium)
    print(f"Captured {len(result['captures'])} actual WebGL comparison views")
