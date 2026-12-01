"""Run with python tools/test_osm_fallback.py after installing Playwright and Chromium.

Set CHROMIUM_EXECUTABLE for a system browser. For offline runs, point
THREE_MODULE_PATH at three@0.160.1/build/three.module.js.
"""
import os
import re
import unittest
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class OsmFallbackTest(unittest.TestCase):
    def test_walking_after_world_data_returns_404(self):
        root = Path(__file__).resolve().parents[1]
        handler = partial(SimpleHTTPRequestHandler, directory=str(root))
        with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
            Thread(target=server.serve_forever, daemon=True).start()
            try:
                browser = pw.chromium.launch(
                    executable_path=os.getenv("CHROMIUM_EXECUTABLE"),
                    args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
                )
                page = browser.new_page(viewport={"width": 800, "height": 600})
                if module := os.getenv("THREE_MODULE_PATH"):
                    page.route(
                        "https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js",
                        lambda route: route.fulfill(path=module, content_type="text/javascript",
                                                    headers={"Access-Control-Allow-Origin": "*"}),
                    )
                origin = f"http://127.0.0.1:{server.server_port}"
                data_url = origin + "/data/world.json"
                page.route(data_url, lambda route: route.fulfill(status=404, body=""))
                with page.expect_response(data_url) as response:
                    page.goto(origin + "/?map=osm")
                self.assertEqual(response.value.status, 404)
                expect(page.locator("#loading")).to_be_hidden(timeout=30000)
                expect(page.locator("#world canvas")).to_be_visible()
                expect(page.locator("#status")).to_contain_text("Hand-built Seattle preview")
                expect(page.get_by_text("The Quad · 0 m", exact=True)).to_be_visible()
                page.keyboard.down("w")
                try:
                    distance = page.get_by_text(re.compile(r"^The Quad · [1-9]\d* m$"))
                    expect(distance).to_be_visible(timeout=10000)
                finally:
                    page.keyboard.up("w")
            finally:
                server.shutdown()


if __name__ == "__main__":
    unittest.main()
