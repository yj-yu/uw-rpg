"""Check an assembled UW Pages tree with Playwright and Chromium.

Run python tools/test_campus_entry.py _site with THREE_ROOT pointing at
three@0.160.1 for offline runs. Select Chromium with CHROMIUM_EXECUTABLE.
The movement probe is attached to the intercepted local test response only.
"""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from playwright.sync_api import sync_playwright, expect


def check(root, mapped=False):
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        (Path(tmp) / "uw-rpg").symlink_to(root.resolve(), target_is_directory=True)
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=tmp))
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            base = f"http://127.0.0.1:{server.server_port}/uw-rpg/"
            browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_EXECUTABLE"),
                args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
            page = browser.new_page(viewport={"width": 844, "height": 390}, has_touch=True)
            page.set_default_timeout(30000)
            page.on("pageerror", lambda e: print("page error", e))
            page.on("console", lambda m: print(m.text) if m.type == "error" else None)
            if os.getenv("THREE_ROOT"):
                prefix = "https://cdn.jsdelivr.net/npm/three@0.160.1/"
                page.route(prefix+"**", lambda r: r.fulfill(
                    path=Path(os.environ["THREE_ROOT"])/r.request.url[len(prefix):],
                    headers={"Access-Control-Allow-Origin": "*"}, content_type="text/javascript"))
            page.route(base+"loading.js", lambda r: r.abort(), times=1)
            page.goto(base)
            expect(page.locator("#load-retry")).to_be_visible()
            page.route(base+"game.js", lambda r: r.fulfill(content_type="text/javascript",
                body=(root/"game.js").read_text()+"""
                window.walkTest=()=>({x:player.position.x,z:player.position.z,car:!!active,
                  speed,previewMode,roads:worldData.roads.length,buildings:worldData.buildings.length});
                """))
            if not mapped:
                page.route(base+"data/world.json", lambda r: r.fulfill(status=404, body=""))
            with page.expect_response(base+"data/world.json", timeout=90000) as response:
                page.click("#load-retry")
            assert response.value.status == (200 if mapped else 404)
            expect(page.locator("#loading")).to_be_hidden(timeout=120000)
            expect(page.locator("#world canvas")).to_be_visible()
            page.click('#gm-title [data-a="play"]')
            start = page.evaluate("walkTest()")
            assert start["previewMode"] != mapped and start["roads"] and start["buildings"]
            page.keyboard.down("w")
            page.keyboard.down("d")
            try:
                page.wait_for_function("s=>Math.hypot(walkTest().x-s.x,walkTest().z-s.z)>1", arg=start)
            finally:
                page.keyboard.up("d")
                page.keyboard.up("w")
            page.evaluate("document.getElementById('reset').click()")
            page.wait_for_function("s=>Math.hypot(walkTest().x-s.x,walkTest().z-s.z)<.1", arg=start)
            if mapped:
                print("Mapped spawn, movement and reset passed")
                return
            page.keyboard.press("e")
            page.wait_for_function("walkTest().car")
            page.keyboard.down("w")
            page.wait_for_function("walkTest().speed>1")
            page.keyboard.up("w")
            page.wait_for_function("walkTest().speed<1")
            page.keyboard.press("e")
            page.wait_for_function("!walkTest().car")
            touch = page.context.new_cdp_session(page)
            for ending in ("touchEnd","touchCancel"):
                page.evaluate("document.getElementById('reset').click()")
                def send(kind, points):
                    touch.send("Input.dispatchTouchEvent", {"type":kind,"touchPoints":points})
                arrow=page.locator('#touch [data-key="w"]')
                expect(arrow).to_be_visible()
                box=arrow.bounding_box()
                point={"x":box["x"]+box["width"]/2, "y":box["y"]+box["height"]/2}
                print(ending, point, page.evaluate("p=>document.elementFromPoint(p.x,p.y).outerHTML.slice(0,120)",point))
                send("touchStart",[point])
                page.wait_for_function("s=>Math.hypot(walkTest().x-s.x,walkTest().z-s.z)>.5",arg=start)
                send(ending,[])
                delta=page.evaluate("""async()=>{const z=walkTest().z;
                  for(let i=0;i<6;i++)await new Promise(requestAnimationFrame);
                  return Math.abs(walkTest().z-z)}""")
                assert delta < .01, (ending, delta)
            print("Pages subpath, retry, OSM fallback, first vehicle and touch lifecycle passed")
        finally:
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("artifact", type=Path)
    parser.add_argument("--mapped", action="store_true")
    args=parser.parse_args()
    check(args.artifact, args.mapped)
