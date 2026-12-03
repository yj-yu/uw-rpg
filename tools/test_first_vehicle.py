"""Run against a locally served game with Python Playwright and Chromium.

Start python -m http.server 8000 in the repository root, then run
python tools/test_first_vehicle.py in a second terminal.
"""
import re

from playwright.sync_api import expect, sync_playwright


def check_first_vehicle(page, url):
    page.goto(url)
    expect(page.locator("#loading")).to_be_hidden(timeout=60000)
    walking = page.get_by_text("On foot · E to enter a nearby vehicle", exact=True)
    expect(walking).to_be_visible()
    action = page.get_by_role("button", name="Enter / exit vehicle (E)")
    action.click()
    speed = page.get_by_text(re.compile(r"^.+ · \d+ km/h$"))
    expect(speed).to_have_text(re.compile(r" · 0 km/h$"))
    distance = page.get_by_text(re.compile(r"^The Quad · \d+ m$"))
    parked = distance.inner_text()
    page.keyboard.down("w")
    try:
        expect(speed).to_have_text(re.compile(r" · [1-9]\d* km/h$"))
        expect(distance).not_to_have_text(parked, timeout=15000)
        print("Driving:", speed.inner_text(), parked, "to", distance.inner_text())
    finally:
        page.keyboard.up("w")
    expect(speed).to_have_text(re.compile(r" · 0 km/h$"), timeout=20000)
    page.keyboard.press("e")
    expect(walking).to_be_visible()
    on_exit = distance.inner_text()
    page.keyboard.down("w")
    try:
        expect(distance).not_to_have_text(on_exit, timeout=10000)
        print("Walking after exit:", on_exit, "to", distance.inner_text())
    finally:
        page.keyboard.up("w")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        check_first_vehicle(browser.new_page(), "http://localhost:8000/")
