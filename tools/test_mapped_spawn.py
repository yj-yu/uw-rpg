"""Run python tools/test_mapped_spawn.py with Playwright Chromium installed
and the repository served by python -m http.server 8000.
"""
from urllib.parse import urljoin

from playwright.sync_api import expect, sync_playwright


def check_mapped_spawn(page, base_url):
    with page.expect_response(urljoin(base_url, "data/world.json"), timeout=90000) as response:
        page.goto(base_url, timeout=90000)
    assert response.value.ok
    world = response.value.json()
    assert world["roads"] and world["buildings"]
    expect(page.locator("#loading")).to_be_hidden(timeout=90000)
    expect(page.locator("#world canvas")).to_be_visible()
    expect(page.locator("#status")).to_contain_text("Seattle map loaded")
    expect(page.get_by_text("OSM mode", exact=True)).to_be_visible()
    credit = page.get_by_role("link", name="© OpenStreetMap contributors")
    expect(credit).to_be_visible()
    expect(credit).to_have_attribute("href", "https://www.openstreetmap.org/copyright")

    # Observe the camera used by the real renderer. Its offset stays constant
    # while walking with the initial heading, so its displacement tracks walking.
    page.evaluate("""async () => {
        const url = performance.getEntriesByType('resource')
            .find(entry => entry.name.endsWith('/three.module.js')).name;
        const {Scene} = await import(url);
        const original = Scene.prototype.onBeforeRender;
        Scene.prototype.onBeforeRender = function (renderer, scene, camera, ...rest) {
            if (!window.mapGeometry) {
                window.mapGeometry = {
                    roadSegments: scene.children.filter(o => o.isInstancedMesh)
                        .reduce((total, mesh) => total + mesh.count, 0),
                    footprints: scene.children.filter(o => o.geometry?.type === 'ExtrudeGeometry').length,
                };
            }
            window.walkCamera = {x: camera.position.x, z: camera.position.z};
            return original.call(this, renderer, scene, camera, ...rest);
        };
    }""")
    page.wait_for_function("window.walkCamera")
    geometry = page.evaluate("window.mapGeometry")
    assert geometry["roadSegments"] > 0 and geometry["footprints"] > 0, geometry
    print("Rendered geometry:", geometry)
    start = page.evaluate("window.walkCamera")
    # W+D follows the nearby northeast/southwest Quad footway.
    page.keyboard.down("w")
    page.keyboard.down("d")
    try:
        page.wait_for_function(
            "start => walkCamera.x - start.x > 4 && start.z - walkCamera.z > 4",
            arg=start, timeout=30000,
        )
    finally:
        page.keyboard.up("d")
        page.keyboard.up("w")
    end = page.evaluate("window.walkCamera")
    page.get_by_role("button", name="Return to the Quad").click()
    page.wait_for_function(
        "start => Math.hypot(walkCamera.x - start.x, walkCamera.z - start.z) < 0.1",
        arg=start,
    )
    print(f"{len(world['roads'])} roads, {len(world['buildings'])} buildings; "
          f"walked {((end['x']-start['x'])**2 + (end['z']-start['z'])**2)**0.5:.1f} m; reset passed")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        check_mapped_spawn(browser.new_page(), "http://localhost:8000/")
