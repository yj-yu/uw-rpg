"""Smoke-test a Pages artifact with Python Playwright and Chromium.

Run python tools/test_pages_subpath.py _site after assembling the public files.
CHROMIUM_EXECUTABLE selects an optional browser binary. THREE_MODULE_PATH can
supply the pinned three@0.160.1/build/three.module.js for offline runs.
"""
import argparse
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import expect, sync_playwright


def check_project_path(artifact):
    with TemporaryDirectory() as directory:
        Path(directory, "uw-rpg").symlink_to(artifact.resolve(), target_is_directory=True)
        handler = partial(SimpleHTTPRequestHandler, directory=directory)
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
                        lambda route: route.fulfill(
                            path=module, content_type="text/javascript",
                            headers={"Access-Control-Allow-Origin": "*"},
                        ),
                    )
                origin = f"http://127.0.0.1:{server.server_port}"
                responses = {}
                page.on("response", lambda r: responses.update({r.url: r.status}))
                base = origin + "/uw-rpg/"
                page.goto(base)
                expect(page.locator("#loading")).to_be_hidden(timeout=30000)
                expect(page.locator("#world canvas")).to_be_visible()
                for asset in ("", "style.css", "loading.js", "game.js", "demo-world.js",
                              "systems/student.js", "systems/vehicles.js"):
                    assert responses.get(base + asset) == 200, (asset, responses)
                expect(page.get_by_text("The Quad · 0 m", exact=True)).to_be_visible()
                page.keyboard.down("w")
                try:
                    distance = page.get_by_text(re.compile(r"^The Quad · [1-9]\d* m$"))
                    expect(distance).to_be_visible(timeout=10000)
                    print("Walked from The Quad · 0 m to", distance.inner_text())
                finally:
                    page.keyboard.up("w")
            finally:
                server.shutdown()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("artifact", type=Path)
    check_project_path(parser.parse_args().artifact)
