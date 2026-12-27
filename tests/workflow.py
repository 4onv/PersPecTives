"""End-to-end browser tests. No network, local files only."""
import json, os, statistics, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
captures=Path(os.environ.get("SHOWCASE",tempfile.mkdtemp()))
captures.mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    for w,h in [(1440,1000),(390,844),(768,1024),(320,640)]:
        mobile=w<800
        page=browser.new_page(viewport=dict(width=w,height=h),is_mobile=mobile,has_touch=mobile,offline=True,reduced_motion='reduce')
        errors=[]
        page.on('pageerror',lambda e:errors.append(e.message))
        page.goto((root/'index.html').as_uri())
        def press(sel):
            el=page.locator(sel)
            el.tap() if mobile else el.click()
        def photo(name):
            if w in (1440,390):
                page.evaluate("scrollTo(0,0)")
                page.screenshot(path=captures/f"{w}-{name}.png",full_page=True)
        assert page.locator("header img").evaluate("im=>im.naturalWidth===2172")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.keyboard.press("Tab")
        assert page.locator("#watch").evaluate("a=>document.activeElement===a")
        page.keyboard.press("Tab")
        assert page.locator("#help").evaluate("a=>document.activeElement===a")
        page.keyboard.press("Enter")
        assert page.locator("#guide").is_visible()
        page.keyboard.press("Escape")
        press("#watch")
        assert page.inner_text("#play")=="Play"
        for idx in range(6):press("#next")
        assert page.inner_text("#score")=="100%"
        press("#prev")
        page.keyboard.press("Escape")
        assert page.inner_text("#score")=="53.6%" and page.locator("#tour").is_hidden()
        page.mouse.move(1,1)
        page.locator("#watch").blur()
        photo("elevation")
        press("#pin")
        assert "hidden" in page.inner_text("#pin")
        press("#visitor")
        assert page.evaluate("document.getAnimations().length")==0
        photo("visitor")
        press("#section")
        photo("cutaway")
        press("#plan")
        photo("plan")
        press("#all")
        assert page.input_value("#base")=="129"
        assert "15 of 15" in page.inner_text("#summary")
        assert "in sight" in page.inner_text("#pin")
        press("#room")
        photo("clear")
        press("#undo")
        assert page.input_value("#base")=="80"
        press("#shift")
        assert "15 of 15" in page.inner_text("#summary")
        press("#undo")
        press("#cell0")
        assert page.input_value("#x")=="-80" and page.input_value("#eye")=="95"
        press("#calibrate")
        page.fill("#wallDistance","12")
        press("#calibration .primary")
        assert page.locator("#settings").is_visible()
        page.fill("#wallDistance","250")
        page.fill("#a-width","35")
        page.fill("#a-x","-26")
        press("#second")
        page.fill("#b-x","20")
        press("#calibration .primary")
        press("#room")
        assert "250" in page.inner_text("#distance")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        with page.expect_download() as download:press("#save")
        data=json.loads(download.value.path().read_text())
        assert len(data["scene"]["boxes"])==2 and len(data["results"]["views"])==15
        data["results"]["worst"]=-1
        prev=page.inner_text("#score")
        press("#reset")
        def upload(buf):
            page.set_input_files("#open",dict(name="case.json",mimeType="application/json",buffer=buf))
        upload(json.dumps(data).encode())
        page.get_by_text("Study loaded.",exact=False).wait_for()
        assert page.inner_text("#score")==prev
        assert "-1%" not in page.inner_text("#summary")
        for buf in [b'{',b' ' * 17000,b'{"version":1,"scene":{"eye":"<script>"}}']:
            upload(buf)
            page.get_by_text("Could not open",exact=False).wait_for()
            assert page.inner_text("#score")==prev
        press("#reset")
        if not mobile:
            press("#dwell")
            page.hover('[data-eye="95"]')
            page.wait_for_timeout(300)
            page.mouse.move(5,5)
            page.wait_for_timeout(1050)
            assert page.input_value("#eye")=="115"
            page.hover('[data-eye="95"]')
            page.wait_for_function("document.getElementById('eye').value==='95'",timeout=4000)
            page.keyboard.press("Escape")
            assert not page.is_checked("#dwell")
            timings=page.evaluate("""()=>{
                const el=document.getElementById('x'),ts=[];
                for(let i=0;i<100;i++){const a=performance.now();el.value=i-50;el.dispatchEvent(new Event('input'));ts.push(performance.now()-a)}
                return ts
            }""")
            print("100 synchronous inputs incl. SVG DOM excluding paint, median/p95 ms",round(statistics.median(timings),2),round(sorted(timings)[94],2))
            page.emulate_media(reduced_motion='no-preference')
            press("#section")
            assert page.evaluate("document.getAnimations().length")>0
        assert not errors,errors
        print("Workflow passed",w,h)
        page.close()
    browser.close()
