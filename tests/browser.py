import os
from pathlib import Path
from playwright.sync_api import sync_playwright
import shutil, tempfile
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    for w,h in [(1366,860),(390,844),(320,640)]:
        page=browser.new_page(viewport={"width":w,"height":h},has_touch=w<500,is_mobile=w<500)
        errors=[]
        page.on("pageerror",lambda err:errors.append(err))
        page.goto((root/"index.html").as_uri())
        def click(sel):
            el=page.locator(sel)
            el.tap() if w<500 else el.click()
        def score():
            return page.locator("#score").inner_text()
        assert score()=="53.6%",score()
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert page.locator("#scene").is_visible()
        click("#help")
        click("#guide button")
        click("#visitor")
        assert page.locator("#visitor").get_attribute("aria-pressed")=="true"
        click("#single summary")
        click("#fix")
        assert score()=="100%" and page.locator("#fix").is_disabled()
        click('[data-eye="95"]')
        assert score()!="100%"
        click('[data-eye="160"]')
        assert score()=="100%"
        click("#reset")
        assert score()=="53.6%"
        page.locator("#eye").press("Home")
        page.locator("#top").press("End")
        assert score()=="0%"
        assert page.locator("#fix").is_disabled()
        page.locator("#top").press("ArrowLeft")
        click("#fix")
        assert score()=="100%"
        assert not errors,errors
        print(w,"passed")
    with tempfile.TemporaryDirectory() as tmp:
        for name in ("app.js","index.html","style.css"):
            shutil.copy(root/name,tmp)
        page.goto((Path(tmp)/"index.html").as_uri())
        assert "unavailable" in page.locator("#note").inner_text()
        assert page.locator("#fix").is_disabled()
        print("missing assets passed")
    browser.close()
