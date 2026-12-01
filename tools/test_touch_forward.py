"""Run with python tools/test_touch_forward.py after installing Playwright and Chromium.

CHROMIUM_EXECUTABLE can select a system browser. For offline runs, set
THREE_MODULE_PATH to the three@0.160.1 build/three.module.js file.
"""
import os
import re
import unittest
from contextlib import ExitStack
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class TouchForwardTest(unittest.TestCase):
    def test_release_and_cancel_stop_walking(self):
        root = Path(__file__).resolve().parents[1]
        handler = partial(SimpleHTTPRequestHandler, directory=str(root))
        with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, ExitStack() as stack, sync_playwright() as pw:
            Thread(target=server.serve_forever, daemon=True).start()
            stack.callback(server.shutdown)

            browser = pw.chromium.launch(
                executable_path=os.getenv("CHROMIUM_EXECUTABLE"),
                args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
            )
            page = browser.new_page(viewport={"width": 390, "height": 844},
                                    is_mobile=True, has_touch=True)
            if module := os.getenv("THREE_MODULE_PATH"):
                page.route("https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js",
                           lambda route: route.fulfill(path=module, content_type="text/javascript",
                                                       headers={"Access-Control-Allow-Origin": "*"}))
            page.goto(f"http://127.0.0.1:{server.server_port}/")
            expect(page.locator("#loading")).to_be_hidden(timeout=30000)
            forward = page.get_by_role("button", name="↑", exact=True)
            expect(forward).to_be_visible()
            bounds = forward.bounding_box()
            point = {"x": bounds["x"] + bounds["width"] / 2,
                     "y": bounds["y"] + bounds["height"] / 2}
            touch = page.context.new_cdp_session(page)
            for ending in ("touchEnd", "touchCancel"):
                with self.subTest(ending=ending):
                    page.get_by_role("button", name="Return to the Quad").tap()
                    expect(page.get_by_text("The Quad · 0 m", exact=True)).to_be_visible()
                    touch.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [point]})
                    distance = page.get_by_text(re.compile(r"^The Quad · [1-9]\d* m$"))
                    expect(distance).to_be_visible(timeout=10000)
                    touch.send("Input.dispatchTouchEvent", {"type": ending, "touchPoints": []})
                    # Sample the visible distance across rendered frames, allowing a
                    # full second and enough frames for a stuck control to move.
                    readings = distance.evaluate("""async hud => {
                        const readings = [];
                        const start = performance.now();
                        do {
                            await new Promise(requestAnimationFrame);
                            readings.push(hud.innerText);
                        } while (readings.length < 16 || performance.now() - start < 1000);
                        return readings;
                    }""")
                    self.assertEqual(set(readings), {readings[0]}, (ending, readings))
                    print(f"{ending}: stayed at {readings[0]} for {len(readings)} frames")


if __name__ == "__main__":
    unittest.main()
