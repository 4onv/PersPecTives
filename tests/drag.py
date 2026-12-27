import os
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    page=browser.new_page(offline=True,reduced_motion="reduce")
    page.goto((Path(__file__).resolve().parents[1]/'index.html').as_uri())
    page.click("#plan")
    rect=page.locator("#scene").bounding_box()
    def drag(x,z,nx,nz):
        def point(a,b):
            return (rect["x"]+rect["width"]*(480+1.73*a)/960,rect["y"]+rect["height"]*(108+1.25*b)/600)
        page.mouse.move(*point(x,z))
        page.mouse.down()
        page.mouse.move(*point(nx,nz),steps=12)
        page.mouse.up()
    drag(0,200,80,250)
    assert page.input_value("#x")=="80"
    assert "250" in page.inner_text("#distance")
    page.click("#undo")
    assert page.input_value("#x")=="0"
    drag(0,85,120,85)
    assert page.inner_text("#score")=="100%"
    page.click("#undo")
    assert page.inner_text("#score")=="53.6%"
    browser.close()
    print("Plan drag and reversible edits passed")
