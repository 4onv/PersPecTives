import os, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
captures=Path(os.environ.get("SHOWCASE",tempfile.mkdtemp()))
captures.mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    for w in [1440,390,320]:
        p=browser.new_page(viewport=dict(width=w,height=950),offline=True,reduced_motion="reduce")
        p.goto((root/"index.html").as_uri())
        errors=[]
        p.on("pageerror",lambda e:errors.append(e.message))
        p.select_option("#case","1")
        p.wait_for_selector("#perspective:visible")
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        if w!=320:p.screenshot(path=captures/f"cases{w}.png",full_page=True)
        p.select_option("#case","2")
        assert p.inner_text("#score")=="76.7%"
        assert "15 of 15" in p.inner_text("#summary") and "hidden" in p.inner_text("#pin")
        assert "15 cm" in p.inner_text("#rail")
        if w!=320:p.screenshot(path=captures/f"label{w}.png",full_page=True)
        p.locator("#walk").fill("0")
        assert "in sight" in p.inner_text("#pin")
        assert p.inner_text("#score")=="100%"
        assert "15 cm" in p.inner_text("#rail")
        p.locator("#walk").fill("20")
        with p.expect_download() as download:p.click("#sheet")
        html=download.value.path().read_text()
        assert "<script" not in html and "14.5 to 25.5" in html
        r=browser.new_page(viewport=dict(width=w,height=950),offline=True)
        r.set_content(html)
        assert r.locator('table').count()==4 and r.evaluate("document.body.scrollWidth<=innerWidth")
        assert r.get_by_role("main").count()==1
        assert r.get_by_role("table", name="Print visibility by eye height and offset").count()==1
        assert len(set(r.locator('table').evaluate_all("ts=>ts.map(t=>t.ariaLabel || '')")).difference({""}))==4
        if os.getenv("AXE_PATH"):
            r.add_script_tag(path=os.environ["AXE_PATH"])
            bad=r.evaluate("""async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>v.id)""")
            assert not bad,bad
        if w==1440:r.pdf(path=captures/'Installation-record.pdf',prefer_css_page_size=True,print_background=True)
        p.click("#rail")
        assert p.input_value('#base')=="132" and p.inner_text('#score')=="100%"
        p.click("#undo")
        assert p.input_value('#base')=="117"
        p.click("#watch")
        for i in range(9):p.click('#next')
        assert "entire viewing line" in p.inner_text("#story")
        p.click("#leave")
        assert p.input_value('#base')=="117"
        assert not errors,errors
        print(w,"exhibits, report, continuous lift and tour passed")
        p.close();r.close()
    browser.close()
